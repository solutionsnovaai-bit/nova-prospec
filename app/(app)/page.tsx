"use client";
import { ArrowRight, Mic, Radar, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { briefing } from "@/components/Assistant";
import Boneco from "@/components/Boneco";
import { useNova } from "@/components/contexto";
import { PainMatrix } from "@/components/PainMatrix";
import { Count, outrasDores, Pains, Score, Spinner, toast, WebLabel, WhatsAppButton } from "@/components/ui";
import { api, fmt, ondeFica, patchLeadCache, useLeads, useSettings } from "@/lib/client";
import { countryByPhone } from "@/lib/countries";
import { enviadasHoje, filaDeHoje, paraRetomar } from "@/lib/fila";
import { voa, voltou } from "@/lib/movimento";
import { guessNiche, type NicheGroup } from "@/lib/niches";
import { STATUS_LABEL, type Lead, type LeadStatus } from "@/lib/types";

const OPEN: LeadStatus[] = ["novo", "qualificado", "demo"];
const ANSWERED: LeadStatus[] = ["respondeu", "negociando", "reuniao", "fechado"];
const FUNNEL: LeadStatus[] = ["novo", "qualificado", "demo", "abordado", "respondeu", "negociando", "reuniao", "fechado"];
const GROUP_NAME: Partial<Record<NicheGroup, string>> = {
  juridico: "Advocacia", consorcio: "Consórcio", financeiro: "Crédito e seguros", consultoria: "Contábil e tributário",
  imobiliario: "Imobiliária", energia: "Energia solar", saude_premium: "Odonto e estética", educacao: "Escolas e autoescola",
  veiculos: "Seminovos", diaspora: "Brasileiros lá fora", servico: "Serviços (limpeza e casa)",
};

/** Placar: de quem já foi chamado, quantos responderam, por nicho e por país. */
function placar(list: Lead[], key: (l: Lead) => string) {
  const m = new Map<string, { sent: number; ans: number }>();
  for (const l of list) {
    const v = m.get(key(l)) ?? { sent: 0, ans: 0 };
    v.sent++;
    if (ANSWERED.includes(l.status)) v.ans++;
    m.set(key(l), v);
  }
  return [...m].map(([k, v]) => ({ k, ...v, rate: v.sent ? Math.round((v.ans / v.sent) * 100) : 0 })).sort((a, b) => b.sent - a.sent).slice(0, 5);
}

export default function Hoje() {
  const { leads, isLoading, error, reload } = useLeads();
  const { settings } = useSettings();
  const router = useRouter();
  const abre = useNova();
  const [q, setQ] = useState("");
  const [pulo, setPulo] = useState(0);
  const [placarDe, setPlacarDe] = useState<"nicho" | "pais">("nicho");
  const [loadingSample, setLoadingSample] = useState(false);

  const d = useMemo(() => {
    const all = (leads ?? []).filter((l) => l.status !== "descartado");
    const open = all.filter((l) => OPEN.includes(l.status) && !l.optOut);
    const week = Date.now() - 7 * 86400000;
    const contacted = all.filter((l) => l.contactedAt);
    const sent = all.filter((l) => l.contactedAt || ["abordado", ...ANSWERED, "perdido"].includes(l.status));
    return {
      all, fila: filaDeHoje(all), retomar: paraRetomar(all).length, hoje: enviadasHoje(all),
      hot: open.filter((l) => l.temperature === "quente").length,
      semana: contacted.filter((l) => new Date(l.contactedAt!).getTime() > week).length,
      replied: all.filter((l) => ANSWERED.includes(l.status)).length,
      meetings: all.filter((l) => l.status === "reuniao").length,
      closed: all.filter((l) => l.status === "fechado").length,
      funnel: FUNNEL.map((s) => ({ s, n: all.filter((l) => l.status === s).length })),
      sent: sent.length,
      nicho: placar(sent, (l) => GROUP_NAME[guessNiche(`${l.category ?? ""} ${l.name}`, l.niche)?.group as NicheGroup] ?? "Comércio e outros"),
      pais: placar(sent, (l) => { const c = countryByPhone(l.phoneE164); return c?.name ?? "Brasil"; }),
    };
  }, [leads]);

  const loadSample = async () => {
    setLoadingSample(true);
    try {
      await api("/api/sample", { method: "POST" });
      await reload();
      toast("14 leads de exemplo carregados. Dá para apagar em Ajustes.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", true);
    } finally {
      setLoadingSample(false);
    }
  };
  const markSent = async (l: Lead, message: string) => {
    try {
      const r = await api<{ lead: Lead }>(`/api/leads/${encodeURIComponent(l.id)}`, { method: "PATCH", json: { event: "mensagem", message } });
      await new Promise((k) => setTimeout(k, 400)); // dá tempo de o WhatsApp abrir por cima
      await voltou();
      await voa(document.querySelector(".b-vez .anel"), document.querySelector(".b-meta .roda"));
      patchLeadCache(r.lead);
    } catch {
      /* o WhatsApp abriu mesmo assim */
    }
  };
  const pergunta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return abre();
    try {
      sessionStorage.setItem("np_ask", q.trim());
    } catch {}
    router.push("/ia");
  };

  if (error) return <div className="notice neg">Não consegui carregar a base: {error.message}</div>;

  const b = briefing(leads, settings?.ownerName || "Victor");
  const vazio = !isLoading && d.all.length === 0;
  const limite = settings?.dailyLimit ?? 25;
  const vez = d.fila.length ? d.fila[pulo % d.fila.length] : null;
  const maior = Math.max(1, ...d.funnel.map((f) => Math.sqrt(f.n)));
  const n = (v: number) => (isLoading ? "–" : <Count n={v} />);
  const linhas = placarDe === "nicho" ? d.nicho : d.pais;

  return (
    <div className="bento">
      <section className="b-oi">
        <h1>{b.greet}</h1>
        <p>{isLoading ? "Abrindo a sua base." : b.text}</p>
        <form className="pede" onSubmit={pergunta}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Peça uma busca, uma lista ou uma análise" aria-label="Pedir para a Nova" />
          <button className="redondo mic" aria-label={q.trim() ? "Enviar" : "Falar com a Nova"}>{q.trim() ? <Send size={18} /> : <Mic size={19} />}</button>
        </form>
      </section>

      <section className="b-nova">
        <span className="atras" aria-hidden>NOVA</span>
        <button onClick={abre} aria-label="Conversar por voz com a Nova"><Boneco tam={600} estado="segue" sombra={0.55} /></button>
        <span className="fala-dica"><Mic size={15} />Toque para conversar</span>
      </section>

      {vazio ? (
        <section className="b-vez ouro-c">
          <small>Comece por aqui</small>
          <h2>Sua base está vazia</h2>
          <p>Escolha um nicho e um bairro no Radar. Ele traz nome, telefone, site e nota do Google, e mostra quem mais precisa de você.</p>
          <div className="b-acoes">
            <Link href="/radar" className="btn preto"><Radar size={16} /> Primeira busca</Link>
            <button className="btn claro" onClick={loadSample} disabled={loadingSample}>{loadingSample && <Spinner />} Ver com exemplos</button>
          </div>
        </section>
      ) : (
        <section className="b-vez ouro-c" key={vez?.id ?? "nada"}>
          <header>
            <small>Próximo da vez</small>
            {d.fila.length > 1 && <button className="elo" onClick={() => setPulo((v) => v + 1)}>Pular <ArrowRight size={15} /></button>}
          </header>
          {vez ? (
            <>
              <div className="vez-nome">
                <Score value={vez.score} temp={vez.temperature} big />
                <div>
                  <h2>{vez.name}</h2>
                  <p>{ondeFica(vez, vez.category)}</p>
                </div>
              </div>
              <div className="vez-dores">{vez.demoUrl ? <span className="pill">Prévia pronta</span> : null}<WebLabel l={vez} />{outrasDores(vez).length > 0 && <Pains pains={outrasDores(vez)} max={2} />}</div>
              <div className="b-acoes">
                <WhatsAppButton lead={vez} template={vez.ai?.mensagem || settings?.messageBase || ""} signature={settings?.signature} onSent={(m) => markSent(vez, m)} label={vez.demoUrl ? "Mandar prévia" : "Chamar no WhatsApp"} />
                <Link href={`/leads/${encodeURIComponent(vez.id)}`} className="btn claro">Ver ficha</Link>
              </div>
            </>
          ) : (
            <><h2>{isLoading ? "Olhando a fila" : "Fila em dia"}</h2><p>{isLoading ? "Um instante." : "Ninguém esperando a primeira mensagem. Que tal uma busca nova?"}</p><div className="b-acoes"><Link href="/radar" className="btn preto">Abrir o Radar</Link></div></>
          )}
        </section>
      )}

      <Link href="/leads" className="b-tile b-meta" style={{ "--p": Math.min(100, Math.round((d.hoje / limite) * 100)) } as React.CSSProperties}>
        <span className="roda"><b>{n(d.hoje)}</b><small>de {limite}</small></span>
        <span><b>Chamados hoje</b><small>{d.retomar ? `${d.retomar} para retomar` : "Ninguém para retomar"}</small></span>
      </Link>
      <Link href="/leads?view=lista&quentes=1" className="b-tile b-quente"><b>Quentes esperando</b><strong>{n(d.hot)}</strong></Link>

      <div className="b-trio panel">
        <Link href="/leads?view=lista&status=respondeu"><strong>{n(d.replied)}</strong><span>{d.replied === 1 ? "Respondeu" : "Responderam"}{d.sent ? <small>de {fmt.format(d.sent)} chamados</small> : null}</span></Link>
        <Link href="/leads?view=lista&status=reuniao"><strong>{n(d.meetings)}</strong><span>{d.meetings === 1 ? "Reunião marcada" : "Reuniões marcadas"}</span></Link>
        <Link href="/leads?view=lista&status=fechado"><strong>{n(d.closed)}</strong><span>{d.closed === 1 ? "Fechado" : "Fechados"}<small>{d.semana} chamados na semana</small></span></Link>
      </div>

      <section className="b-funil panel">
        <header><h2>Funil</h2><Link href="/leads?view=funil" className="elo">Abrir quadro <ArrowRight size={15} /></Link></header>
        <div className="colunas">
          {d.funnel.map(({ s, n: q }, i) => (
            <Link key={s} href={`/leads?view=lista&status=${s}`} style={{ "--h": `${Math.round((Math.sqrt(q) / maior) * 100)}%`, "--i": i } as React.CSSProperties} data-zero={q ? undefined : ""}>
              <b>{isLoading ? "–" : q}</b><i /><span>{STATUS_LABEL[s].replace(" marcada", "").replace(" pronta", "")}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="b-placar panel">
        <header>
          <h2>Quem mais responde</h2>
          <div className="troca" role="group" aria-label="Agrupar por">
            <button aria-pressed={placarDe === "nicho"} onClick={() => setPlacarDe("nicho")}>Nicho</button>
            <button aria-pressed={placarDe === "pais"} onClick={() => setPlacarDe("pais")}>País</button>
          </div>
        </header>
        {d.sent === 0 ? (
          <p className="dim">Aparece aqui assim que as primeiras mensagens saírem.</p>
        ) : (
          <ul>
            {linhas.map((r) => (
              <li key={r.k}><span>{r.k}</span><i><em style={{ width: `${Math.max(r.rate, 2)}%` }} /></i><b>{r.rate}%</b><small>{r.ans} de {r.sent}</small></li>
            ))}
          </ul>
        )}
      </section>

      {d.all.length > 0 && (
        <section className="b-mapa panel">
          <header><h2>Onde está a dor</h2><span className="dim">Toque num quadro para ver os negócios</span></header>
          <div className="mapa-wrap"><PainMatrix leads={d.all} /></div>
        </section>
      )}
    </div>
  );
}
