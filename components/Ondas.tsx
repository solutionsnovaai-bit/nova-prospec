'use client';
import { useEffect, useRef } from 'react';
import { nivel } from '@/lib/nivel';
/* As ondas atrás da pelúcia: sobem com o volume de verdade, verdes quando ela ouve e douradas quando ela fala. */
export default function Ondas({ e }: { e: string }) {
  const ref = useRef<HTMLCanvasElement>(null), est = useRef(e); est.current = e;
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!; let raf = 0, a = 0, mix = 0, W = 0, H = 0; const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-calmo');
    const mede = () => { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = c.width = Math.max(1, Math.round(r.width * d)); H = c.height = Math.max(1, Math.round(r.height * d)); }; const o = new ResizeObserver(mede); o.observe(c); mede();
    const passo = (q: number) => {
      const s = q / 1000, noite = document.documentElement.dataset.tema === 'noite', fala = est.current === 'falando', n = nivel(), alvo = est.current === 'pensando' ? .24 + .09 * Math.sin(s * 3) : fala ? .42 + n * .7 : est.current === 'ouvindo' ? .3 + n * .9 : .24; a += (alvo - a) * (alvo > a ? .28 : .09); mix += ((fala ? 1 : 0) - mix) * .08; g.clearRect(0, 0, W, H);
      const az = noite ? [92, 214, 160] : [20, 122, 84], ou = noite ? [238, 193, 92] : [196, 142, 32];
      for (let k = 0; k < 5; k++) {
        const base = k % 2 ? ou : az, forte = k % 2 ? .35 + mix * .65 : 1 - mix * .5, v = 1.1 + k * .34, f = 1.15 + k * .42, am = H * .5 * a * (1 - k * .14); g.beginPath();
        for (let x = 0; x <= W; x += Math.max(3, W / 180)) { const u = x / W, j = Math.pow(Math.sin(Math.PI * u), 1.7), y = H / 2 + j * am * (Math.sin(u * Math.PI * 2 * f + s * v * 2.3 + k) + .45 * Math.sin(u * Math.PI * 2 * (f * 2.1) - s * v * 3.1 + k * 2)); if (x) g.lineTo(x, y); else g.moveTo(x, y); }
        const gr = g.createLinearGradient(0, 0, W, 0), cor = (z: number) => `rgba(${base},${z})`; gr.addColorStop(0, cor(0)); gr.addColorStop(.22, cor(.75 * forte)); gr.addColorStop(.78, cor(.75 * forte)); gr.addColorStop(1, cor(0)); g.strokeStyle = gr; g.lineWidth = Math.max(1.6, H * .0085) * (1.25 - k * .15); g.lineCap = 'round'; g.stroke();
      }
      if (!calmo) raf = requestAnimationFrame(passo);
    }; raf = requestAnimationFrame(passo); return () => { cancelAnimationFrame(raf); o.disconnect(); };
  }, []);
  return <canvas ref={ref} className="ondas" aria-hidden="true" />;
}
