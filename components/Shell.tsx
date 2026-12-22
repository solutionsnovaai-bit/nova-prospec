"use client";
import { Bot, Moon, Radar, Search, Settings, Sun, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ondeFica, useLeads } from "@/lib/client";
import { passa } from "@/lib/movimento";
import Boneco from "./Boneco";
import { NovaCtx } from "./contexto";
import { Conversa } from "./Conversa";
import { Galaxia } from "./Galaxia";
import { Marca } from "./Marca";
import Pilula from "./Pilula";
import { Score, Toaster } from "./ui";

const ESQ = [
  { href: "/radar", label: "Radar", icon: Radar },
  { href: "/leads", label: "Leads", icon: Users },
];
const DIR = [
  { href: "/ia", label: "Nova", icon: Bot },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];
const TELAS = [
  { nome: "Hoje", href: "/" }, { nome: "Radar no Brasil", href: "/radar" }, { nome: "Radar no mundo", href: "/radar?mundo=1" },
  { nome: "Abordar no WhatsApp", href: "/leads" }, { nome: "Lista de leads", href: "/leads?view=lista" }, { nome: "Funil", href: "/leads?view=funil" },
  { nome: "Conversar com a Nova", href: "/ia" }, { nome: "Ajustes e chaves", href: "/ajustes" },
];
/* A tela nova chega do lado para onde ele foi no menu. */
const ORDEM = ["/radar", "/leads", "/", "/ia", "/ajustes"];
const lugar = (p: string) => ORDEM.findIndex((h) => (h === "/" ? p === "/" : p.startsWith(h)));
const limpa = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** A abertura: a marca acende uma vez, voa para o menu e o painel já está montado atrás. */
function Capa() {
  const ref = useRef<HTMLDivElement>(null);
  const [fora, setFora] = useState(false);
  useEffect(() => {
    let vale = true;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      const falta = 1250 - performance.now();
      await Promise.race([document.fonts.ready, new Promise((k) => setTimeout(k, 1500))]);
      if (!calmo && falta > 0) await new Promise((k) => setTimeout(k, falta));
      if (!vale) return;
      document.documentElement.dataset.aberto = "";
      const logo = ref.current?.querySelector<HTMLElement>(".capa-logo");
      const alvo = document.querySelector(".nave");
      if (calmo || !logo || !alvo) return setFora(true);
      const a = logo.getBoundingClientRect();
      const b = alvo.getBoundingClientRect();
      const voo = logo.animate([{ transform: "none" }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${(b.width / a.width) * 1.02})` }], { duration: 780, easing: "cubic-bezier(.62,.02,.12,1)", fill: "forwards" });
      ref.current?.querySelector(".capa-pano")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 90, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
      await voo.finished.catch(() => undefined);
      setFora(true);
    })();
    return () => {
      vale = false;
    };
  }, []);
  if (fora) return null;
  return (
    <div className="capa" ref={ref} aria-hidden>
      <i className="capa-pano" />
      <span className="capa-logo">
        <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" pathLength={1} /></svg>
        <Marca />
      </span>
    </div>
  );
}

/** Busca que acha qualquer negócio da base ou tela, de qualquer lugar (Ctrl K). */
function Busca({ fecha }: { fecha: () => void }) {
  const { leads } = useLeads();
  const router = useRouter();
  const d = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!d.current?.open) d.current?.showModal();
  }, []);
  const itens = useMemo(() => {
    const x = limpa(q.trim());
    const telas = TELAS.filter((t) => !x || limpa(t.nome).includes(x)).map((t) => ({ href: t.href, nome: t.nome, sub: "Tela", lead: null }));
    if (!x) return telas;
    const achados = (leads ?? []).filter((l) => l.status !== "descartado" && limpa(`${l.name} ${l.category ?? ""} ${l.district ?? ""} ${l.city ?? ""} ${l.phone ?? ""} ${l.instagram?.handle ?? ""}`).includes(x)).slice(0, 8);
    return [...achados.map((l) => ({ href: `/leads/${encodeURIComponent(l.id)}`, nome: l.name, sub: ondeFica(l, l.category), lead: l })), ...telas.slice(0, 4)];
  }, [q, leads]);
  const vai = (href: string) => {
    router.push(href);
    fecha();
  };
  return (
    <dialog ref={d} className="busca" onCancel={(e) => { e.preventDefault(); fecha(); }} onClick={(e) => e.target === d.current && fecha()} aria-label="Buscar">
      <label>
        <Search size={20} />
        <input
          autoFocus value={q} placeholder="Nome, bairro, telefone ou tela" aria-label="Buscar"
          onChange={(e) => { setQ(e.target.value); setN(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setN((v) => Math.min(itens.length - 1, v + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setN((v) => Math.max(0, v - 1)); }
            if (e.key === "Enter" && itens[n]) vai(itens[n].href);
          }}
        />
      </label>
      <ul>
        {itens.map((i, k) => (
          <li key={i.href}>
            <button aria-current={k === n || undefined} onPointerMove={() => setN(k)} onClick={() => vai(i.href)}>
              <span><b>{i.nome}</b><small>{i.sub}</small></span>
              {i.lead && <Score value={i.lead.score} temp={i.lead.temperature} />}
            </button>
          </li>
        ))}
        {!itens.length && <li className="vazio">Nada com esse nome na base.</li>}
      </ul>
    </dialog>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [fala, setFala] = useState(false);
  const [acha, setAcha] = useState(false);
  const [dia, setDia] = useState(false);
  const abre = useCallback(() => passa(() => setFala(true)), []);
  const [veio, setVeio] = useState({ path, lado: 0 });
  if (veio.path !== path) setVeio({ path, lado: Math.sign(lugar(path) - lugar(veio.path)) });
  const ativo = (href: string) => path === href || path.startsWith(href + "/");
  useEffect(() => {
    setDia(document.documentElement.dataset.tema === "dia");
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAcha(true);
      }
    };
    window.addEventListener("keydown", k);
    /* A entrada em cascata do Hoje acontece só na primeira vez. */
    const visto = setTimeout(() => (document.documentElement.dataset.visto = ""), 3200);
    return () => {
      window.removeEventListener("keydown", k);
      clearTimeout(visto);
    };
  }, []);
  const tema = () => {
    const v = !dia;
    const troca = () => {
      setDia(v);
      if (v) document.documentElement.dataset.tema = "dia";
      else delete document.documentElement.dataset.tema;
    };
    const doc = document as Document & { startViewTransition?: (f: () => void) => unknown };
    if (doc.startViewTransition) doc.startViewTransition(troca);
    else troca();
    try {
      localStorage.setItem("np_tema", v ? "dia" : "noite");
    } catch {}
  };
  const item = (n: (typeof ESQ)[number]) => (
    <Link key={n.href} href={n.href} aria-current={ativo(n.href) ? "page" : undefined}>
      <n.icon size={18} strokeWidth={1.9} />
      <span>{n.label}</span>
    </Link>
  );
  return (
    <NovaCtx.Provider value={abre}>
      <Galaxia dia={dia} quieta={path.startsWith("/leads") || path.startsWith("/radar")} />
      <header className="nav">
        <div className="canto">
          <button className="acha" onClick={() => setAcha(true)} aria-label="Buscar um lead ou uma tela"><Search size={18} /><span>Buscar lead</span></button>
        </div>
        <nav aria-label="Navegação">
          <Pilula alvo="[aria-current=page]:not(.nave)" />
          <div>{ESQ.map(item)}</div>
          <Link href="/" className="nave" aria-label="Hoje" aria-current={path === "/" ? "page" : undefined}>
            <Marca />
          </Link>
          <div>{DIR.map(item)}</div>
        </nav>
        <div className="canto dir">
          <button className="redondo tema" onClick={tema} aria-label={dia ? "Modo escuro" : "Modo claro"}>{dia ? <Moon size={19} /> : <Sun size={19} />}</button>
          <button className="ela" onClick={abre} data-vivo aria-label="Conversar por voz com a Nova"><Boneco tam={78} vivo sombra={0} cheio={0.86} /></button>
        </div>
      </header>
      <main className="page" key={path} style={{ "--lado": veio.lado } as CSSProperties} data-tela={path === "/" ? "hoje" : path.split("/")[1]}>{children}</main>
      {fala && <Conversa fecha={() => passa(() => setFala(false))} />}
      {acha && <Busca fecha={() => setAcha(false)} />}
      <Toaster />
      <Capa />
    </NovaCtx.Provider>
  );
}
