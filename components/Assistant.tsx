"use client";
import { Copy, Mic, Send, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, useLeads, useSettings } from "@/lib/client";
import { timbre } from "@/lib/timbres";
import { ehFish } from "@/lib/vozes";
import { speakNatural, stopSpeaking, unlockAudio, type VoiceSource } from "@/lib/voice";
import type { Lead } from "@/lib/types";
import Boneco from "./Boneco";
import { useNova } from "./contexto";
import { toast } from "./ui";

export type Msg = { role: "user" | "assistant"; content: string; steps?: { tool: string; ok: boolean }[]; leadIds?: string[] };

const TOOL: Record<string, string> = {
  pesquisar_web: "pesquisou na web",
  buscar_empresas: "buscou empresas",
  listar_leads: "consultou a base",
  resumo_base: "resumiu a base",
  analisar_lead: "analisou lead",
  procurar_instagram: "procurou Instagram",
  atualizar_lead: "atualizou lead",
};

const DAY = 86400000;

/** Briefing do dia, calculado da base (sem gastar IA). */
export function briefing(leads: Lead[] | undefined, name: string) {
  const h = new Date().getHours();
  const part = h < 5 ? "boa noite" : h < 12 ? "bom dia" : h < 18 ? "boa tarde" : "boa noite";
  const opens = [`${part[0].toUpperCase()}${part.slice(1)}, ${name}.`, `Opa, ${part}, ${name}.`, `${name}, ${part}.`, `E aí, ${name}, ${part}.`];
  const greet = opens[new Date().getDate() % opens.length];
  const all = (leads ?? []).filter((l) => l.status !== "descartado" && !l.optOut);
  if (!all.length) return { greet, text: "A base está vazia. Me diga um nicho e um bairro que eu faço a primeira varredura.", empty: true };
  const open = all.filter((l) => ["novo", "qualificado", "demo"].includes(l.status));
  const hot = open.filter((l) => l.temperature === "quente").length;
  const demo = open.filter((l) => l.demoUrl).length;
  const wait = all.filter((l) => l.status === "abordado" && l.contactedAt && Date.now() - new Date(l.contactedAt).getTime() > 2 * DAY).length;
  const talking = all.filter((l) => ["respondeu", "negociando"].includes(l.status)).length;
  const meet = all.filter((l) => l.status === "reuniao").length;
  const parts = [
    hot ? `${hot} ${hot === 1 ? "lead quente espera" : "leads quentes esperam"} a primeira mensagem` : "nenhum lead quente em aberto",
    demo ? `${demo} já ${demo === 1 ? "tem" : "têm"} prévia pronta` : "",
    wait ? `${wait} sem resposta há mais de dois dias` : "",
    talking ? `${talking} em conversa` : "",
    meet ? `${meet} ${meet === 1 ? "reunião marcada" : "reuniões marcadas"}` : "",
  ].filter(Boolean);
  const next = talking ? "Prioridade: responder quem já está em conversa." : demo ? "Prioridade: mandar as prévias prontas." : hot ? "Prioridade: montar a prévia do lead de maior score." : "Prioridade: uma nova varredura no Radar.";
  return { greet, text: `${parts.join("; ")}. ${next}`.replace(/^./, (c) => c.toUpperCase()), empty: false };
}

const CHAVE = "np_chat";
/** A conversa vale para a sessão do navegador e é a mesma por voz e por escrito. */
export function leConversa(): Msg[] {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? "[]");
  } catch {
    return [];
  }
}
export function guardaConversa(l: Msg[]) {
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(l.slice(-30)));
  } catch {}
  window.dispatchEvent(new Event("np-chat"));
}

