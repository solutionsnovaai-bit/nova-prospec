import "server-only";
import { getKey, getSettings, type Settings } from "./settings";
import type { AiConfig, KeyName } from "./types";

export const PROVIDERS: Record<AiConfig["provider"], { label: string; baseUrl: string; key?: KeyName; suggested: string[]; web?: string; signup: string }> = {
  gemini: { label: "Gemini (Free Tier)", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", key: "gemini", suggested: ["gemini-3.5-flash-lite"], signup: "https://aistudio.google.com/apikey" },
  groq: {
    label: "Groq (grátis)",
    baseUrl: "https://api.groq.com/openai/v1",
    key: "groq",
    suggested: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
    web: "groq/compound-mini",
    signup: "https://console.groq.com/keys",
  },
  openrouter: {
    label: "OpenRouter (modelos :free)",
    baseUrl: "https://openrouter.ai/api/v1",
    key: "openrouter",
    suggested: ["openrouter/free"],
    signup: "https://openrouter.ai/settings/keys",
  },
  moonshot: {
    label: "Kimi oficial (Moonshot)",
    baseUrl: "https://api.moonshot.ai/v1",
    key: "moonshot",
    suggested: ["kimi-k2.6", "kimi-k2-turbo-preview"],
    signup: "https://platform.moonshot.ai/console/api-keys",
  },
  coarena: { label: "Coarena (GPT-6 Sol, grátis)", baseUrl: "https://coarena.ai/api/v1", key: "coarena", suggested: ["gpt-6-2-sol", "gpt-6-1-sol", "gpt-6-1-terra", "gpt-6-luna"], signup: "https://coarena.ai/account/api/keys" },
  nvidia: { label: "NVIDIA (Kimi, GLM, grátis)", baseUrl: "https://integrate.api.nvidia.com/v1", key: "nvidia", suggested: ["moonshotai/kimi-k3.1-pro", "z-ai/glm-5.3-flash"], signup: "https://build.nvidia.com/settings/api-keys" },
  ovh: { label: "OVH (aberta, sem chave)", baseUrl: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1", suggested: ["DeepSeek-V4.1-Flash-1017", "Qwen3.5-397B-A17B"], signup: "" },
  kilo: { label: "Kilo (aberta, sem chave)", baseUrl: "https://api.kilo.ai/api/gateway", suggested: ["nvidia/nemotron-3-ultra-550b-a55b:free"], signup: "" },
  custom: {
    label: "Outro (compatível com OpenAI)",
    baseUrl: "",
    key: "custom",
    suggested: [],
    signup: "",
  },
};

export class AiError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ToolDef {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

async function resolve(s?: Settings) {
  const st = s ?? (await getSettings());
  const p = PROVIDERS[st.ai.provider] ?? PROVIDERS.groq;
  const baseUrl = (st.ai.baseUrl || p.baseUrl).replace(/\/+$/, "");
  const key = p.key ? await getKey(p.key, st) : "";
  if (p.key && !key) throw new AiError(`Coloque a chave da IA (${p.label}) em Ajustes.`, 400);
  if (!baseUrl) throw new AiError("Informe o endereço (base URL) da IA em Ajustes.", 400);
  return { st, p, baseUrl, key };
}

function stripThink(s: string) {
  return s.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

type ChatOptions = {
  messages: ChatMessage[];
  tools?: ToolDef[];
  json?: boolean;
  model?: string;
  web?: boolean; // usar o modelo com busca na web
  temperature?: number;
  maxTokens?: number;
  deadline?: number;
  task?: "analysis" | "chat";
  limite?: number; // teto de uma tentativa, em ms
};

async function chatOnce(opts: ChatOptions, settings: Settings) {
  const { st, p, baseUrl, key } = await resolve(settings);
  const model = opts.web ? st.ai.webModel || p.web || st.ai.model : opts.model || st.ai.model;
  let used = model;
  const body: Record<string, unknown> = {
    model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.4,
    max_tokens: opts.maxTokens ?? 2400,
  };
  if (opts.tools?.length) {
    body.tools = opts.tools;
    body.tool_choice = "auto";
  }
  if (opts.json) body.response_format = { type: "json_object" };
  if (/qwen3/i.test(model) && baseUrl.includes("groq.com")) body.reasoning_format = "hidden";
  if (/gpt-oss/i.test(model) || p === PROVIDERS.gemini || p === PROVIDERS.openrouter) body.reasoning_effort = "low"; // raciocínio curto: sobra espaço para a resposta

  const call = async (b: Record<string, unknown>) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), Math.max(1, Math.min(opts.limite ?? 12000, (opts.deadline ?? Date.now() + 12000) - Date.now())));
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), "Content-Type": "application/json", "HTTP-Referer": "https://nova-prospec.app", "X-Title": "Nova Prospec" },
        body: JSON.stringify(b),
        signal: ctrl.signal,
        redirect: "error",
      });
      const text = await res.text();
      let j: Record<string, unknown> | null = null;
      try {
        j = JSON.parse(text);
      } catch {
        /* */
      }
      return { res, j, text };
    } finally {
      clearTimeout(t);
    }
  };

  let { res, j, text } = await call(body);
  // alguns modelos não aceitam json_object ou reasoning_format: tenta de novo sem
  if (!res.ok && (res.status === 400 || res.status === 422) && (body.response_format || body.reasoning_format || body.reasoning_effort)) {
    const b2 = { ...body };
    delete b2.response_format;
    delete b2.reasoning_format;
    delete b2.reasoning_effort;
    ({ res, j, text } = await call(b2));
  }
  if (!res.ok) {
    const err = "Resposta inválida do provedor";
    if (res.status === 401) throw new AiError("Chave da IA inválida. Confira em Ajustes.", 401);
    if (res.status === 429) throw new AiError("A IA grátis bateu o limite por minuto. Espera uns segundos e tenta de novo.", 429);
    if (res.status === 404 || /model/i.test(err)) throw new AiError(`Modelo "${model}" indisponível.`, 404);
    throw new AiError(`IA respondeu ${res.status}: ${err}`, res.status);
  }
  const choice = (j?.choices as { message?: { content?: string | null; tool_calls?: ToolCall[] } }[] | undefined)?.[0];
  const msg = choice?.message ?? {};
  if (!msg.content && !msg.tool_calls?.length) throw new AiError("A IA retornou resposta vazia.", 502);
  if (opts.json && (!msg.content || !parseJsonLoose(msg.content))) throw new AiError("A IA não retornou JSON válido.", 502);
  return {
    provider: st.ai.provider,
    model: used,
    content: msg.content ? stripThink(msg.content) : "",
    toolCalls: msg.tool_calls ?? [],
  };
}

