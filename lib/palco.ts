/* Um só WebGL desenha a Nova em todo canto: dobra, amassa, vira o rosto, pisca e olha.
   Nada é redesenhado: é sempre a arte original, só deformada. */
import INFO from './nova.json';
import { nivel } from './nivel';
export type Estado = 'jeito' | 'pensando' | 'pronto' | 'parado' | 'segue' | 'ouvindo' | 'falando';
type Info = { b: number[]; o: number[][] };
const B = INFO as unknown as Record<string, Info>;
const ss = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const lim = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
function key(t: number, ks: number[][]) {
  t = ((t % 1) + 1) % 1; const k = [...ks].sort((a, b) => a[0] - b[0]);
  const q = [[k[k.length - 1][0] - 1, k[k.length - 1][1]], ...k, [k[0][0] + 1, k[0][1]]];
  for (let i = 0; i < q.length - 1; i++) if (t >= q[i][0] && t <= q[i + 1][0]) return q[i][1] + (q[i + 1][1] - q[i][1]) * ss((t - q[i][0]) / Math.max(q[i + 1][0] - q[i][0], 1e-6));
  return 0;
}
const onda = (t: number, n: number, f = 0) => Math.sin(2 * Math.PI * (n * t + f));
function pulo(t: number, t0: number, dur: number, alt: number): [number, number] {
  const x = (((t - t0) % 1) + 1) % 1 / dur;
  if (x > 1) return [0, 0];
  if (x < .22) return [0, -.055 * Math.sin(Math.PI * x / .22 / 2)];
  if (x < .62) { const u = (x - .22) / .4; return [alt * 4 * u * (1 - u), u < .33 ? -.055 + .105 * Math.min(1, u * 3) : .05 * (1 - u)]; }
  const u = (x - .62) / .38; return [0, -.065 * Math.exp(-4.2 * u) * Math.cos(2 * Math.PI * 1.35 * u) * (1 - u)];
}
type Pose = { rot: number; yaw: number; ox: number; oy: number; alto: number; sq: number; des: number };
function pose(n: string, t: number, l: number): Pose {
  const d: Pose = { rot: 0, yaw: 0, ox: 0, oy: 0, alto: 0, sq: .012 * onda(t, 3), des: 0 };
  if (n === 'pensa') {
    d.rot = l * key(t, [[0, 0], [.12, 7], [.42, 8.5], [.55, -1.5], [.66, -6], [.84, -5], [.96, 0]]); d.ox = l * key(t, [[0, 0], [.08, .9], [.44, .7], [.53, -.8], [.84, -.6], [.94, 0]]); d.oy = key(t, [[0, 0], [.08, -1], [.42, -.9], [.55, -.2], [.7, .4], [.9, 0]]); d.yaw = d.ox * .6;
  } else if (n === 'olha') {
    d.ox = l * key(t, [[0, 0], [.07, 1], [.34, 1], [.42, -1], [.74, -1], [.82, 0]]); d.yaw = l * key(t, [[.03, 0], [.13, 1], [.36, 1], [.5, -1], [.76, -1], [.9, 0]]); d.rot = d.yaw * 4.5; d.oy = key(t, [[0, 0], [.2, .2], [.55, -.5], [.8, 0]]);
  } else if (n === 'pula') {
    const [h1, q1] = pulo(t, .08, .24, .15), [h2, q2] = pulo(t, .33, .22, .1); d.alto = h1 + h2; d.sq += q1 + q2; d.rot = l * key(t, [[.05, 0], [.18, -6], [.3, 3], [.42, 6], [.54, -2], [.7, 0], [.95, 0]]); d.ox = l * key(t, [[.55, 0], [.62, .8], [.8, .8], [.9, 0]]); d.oy = key(t, [[.05, 0], [.18, -.8], [.32, .3], [.44, -.5], [.55, 0], [.95, 0]]); d.yaw = d.ox * .5;
  } else if (n === 'danca') {
    d.rot = l * 8 * onda(t, 3); d.des = l * .02 * onda(t, 3); d.alto = .028 * Math.abs(onda(t, 3)); d.sq -= .022 * onda(t, 6, .25); d.ox = l * .5 * onda(t, 3, -.04); d.yaw = l * .5 * onda(t, 3, -.03);
  } else if (n === 'le') {
    d.ox = l * key(t, [[0, -1], [.17, 1], [.22, -1], [.4, 1], [.45, -1], [.63, 1], [.7, 0], [.88, 0], [.96, -1]]); d.oy = key(t, [[0, -.3], [.2, -.3], [.24, .15], [.42, .15], [.46, .6], [.64, .6], [.72, -.4], [.9, -.4]]); d.yaw = d.ox * .35; d.rot = l * key(t, [[0, -3], [.62, -3], [.72, 3], [.76, 1], [.8, 4], [.9, 2], [.97, -3]]); const [h, q] = pulo(t, .7, .2, .05); d.alto = h; d.sq += q * .7;
  } else if (n === 'flutua') {
    d.alto = .045 + .04 * onda(t, 2); d.rot = l * 5.5 * onda(t, 1, .1); d.des = l * .025 * onda(t, 1); d.ox = l * .7 * onda(t, 1, -.05); d.oy = -.5 * onda(t, 2, .1); d.yaw = l * .6 * onda(t, 1);
  } else if (n === 'espia') {
    d.rot = l * key(t, [[0, 0], [.1, -3], [.2, 11], [.45, 11], [.52, -4], [.6, 1.5], [.66, 0]]); d.des = l * key(t, [[0, 0], [.1, -.01], [.2, .05], [.45, .05], [.55, 0]]); d.ox = l * key(t, [[.05, 0], [.13, 1], [.45, 1], [.52, 0], [.72, -.7], [.86, -.7], [.95, 0]]); d.yaw = d.ox * .8; d.oy = key(t, [[0, 0], [.7, -.5], [.88, -.5]]);
  } else if (n === 'concorda') {
    const e = key(t, [[0, 0], [.08, 1], [.48, 1], [.56, 0]]), p = Math.max(0, onda(t, 5)); d.sq -= .045 * p * e; d.oy = .9 * p * e; d.rot = l * key(t, [[0, 0], [.1, 4], [.48, 4], [.6, -5], [.85, -5], [.95, 0]]); const [h, q] = pulo(t, .6, .24, .09); d.alto = h; d.sq += q; d.ox = l * key(t, [[.5, 0], [.6, -.7], [.85, -.7], [.95, 0]]); d.yaw = d.ox * .6;
  }
  return d;
}
const JEITO: Record<string, [string, number, number, number[]]> = { nova: ['flutua', 0, 1, [.3, .72]] };
const V = 'attribute vec2 a;varying vec2 p;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const Fr = `precision highp float;varying vec2 p;uniform sampler2D C,O;uniform vec4 bx;uniform vec4 e1,e2;uniform vec4 m1;uniform vec4 m2;uniform vec2 rt;uniform vec2 ti;
vec4 olho(vec2 m,vec4 e,vec4 fundo){float ab=e.w;vec2 g=vec2(m2.x*e.z*.2,m2.y*e.z*.16);float v=ab>.5?m2.z:.55+.45*m2.z;vec2 q=(m-e.xy-g)/vec2(1.+.1*(1.-v),v);float R=e.z*.5+.075;if(abs(q.x)>R||abs(q.y)>R*1.6)return fundo;vec4 o=texture2D(O,e.xy+q);if((e.xy+q).x<ti.x&&e.x>ti.x||(e.xy+q).x>ti.x&&e.x<ti.x)return fundo;return o+fundo*(1.-o.a);}
void main(){float L=bx.z-bx.x,A=bx.w-bx.y,cx=(bx.x+bx.z)*.5;float X=p.x-cx-m1.w*L,Y=p.y-(bx.w-m1.z*A);float u=clamp(-Y/A,0.,1.);float an=mix(rt.x,rt.y,u);float c=cos(an),s=sin(an);float py=-A*.16;float Xr=c*X+s*(Y-py),Yr=-s*X+c*(Y-py)+py;vec2 m=vec2(Xr/(1.-m1.y*.75)+cx,Yr/(1.+m1.y)+bx.w);
vec2 f=(e1.xy+e2.xy)*.5;vec2 k=(m-f)/vec2(L*.3,A*.3);float g=exp(-dot(k,k));m.x-=g*m1.x*L*.035;m.y-=g*m2.y*A*.018;
if(m.x<0.||m.x>1.||m.y<0.||m.y>1.){gl_FragColor=vec4(0.);return;}vec4 z=texture2D(C,m);z=olho(m,e1,z);z=olho(m,e2,z);gl_FragColor=z;}`;
export type Ator = { id: string; cv: HTMLCanvasElement; estado: Estado; desde: number; vivo: boolean; vis: boolean; pintado: boolean; sx: number; sy: number; sombra: number };
const TAM = 512;
/* As artes ficam guardadas: se a placa de vídeo falhar, a pelúcia continua se mexendo no desenho comum do navegador. */
const artes = new Map<string, HTMLImageElement>();
const vale = (o: Pose) => { for (const k in o) if (!Number.isFinite(o[k as keyof Pose])) o[k as keyof Pose] = 0; return o; };
class Palco {
  gl: WebGLRenderingContext | null = null; cv!: HTMLCanvasElement; u: Record<string, WebGLUniformLocation | null> = {}; tx = new Map<string, WebGLTexture>(); pend = new Map<string, Promise<void>>(); atores = new Set<Ator>(); raf = 0; px = 0; py = 0; calmo = false; ok = false; conferido = 0;
  constructor() {
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = TAM; this.calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = this.cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true }); if (!gl) return; this.gl = gl;
    const sh = (t: number, s: string) => { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); return h; };
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, V)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, Fr)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { this.gl = null; return; } gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['C', 'O', 'bx', 'e1', 'e2', 'm1', 'm2', 'rt', 'ti']) this.u[n] = gl.getUniformLocation(pr, n); gl.uniform1i(this.u.C, 0); gl.uniform1i(this.u.O, 1); gl.disable(gl.BLEND); this.ok = true;
    this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.cai(); });
    addEventListener('pointermove', e => { this.px = e.clientX; this.py = e.clientY; }, { passive: true }); this.px = innerWidth / 2; this.py = innerHeight / 2;
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.liga(); });
  }
  cai() { if (!this.ok) return; this.ok = false; for (const a of this.atores) a.pintado = false; this.liga(); setTimeout(refaz, 400); }
  carrega(id: string) {
    let p = this.pend.get(id); if (p) return p; const gl = this.ok ? this.gl : null;
    const uma = async (n: string) => { let im = artes.get(n); if (!im) { im = new Image(); im.src = `/nova/${n}.webp`; await im.decode(); artes.set(n, im); } if (!gl || !this.ok) return; const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.tx.set(n, t); };
    p = Promise.all([uma(id), uma(id + 'a')]).then(() => { for (const a of this.atores) if (a.id === id) a.pintado = false; this.liga(); }).catch(() => { this.pend.delete(id); }); this.pend.set(id, p); return p;
  }
  entra(a: Ator) { this.atores.add(a); this.carrega(a.id); this.liga(); }
  sai(a: Ator) { this.atores.delete(a); }
  liga() { if (!this.raf) this.raf = requestAnimationFrame(this.passo); }
  passo = (agora: number) => {
    this.raf = 0; let mais = false; if (document.hidden) return;
    for (const a of this.atores) {
      const placa = this.ok && this.tx.has(a.id + 'a') && this.tx.has(a.id); if (!a.vis || (!placa && !(artes.has(a.id) && artes.has(a.id + 'a')))) continue;
      const anda = !this.calmo && (a.vivo || a.estado === 'pensando' || a.estado === 'pronto' || a.estado === 'segue' || a.estado === 'ouvindo' || a.estado === 'falando'); if (anda) mais = true;
      if (anda || !a.pintado) { this.pinta(a, agora / 1000, anda, placa); if (!a.pintado) a.cv.style.background = 'none'; a.pintado = true; }
    }
    if (mais) this.liga();
  };
  pinta(a: Ator, s: number, anda: boolean, placa: boolean) {
    if (!Number.isFinite(a.sx)) a.sx = 0; if (!Number.isFinite(a.sy)) a.sy = 0;
    const i = B[a.id]; let [n, f, l, ps] = JEITO[a.id], per = 6, t = s / per + f;
    if (a.estado === 'pensando') { n = 'pensa'; per = 4.2; t = (s - a.desde) / per; ps = [.5, .93]; }
    let d = anda ? pose(n, t, l) : { rot: 0, yaw: 0, ox: 0, oy: 0, alto: 0, sq: 0, des: 0 }, e = anda ? pose(n, t - .022 * 6 / per, l) : d;
    if (a.estado === 'segue' && anda) {
      const r = a.cv.getBoundingClientRect(), ax = lim((this.px - (r.left + r.width / 2)) / 420, -1, 1), ay = lim((this.py - (r.top + r.height * .6)) / 320, -1, 1); a.sx += (ax - a.sx) * .09; a.sy += (ay - a.sy) * .09;
      const base = pose('flutua', s / 7, l); d = { ...base, rot: base.rot * .5 + a.sx * 5, yaw: a.sx, ox: a.sx, oy: a.sy, alto: .03 + base.alto * .5 }; e = { ...d, rot: d.rot + (ax - a.sx) * 4 };
    }
    if (anda && (a.estado === 'ouvindo' || a.estado === 'falando')) {
      /* Falando, ela troca de gesto a cada frase: inclina, concorda, dá um pulinho. Ouvindo, chega perto e balança com a voz de quem fala. */
      const n = nivel() || 0, u = Math.max(0, s - a.desde), k = Math.min(1, u * 3), fa = a.estado === 'falando', fr = u / 2.3, g = Math.floor(fr) % 5, w = fr % 1, arco = Math.sin(Math.PI * Math.min(1, w * 1.25)), lado = [1, 0, -1, .4, -.6][g]; a.sx += ((fa ? lado * arco : .55 + .15 * Math.sin(s * .8)) - a.sx) * .1; a.sy += (n - a.sy) * .42;
      const sim = g === 1 ? Math.max(0, Math.sin(w * Math.PI * 6)) * arco : 0, [h, q] = fa && g === 3 ? pulo(w, .06, .5, .13) : fa && g === 4 ? pulo(w, .1, .34, .06) : [0, 0], cena = !fa ? Math.max(0, Math.sin(s * 5.2)) * (Math.sin(s * .9) > .86 ? 1 : 0) : 0;
      d = { rot: k * (fa ? 8.5 * lado * arco + 2 * Math.sin(s * 2.1) + a.sy * 2.6 * Math.sin(s * 9) : 7 + 2 * Math.sin(s * 1.3)), yaw: a.sx * .85, ox: a.sx, oy: fa ? -.2 + .7 * sim + .25 * Math.sin(s * 1.7) : -.45 + .6 * cena, alto: .022 + h + (fa ? a.sy * .05 : a.sy * .03 + .012 * Math.sin(s * 2)), sq: q + (fa ? .075 * a.sy * Math.sin(s * 15) + a.sy * .025 - .04 * sim : a.sy * .045 - .035 * cena) + .01 * Math.sin(s * 3), des: fa ? .02 * lado * arco : .012 * Math.sin(s * 1.1) }; e = { ...d, rot: d.rot * 1.18 };
    }
    if (a.estado === 'pronto') { const u = s - a.desde; if (u < 1.9) { const [h1, q1] = pulo(u / 6, .02, .15, .2), [h2, q2] = pulo(u / 6, .16, .13, .1); d = { ...d, alto: h1 + h2, sq: q1 + q2, rot: l * 7 * Math.sin(u * 5) * Math.exp(-u * 1.4), ox: 0, oy: -.3, yaw: 0, des: 0 }; e = { ...d, rot: d.rot * 1.25 }; } }
    let v = 1; if (anda) for (const p of ps) { const x = Math.abs((((t - p + .5) % 1) + 1) % 1 - .5) * per; if (x < .11) v = Math.min(v, .08 + .92 * ss(Math.min(1, x / .11))); }
    vale(d); vale(e); const g = Math.PI / 180, [o1, o2] = i.o, gl = this.gl!;
    if (placa) { gl.viewport(0, 0, TAM, TAM); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tx.get(a.id)!); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tx.get(a.id + 'a')!);
    gl.uniform4f(this.u.bx, i.b[0], i.b[1], i.b[2], i.b[3]); gl.uniform4f(this.u.e1, o1[0], o1[1], o1[2], o1[4]); gl.uniform4f(this.u.e2, o2[0], o2[1], o2[2], o2[4]); gl.uniform4f(this.u.m1, d.yaw, d.sq, d.alto, d.des); gl.uniform4f(this.u.m2, d.ox, d.oy, v, 0); gl.uniform2f(this.u.rt, d.rot * .55 * g, e.rot * g); gl.uniform2f(this.u.ti, (o1[0] + o2[0]) / 2, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      /* Uma vez por segundo olha um ponto da barriga: se veio vazio, a placa falhou calada e a reserva assume na hora. */
      if (s - this.conferido > 1) { this.conferido = s; const q = new Uint8Array(4); gl.readPixels(Math.round(((i.b[0] + i.b[2]) / 2 + d.des * (i.b[2] - i.b[0])) * TAM), Math.round((1 - (i.b[1] + i.b[3]) / 2 + d.alto * (i.b[3] - i.b[1])) * TAM), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); if (!q[3]) { placa = false; this.cai(); } } }
    const c = a.cv.getContext('2d')!, W = a.cv.width, H = a.cv.height; c.clearRect(0, 0, W, H);
    if (a.sombra > 0) { const L = (i.b[2] - i.b[0]) * W, rx = L * .33 * (1 - d.alto * 1.1), y = Math.min(H * .985, (i.b[3] + .012) * H), x = W / 2 + d.des * L; c.save(); c.translate(x, y); c.scale(1, .085); const gr = c.createRadialGradient(0, 0, 0, 0, 0, rx * 1.35); const k = a.sombra * Math.max(.25, 1 - d.alto * 3.2); gr.addColorStop(0, `rgba(2,16,10,${k})`); gr.addColorStop(.55, `rgba(2,16,10,${k * .45})`); gr.addColorStop(1, 'rgba(2,16,10,0)'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, rx * 1.35, 0, 7); c.fill(); c.restore(); }
    c.imageSmoothingQuality = 'high'; if (placa) return void c.drawImage(this.cv, 0, 0, W, H);
    const L = i.b[2] - i.b[0], A = i.b[3] - i.b[1], cx = (i.b[0] + i.b[2]) / 2, y = (o1[1] + o2[1]) / 2 * H, base = artes.get(a.id), olhos = artes.get(a.id + 'a'); if (!base || !olhos) return;
    c.save(); c.translate((cx + d.des * L) * W, (i.b[3] - d.alto * A) * H); c.rotate(d.rot * .75 * g); c.scale(1 - d.sq * .75, 1 + d.sq); c.translate(-cx * W, -i.b[3] * H); c.drawImage(base, 0, 0, W, H);
    c.translate(d.ox * o1[2] * .2 * W, d.oy * o1[2] * .16 * H + y); c.scale(1, .55 + .45 * v); c.translate(0, -y); c.drawImage(olhos, 0, 0, W, H); c.restore();
  }
}
let P: Palco | null = null;
/* Placa de vídeo caiu: monta outro palco e leva todo mundo junto. */
let voltas = 0;
function refaz() { const antes = P; P = new Palco(); if (antes) { cancelAnimationFrame(antes.raf); for (const a of antes.atores) P.entra(a); antes.atores.clear(); } if (!P.ok && voltas++ < 8) setTimeout(refaz, 4000); }
export const palco = () => (P ??= new Palco());