export function useCopilot() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const { reload } = useLeads();
  useEffect(() => {
    const le = () => setMsgs(leConversa());
    le();
    window.addEventListener("np-chat", le);
    return () => window.removeEventListener("np-chat", le);
  }, []);

  const send = useCallback(
    async (text: string): Promise<string | null> => {
      const content = text.trim();
      if (!content || busy) return null;
      const next: Msg[] = [...leConversa(), { role: "user", content }];
      guardaConversa(next);
      setBusy(true);
      try {
        const r = await api<{ reply: string; steps: { tool: string; ok: boolean }[]; leadIds: string[] }>("/api/ai/chat", {
          method: "POST",
          json: { messages: next.map(({ role, content }) => ({ role, content })) },
        });
        guardaConversa([...next, { role: "assistant", content: r.reply, steps: r.steps, leadIds: r.leadIds }]);
        if (r.steps.length) reload();
        return r.reply;
      } catch (e) {
        guardaConversa([...next, { role: "assistant", content: `Não consegui: ${e instanceof Error ? e.message : "erro"}` }]);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [busy, reload],
  );
  return { msgs, busy, send, clear: () => guardaConversa([]) };
}

export function MsgExtras({ m, leads }: { m: Msg; leads?: Lead[] }) {
  const name = (id: string) => leads?.find((l) => l.id === id)?.name;
  return (
    <>
      {m.steps?.length ? (
        <div className="steps">
          {m.steps.map((s, j) => (
            <span key={j} className={`pill ${s.ok ? "" : "neg"}`}>{TOOL[s.tool] ?? s.tool}</span>
          ))}
        </div>
      ) : null}
      {m.leadIds?.some(name) ? (
        <div className="steps">
          {m.leadIds.filter(name).slice(0, 8).map((id) => (
            <Link key={id} href={`/leads/${encodeURIComponent(id)}`} className="pill line">{name(id)}</Link>
          ))}
        </div>
      ) : null}
    </>
  );
}

const IDEAS = ["Quem eu abordo hoje?", "Varre clínicas de estética no Tatuapé", "Onde está a maior dor da base?", "O que está esquentando no funil?"];

/** A conversa escrita com a Nova. Por voz, ela abre a mesma conversa ao vivo. */
export function Assistant() {
  const { leads } = useLeads();
  const { settings } = useSettings();
  const { msgs, busy, send, clear } = useCopilot();
  const abre = useNova();
  const [text, setText] = useState("");
  const [lendo, setLendo] = useState(-1);
  const end = useRef<HTMLDivElement>(null);
  const b = briefing(leads, settings?.ownerName || "Victor");

  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    if (msgs.length) end.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy]);
  /* A pergunta feita na tela inicial chega aqui e já sai respondida. */
  const veio = useRef(false);
  useEffect(() => {
    if (veio.current) return;
    veio.current = true;
    try {
      const q = sessionStorage.getItem("np_ask");
      sessionStorage.removeItem("np_ask");
      if (q) void send(q);
    } catch {}
  }, [send]);

  const ask = (t: string) => {
    if (!t.trim() || busy) return;
    setText("");
    void send(t);
  };
  const ouvir = (i: number, t: string) => {
    if (lendo === i) {
      stopSpeaking();
      setLendo(-1);
      return;
    }
    const escolhida = timbre(settings?.voice.timbre);
    const vozFish = ehFish(escolhida) ? escolhida.slice(5) : "";
    let fonte: VoiceSource = "fish";
    try {
      const v = localStorage.getItem("np_voice_source");
      if (!vozFish && (v === "elevenlabs" || v === "browser")) fonte = v;
    } catch {}
    unlockAudio();
    setLendo(i);
    void speakNatural(t, !!(settings?.keys.fish?.set || settings?.keys.elevenlabs?.set), { onEnd: () => setLendo(-1), onError: (m) => toast(m, true) }, fonte, vozFish);
  };

  return (
    <section className="mesa">
      <aside className="mesa-lado">
        <span className="atras" aria-hidden>NOVA</span>
        <button className="mesa-boneco" onClick={() => abre()} aria-label="Conversar por voz com a Nova">
          <Boneco tam={460} estado={busy ? "pensando" : lendo >= 0 ? "falando" : "segue"} sombra={0.5} />
        </button>
        <div className="mesa-pe">
          <button className="btn gold" onClick={() => abre()}><Mic size={16} /> Conversar por voz</button>
          {msgs.length > 0 && <button className="btn ghost" onClick={() => { stopSpeaking(); clear(); }}>Nova conversa</button>}
        </div>
      </aside>
      <div className="mesa-papo panel">
        <div className="rolo">
          {msgs.length === 0 && (
            <div className="chega">
              <h1>{b.greet}</h1>
              <p>{b.text}</p>
              <div className="ideias">
                {IDEAS.map((i) => <button key={i} onClick={() => ask(i)} disabled={busy}>{i}</button>)}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`msg ${m.role === "user" ? "me" : "ai"}`}>
              <p>{m.content}</p>
              <MsgExtras m={m} leads={leads} />
              {m.role === "assistant" && (
                <span className="gestos">
                  <button onClick={() => ouvir(i, m.content)}>{lendo === i ? <VolumeX size={14} /> : <Volume2 size={14} />}{lendo === i ? "Parar" : "Ouvir"}</button>
                  <button onClick={() => navigator.clipboard.writeText(m.content).then(() => toast("Copiado"))}><Copy size={14} />Copiar</button>
                </span>
              )}
            </div>
          ))}
          {busy && <div className="msg ai"><span className="pontos" aria-label="Pensando"><i /><i /><i /></span></div>}
          <div ref={end} />
        </div>
        <form className="escreve" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
          <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(text); } }} placeholder="Peça uma busca, uma lista ou uma análise" aria-label="Escrever para a Nova" />
          <button type="button" className="redondo mic" onClick={() => abre()} aria-label="Falar"><Mic size={18} /></button>
          <button className="redondo cheio" disabled={busy || !text.trim()} aria-label="Enviar"><Send size={17} /></button>
        </form>
      </div>
    </section>
  );
}
