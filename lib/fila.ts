import { regionTier } from "./regions";
import { isPriorityLead } from "./score";
import type { Lead } from "./types";

/** Regras de quem chamar e quando: um lugar só para a tela inicial, a tela Leads e a voz. */
const DAY = 86400000;
export const enviadas = (l: Lead) => (l.history ?? []).filter((h) => h.type === "mensagem").length;
export const ultimaEnviada = (l: Lead) => new Date((l.history ?? []).find((h) => h.type === "mensagem")?.at ?? l.contactedAt ?? 0).getTime();
const regiao = (l: Lead) => {
  const t = regionTier(`${l.district ?? ""} ${l.address ?? ""} ${l.city ?? ""}`) ?? regionTier(l.query);
  return t === "prioridade" ? 0 : t === "regional" ? 2 : 1;
};
const vale = (l: Lead) => !l.optOut && l.source !== "exemplo";

/** Prévia pronta primeiro, depois região, celular e score. */
export function filaDeHoje(leads: Lead[]) {
  return leads
    .filter((l) => vale(l) && ["novo", "qualificado", "demo"].includes(l.status) && l.phoneE164)
    .sort((a, b) => Number(isPriorityLead(b)) - Number(isPriorityLead(a)) || Number(!!b.demoUrl) - Number(!!a.demoUrl) || regiao(a) - regiao(b) || Number(b.phoneKind === "celular") - Number(a.phoneKind === "celular") || b.score - a.score);
}
/** Cadência: 2ª mensagem depois de 2 dias, última depois de mais 4. */
export function paraRetomar(leads: Lead[]) {
  return leads.filter((l) => vale(l) && l.status === "abordado" && enviadas(l) < 3 && Date.now() - ultimaEnviada(l) > (enviadas(l) <= 1 ? 2 : 4) * DAY).sort((a, b) => ultimaEnviada(a) - ultimaEnviada(b));
}
/** Três mensagens sem resposta: esfriou. */
export function esfriaram(leads: Lead[]) {
  return leads.filter((l) => vale(l) && l.status === "abordado" && enviadas(l) >= 3 && Date.now() - ultimaEnviada(l) > 4 * DAY);
}
export function enviadasHoje(leads: Lead[]) {
  const s = new Date();
  s.setHours(0, 0, 0, 0);
  return leads.filter((l) => vale(l) && l.history?.some((h) => h.type === "mensagem" && new Date(h.at) >= s)).length;
}
/** A mensagem de quem já foi chamado e não respondeu. */
export const mensagemRetomada = (l: Lead) =>
  enviadas(l) <= 1
    ? `Oi! Passando pra saber se você conseguiu ver a prévia que te mandei da ${l.name}. Posso te explicar em 2 minutos como ficaria?`
    : `Oi! Última mensagem pra não te incomodar: a prévia da ${l.name} fica no ar só mais alguns dias. Quer que eu te mostre numa conversa de 15 minutos ou prefere que eu encerre por aqui?`;
