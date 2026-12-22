const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const Module = require('node:module');
const load = Module._load;
Module._load = function(id, ...args) { if (id === 'server-only') return {}; return load.call(this, id, ...args); };
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop:true } }).outputText, filename);
let settings;
require.cache[require.resolve('../lib/settings.ts')] = { exports: { getSettings: async () => settings, getKey: async (k,s=settings) => s.keys[k] } };
const {chat,ESCADA,acordaTodas}=require('../lib/ai.ts');
const {generateSpeech,transcribeSpeech,studioEndpoint}=require('../lib/speech.ts');
const {computePains}=require('../lib/score.ts');
const {sameBusiness}=require('../lib/lead-identity.ts');
function reset() { settings={keys:{groq:'g',openrouter:'o',gemini:'m'},ai:{provider:'groq',baseUrl:'https://api.groq.com/openai/v1',model:'openai/gpt-oss-120b'},voice:{fishVoiceId:'voice',studioUrl:'https://voice.example.com',studioVoice:'local',studioModel:'omnivoice'}}; }
const good=()=>new Response(JSON.stringify({choices:[{message:{content:'Olá'}}]}),{status:200});
test('AI preserves primary and advances across providers after HTTP/network failures',async()=>{reset();const calls=[];global.fetch=async(url,o)=>{calls.push([url,JSON.parse(o.body).model]);if(calls.length===1)return new Response('',{status:429});if(calls.length===2)throw new TypeError('network');return good();};const r=await chat({messages:[{role:'user',content:'Oi'}]});assert.equal(r.provider,'openrouter');assert.equal(calls[0][1],'openai/gpt-oss-120b');assert.equal(calls[2][1],'openrouter/free');});
test('Gemini used after exhausted reserves; no paid Moonshot reserve',async()=>{reset();settings.keys.moonshot='paid';global.fetch=async url=>url.includes('googleapis')?good():new Response('',{status:402});assert.equal((await chat({messages:[]})).provider,'gemini');});
test('disabled fallback and web request do not silently change providers',async()=>{reset();settings.ai.fallbackEnabled=false;let n=0;global.fetch=async()=>{n++;return new Response('',{status:429})};await assert.rejects(chat({messages:[]}));assert.equal(n,1);settings.ai.fallbackEnabled=true;n=0;await assert.rejects(chat({messages:[],web:true}));assert.equal(n,1);});
test('deadline prevents late requests',async()=>{reset();let n=0;global.fetch=async()=>{n++;return good()};await assert.rejects(chat({messages:[],deadline:Date.now()-1}));assert.equal(n,0);});
test('invalid JSON falls through to usable model',async()=>{reset();let n=0;global.fetch=async()=>++n===1?good():new Response(JSON.stringify({choices:[{message:{content:'{"ok":true}'}}]}));assert.equal(JSON.parse((await chat({messages:[],json:true})).content).ok,true);});
test('Fish is preferred when both Fish and ElevenLabs are configured',async()=>{reset();settings.keys={elevenlabs:'e',fish:'f'};const calls=[];global.fetch=async(url,o)=>{calls.push(url);assert.equal(o.headers.model,'s2.1-pro-free');return new Response(new Uint8Array([1,2]),{headers:{'content-type':'audio/mpeg'}})};assert.equal((await generateSpeech('Olá')).via,'fish');assert.deepEqual(calls,['https://api.fish.audio/v1/tts']);});
test('selecting the previous natural ElevenLabs voice does not call Fish',async()=>{reset();settings.keys={elevenlabs:'e',fish:'f'};const calls=[];global.fetch=async(url)=>{calls.push(url);return new Response(new Uint8Array([1,2]),{headers:{'content-type':'audio/mpeg'}})};assert.equal((await generateSpeech('Olá',undefined,'elevenlabs')).via,'elevenlabs');assert.equal(calls.length,1);assert.ok(calls[0].includes('elevenlabs.io'));});
test('ElevenLabs mode falls back to browser, not Fish, when ElevenLabs fails',async()=>{reset();settings.keys={elevenlabs:'e',fish:'f'};const calls=[];global.fetch=async(url)=>{calls.push(url);return new Response('',{status:429})};assert.equal(await generateSpeech('Olá',undefined,'elevenlabs'),null);assert.equal(calls.length,1);assert.ok(calls[0].includes('elevenlabs.io'));});
test('voice returns null for browser fallback and ignores missing optional credentials',async()=>{reset();settings.keys={};global.fetch=async()=>assert.fail('should not call');assert.equal(await generateSpeech('Olá'),null);});
test('transcription fails over Groq to VoiceStudio',async()=>{reset();settings.keys={groq:'g',voicestudio:'v'};global.fetch=async(url)=>url.includes('groq')?new Response('',{status:429}):new Response('{"text":"Olá"}');assert.equal((await transcribeSpeech(new Blob(['audio']),'a.webm')).provider,'voicestudio');});
test('VoiceStudio rejects insecure remote and credentials in URL',()=>{assert.throws(()=>studioEndpoint('http://example.com','health'));assert.throws(()=>studioEndpoint('https://u:p@example.com','health'));assert.equal(studioEndpoint('http://localhost:3900','health'),'http://localhost:3900/health');});
test('missing data does not imply no ads or weak Google presence',()=>{const p=computePains({name:'Loja',websiteKind:'nenhum'});assert.ok(!p.includes('sem_trafego'));assert.ok(!p.includes('google_fraco'));});
test('dedup preserves distinct branches sharing phone',()=>{const a={id:'serper:1',name:'Loja',phoneE164:'5511999999999',address:'Rua Um, 10'};assert.equal(sameBusiness(a,{...a,id:'serpapi:2'}),true);assert.equal(sameBusiness(a,{...a,id:'serpapi:2',address:'Rua Dois, 20'}),false);});
test('task routing chooses configured Gemini before primary without waiting for failure',async()=>{reset();settings.ai.taskProviders={analysis:'gemini'};const urls=[];global.fetch=async url=>{urls.push(url);return good()};assert.equal((await chat({messages:[],task:'analysis'})).provider,'gemini');assert.equal(urls.length,1);assert.ok(urls[0].includes('googleapis'));});
test('isolated Fish test never calls ElevenLabs or another fallback',async()=>{reset();settings.keys={elevenlabs:'e',fish:'f',voicestudio:'v'};const urls=[];global.fetch=async url=>{urls.push(url);return new Response('',{status:429})};await assert.rejects(generateSpeech('teste','fish'), /429/);assert.deepEqual(urls,['https://api.fish.audio/v1/tts']);});

