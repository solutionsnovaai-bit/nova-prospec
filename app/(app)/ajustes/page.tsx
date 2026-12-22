"use client";
import { useEffect, useState } from "react";
import Pilula from "@/components/Pilula";
import { BrainLoader, Spinner, toast } from "@/components/ui";
import { api, fmt, useLeads, useSettings, useUsage } from "@/lib/client";
import { TIMBRES, timbre } from "@/lib/timbres";
import type { KeyName, PublicSettings } from "@/lib/types";

const KEYS: { id: KeyName; label: string; hint: string; url: string }[] = [
  { id: "coarena", label: "Coarena (GPT-6.2 Sol)", hint: "grátis, sem cartão; ela guarda as conversas", url: "https://coarena.ai/account/api/keys" },
  { id: "nvidia", label: "NVIDIA (Kimi e GLM)", hint: "grátis, sem cartão", url: "https://build.nvidia.com/settings/api-keys" },
  { id: "groq", label: "Groq (IA: GPT-OSS, Qwen)", hint: "grátis, sem cartão", url: "https://console.groq.com/keys" },
  { id: "serpapi", label: "SerpApi (Google Maps)", hint: "250 buscas grátis por mês", url: "https://serpapi.com/manage-api-key" },
  { id: "serper", label: "Serper (Google Maps e busca)", hint: "2.500 créditos grátis, uma vez", url: "https://serper.dev/api-keys" },
  { id: "tavily", label: "Tavily (pesquisa online da Nova)", hint: "1.000 por mês, grátis, renova", url: "https://app.tavily.com" },
  { id: "searchapi", label: "SearchApi (Google Maps, reserva)", hint: "100 buscas grátis", url: "https://www.searchapi.io" },
  { id: "elevenlabs", label: "ElevenLabs (voz reserva)", hint: "grátis, 10 mil créditos por mês", url: "https://elevenlabs.io/app/settings/api-keys" },
  { id: "fish", label: "Fish Audio (voz preferida)", hint: "API s2.1-pro-free; oferta até 30/11/2026. preencha o ID da voz abaixo", url: "https://fish.audio/app/api-keys" },
  { id: "voicestudio", label: "VoiceStudio (voz e transcrição local)", hint: "preencha a URL e a voz abaixo", url: "https://github.com/debpalash/VoiceStudio" },
  { id: "gemini", label: "Gemini (IA reserva)", hint: "use projeto Free Tier para evitar cobrança", url: "https://aistudio.google.com/apikey" },
  { id: "openrouter", label: "OpenRouter (opcional)", hint: "modelos :free", url: "https://openrouter.ai/settings/keys" },
  { id: "moonshot", label: "Kimi oficial (opcional)", hint: "Moonshot", url: "https://platform.moonshot.ai/console/api-keys" },
];

type Prova = { ia: string; ok: boolean; seg: number; nota: string };
const ABAS = [["ia", "Inteligência"], ["chaves", "Chaves e buscas"], ["abordagem", "Abordagem"], ["voz", "Voz"], ["conta", "Senha e base"]] as const;
/** A mesma ordem da escada de conversa em lib/ai.ts. */
const DEGRAUS: [string, string, string, KeyName | null][] = [
  ["coarena:gpt-6-2-sol", "GPT-6.2 Sol", "Coarena", "coarena"],
  ["gemini:gemini-4-hydrogen", "Gemini 4 Hydrogen", "Google", "gemini"],
  ["coarena:gpt-6-1-sol", "GPT-6.1 Sol", "Coarena", "coarena"],
  ["nvidia:moonshotai/kimi-k3.1-pro", "Kimi K3.1 Pro", "NVIDIA", "nvidia"],
  ["ovh:DeepSeek-V4.1-Flash-1017", "DeepSeek V4.1 Flash", "OVH, aberta", null],
  ["gemini:gemini-helium", "Gemini Helium", "Google", "gemini"],
  ["ovh:Qwen3.5-397B-A17B", "Qwen 3.5 397B", "OVH, aberta", null],
  ["openrouter:z-ai/glm-5.3:free", "GLM 5.3", "OpenRouter", "openrouter"],
  ["gemini:gemini-3.8-flash", "Gemini 3.8 Flash", "Google", "gemini"],
  ["nvidia:z-ai/glm-5.3-flash", "GLM 5.3 Flash", "NVIDIA", "nvidia"],
  ["groq:qwen/qwen3.8-27b", "Qwen 3.8 27B", "Groq", "groq"],
  ["groq:openai/gpt-oss-120b", "GPT-OSS 120B", "Groq", "groq"],
  ["openrouter:nvidia/nemotron-3-ultra-550b-a55b:free", "Nemotron 3 Ultra", "OpenRouter", "openrouter"],
  ["kilo:nvidia/nemotron-3-ultra-550b-a55b:free", "Nemotron 3 Ultra", "Kilo, aberta", null],
  ["groq:openai/gpt-oss-20b", "GPT-OSS 20B", "Groq", "groq"],
  ["openrouter:openrouter/free", "Rodízio grátis", "OpenRouter", "openrouter"],
  ["gemini:gemini-3.5-flash-lite", "Gemini 3.5 Flash Lite", "Google", "gemini"],
];