/* ---------- a escadinha ----------
   Da mais forte para a menor, só com IA grátis. Quem bate limite descansa e volta sozinha.
   As menores leem o mesmo cérebro, com as mesmas ferramentas; por isso a tela não percebe a troca. */
type Degrau = { provider: AiConfig["provider"]; model: string; seg: number };
const SOL: Degrau = { provider: "coarena", model: "gpt-6-2-sol", seg: 40 };
const SOL1: Degrau = { provider: "coarena", model: "gpt-6-1-sol", seg: 40 };
const HYDROGEN: Degrau = { provider: "gemini", model: "gemini-4-hydrogen", seg: 30 };
const HELIUM: Degrau = { provider: "gemini", model: "gemini-helium", seg: 45 };
const KIMI: Degrau = { provider: "nvidia", model: "moonshotai/kimi-k3.1-pro", seg: 40 };
const DEEPSEEK: Degrau = { provider: "ovh", model: "DeepSeek-V4.1-Flash-1017", seg: 35 };
const QWEN: Degrau = { provider: "ovh", model: "Qwen3.5-397B-A17B", seg: 35 };
const GLM: Degrau = { provider: "openrouter", model: "z-ai/glm-5.3:free", seg: 35 };
const RESTO: Degrau[] = [
  { provider: "gemini", model: "gemini-3.8-flash", seg: 25 },
  { provider: "nvidia", model: "z-ai/glm-5.3-flash", seg: 25 },
  { provider: "groq", model: "qwen/qwen3.8-27b", seg: 20 },
  { provider: "groq", model: "openai/gpt-oss-120b", seg: 20 },
  { provider: "openrouter", model: "nvidia/nemotron-3-ultra-550b-a55b:free", seg: 30 },
  { provider: "kilo", model: "nvidia/nemotron-3-ultra-550b-a55b:free", seg: 30 },
  { provider: "groq", model: "openai/gpt-oss-20b", seg: 15 },
  { provider: "openrouter", model: "openrouter/free", seg: 25 },
  { provider: "gemini", model: "gemini-3.5-flash-lite", seg: 15 },
];
/** Conversa pede resposta rápida; análise pode pensar um pouco mais. */
export const ESCADA: Record<"chat" | "analysis", Degrau[]> = {
  chat: [SOL, HYDROGEN, SOL1, KIMI, DEEPSEEK, HELIUM, QWEN, GLM, ...RESTO],
  analysis: [SOL, HELIUM, SOL1, KIMI, DEEPSEEK, HYDROGEN, QWEN, GLM, ...RESTO],
};
const nome = (d: { provider: string; model: string }) => `${d.provider}:${d.model}`;
const descansa = new Map<string, number>();
export const acordaTodas = () => descansa.clear();
/** Limite por minuto descansa pouco; chave ruim, modelo fora ou cota do dia descansa mais. */
const pausa = (e: unknown) => {
  const s = e instanceof AiError ? e.status : 0;
  if ([401, 402, 403, 404, 410].includes(s)) return 30 * 60000;
  if (s === 429) return 90000;
  if (s === 400 || s === 422) return 0;
  return 45000;
};

