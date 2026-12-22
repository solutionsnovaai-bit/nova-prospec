const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,filename);
const {proximaFrase}=require('../lib/frases.ts');
const {idFish,VOZES_FISH,ehFish}=require('../lib/vozes.ts');
/* Simula o texto chegando aos pedaços, como na conversa ao vivo. */
const corta=(pedacos)=>{const saida=[];let resto='',primeira=true;const tira=(fim)=>{for(;;){const f=proximaFrase(resto,primeira,fim);if(!f)break;resto=resto.slice(f.length);if(f.trim()){saida.push(f.trim());primeira=false;}}};for(const p of pedacos){resto+=p;tira(false);}tira(true);return saida;};
test('separa em frases sem perder nada',()=>{const t='Oi, Victor! Achei três negócios bons para você hoje. Quer começar pelo primeiro?';const f=corta(t.match(/.{1,7}/g));assert.equal(f.join(' '),t);assert.deepEqual(f,['Oi, Victor!','Achei três negócios bons para você hoje.','Quer começar pelo primeiro?']);});
test('não corta número, abreviação nem doutor no meio',()=>{const t='O Dr. Paulo fechou por R$ 1.500 ontem. A Av. Paulista tem mais dois.';assert.deepEqual(corta(t.match(/.{1,5}/g)),['O Dr. Paulo fechou por R$ 1.500 ontem.','A Av. Paulista tem mais dois.']);});
test('a primeira frase longa sai na vírgula, as outras esperam o ponto',()=>{const f=corta(['Dei uma olhada na sua base agora há pouco, e tem coisa boa ','esperando por você desde ontem. Um deles, por exemplo, ainda não tem site.']);assert.equal(f[0],'Dei uma olhada na sua base agora há pouco,');assert.equal(f.at(-1),'Um deles, por exemplo, ainda não tem site.');});
test('frase sem ponto nenhum não trava a fala',()=>{const f=corta([Array(80).fill('palavra').join(' ')]);assert.ok(f.length>2);assert.ok(f.every(x=>x.length<=171));});
test('aceita o link ou o ID da voz do Fish e recusa o resto',()=>{const id='0ffee1af32254090b3630823baade12b';for(const x of [id,`https://fish.audio/pt/app/m/${id}/`,`https://fish.audio/app/text-to-speech/?modelId=${id}&x=1`,` ${id.toUpperCase()} `])assert.equal(idFish(x),id);for(const x of ['','Rafael','0ffee1af',id+'aa'])assert.equal(idFish(x),'');});
test('as vozes prontas têm ID válido e sem repetição',()=>{const v=VOZES_FISH.flatMap(g=>g.vozes);assert.equal(new Set(v.map(x=>x.id)).size,v.length);for(const x of v){assert.equal(idFish(x.id),x.id,x.nome);assert.ok(x.nome&&x.jeito);}assert.ok(ehFish('fish:'+v[0].id));assert.ok(!ehFish('pt-br-assistant-5'));});