test('strict Fish mode never falls back to ElevenLabs on HTTP failure',async()=>{reset();settings.keys={elevenlabs:'e',fish:'f'};const urls=[];global.fetch=async url=>{urls.push(url);return new Response('',{status:429})};await assert.rejects(generateSpeech('Olá',undefined,'fish',true),/429/);assert.deepEqual(urls,['https://api.fish.audio/v1/tts']);});
test('strict Fish mode reports missing credentials rather than playing another voice',async()=>{reset();settings.keys={elevenlabs:'e'};global.fetch=async()=>assert.fail('No external calls expected');await assert.rejects(generateSpeech('Olá',undefined,'fish',true),/Falta salvar a chave Fish/);});
test('strict ElevenLabs mode does not fall back to Fish',async()=>{reset();settings.keys={elevenlabs:'e',fish:'f'};const urls=[];global.fetch=async url=>{urls.push(url);return new Response('',{status:429})};await assert.rejects(generateSpeech('Olá',undefined,'elevenlabs',true),/ElevenLabs não conseguiu/);assert.equal(urls.length,1);assert.ok(urls[0].includes('elevenlabs.io'));});
test('Fish test explains missing voice without calling any provider',async()=>{reset();settings.keys={fish:'f'};settings.voice.fishVoiceId='';global.fetch=async()=>assert.fail('no request');await assert.rejects(generateSpeech('teste','fish'),/ID da voz/);});
test('Fish auth errors are actionable and do not expose upstream secrets',async()=>{reset();settings.keys={fish:'secret'};global.fetch=async()=>new Response('secret',{status:401});await assert.rejects(generateSpeech('teste','fish'),e=>e.message.includes('401')&&!e.message.includes('secret'));});