/** Prova um degrau com um pedido de verdade, inclusive usando ferramenta. */
export async function provaDegrau(d: Degrau) {
  const s = await getSettings();
  const k = PROVIDERS[d.provider].key;
  if (k && !(await getKey(k, s))) return { ia: nome(d), ok: false, seg: 0, nota: "sem chave" };
  const t0 = Date.now();
  const seg = () => Math.round((Date.now() - t0) / 100) / 10;
  try {
    const r = await chatOnce(
      {
        messages: [{ role: "system", content: "Use a ferramenta para responder sobre a base." }, { role: "user", content: "Quantos leads quentes eu tenho?" }],
        tools: [{ type: "function", function: { name: "resumo_base", description: "Resumo da base de leads", parameters: { type: "object", properties: {} } } }],
        maxTokens: 800, deadline: Date.now() + 40000, limite: 40000,
      },
      { ...s, ai: { provider: d.provider, model: d.model, baseUrl: PROVIDERS[d.provider].baseUrl } },
    );
    descansa.delete(nome(d));
    return { ia: nome(d), ok: true, seg: seg(), nota: r.toolCalls.length ? "usa ferramentas" : "respondeu sem ferramenta" };
  } catch (e) {
    return { ia: nome(d), ok: false, seg: seg(), nota: e instanceof AiError ? `${e.status}` : "não respondeu a tempo" };
  }
}

async function pelaEscada(opts: ChatOptions, settings: Settings, preferida?: string) {
  const deadline = Math.min(opts.deadline ?? Infinity, Date.now() + 170000);
  let fila: Degrau[] = [];
  for (const d of ESCADA[opts.task ?? "analysis"]) {
    const k = PROVIDERS[d.provider].key;
    if (!k || (await getKey(k, settings))) fila.push(d);
  }
  /* Quem começou a conversa continua nela enquanto responder bem. */
  if (preferida) fila = [...fila].sort((a, b) => Number(nome(b) === preferida) - Number(nome(a) === preferida));
  let last: unknown = new AiError("Nenhuma IA disponível. Confira as chaves em Ajustes.", 503);
  for (let volta = 1; volta <= 2; volta++) {
    for (const d of fila) {
      const resta = deadline - Date.now();
      if (resta < 2500) break;
      if (volta === 1 && (descansa.get(nome(d)) ?? 0) > Date.now()) continue;
      try {
        const r = await chatOnce({ ...opts, model: d.model, deadline, limite: d.seg * 1000 }, { ...settings, ai: { provider: d.provider, model: d.model, baseUrl: PROVIDERS[d.provider].baseUrl } });
        return { ...r, degrau: nome(d) };
      } catch (e) {
        last = e;
        const p = pausa(e);
        if (p) descansa.set(nome(d), Date.now() + p);
        console.warn("escada", nome(d), e instanceof AiError ? e.status : "sem resposta");
      }
    }
    if (deadline - Date.now() < 8000) break;
    await new Promise((k) => setTimeout(k, 1500));
  }
  if (last instanceof AiError) throw last;
  throw new AiError("As IAs disponíveis não responderam a tempo. Tente novamente.", 503);
}

