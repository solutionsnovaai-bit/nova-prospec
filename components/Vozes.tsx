"use client";
import { Play, Plus, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { TIMBRES, timbre } from "@/lib/timbres";
import type { PublicSettings } from "@/lib/types";
import { speakNatural, stopSpeaking, unlockAudio } from "@/lib/voice";
import { ehFish, idFish, VOZES_FISH } from "@/lib/vozes";
import { Spinner, toast } from "./ui";

type Voz = PublicSettings["voice"];
const LULA = "a4ac1426e4a749839c86853ad613eebe";

/** A voz da Nova: as do Google, que respondem ao vivo, e as do Fish Audio, prontas ou da conta dele. */
export function Vozes({ voice, setVoice, temFish, temEleven, dono, salva, ocupado }: {
  voice: Voz; setVoice: (v: Voz) => void; temFish: boolean; temEleven: boolean; dono: string;
  salva: (v: Partial<Voz>, ok: string) => Promise<void>; ocupado: boolean;
}) {
  const [atual, setAtual] = useState("");
  const [casa, setCasa] = useState<"google" | "fish">("google");
  const [toca, setToca] = useState("");
  const [link, setLink] = useState("");
  const [nome, setNome] = useState("");
  const [indo, setIndo] = useState("");
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    const t = timbre(voice.timbre);
    setAtual(t);
    setCasa(ehFish(t) ? "fish" : "google");
    return () => {
      vivo.current = false;
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const escolhe = (id: string, quem: string) => {
    setAtual(id);
    try {
      localStorage.setItem("np-timbre", id);
    } catch {}
    setVoice({ ...voice, timbre: id });
    void salva({ timbre: id }, `Agora ela fala com a voz ${quem}`);
  };
  const ouve = (id: string) => {
    if (toca === id) {
      stopSpeaking();
      return setToca("");
    }
    unlockAudio();
    setToca(id);
    void speakNatural(`Oi, ${dono}. Achei três negócios bons para você chamar hoje. Quer que eu comece pelo primeiro?`, temFish, {
      onEnd: () => vivo.current && setToca((v) => (v === id ? "" : v)),
      onError: (m) => toast(m, true),
    }, "fish", id);
  };
  const guarda = (novas: Voz["minhas"], ok: string) => {
    setVoice({ ...voice, minhas: novas });
    return salva({ minhas: novas }, ok);
  };
  const soma = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = idFish(link);
    if (!id) return toast("Cole o link da voz no Fish ou o ID dela.", true);
    if (voice.minhas.some((v) => v.id === id)) return toast("Essa voz já está na sua lista.", true);
    setIndo("soma");
    try {
      const n = nome.trim() || (await api<{ voz: { nome: string } }>(`/api/vozes?voz=${id}`)).voz.nome;
      await guarda([...voice.minhas, { id, nome: n }], `${n} entrou na sua lista`);
      setLink("");
      setNome("");
    } catch (x) {
      toast(x instanceof Error ? x.message : "Não consegui agora.", true);
    } finally {
      setIndo("");
    }
  };
  const daConta = async () => {
    setIndo("conta");
    try {
      const { vozes } = await api<{ vozes: { id: string; nome: string }[] }>("/api/vozes");
      const novas = vozes.filter((v) => !voice.minhas.some((m) => m.id === v.id));
      if (!novas.length) toast(vozes.length ? "Todas as vozes da sua conta já estão aqui" : "Sua conta do Fish ainda não tem voz criada");
      else await guarda([...voice.minhas, ...novas].slice(0, 24), novas.length === 1 ? "Uma voz da sua conta entrou" : `${novas.length} vozes da sua conta entraram`);
    } catch (x) {
      toast(x instanceof Error ? x.message : "Não consegui agora.", true);
    } finally {
      setIndo("");
    }
  };

  const ficha = (v: { id: string; nome: string; jeito: string }, tira?: () => void) => (
    <div key={v.id} className="voz" data-esc={atual === `fish:${v.id}` || undefined}>
      <button className="voz-usa" aria-pressed={atual === `fish:${v.id}`} onClick={() => escolhe(`fish:${v.id}`, v.nome)}><b>{v.nome}</b><small>{v.jeito}</small></button>
      <button className="voz-som" onClick={() => ouve(v.id)} disabled={!temFish} aria-label={toca === v.id ? `Parar ${v.nome}` : `Ouvir ${v.nome}`}>{toca === v.id ? <Square size={13} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</button>
      {tira && <button className="voz-tira" onClick={tira} aria-label={`Tirar ${v.nome} da lista`}><X size={14} /></button>}
    </div>
  );
  const guardada = voice.fishVoiceId && !voice.minhas.some((m) => m.id === voice.fishVoiceId) ? { id: voice.fishVoiceId, nome: voice.fishVoiceId === LULA ? "Lula" : "Voz que já estava", jeito: "Já estava no painel" } : null;

  return (
    <div className="duas">
      <section className="panel larga">
        <div className="panel-h">
          <h2>A voz da Nova</h2>
          <div className="troca" role="group" aria-label="De onde vem a voz">
            <button aria-pressed={casa === "google"} onClick={() => setCasa("google")}>Google ao vivo</button>
            <button aria-pressed={casa === "fish"} onClick={() => setCasa("fish")}>Fish Audio</button>
          </div>
        </div>
        <div className="panel-b vozes-corpo" key={casa}>
          {casa === "google" ? (
            <>
              <p className="dim">São as mais rápidas para conversar. Vale a partir da próxima conversa.</p>
              {TIMBRES.map((g) => (
                <div key={g.grupo} className="field">
                  <span>{g.grupo}</span>
                  <div className="vozes">{g.vozes.map(([id, n, jeito]) => (
                    <div key={id} className="voz" data-esc={atual === id || undefined}><button className="voz-usa" aria-pressed={atual === id} onClick={() => escolhe(id, n)}><b>{n}</b><small>{jeito}</small></button></div>
                  ))}</div>
                </div>
              ))}
            </>
          ) : (
            <>
              {temFish ? <p className="dim">Toque no nome para usar e no triângulo para ouvir. Ela leva um segundo a mais para começar a falar.</p> : <p className="notice">Falta a chave do Fish Audio na aba Chaves e buscas.</p>}
              <div className="field">
                <span>Suas vozes</span>
                <div className="vozes">
                  {guardada && ficha(guardada)}
                  {voice.minhas.map((v) => ficha({ ...v, jeito: "Guardada por você" }, () => void guarda(voice.minhas.filter((m) => m.id !== v.id), `${v.nome} saiu da lista`)))}
                  <button className="voz voz-mais" onClick={daConta} disabled={!temFish || !!indo}>{indo === "conta" ? <Spinner /> : <Plus size={17} />} Trazer da minha conta</button>
                </div>
              </div>
              <form className="voz-form" onSubmit={soma}>
                <input className="input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link ou ID da voz no Fish" aria-label="Link ou ID da voz no Fish" />
                <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome (opcional)" aria-label="Nome da voz" maxLength={40} />
                <button className="btn primary" disabled={!link.trim() || !!indo}>{indo === "soma" && <Spinner />} Guardar</button>
              </form>
              {VOZES_FISH.map((g) => <div key={g.grupo} className="field"><span>{g.grupo}</span><div className="vozes">{g.vozes.map((v) => ficha(v))}</div></div>)}
              <p className="dim">As vozes prontas foram feitas por computador e têm uso livre. Voz de pessoa conhecida é só para você ouvir aqui: não use em vídeo, anúncio nem WhatsApp. <a className="link" href="https://fish.audio/pt/app/voice-library/?language=pt" target="_blank" rel="noreferrer">Abrir a biblioteca do Fish</a></p>
            </>
          )}
        </div>
      </section>
      <details className="panel reservas">
        <summary>Reservas, se a voz escolhida faltar</summary>
        <div className="panel-b">
          <p className="dim">Entram em ação sozinhas: {temEleven ? "ElevenLabs, " : ""}VoiceStudio e a voz do navegador.</p>
          {([["studioUrl", "URL do VoiceStudio"], ["studioVoice", "Voz do VoiceStudio"], ["studioModel", "Modelo do VoiceStudio"]] as const).map(([id, label]) => <label className="field" key={id}><span>{label}</span><input className="input" value={voice[id]} onChange={(e) => setVoice({ ...voice, [id]: e.target.value })} /></label>)}
          <button className="btn" disabled={ocupado} onClick={() => salva({ studioUrl: voice.studioUrl, studioVoice: voice.studioVoice, studioModel: voice.studioModel }, "Reservas salvas")}>Salvar reservas</button>
        </div>
      </details>
    </div>
  );
}
