'use client';
import { useLayoutEffect, useRef } from 'react';
/* A pílula que escorrega com elástico até o botão ativo. Fica dentro do grupo e mede o botão de verdade: a palavra sempre cabe. */
export default function Pilula({ alvo = '[aria-pressed=true]' }: { alvo?: string }) {
  const r = useRef<HTMLElement>(null), ja = useRef(false);
  const mede = () => { const p = r.current, g = p?.parentElement; if (!p || !g) return; const b = g.querySelector<HTMLElement>(alvo); if (!b) { p.style.opacity = '0'; ja.current = false; return; } let x = b.offsetLeft, y = b.offsetTop, o = b.offsetParent as HTMLElement | null; while (o && o !== g) { x += o.offsetLeft; y += o.offsetTop; o = o.offsetParent as HTMLElement | null; } if (!ja.current) { p.style.transition = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => { if (r.current) r.current.style.transition = ''; })); } ja.current = true; p.style.opacity = '1'; p.style.translate = `${x}px ${y}px`; p.style.width = b.offsetWidth + 'px'; p.style.height = b.offsetHeight + 'px'; };
  useLayoutEffect(mede); useLayoutEffect(() => { const g = r.current!.parentElement!, o = new ResizeObserver(mede); o.observe(g); document.fonts?.ready.then(mede); return () => o.disconnect(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <i ref={r} className="pilula" aria-hidden="true" />;
}