const temChave = async (p: AiConfig["provider"], s: Settings) => !PROVIDERS[p].key || !!(await getKey(PROVIDERS[p].key!, s));
/** Mantém a escolha principal; reservas só usam provedores com chave configurada. */
export async function chat(opts: ChatOptions & { preferida?: string }): Promise<Awaited<ReturnType<typeof chatOnce>> & { degrau?: string }> {
  const settings = await getSettings();
  if (settings.ai.escada && !opts.web && !opts.model) return pelaEscada(opts, settings, opts.preferida);
  const deadline = Math.min(opts.deadline ?? Infinity, Date.now() + 45000);
  const selected = !opts.web && opts.task && settings.ai.taskProviders?.[opts.task];
  const preferred = selected && selected !== settings.ai.provider && selected !== "custom" && selected !== "moonshot" && await temChave(selected, settings)
    ? { ...settings.ai, provider: selected, baseUrl: PROVIDERS[selected].baseUrl, model: PROVIDERS[selected].suggested[0] }
    : settings.ai;
  const targets: AiConfig[] = [preferred];
  if (preferred !== settings.ai && settings.ai.fallbackEnabled !== false) targets.push(settings.ai);
  if (settings.ai.fallbackEnabled !== false && !opts.web) {
    for (const [provider, model] of [
      ["groq", "openai/gpt-oss-20b"],
      ["openrouter", "openrouter/free"],
      ["gemini", "gemini-3.5-flash-lite"],
    ] as const) {
      if (await getKey(provider, settings)) targets.push({ provider, model, baseUrl: PROVIDERS[provider].baseUrl });
    }
  }
  let last: unknown = new AiError("Nenhuma IA disponível. Confira as chaves em Ajustes.", 503);
  const seen = new Set<string>();
  for (const target of targets) {
    const model = target === preferred ? opts.model ?? target.model : target.model;
    const id = JSON.stringify([target.provider, target.baseUrl, model]);
    if (seen.has(id) || Date.now() >= deadline) continue;
    seen.add(id);
    try {
      return await chatOnce({ ...opts, model, deadline }, { ...settings, ai: target });
    } catch (e) {
      last = e;
      if (e instanceof AiError && ![400,401,402,403,404,408,422,429,500,502,503,504].includes(e.status)) throw e;
    }
  }
  if (last instanceof AiError) throw last;
  throw new AiError("As IAs disponíveis não responderam a tempo. Tente novamente.", 503);
}

export function parseJsonLoose<T>(s: string): T | null {
  try {
    return JSON.parse(s) as T;
  } catch {
    const m = s.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]) as T;
    } catch {
      return null;
    }
  }
}

export async function listModels(): Promise<string[]> {
  const { baseUrl, key } = await resolve();
  const res = await fetch(`${baseUrl}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {}, cache: "no-store" });
  if (!res.ok) throw new AiError(`Não consegui listar modelos (${res.status}).`, res.status);
  const j = (await res.json()) as { data?: { id: string; active?: boolean }[] };
  return (j.data ?? [])
    .filter((m) => m.active !== false)
    .map((m) => m.id)
    .filter((id) => !/whisper|tts|guard|embed|vision-preview|playai|orpheus|prompt-guard/i.test(id))
    .sort();
}
