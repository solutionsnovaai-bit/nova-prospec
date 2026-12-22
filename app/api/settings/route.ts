import { studioEndpoint } from "@/lib/speech";
import { guard } from "@/lib/auth";
import { PROVIDERS } from "@/lib/ai";
import { body, fail, ok } from "@/lib/http";
import { publicSettings, saveSettings, type Settings } from "@/lib/settings";
import type { AiConfig, KeyName, Offer } from "@/lib/types";
import { idFish } from "@/lib/vozes";

export const dynamic = "force-dynamic";

export async function GET() {
  const g = await guard();
  if (g) return g;
  try {
    const providers = Object.fromEntries(
      Object.entries(PROVIDERS).map(([k, v]) => [k, { label: v.label, baseUrl: v.baseUrl, suggested: v.suggested, signup: v.signup, web: v.web }]),
    );
    return ok({ settings: await publicSettings(), providers });
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request) {
  const g = await guard();
  if (g) return g;
  try {
    const b = await body<{
      voice?: Partial<Settings["voice"]>;
      keys?: Partial<Record<KeyName, string>>;
      ai?: Partial<AiConfig>;
      messageBase?: string;
      signature?: string;
      dailyLimit?: number;
      offers?: Offer[];
      defaultCity?: string;
      ownerName?: string;
    }>(req);
    const patch: Partial<Settings> = {};
    if (b.voice) {
      const current = (await publicSettings()).voice;
      patch.voice = { ...current };
      for (const field of ["fishVoiceId", "studioUrl", "studioVoice", "studioModel"] as const) {
        if (typeof b.voice[field] === "string") patch.voice[field] = b.voice[field]!.trim().slice(0, 500);
      }
      if (typeof b.voice.timbre === "string" && /^(pt-br-[a-z]+-\d{1,2}|fish:[a-f0-9]{32})$/.test(b.voice.timbre)) patch.voice.timbre = b.voice.timbre;
      if (Array.isArray(b.voice.minhas)) {
        const ids = new Set<string>();
        patch.voice.minhas = b.voice.minhas.flatMap((v) => {
          const id = idFish(String(v?.id ?? ""));
          if (!id || ids.has(id)) return [];
          ids.add(id);
          return [{ id, nome: String(v?.nome ?? "").trim().slice(0, 40) || "Sem nome" }];
        }).slice(0, 24);
      }
      if (patch.voice.studioUrl) studioEndpoint(patch.voice.studioUrl, "health");
    }
    if (b.keys) {
      const keys: Partial<Record<KeyName, string>> = {};
      for (const [k, v] of Object.entries(b.keys)) if (typeof v === "string") keys[k as KeyName] = v.trim();
      patch.keys = keys;
    }
    if (b.ai) {
      const cur = (await publicSettings()).ai;
      const provider = (b.ai.provider && b.ai.provider in PROVIDERS ? b.ai.provider : cur.provider) as AiConfig["provider"];
      const changedProvider = provider !== cur.provider;
      patch.ai = {
        provider,
        taskProviders: Object.fromEntries((["analysis", "chat"] as const).flatMap(task => {
          const id = b.ai?.taskProviders?.[task] ?? cur.taskProviders?.[task];
          return id && id in PROVIDERS ? [[task, id]] : [];
        })),
        escada: typeof b.ai.escada === "boolean" ? b.ai.escada : cur.escada ?? true,
        fallbackEnabled: typeof b.ai.fallbackEnabled === "boolean" ? b.ai.fallbackEnabled : cur.fallbackEnabled ?? true,
        baseUrl: (b.ai.baseUrl ?? (changedProvider ? PROVIDERS[provider].baseUrl : cur.baseUrl)).trim(),
        model: (b.ai.model ?? (changedProvider ? PROVIDERS[provider].suggested[0] ?? "" : cur.model)).trim(),
        webModel: (b.ai.webModel ?? (changedProvider ? PROVIDERS[provider].web ?? "" : cur.webModel ?? "")).trim(),
      };
    }
    if (typeof b.messageBase === "string") patch.messageBase = b.messageBase.slice(0, 1200);
    if (typeof b.signature === "string") patch.signature = b.signature.slice(0, 80);
    if (typeof b.dailyLimit === "number") patch.dailyLimit = Math.max(1, Math.min(200, Math.round(b.dailyLimit)));
    if (Array.isArray(b.offers)) patch.offers = b.offers.filter((o) => o?.nome).slice(0, 20);
    if (typeof b.defaultCity === "string") patch.defaultCity = b.defaultCity.slice(0, 80);
    if (typeof b.ownerName === "string" && b.ownerName.trim()) patch.ownerName = b.ownerName.trim().slice(0, 40);
    await saveSettings(patch);
    return ok({ settings: await publicSettings() });
  } catch (e) {
    return fail(e);
  }
}