test('Fish accepts balanced mode without changing selected voice or free model',async()=>{
  reset(); settings.keys={fish:'f'};
  const calls=[];
  global.fetch=async(url,options)=>{
    calls.push(url);
    const body=JSON.parse(options.body);
    assert.equal(body.latency,'balanced');
    assert.equal(body.reference_id,'voice');
    assert.equal(options.headers.model,'s2.1-pro-free');
    return new Response(new Uint8Array([1,2]),{headers:{'content-type':'audio/mpeg'}});
  };
  assert.equal((await generateSpeech('Olá',undefined,'fish',true)).via,'fish');
  assert.equal(calls.length,1);
});

test('Fish restores compatible request only on validation rejection with same timeout budget',async()=>{
  reset(); settings.keys={fish:'f',elevenlabs:'e'};
  const calls=[];
  global.fetch=async(url,options)=>{
    calls.push({url,options,body:JSON.parse(options.body)});
    if(calls.length===1) return new Response('',{status:422});
    return new Response(new Uint8Array([1,2]),{headers:{'content-type':'audio/mpeg'}});
  };
  assert.equal((await generateSpeech('Olá',undefined,'fish',true)).via,'fish');
  assert.equal(calls.length,2);
  assert.equal(calls[1].body.latency,undefined);
  assert.equal(calls[0].options.signal,calls[1].options.signal);
  assert.ok(calls.every(c=>c.url==='https://api.fish.audio/v1/tts'));
});

test('Fish does not retry partial audio failures or timeouts',async()=>{
  for (const error of [new DOMException('timeout','TimeoutError'),new Error('stream interrupted')]) {
    reset(); settings.keys={fish:'f',elevenlabs:'e'}; let calls=0;
    global.fetch=async()=>{calls++;throw error;};
    await assert.rejects(generateSpeech('Olá',undefined,'fish',true));
    assert.equal(calls,1);
  }
});

// ---- escadinha: da melhor para a menor, sem o usuário perceber ----
const escada=(keys)=>{reset();acordaTodas();settings.keys=keys;settings.ai.escada=true;};
test('escada starts with the strongest configured model',async()=>{escada({coarena:'c',gemini:'m',groq:'g'});const ids=[];global.fetch=async(u,o)=>{ids.push(JSON.parse(o.body).model);return good()};const r=await chat({task:'chat',messages:[]});assert.equal(ids[0],'gpt-6-2-sol');assert.equal(r.degrau,'coarena:gpt-6-2-sol');});
test('escada skips providers without key and still answers with open ones',async()=>{escada({});const urls=[];global.fetch=async(u,o)=>{urls.push(u);assert.equal(o.headers.Authorization,undefined);return good()};assert.equal((await chat({task:'chat',messages:[]})).provider,'ovh');assert.equal(urls.length,1);});
test('escada steps down on failure and lets the failed one rest',async()=>{escada({coarena:'c',gemini:'m'});const ids=[];global.fetch=async(u,o)=>{const m=JSON.parse(o.body).model;ids.push(m);return m==='gpt-6-2-sol'?new Response('',{status:429}):good()};await chat({task:'chat',messages:[]});await chat({task:'chat',messages:[]});assert.deepEqual(ids,['gpt-6-2-sol','gemini-4-hydrogen','gemini-4-hydrogen']);});
test('escada keeps the same model through the conversation',async()=>{escada({coarena:'c',groq:'g'});const ids=[];global.fetch=async(u,o)=>{ids.push(JSON.parse(o.body).model);return good()};await chat({task:'chat',messages:[],preferida:'groq:openai/gpt-oss-120b'});assert.equal(ids[0],'openai/gpt-oss-120b');});
test('every step of the ladder belongs to a known provider and there is no paid Moonshot',()=>{for(const l of Object.values(ESCADA))for(const d of l){assert.notEqual(d.provider,'moonshot');assert.ok(d.model&&d.seg>0);}});
