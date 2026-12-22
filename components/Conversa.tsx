"use client";
import { Mic, Pause, Send, Volume2, VolumeX, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { aoVivo, type Vivo } from "@/lib/aovivo";
import { api, useLeads, useSettings } from "@/lib/client";
import { poeNivel } from "@/lib/nivel";
import { filaDeHoje } from "@/lib/fila";
import { TIMBRE_PADRAO, timbre } from "@/lib/timbres";
import { ehFish } from "@/lib/vozes";
import { speakNatural, stopSpeaking, unlockAudio, useVoice, type VoiceSource } from "@/lib/voice";
import type { Lead } from "@/lib/types";
import { briefing, guardaConversa, leConversa, type Msg } from "./Assistant";
import Boneco from "./Boneco";
import Ondas from "./Ondas";

type E = "chega" | "livre" | "ouvindo" | "pensando" | "falando";
const DIZ: Record<E, string> = { chega: "Chegando…", livre: "Toque em mim para falar", ouvindo: "Pode falar, estou ouvindo", pensando: "Pensando…", falando: "Pode me interromper" };
const IDEIAS = ["Quem eu abordo agora?", "Onde está a maior dor da base?", "Abre o funil"];
const TELA: Record<string, string> = { hoje: "/", inicio: "/", radar: "/radar", mundo: "/radar?mundo=1", abordar: "/leads", leads: "/leads?view=lista", lista: "/leads?view=lista", funil: "/leads?view=funil", conversa: "/ia", ajustes: "/ajustes" };
const limpa = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function sistema(nome: string, leads: Lead[] | undefined) {
  const b = briefing(leads, nome);
  const fila = filaDeHoje(leads ?? []).slice(0, 5).map((l) => `${l.name} (${[l.category, l.district ?? l.city].filter(Boolean).join(", ")}; oportunidade ${l.score}${l.demoUrl ? "; prévia pronta" : ""})`);
  const agora = new Date().toLocaleString("pt-BR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return `Você é a Nova, a assistente de voz do painel de prospecção do ${nome}. Agora é ${agora}. Vocês conversam por voz, em português do Brasil.

COMO VOCÊ FALA
- Como uma pessoa de verdade, calma, esperta e próxima: frases curtas, tom leve, humor discreto. Nada de lista, símbolo ou fala de atendente. Não use gíria pesada.
- De uma a três frases por vez, e devolva a vez. Recomende um próximo passo quando fizer sentido.
- Não leia telefone, endereço nem link em voz alta: diga que está na tela.

O QUE VOCÊ PODE FAZER
- Dado real (leads, números, empresas, buscas, notícias, preços, análise ou atualização de lead): chame perguntar_ao_cerebro com o pedido completo. Antes, diga só uma frase curta, como "já olho isso". Quando a resposta voltar, conte o que importa com as suas palavras, sem mudar nomes nem números.
- Mostrar uma tela: abrir_tela. Abrir a ficha de um negócio da base: abrir_lead.
- Buscar empresas gasta a cota grátis dele: se ele não pediu busca, pergunte antes.
- Você não manda mensagem para ninguém. Quem envia é ele, pelo botão do WhatsApp.
- Nunca invente empresa, número ou resultado. Se não souber, diga e ofereça olhar.

COMO ESTÁ O DIA
${b.text}
Primeiros da fila: ${fila.length ? fila.join("; ") : "ninguém na fila"}.`;
}

/** A conversa por voz: ela ouve, consulta o cérebro do painel e responde na hora. Se a voz ao vivo faltar, conversa em turnos. */
export function Conversa({ fecha: sai }: { fecha: () => void }) {
  const router = useRouter();
  const { leads, reload } = useLeads();
  const { settings } = useSettings();
  const nome = settings?.ownerName || "Victor";
  const [passou] = useState(() => document.documentElement.dataset.passa !== undefined);
  const d = useRef<HTMLDialogElement>(null);
  const fim = useRef<HTMLDivElement>(null);
  const linha = useRef<Vivo | null>(null);
  const aberta = useRef(true);
  const [ms, setMs] = useState<Msg[]>([]);
  const [est, setEst] = useState<E>("chega");
  const [aviso, setAviso] = useState("");
  const [t, setT] = useState("");
  const [direto, setDireto] = useState(false);
  const [pausa, setPausa] = useState(false);
  const [mudo, setMudo] = useState(false);
  const tudo = useRef<Msg[]>([]);
  tudo.current = ms;
  const base = useRef<Lead[] | undefined>(leads);
  base.current = leads;

  const fecha = useCallback(() => {
    if (tudo.current.length) guardaConversa([...leConversa(), ...tudo.current]);
    sai();
  }, [sai]);

  const junta = (role: Msg["role"], x: string) =>
    setMs((l) => {
      const u = l[l.length - 1];
      return u?.role === role ? [...l.slice(0, -1), { ...u, content: u.content + x }] : [...l, { role, content: x.trimStart() }];
    });

  /* O cérebro é o mesmo da conversa escrita: mesma rota, mesmas ferramentas. */
  const cerebro = useCallback(async (pedido: string) => {
    const antes = [...leConversa(), ...tudo.current].map(({ role, content }) => ({ role, content })).slice(-8);
    const r = await api<{ reply: string; steps: { tool: string; ok: boolean }[]; leadIds: string[] }>("/api/ai/chat", { method: "POST", json: { messages: [...antes, { role: "user", content: pedido }] } });
    if (r.steps.length) reload();
    return r;
  }, [reload]);

  const abreLead = useCallback((alvo: string) => {
    const x = limpa(alvo);
    const l = (base.current ?? []).find((v) => limpa(v.name) === x) ?? (base.current ?? []).find((v) => limpa(v.name).includes(x) || (x.length > 5 && x.includes(limpa(v.name))));
    if (!l) return "não achei esse negócio na base";
    router.push(`/leads/${encodeURIComponent(l.id)}`);
    return `ficha de ${l.name} aberta na tela`;
  }, [router]);

  const pede = useRef<(q: string, alvo: string) => string | Promise<string>>(() => "");
  pede.current = async (q, alvo) => {
    if (q === "abrir_tela") {
      const r = TELA[limpa(alvo)];
      if (!r) return "essa tela não existe";
      router.push(r);
      return "tela aberta";
    }
    if (q === "abrir_lead") return abreLead(alvo);
    const r = await cerebro(alvo);
    return r.reply;
  };

  const pronto = !!settings && leads !== undefined;
  useEffect(() => {
    aberta.current = true;
    if (!d.current?.open) d.current?.showModal();
    return () => {
      aberta.current = false;
      stopSpeaking();
      poeNivel(0);
    };
  }, []);
  useEffect(() => {
    if (!pronto || mudo) return;
    let meu = true;
    const espera = setTimeout(() => meu && setEst((e) => (e === "chega" ? "livre" : e)), 9500);
    const segue = leConversa().length > 0;
    const voz = timbre(settings?.voice.timbre);
    const fish = ehFish(voz) ? voz.slice(5) : "";
    /* Voz do Fish: cada frase vai ao servidor e volta em áudio. Se falhar, a conversa segue na voz do Google. */
    const falaFish = async (text: string) => {
      const r = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, voiceSource: "fish", voz: fish }) }).catch(() => null);
      if (r?.ok) return r.arrayBuffer();
      const e = await r?.json().catch(() => null);
      if (meu) setAviso(`${e?.error ?? "O Fish não respondeu."} Sigo com a voz do Google.`);
      return null;
    };
    aoVivo(sistema(nome, base.current), fish ? TIMBRE_PADRAO : voz, segue ? `(${nome} voltou a conversar com você. Cumprimente em uma frase curta e pergunte o que ele precisa.)` : `(${nome} acabou de abrir a conversa. Cumprimente pelo nome em uma frase curta e animada e pergunte o que ele precisa.)`, {
      momento: (m) => meu && setEst(m),
      eu: (x) => meu && junta("user", x),
      ela: (x) => meu && junta("assistant", x),
      virou: () => undefined,
      pede: (q, alvo) => pede.current(q, alvo),
      caiu: () => {
        if (!meu) return;
        linha.current = null;
        if (aberta.current) {
          setDireto(false);
          setEst("livre");
        }
      },
    }, fish ? falaFish : undefined)
      .then((v) => {
        clearTimeout(espera);
        if (!meu) return v.fecha();
        linha.current = v;
        setDireto(true);
        if (!v.ouve) setAviso("Libere o microfone do navegador para falar comigo, ou escreva.");
      })
      .catch(() => meu && setEst("livre"));
    return () => {
      meu = false;
      clearTimeout(espera);
      linha.current?.fecha();
      linha.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, mudo]);

  const pergunta = async (q: string) => {
    const x = q.trim();
    if (!x || est === "pensando") return;
    setAviso("");
    setT("");
    if (linha.current) {
      junta("user", x);
      linha.current.escreve(x);
      return;
    }
    stopSpeaking();
    setMs((l) => [...l, { role: "user", content: x }]);
    setEst("pensando");
    let fala = "";
    try {
      const r = await cerebro(x);
      fala = r.reply;
      setMs((l) => [...l, { role: "assistant", content: r.reply, steps: r.steps, leadIds: r.leadIds }]);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "Não consegui agora.");
    }
    if (!aberta.current) return;
    if (!fala || mudo) return setEst("livre");
    const escolhida = timbre(settings?.voice.timbre);
    const vozFish = ehFish(escolhida) ? escolhida.slice(5) : "";
    let fonte: VoiceSource = "fish";
    try {
      const v = localStorage.getItem("np_voice_source");
      if (!vozFish && (v === "elevenlabs" || v === "browser")) fonte = v;
    } catch {}
    let pulso = 0;
    void speakNatural(fala, !!(settings?.keys.fish?.set || settings?.keys.elevenlabs?.set), {
      onStart: () => {
        setEst("falando");
        const bate = () => {
          poeNivel(0.35 + 0.3 * Math.abs(Math.sin(performance.now() / 130)));
          pulso = requestAnimationFrame(bate);
        };
        bate();
      },
      onEnd: () => {
        cancelAnimationFrame(pulso);
        poeNivel(0);
        if (aberta.current) setEst("livre");
      },
      onError: () => undefined,
    }, fonte, vozFish);
  };

  const o = useVoice((x) => pergunta(x), setAviso);
  useEffect(() => {
    if (o.listening) poeNivel(o.level);
  }, [o.level, o.listening]);
  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [ms, o.interim, est]);

  const toque = () => {
    unlockAudio();
    if (linha.current) {
      const p = !pausa;
      setPausa(p);
      linha.current.mudo(p);
      return;
    }
    if (est === "falando") {
      stopSpeaking();
      setEst("livre");
      return;
    }
    setAviso("");
    o.toggle();
  };

  const e: E = o.listening ? "ouvindo" : o.working ? "pensando" : est;
  const eu = [...ms].reverse().find((m) => m.role === "user");
  const dito = o.interim || eu?.content || "";
  const ult = ms[ms.length - 1]?.role === "assistant" ? ms[ms.length - 1] : null;
  const boca = e === "chega" ? "pronto" : e === "livre" ? "segue" : e;
  const ligado = (direto && !pausa) || o.listening;

  return (
    <dialog ref={d} className="papo" data-passou={passou || undefined} data-e={e} onCancel={(x) => { x.preventDefault(); fecha(); }} onClick={(x) => x.target === d.current && fecha()} aria-label="Conversa com a Nova">
      <div className="papo-in">
        <Ondas e={e} />
        <span className="papo-topo">
          <button className="redondo" onClick={() => { setMudo(!mudo); if (!mudo) { stopSpeaking(); setDireto(false); setEst("livre"); } }} aria-label={mudo ? "Ligar a voz" : "Desligar a voz"} aria-pressed={mudo}>{mudo ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
          <button className="redondo" onClick={fecha} aria-label="Fechar"><X size={18} /></button>
        </span>
        <button className="papo-boneco" onClick={toque} aria-label={DIZ[e]}>
          <i /><i />
          <Boneco tam={620} estado={boca} sombra={0.5} />
        </button>
        <div className="papo-lado">
          <div className="balao" aria-live="polite">
            {dito && <p className="eu">{dito}</p>}
            {ult ? (
              <p className="diz">{ult.content}</p>
            ) : e === "pensando" ? (
              <p className="pontos" aria-label="Pensando"><i /><i /><i /></p>
            ) : (
              !dito && (
                <>
                  <h2>Oi, {nome}</h2>
                  <p className="diz">O que a gente faz agora?</p>
                </>
              )
            )}
            <div ref={fim} />
          </div>
          {!ms.length && !o.interim && (
            <p className="ideias">
              {IDEIAS.map((x) => (
                <button key={x} onClick={() => { unlockAudio(); pergunta(x); }}>{x}</button>
              ))}
            </p>
          )}
          {aviso && <p className="erro" role="alert">{aviso}</p>}
          <form onSubmit={(x) => { x.preventDefault(); unlockAudio(); pergunta(t); }}>
            <button type="button" className={`redondo mic ${ligado ? "liga" : ""}`} onClick={toque} aria-label={ligado ? "Pausar o microfone" : "Falar"}>{ligado ? <Pause size={18} /> : <Mic size={19} />}</button>
            <input value={t} onChange={(x) => setT(x.target.value)} placeholder={pausa ? "Microfone pausado" : DIZ[e]} aria-label="Escrever para a Nova" maxLength={600} />
            {t.trim() && <button className="redondo cheio" aria-label="Enviar"><Send size={17} /></button>}
          </form>
        </div>
      </div>
    </dialog>
  );
}
