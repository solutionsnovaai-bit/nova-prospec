'use client';
import { useEffect, useRef } from 'react';
import { palco, type Ator, type Estado } from '@/lib/palco';
import INFO from '@/lib/nova.json';
type P = { id?: string; tam?: number; estado?: Estado; vivo?: boolean; hover?: boolean; sombra?: number; className?: string; nome?: string; palco?: boolean; cheio?: number };
const CAIXA = INFO as unknown as Record<string, { b: number[] }>;
/* A Nova: o cérebro de pelúcia, verde e dourado. */
/* vivo: mexe sempre. hover: mexe quando o mouse ou o foco está no cartão em volta. */
export default function Boneco({ id = 'nova', tam = 120, estado = 'jeito', vivo = false, hover = false, sombra = .5, className = '', nome, palco: noPalco = false, cheio = 0 }: P) {
  const ref = useRef<HTMLCanvasElement>(null), ator = useRef<Ator | null>(null); const k = id;
  useEffect(() => {
    const cv = ref.current!; const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = cv.height = Math.min(1024, Math.round(tam * dpr));
    const p = palco(); const a: Ator = { id: k, cv, estado, desde: performance.now() / 1000, vivo, vis: false, pintado: false, sx: 0, sy: 0, sombra }; ator.current = a;
    /* A arte parada fica por baixo até o primeiro quadro animado, e volta sozinha se a placa de vídeo cair: a pelúcia nunca some. */
    cv.style.background = `url(/nova/${k}a.webp) center/contain no-repeat, url(/nova/${k}.webp) center/contain no-repeat`;
    const io = new IntersectionObserver(([e]) => { a.vis = e.isIntersecting; if (a.vis) palco().liga(); }, { rootMargin: '80px' }); io.observe(cv); p.entra(a);
    const pai = hover ? cv.closest<HTMLElement>('[data-vivo]') : null; const on = () => { a.vivo = true; palco().liga(); }, off = () => { a.vivo = vivo; a.pintado = false; setTimeout(() => palco().liga(), 0); };
    pai?.addEventListener('pointerenter', on); pai?.addEventListener('pointerleave', off); pai?.addEventListener('focusin', on); pai?.addEventListener('focusout', off);
    return () => { io.disconnect(); palco().sai(a); pai?.removeEventListener('pointerenter', on); pai?.removeEventListener('pointerleave', off); pai?.removeEventListener('focusin', on); pai?.removeEventListener('focusout', off); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, tam, hover, sombra]);
  useEffect(() => { const a = ator.current; if (!a) return; a.estado = estado; a.vivo = vivo; a.desde = performance.now() / 1000; a.pintado = false; palco().liga(); }, [estado, vivo]);
  /* cheio: centraliza a arte na bolinha e faz ela ocupar essa fração do espaço. */
  const b = CAIXA[k]?.b, z = cheio && b ? cheio / Math.max(b[2] - b[0], b[3] - b[1]) : 0;
  return <canvas ref={ref} className={'boneco ' + className} style={{ width: `calc(${tam} * var(--u, 1px))`, height: `calc(${tam} * var(--u, 1px))`, ...(z ? { transform: `scale(${z.toFixed(3)}) translate(${((.5 - (b[0] + b[2]) / 2) * 100).toFixed(2)}%, ${((.5 - (b[1] + b[3]) / 2) * 100).toFixed(2)}%)` } : {}) }} data-ator={noPalco ? '' : undefined} role={nome ? 'img' : undefined} aria-label={nome} aria-hidden={nome ? undefined : true} />;
}
