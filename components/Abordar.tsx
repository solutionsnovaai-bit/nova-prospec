"use client";
import { ArrowRight, Check, Copy } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api, fillMessage, ondeFica, patchLeadCache, relTime, useSettings } from "@/lib/client";
import { countryByPhone } from "@/lib/countries";
import { enviadas, enviadasHoje, esfriaram, filaDeHoje, mensagemRetomada, paraRetomar, ultimaEnviada } from "@/lib/fila";
import { voa, voltou } from "@/lib/movimento";
import { contactWindow } from "@/lib/niches";
import type { Lead } from "@/lib/types";
import Boneco from "./Boneco";
import { Count, outrasDores, Pains, Score, toast, WebLabel, WhatsAppButton } from "./ui";

type Aba = "fila" | "retomar" | "frios";

/** Um por vez: o negócio em foco de um lado, a mensagem pronta para editar, e a fila do outro. */
export function Abordar({ leads, origem }: { leads: Lead[]; origem: "" | "br" | "intl" }) {
  const { settings } = useSettings();
  const limite = settings?.dailyLimit ?? 25;
  const [aba, setAba] = useState<Aba>("fila");
  const [foco, setFoco] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [feito, setFeito] = useState<string | null>(null);

  const d = useMemo(() => {
    const l = leads.filter((x) => !origem || (origem === "intl") === !!countryByPhone(x.phoneE164));
    return { fila: filaDeHoje(l), retomar: paraRetomar(l), frios: esfriaram(l), hoje: enviadasHoje(leads) };
  }, [leads, origem]);
  const lista = d[aba];
  const l = lista.find((x) => x.id === foco) ?? lista[0] ?? null;
  const pos = l ? lista.indexOf(l) : 0;

  useEffect(() => {
    if (l && settings) setMsg(fillMessage(aba === "retomar" ? mensagemRetomada(l) : l.ai?.mensagem || settings.messageBase, l, settings.signature));
  }, [l?.id, l?.ai?.at, l?.demoUrl, aba, settings?.messageBase]); // eslint-disable-line react-hooks/exhaustive-deps

  const pula = () => setFoco(lista[(pos + 1) % Math.max(1, lista.length)]?.id ?? null);
  const sent = async (x: Lead, message: string) => {
    const depois = lista[(pos + 1) % Math.max(1, lista.length)]?.id ?? null;
    try {
      const r = await api<{ lead: Lead }>(`/api/leads/${encodeURIComponent(x.id)}`, { method: "PATCH", json: { event: "mensagem", message } });
      await new Promise((k) => setTimeout(k, 400)); // dá tempo de o WhatsApp abrir por cima
      await voltou();
      setFeito(x.name);
      await voa(document.querySelector(".foco .anel"), document.querySelector(".limite b"));
      setFoco(depois);
      patchLeadCache(r.lead);
    } catch {
      toast("O WhatsApp abriu, mas não consegui marcar como abordado.", true);
    }
    setTimeout(() => setFeito(null), 3500);
  };
  const perdido = async (x: Lead) => {
    try {
      const r = await api<{ lead: Lead }>(`/api/leads/${encodeURIComponent(x.id)}`, { method: "PATCH", json: { status: "perdido" } });
      patchLeadCache(r.lead);
      toast(`${x.name}: marcado como perdido`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", true);
    }
  };

  const falta = Math.max(0, limite - d.hoje);
  const janela = l ? contactWindow(`${l.category ?? ""} ${l.name}`, l.niche) : null;
  return (
    <div className="abordar">
      <section className="foco panel" key={l?.id ?? "nada"}>
        {l ? (
          <>
            <header>
              <Score value={l.score} temp={l.temperature} big />
              <div>
                <h2>{l.name}</h2>
                <p>{ondeFica(l, l.category)}</p>
              </div>
              {lista.length > 1 && <button className="btn ghost" onClick={pula}>Pular <ArrowRight size={15} /></button>}
            </header>
            <div className="foco-dados">
              {l.demoUrl && <span className="pill accent">Prévia pronta</span>}
              {janela?.now ? <span className="pill pos">Bom horário agora</span> : janela ? <span className="pill">Melhor horário: {janela.label}</span> : null}
              <WebLabel l={l} />
              {outrasDores(l).length > 0 && <Pains pains={outrasDores(l)} max={3} />}
            </div>
            {aba === "frios" ? (
              <p className="dim">Três mensagens sem resposta. A última saiu {relTime(new Date(ultimaEnviada(l)).toISOString())}.</p>
            ) : (
              <label className="recado">
                <span>{aba === "retomar" ? `${enviadas(l) <= 1 ? "Segunda mensagem" : "Última tentativa"}, a anterior saiu ${relTime(new Date(ultimaEnviada(l)).toISOString())}` : "Mensagem pronta, edite se quiser"}</span>
                <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={7} />
              </label>
            )}
            <footer>
              {aba === "frios" ? (
                <button className="btn gold" onClick={() => perdido(l)}>Marcar perdido</button>
              ) : (
                <>
                  <WhatsAppButton lead={l} template={msg} onSent={(m) => sent(l, m)} label="Abrir no WhatsApp" />
                  <button className="btn" onClick={() => navigator.clipboard.writeText(msg).then(() => toast("Mensagem copiada"))}><Copy size={15} /> Copiar</button>
                </>
              )}
              <Link href={`/leads/${encodeURIComponent(l.id)}`} className="btn ghost">Ver ficha</Link>
            </footer>
          </>
        ) : (
          <div className="nada">
            <Boneco tam={220} estado="jeito" vivo sombra={0.45} />
            <h2>{aba === "fila" ? "Fila em dia" : aba === "retomar" ? "Ninguém para retomar" : "Ninguém esfriou"}</h2>
            <p>{aba === "fila" ? "Salve negócios com telefone no Radar e eles entram aqui, do melhor para o menor." : "Quando alguém ficar sem responder, ele aparece aqui na hora certa."}</p>
            {aba === "fila" && <Link href="/radar" className="btn gold">Abrir o Radar</Link>}
          </div>
        )}
        {feito && <p className="feito" role="status"><Check size={16} /> {feito} marcado como abordado</p>}
      </section>

      <aside className="fila panel">
        <div className="limite" style={{ "--p": `${Math.min(100, (d.hoje / limite) * 100)}%` } as React.CSSProperties}>
          <span><b><Count n={d.hoje} /></b> de {limite} hoje</span><i />
          {falta === 0 && <small>Limite do dia atingido. Passar disso aumenta o risco de bloqueio do número.</small>}
        </div>
        <div className="troca" role="group" aria-label="Lista">
          <button aria-pressed={aba === "fila"} onClick={() => { setAba("fila"); setFoco(null); }}>Fila <small>{d.fila.length}</small></button>
          <button aria-pressed={aba === "retomar"} onClick={() => { setAba("retomar"); setFoco(null); }}>Retomar <small>{d.retomar.length}</small></button>
          <button aria-pressed={aba === "frios"} onClick={() => { setAba("frios"); setFoco(null); }}>Frios <small>{d.frios.length}</small></button>
        </div>
        <div className="fila-lista">
          {lista.slice(0, 60).map((x) => (
            <button key={x.id} aria-pressed={x.id === l?.id} onClick={() => setFoco(x.id)}>
              <Score value={x.score} temp={x.temperature} />
              <span><b>{x.name}</b><small>{ondeFica(x, x.category)}</small></span>
              {x.demoUrl && <i className="ponto" title="Prévia pronta" />}
            </button>
          ))}
          {!lista.length && <p className="dim">Nada por aqui.</p>}
        </div>
      </aside>
    </div>
  );
}
