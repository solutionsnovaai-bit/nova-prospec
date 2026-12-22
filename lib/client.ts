"use client";
import useSWR, { mutate } from "swr";
import { countryById, countryByPhone, langByPhone } from "./countries";
import { CLEANING_RX, DIASPORA_SITE, ENGENHARIA_SITE, intlMessage, siteVariant } from "./messages";
import { caseLine, greeting, guessNiche } from "./niches";
import { isSiteOffer } from "./score";
import type { Lead, ProviderUsage, PublicSettings } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init?.json !== undefined ? { "Content-Type": "application/json" } : {}), ...(init?.headers ?? {}) },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    cache: "no-store",
  });
  const j = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth")) {
    window.location.href = "/entrar";
  }
  if (!res.ok) throw new ApiError((j as { error?: string }).error ?? `Erro ${res.status}`, res.status);
  return j as T;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fetcher = (url: string): Promise<any> => api(url);

export function useLeads() {
  const r = useSWR<{ leads: Lead[] }>("/api/leads", fetcher, { revalidateOnFocus: true });
  return { leads: r.data?.leads, error: r.error as Error | undefined, isLoading: r.isLoading, reload: r.mutate };
}

export function useLead(id: string) {
  const r = useSWR<{ lead: Lead }>(`/api/leads/${encodeURIComponent(id)}`, fetcher);
  return { lead: r.data?.lead, error: r.error as Error | undefined, isLoading: r.isLoading, reload: r.mutate };
}

export interface ProviderInfo {
  label: string;
  baseUrl: string;
  suggested: string[];
  signup: string;
  web?: string;
}

export function useSettings() {
  const r = useSWR<{ settings: PublicSettings; providers: Record<string, ProviderInfo> }>("/api/settings", fetcher);
  return { settings: r.data?.settings, providers: r.data?.providers, error: r.error as Error | undefined, reload: r.mutate };
}

export function useUsage() {
  const r = useSWR<{ providers: ProviderUsage[] }>("/api/usage", fetcher, { revalidateOnFocus: false });
  return { usage: r.data?.providers, reload: r.mutate };
}

/** Atualiza um lead no cache da lista sem recarregar tudo. */
export function patchLeadCache(lead: Lead) {
  mutate(
    "/api/leads",
    (cur: { leads: Lead[] } | undefined) => {
      if (!cur) return cur;
      const has = cur.leads.some((l) => l.id === lead.id);
      return { leads: has ? cur.leads.map((l) => (l.id === lead.id ? lead : l)) : [lead, ...cur.leads] };
    },
    { revalidate: false },
  );
  mutate(`/api/leads/${encodeURIComponent(lead.id)}`, { lead }, { revalidate: false });
}

export function fillMessage(tpl: string, l: Lead, signature?: string) {
  // negócio brasileiro lá fora recebe a mensagem em português do Brasil
  const diaspora = guessNiche(`${l.category ?? ""} ${l.name}`, l.niche)?.group === "diaspora";
  const lang = diaspora ? "pt" : langByPhone(l.phoneE164);
  // fora do Brasil a oferta segue o site: sem site ou site ruim → site novo; site bom → IA no WhatsApp
  const variant = lang === "pt" && !diaspora ? "ai" : siteVariant(l);
  const cleaning = CLEANING_RX.test(`${l.category ?? ""} ${l.name}`) || l.niche === "limpeza";
  const intl = intlMessage(lang, l.name, variant, cleaning);
  if (intl) return intl; // fora do Brasil: mensagem pronta no idioma do país
  const projeto = l.ai?.projeto.tipo ? l.ai.projeto.tipo.toLowerCase() : "um site";
  const obra = lang === "pt" && isSiteOffer(l) ? siteVariant(l) : undefined;
  const fraco = l.pains?.includes("site_fraco");
  const caso = obra && (obra !== "ai" || fraco) ? ENGENHARIA_SITE[obra === "ai" ? "wa" : obra].replaceAll("{empresa}", l.name) : diaspora && variant !== "ai" ? DIASPORA_SITE[variant === "nosite" && cleaning ? "nositeClean" : variant].replaceAll("{empresa}", l.name) : caseLine(l.name, `${l.category ?? ""} ${l.name}`, l.niche);
  return tpl
    .replaceAll("{saud}", greeting())
    .replaceAll("{caso}", caso)
    .replaceAll("{empresa}", l.name)
    .replaceAll("{nome}", l.name)
    .replaceAll("{bairro}", l.district ?? "")
    .replaceAll("{projeto}", projeto)
    .replaceAll("{demo}", l.demoUrl ?? "[link da prévia]")
    .replaceAll("{assinatura}", signature ?? "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function relTime(iso?: string) {
  if (!iso) return "—";
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 60) return "agora";
  if (d < 3600) return `há ${Math.floor(d / 60)} min`;
  if (d < 86400) return `há ${Math.floor(d / 3600)} h`;
  const days = Math.floor(d / 86400);
  return days === 1 ? "ontem" : `há ${days} dias`;
}

export const fmt = new Intl.NumberFormat("pt-BR");

/** País do lead (pelo campo country ou pelo DDI); Brasil quando não tem. */
export function leadPlace(l: Pick<Lead, "country" | "phoneE164">) {
  const c = (l.country && l.country !== "br" ? countryById(l.country) : undefined) ?? countryByPhone(l.phoneE164);
  return c ? { flag: c.flag, name: c.name, currency: c.currency } : { flag: "", name: "Brasil", currency: "BRL" };
}

/** Link direto pro perfil da empresa no Google Maps (abre o app no celular). */
export function googleProfileUrl(l: Pick<Lead, "mapsUrl" | "name" | "city">) {
  const u = l.mapsUrl;
  if (!u) return undefined;
  const pid = u.match(/place_id:([\w-]+)/)?.[1];
  if (pid) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([l.name, l.city].filter(Boolean).join(" "))}&query_place_id=${pid}`;
  return u;
}

/** "Reformas · São Paulo"; fora do Brasil, com o país no fim. */
export const ondeFica = (l: Pick<Lead, "country" | "phoneE164" | "district" | "city">, oque?: string) => {
  const p = leadPlace(l);
  return [oque, l.district ?? l.city, p.name === "Brasil" ? "" : p.name].filter(Boolean).join(" · ");
};
