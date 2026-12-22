'use client';
/* Conversa de verdade: ele fala, ela responde na hora, dá para interromper no meio e ela abre as telas sozinha.
   O áudio vai direto do navegador para a voz; o servidor só entrega um passe que vale para uma conversa. */
import { poeNivel } from './nivel';
import { proximaFrase } from './frases';
export type Momento = 'ouvindo' | 'pensando' | 'falando';
export type Escuta = { momento: (m: Momento) => void; eu: (t: string) => void; ela: (t: string) => void; virou: () => void; pede: (nome: string, alvo: string) => string | Promise<string>; caiu: () => void };
/** Voz de fora (Fish Audio): recebe uma frase e devolve o áudio dela, ou null se falhar. */
export type VozDeFora = (frase: string) => Promise<ArrayBuffer | null>;
export type Vivo = { escreve: (t: string) => void; mudo: (v: boolean) => void; fecha: () => void; ouve: boolean };
const MODELO = 'models/gemini-4-live', PONTE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=';
const T = (nome: string, description: string, alvo: string) => ({ name: nome, description, parameters: { type: 'OBJECT', properties: { alvo: { type: 'STRING', description: alvo } }, required: ['alvo'] } });
const FERRAMENTAS = [{ functionDeclarations: [
  T('perguntar_ao_cerebro', 'Consulta o cérebro do painel, que enxerga a base de leads, busca empresas, pesquisa na internet, analisa e atualiza leads. Use para qualquer dado real.', 'o pedido completo, com nicho, bairro, cidade e nomes que ele citou'),
  T('abrir_tela', 'Abre uma tela do painel.', 'hoje, radar, mundo, abordar, leads, funil, conversa ou ajustes'),
  T('abrir_lead', 'Abre a ficha de um negócio que já está na base.', 'o nome do negócio'),
] }];
/* Pega o microfone e entrega em pedaços de 16 mil amostras por segundo, que é o que a voz entende. */
const ORELHA = `class O extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.p=0;this.s=0;this.n=0;this.b=new Int16Array(800);this.i=0}process(e){const c=e[0][0];if(!c)return true;for(let k=0;k<c.length;k++){this.s+=c[k];this.n++;this.p+=1;if(this.p>=this.r){this.p-=this.r;const v=Math.max(-1,Math.min(1,this.s/this.n));this.b[this.i++]=v*32767;this.s=0;this.n=0;if(this.i===800){this.port.postMessage(this.b.slice(0));this.i=0}}}return true}}registerProcessor('orelha',O)`;
const em64 = (a: Int16Array) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
export async function aoVivo(sistema: string, timbre: string, abertura: string, on: Escuta, fora?: VozDeFora): Promise<Vivo> {
  const A = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext, cx = new A(); void cx.resume();
  const passe = fetch('/api/aovivo', { method: 'POST' }).then(async r => { const j = await r.json().catch(() => null); if (!r.ok || !j?.passe) throw new Error('sem passe'); return j.passe as string; }); passe.catch(() => { });
  const micro = navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(() => null) ?? Promise.resolve(null);
  let ws: WebSocket, fim = false; try { ws = new WebSocket(PONTE + encodeURIComponent(await passe)); } catch (e) { void cx.close(); void micro.then(s => s?.getTracks().forEach(t => t.stop())); throw e; } ws.binaryType = 'arraybuffer';
  const saida = cx.createGain(), med = cx.createAnalyser(); med.fftSize = 512; saida.connect(med); med.connect(cx.destination); const onda = new Uint8Array(512); let relogio = 0, falando = false, calado = false, micNivel = 0, raf = 0, novo = true; const tocando = new Set<AudioBufferSourceNode>();
  const manda = (x: object) => { if (ws.readyState === 1) ws.send(JSON.stringify(x)); };
  const mede = () => { if (fim) return; if (falando) { med.getByteTimeDomainData(onda); let s = 0; for (const x of onda) s += (x - 128) ** 2; poeNivel(Math.min(1, Math.sqrt(s / 512) / 30)); } else { micNivel *= .92; poeNivel(micNivel); } raf = requestAnimationFrame(mede); };
  const para = () => { tocando.forEach(n => { try { n.stop(); } catch { } }); tocando.clear(); relogio = 0; vez++; fazendo = 0; resto = ''; primeira = true; gerou = false; clearTimeout(acaba); fila = Promise.resolve(); };
  /* Com voz de fora, o Google ouve e pensa; cada frase dele vira áudio na voz escolhida, uma tocando enquanto a outra é feita. */
  let vez = 0, fazendo = 0, resto = '', primeira = true, somMeu = 0, gerou = false, acaba: ReturnType<typeof setTimeout> | undefined, fila: Promise<void> = Promise.resolve();
  let pend = 0; const quieta = () => { if (!tocando.size && !fazendo && falando) { falando = false; on.momento(pend ? 'pensando' : 'ouvindo'); } };
  const toca = (b64: string) => { const s = atob(b64), n = s.length >> 1, b = cx.createBuffer(1, n, 24000), d = b.getChannelData(0); for (let i = 0; i < n; i++) { let v = s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8); if (v > 32767) v -= 65536; d[i] = v / 32768; } agenda(b); };
  const agenda = (b: AudioBuffer) => { const no = cx.createBufferSource(); no.buffer = b; no.connect(saida); relogio = Math.max(relogio, cx.currentTime + .06); no.start(relogio); relogio += b.duration; tocando.add(no); no.onended = () => { tocando.delete(no); setTimeout(quieta, 180); }; if (!falando) { falando = true; on.momento('falando'); } };
  const diz = (frase: string) => { const minha = vez, som = fora!(frase).then(b => (b ? cx.decodeAudioData(b) : null)).catch(() => null); fazendo++; fila = fila.then(async () => { const b = await som; if (minha !== vez || fim) return; fazendo--; if (b) agenda(b); else { fora = undefined; setTimeout(quieta, 60); } }); };
  const conta = (t: string, ultimo = false) => { if (!fora) return; clearTimeout(acaba); if (gerou && !ultimo) acaba = setTimeout(() => conta('', true), 260); resto += t; for (;;) { const f = proximaFrase(resto, primeira, ultimo); if (!f) break; resto = resto.slice(f.length); const x = f.trim(); if (/[\p{L}\d]/u.test(x)) { diz(x); primeira = false; } } if (ultimo) primeira = true; };
  const fecha = () => { if (fim) return; fim = true; cancelAnimationFrame(raf); para(); poeNivel(0); try { ws.close(); } catch { } void micro.then(s => s?.getTracks().forEach(t => t.stop())); setTimeout(() => void cx.close().catch(() => { }), 80); };
  await new Promise<void>((ok, nao) => {
    const t = setTimeout(() => nao(new Error('demorou')), 9000);
    ws.onopen = () => manda({ setup: { model: MODELO, generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: timbre } } } }, systemInstruction: { parts: [{ text: sistema }] }, tools: FERRAMENTAS, inputAudioTranscription: {}, outputAudioTranscription: {} } });
    ws.onerror = () => nao(new Error('ponte')); ws.onclose = e => { clearTimeout(t); console.info('voz', e.code, e.reason); nao(new Error(e.reason || 'fechou')); if (!fim) { fecha(); on.caiu(); } };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data)); } catch { return; } if (m.setupComplete) { clearTimeout(t); ok(); return; }
      const c = m.serverContent; if (c) { if (c.interrupted) { para(); falando = false; on.momento('ouvindo'); } if (c.inputTranscription?.text) { if (fora && falando && performance.now() - somMeu < 700) { para(); falando = false; on.momento('ouvindo'); } if (novo) { on.virou(); novo = false; } on.eu(c.inputTranscription.text); } if (c.outputTranscription?.text) { on.ela(c.outputTranscription.text); conta(c.outputTranscription.text); } for (const p of c.modelTurn?.parts ?? []) if (p.inlineData?.data && !fora) toca(p.inlineData.data); if (c.generationComplete) { gerou = true; conta(''); } if (c.turnComplete) { novo = true; gerou = false; conta('', true); setTimeout(quieta, 200); } }
      if (m.toolCall?.functionCalls) { const l = m.toolCall.functionCalls as { id: string; name: string; args?: { alvo?: unknown } }[]; pend++; if (!falando) on.momento('pensando'); void Promise.all(l.map(async f => ({ id: f.id, name: f.name, response: { resultado: await Promise.resolve(on.pede(f.name, String(f.args?.alvo ?? ''))).catch(() => 'não consegui agora') } }))).then(functionResponses => { pend--; manda({ toolResponse: { functionResponses } }); }); }
    };
  }).catch(e => { fecha(); throw e; });
  const s = await micro; let ouve = false; if (s && !fim) try { const u = URL.createObjectURL(new Blob([ORELHA], { type: 'text/javascript' })); await cx.audioWorklet.addModule(u); URL.revokeObjectURL(u); const no = new AudioWorkletNode(cx, 'orelha', { numberOfOutputs: 0 }); cx.createMediaStreamSource(s).connect(no); no.port.onmessage = e => { if (calado || fim) return; const a = e.data as Int16Array; let q = 0; for (const v of a) q += v * v; const alto = Math.min(1, Math.sqrt(q / a.length) / 5200); if (alto > .16) somMeu = performance.now(); micNivel = Math.max(micNivel, alto); manda({ realtimeInput: { audio: { data: em64(a), mimeType: 'audio/pcm;rate=16000' } } }); }; ouve = true; } catch { }
  mede(); on.momento('ouvindo'); if (abertura) manda({ realtimeInput: { text: abertura } });
  return { ouve, fecha, escreve: t => { para(); falando = false; on.momento('pensando'); manda({ realtimeInput: { text: t } }); }, mudo: v => { calado = v; if (v) { micNivel = 0; manda({ realtimeInput: { audioStreamEnd: true } }); } } };
}