export default function AjustesPage() {
  const { settings, providers, reload } = useSettings();
  const { usage, reload: reloadUsage } = useUsage();
  const { leads, reload: reloadLeads } = useLeads();
  const [keys, setKeys] = useState<Partial<Record<KeyName, string>>>({});
  const [f, setF] = useState<Pick<PublicSettings, "messageBase" | "signature" | "dailyLimit" | "defaultCity" | "ownerName"> | null>(null);
  const [ai, setAi] = useState<PublicSettings["ai"] | null>(null);
  const [voice, setVoice] = useState<PublicSettings["voice"] | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [fishAudio, setFishAudio] = useState<string | null>(null);
  const [fishStatus, setFishStatus] = useState("");
  useEffect(() => () => { if (fishAudio) URL.revokeObjectURL(fishAudio); }, [fishAudio]);
  const [aba, setAba] = useState<(typeof ABAS)[number][0]>("ia");
  const [prova, setProva] = useState<Prova[] | null>(null);
  const [voz, setVoz] = useState("");
  useEffect(() => setVoz(timbre()), []);
  const [pw, setPw] = useState({ current: "", next: "" });

  useEffect(() => {
    if (!settings) return;
    setF({ messageBase: settings.messageBase, signature: settings.signature, dailyLimit: settings.dailyLimit, defaultCity: settings.defaultCity, ownerName: settings.ownerName });
    setAi(settings.ai);
    setVoice(settings.voice);
  }, [settings]);

  const save = async (key: string, json: Record<string, unknown>, ok: string) => {
    setBusy(key);
    try {
      await api("/api/settings", { method: "PATCH", json });
      await reload();
      toast(ok);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", true);
    } finally {
      setBusy(null);
    }
  };

  const testFish = async () => {
    setBusy("test-fish");
    setFishStatus("Gerando amostra no Fish…");
    setFishAudio(null);
    try {
      const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ testProvider: "fish" }) });
      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || `Falha no teste (HTTP ${res.status}).`);
      }
      setFishAudio(URL.createObjectURL(await res.blob()));
      setFishStatus("Áudio gerado pelo Fish. Toque em reproduzir abaixo. ElevenLabs não foi usada.");
    } catch (e) { setFishStatus(e instanceof Error ? e.message : "Falha no teste"); }
    finally { setBusy(null); }
  };
  const provar = async () => {
    setBusy("prova");
    try {
      const r = await api<{ results: Prova[] }>("/api/ai/check", { method: "POST" });
      setProva(r.results);
      toast(`${r.results.filter((x) => x.ok).length} de ${r.results.length} respondendo agora`);
    } catch {
      toast("Não foi possível testar agora.", true);
    } finally {
      setBusy(null);
    }
  };
  const loadModels = async () => {
    setBusy("models");
    try {
      const r = await api<{ models: string[] }>("/api/ai/models");
      setModels(r.models);
      toast(`${r.models.length} modelos disponíveis`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", true);
    } finally {
      setBusy(null);
    }
  };

  if (!settings || !f || !ai) return <BrainLoader />;
  const prov = providers?.[ai.provider];
  const modelList = [...new Set([...(prov?.suggested ?? []), ...models, ai.model].filter(Boolean))];
  const samples = (leads ?? []).filter((l) => l.source === "exemplo").length;

  return (
    <>
      <div className="titlerow"><h1>Ajustes</h1></div>

      {!settings.storage.persistent && (
        <div className="notice" style={{ marginBottom: "var(--gap)" }}>
          Sem banco conectado: os dados ficam em memória temporária e podem sumir. Conecte o banco (variáveis SUPABASE_URL e SUPABASE_KEY, ou DATABASE_URL) na Vercel.
        </div>
      )}

      <div className="ajustes">
        <nav aria-label="Partes dos ajustes">
          <Pilula />
          {ABAS.map(([id, nome]) => <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{nome}</button>)}
        </nav>
        {aba === "ia" && <div className="duas">
          <section className="panel">
            <div className="panel-h"><h2>Escadinha</h2><button className="btn sm" disabled={!!busy} onClick={provar}>{busy === "prova" && <Spinner size={13} />} {busy === "prova" ? "Testando" : "Testar todas"}</button></div>
            <div className="panel-b">
              <label className="check" style={{ marginBottom: 12 }}>
                <input type="checkbox" checked={ai.escada !== false} onChange={(e) => { const v = { ...ai, escada: e.target.checked }; setAi(v); void save("ai", { ai: v }, e.target.checked ? "Escadinha ligada" : "Escadinha desligada"); }} />
                Começar pela melhor e descer sozinha se ela falhar
              </label>
              <ul className="degraus">
                {DEGRAUS.map(([id, nome, casa, chave], i) => {
                  const p = prova?.find((x) => x.ia === id);
                  const falta = chave && !settings.keys[chave]?.set;
                  return (
                    <li key={id}>
                      <span>{i + 1}</span>
                      <span><b>{nome}</b><small>{casa}{p?.ok ? `, ${p.seg} s, ${p.nota}` : p && !falta ? `, fora agora (${p.nota})` : ""}</small></span>
                      {falta ? <span className="pill">Falta a chave</span> : p ? <span className={`pill ${p.ok ? "pos" : "neg"}`}>{p.ok ? "De pé" : "Fora"}</span> : <span className="pill accent">Pronta</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
          <section className="panel">
            <div className="panel-h"><h2>Escolher na mão</h2><button className="btn sm ghost" onClick={loadModels} disabled={busy === "models"}>{busy === "models" && <Spinner size={12} />} Listar modelos</button></div>
            <div className="panel-b" style={{ display: "grid", gap: 12 }}>
              <p className="dim">Só vale com a escadinha desligada.</p>
              <label className="field">
                <span>Provedor</span>
                <select className="select" value={ai.provider} onChange={(e) => { const p = e.target.value as PublicSettings["ai"]["provider"]; const d = providers?.[p]; setAi({ ...ai, provider: p, baseUrl: d?.baseUrl ?? "", model: d?.suggested[0] ?? "", webModel: d?.web ?? "" }); setModels([]); }}>
                  {Object.entries(providers ?? {}).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Modelo de análise</span>
                <input className="input mono" list="modelos" value={ai.model} onChange={(e) => setAi({ ...ai, model: e.target.value })} />
                <datalist id="modelos">{modelList.map((m) => <option key={m} value={m} />)}</datalist>
              </label>
              <label className="field">
                <span>Modelo com pesquisa na web (opcional)</span>
                <input className="input mono" value={ai.webModel ?? ""} onChange={(e) => setAi({ ...ai, webModel: e.target.value })} placeholder="groq/compound-mini" />
              </label>
              {ai.provider === "custom" && (
                <label className="field"><span>Base URL</span><input className="input mono" value={ai.baseUrl} onChange={(e) => setAi({ ...ai, baseUrl: e.target.value })} placeholder="https://…/v1" /></label>
              )}
              {([['analysis', 'IA para analisar leads'], ['chat', 'IA para conversar e usar ferramentas']] as const).map(([task, label]) => <label className="field" key={task}><span>{label}</span><select className="select" value={ai.taskProviders?.[task] ?? ai.provider} onChange={e => setAi({ ...ai, taskProviders: { ...ai.taskProviders, [task]: e.target.value as PublicSettings['ai']['provider'] } })}>{[...new Set([ai.provider, 'groq', 'openrouter', 'gemini'])].map(id => <option key={id} value={id}>{providers?.[id]?.label ?? id}</option>)}</select><small>Usa este provedor primeiro nesta tarefa. Sem chave, mantém o principal. A qualidade deve ser comparada com seus casos reais.</small></label>)}
              <label className="field"><span><input type="checkbox" checked={ai.fallbackEnabled !== false} onChange={(e) => setAi({ ...ai, fallbackEnabled: e.target.checked })} /> Trocar automaticamente de IA quando falhar</span><small>Preserva o modelo principal. Reservas com chave: Groq → OpenRouter gratuito → Gemini Flash-Lite. Gemini/Groq devem estar em contas gratuitas; o painel não consulta seu faturamento. Kimi e endpoint personalizado continuam disponíveis como principal.</small></label>
              <div><button className="btn primary" disabled={busy === "ai"} onClick={() => save("ai", { ai }, "IA salva")}>{busy === "ai" && <Spinner />} Salvar IA</button></div>
            </div>
          </section>
        </div>}
        {aba === "chaves" && <div className="duas">
          <section className="panel">
            <div className="panel-h"><h2>Chaves</h2><span className="meta">ficam só no servidor</span></div>
            <div className="panel-b" style={{ display: "grid", gap: 12 }}>
              {KEYS.map((k) => {
                const st = settings.keys[k.id];
                return (
                  <label key={k.id} className="field">
                    <span>
                      {k.label} · {st.set ? <span className="pos">ativa {st.hint}{st.fromEnv ? " (Vercel)" : ""}</span> : k.hint} · <a className="link" href={k.url} target="_blank" rel="noreferrer">pegar chave</a>
                    </span>
                    <input className="input mono" type="password" autoComplete="off" disabled={st.fromEnv} placeholder={st.fromEnv ? "definida na Vercel" : st.set ? "colar nova chave para trocar" : "colar chave"} value={keys[k.id] ?? ""} onChange={(e) => setKeys({ ...keys, [k.id]: e.target.value })} />
                  </label>
                );
              })}
              <div>
                <button className="btn primary" disabled={busy === "keys" || !Object.values(keys).some(Boolean)} onClick={() => save("keys", { keys }, "Chaves salvas").then(() => { setKeys({}); reloadUsage(); })}>
                  {busy === "keys" && <Spinner />} Salvar chaves
                </button>
              </div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-h"><h2>Fontes de busca</h2><button className="btn sm ghost" onClick={() => reloadUsage()}>Atualizar</button></div>
            <div className="panel-b" style={{ display: "grid", gap: 14 }}>
              {(usage ?? []).map((u) => (
                <div key={u.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span>{u.label} {u.configured ? null : <span className="muted">· sem chave</span>}</span>
                    <span className="num">{u.limit ? `${fmt.format(u.left ?? 0)} de ${fmt.format(u.limit)}` : "cota não informada"}</span>
                  </div>
                  {u.limit ? <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${Math.min(100, ((u.left ?? 0) / u.limit) * 100)}%` }} /></div> : null}
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{u.note}</div>
                </div>
              ))}
            </div>
          </section>
        </div>}
        {aba === "abordagem" && <div className="duas">
          <section className="panel">
            <div className="panel-h"><h2>Abordagem</h2></div>
            <div className="panel-b" style={{ display: "grid", gap: 12 }}>
              <label className="field">
                <span>Mensagem base · variáveis: {"{empresa} {projeto} {demo} {bairro}"}</span>
                <textarea className="textarea" rows={5} value={f.messageBase} onChange={(e) => setF({ ...f, messageBase: e.target.value })} />
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <label className="field"><span>Limite de abordagens por dia</span><input className="input num" type="number" min={1} max={200} value={f.dailyLimit} onChange={(e) => setF({ ...f, dailyLimit: Number(e.target.value) })} /></label>
                <label className="field"><span>Cidade padrão do Radar</span><input className="input" value={f.defaultCity} onChange={(e) => setF({ ...f, defaultCity: e.target.value })} /></label>
              </div>
              <label className="field"><span>Como a Nova te chama</span><input className="input" value={f.ownerName} onChange={(e) => setF({ ...f, ownerName: e.target.value })} /></label>
              <div><button className="btn primary" disabled={busy === "msg"} onClick={() => save("msg", f, "Salvo")}>{busy === "msg" && <Spinner />} Salvar</button></div>
            </div>
          </section>
        </div>}
        {aba === "voz" && <div className="duas">
          <section className="panel">
            <div className="panel-h"><h2>Voz da conversa ao vivo</h2></div>
            <div className="panel-b" style={{ display: "grid", gap: 14 }}>
              <p className="dim">É a voz da Nova quando você toca nela. Vale a partir da próxima conversa.</p>
              {TIMBRES.map((g) => (
                <div key={g.grupo} className="field">
                  <span>{g.grupo}</span>
                  <div className="vozes">{g.vozes.map(([id, nome, jeito]) => <button key={id} aria-pressed={voz === id} onClick={() => { setVoz(id); try { localStorage.setItem("np-timbre", id); } catch {} }}><b>{nome}</b><small>{jeito}</small></button>)}</div>
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <div className="panel-h"><h2>Voz para ouvir respostas</h2></div>
            <div className="panel-b" style={{ display: "grid", gap: 12 }}>
              <p>Fish Audio → ElevenLabs → VoiceStudio → navegador. A transcrição usa Groq → VoiceStudio. Só são usados serviços configurados.</p>
              {voice && ([['fishVoiceId', 'ID da voz Fish Audio'], ['studioUrl', 'URL do VoiceStudio (HTTPS; acessível pelo servidor)'], ['studioVoice', 'ID da voz VoiceStudio'], ['studioModel', 'Modelo VoiceStudio']] as const).map(([id, label]) => <label className="field" key={id}><span>{label}</span><input className="input" value={voice[id]} onChange={e => setVoice({ ...voice, [id]: e.target.value })} /></label>)}
              <small>Fish usa apenas s2.1-pro-free, oferta anunciada até 30/11/2026. Se acabar, passa à próxima reserva. VoiceStudio precisa estar ligado e acessível; localhost na Vercel não é o seu computador.</small>
              <button className="btn" disabled={!!busy} onClick={testFish}>Testar apenas Fish Audio</button>
              {fishStatus && <p role="status" style={{ overflowWrap: "anywhere" }}>{fishStatus}</p>}
              {fishAudio && <audio controls src={fishAudio} style={{ width: "100%" }} preload="metadata" />}
              <p><a className="link" href="https://fish.audio/app/api-keys" target="_blank" rel="noreferrer">Abrir minhas chaves Fish</a> · <a className="link" href="https://fish.audio/" target="_blank" rel="noreferrer">Escolher uma voz no Fish</a></p>
              <small>Salve a chave e o ID da voz antes de testar. Este botão não chama ElevenLabs.</small>
              <button className="btn" disabled={!voice || busy === "voice"} onClick={() => save("voice", { voice }, "Voz salva")}>Salvar voz</button>
            </div>
          </section>
        </div>}
        {aba === "conta" && <div className="duas">
          <section className="panel">
            <div className="panel-h"><h2>Senha do painel</h2></div>
            <div className="panel-b" style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 10, alignItems: "end" }}>
              <label className="field"><span>Atual</span><input className="input" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
              <label className="field"><span>Nova</span><input className="input" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></label>
              <button className="btn" disabled={pw.next.length < 6} onClick={async () => {
                try { await api("/api/auth", { method: "POST", json: { mode: "change", current: pw.current, password: pw.next } }); toast("Senha trocada. Entre de novo."); setTimeout(() => (window.location.href = "/entrar"), 900); }
                catch (e) { toast(e instanceof Error ? e.message : "Erro", true); }
              }}>Trocar</button>
            </div>
          </section>
          <section className="panel">
            <div className="panel-h"><h2>Base</h2><span className="meta">{settings.storage.kind}</span></div>
            <div className="panel-b" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <a className="btn sm" href="/api/export">Exportar CSV</a>
              {samples > 0 && (
                <button className="btn sm danger" onClick={async () => { await api("/api/sample", { method: "DELETE" }); await reloadLeads(); toast("Exemplos apagados"); }}>
                  Apagar {samples} leads de exemplo
                </button>
              )}
              <span className="muted" style={{ fontSize: 12 }}>{fmt.format(leads?.length ?? 0)} leads</span>
            </div>
          </section>
        </div>}
      </div>
    </>
  );
}
