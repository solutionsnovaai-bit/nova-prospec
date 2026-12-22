"use client";
import { useLayoutEffect, useRef, type RefObject } from "react";
import { flushSync } from "react-dom";

/** Quem pede menos movimento no aparelho recebe a tela pronta, sem animação. */
export const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Resolve quando a aba está à vista: ele volta do WhatsApp e só então vê o resultado acontecer. */
export const voltou = () =>
  new Promise<void>((ok) => {
    const olha = () => {
      if (document.hidden || !document.hasFocus()) return;
      removeEventListener("focus", olha);
      document.removeEventListener("visibilitychange", olha);
      ok();
    };
    addEventListener("focus", olha);
    document.addEventListener("visibilitychange", olha);
    olha();
  });

/** Uma cópia do anel da nota voa até o contador do dia. */
export async function voa(de: HTMLElement | null, para: HTMLElement | null) {
  if (!de || !para || calmo()) return;
  const a = de.getBoundingClientRect();
  const b = para.getBoundingClientRect();
  const c = de.cloneNode(true) as HTMLElement;
  Object.assign(c.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, margin: "0", zIndex: "70", pointerEvents: "none" });
  document.body.append(c);
  const x = b.left + b.width / 2 - a.left - a.width / 2;
  const y = b.top + b.height / 2 - a.top - a.height / 2;
  await c
    .animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${x}px,${y}px) scale(.3)`, opacity: 0 }], { duration: 460, easing: "cubic-bezier(.5,0,.15,1)" })
    .finished.catch(() => undefined);
  c.remove();
}

/** Cartões novos entram; os que mudam de lugar deslizam. Cada cartão precisa de data-id. */
export function useDesliza(ref: RefObject<HTMLElement | null>, itens: unknown) {
  const antes = useRef(new Map<string, [number, number]>());
  useLayoutEffect(() => {
    const agora = new Map<string, [number, number]>();
    const quieto = calmo();
    ref.current?.querySelectorAll<HTMLElement>("[data-id]").forEach((el, i) => {
      const id = el.dataset.id!;
      const p: [number, number] = [el.offsetLeft, el.offsetTop];
      const a = antes.current.get(id);
      agora.set(id, p);
      if (quieto) return;
      if (!a) el.animate([{ opacity: 0, transform: "translateY(14px)" }, {}], { duration: 260, delay: Math.min(i, 8) * 30, easing: "cubic-bezier(.23,1,.32,1)", fill: "backwards" });
      else if (a[0] !== p[0] || a[1] !== p[1]) el.animate([{ transform: `translate(${a[0] - p[0]}px,${a[1] - p[1]}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.9,.25,1)" });
    });
    antes.current = agora;
  }, [itens, ref]);
}

/** Troca de estado em que a pelúcia vai de um lugar ao outro. */
export const passa = (muda: () => void) => {
  const doc = document as Document & { startViewTransition?: (f: () => void) => unknown };
  if (calmo() || !doc.startViewTransition || document.hidden) return muda();
  const raiz = document.documentElement.dataset;
  doc.startViewTransition(() => {
    raiz.passa = ""; // quem nasce agora já entra pela passagem, sem animação própria por cima
    flushSync(muda);
    delete raiz.passa;
  });
};
