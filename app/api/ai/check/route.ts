import { ESCADA, provaDegrau } from "@/lib/ai";
import { guard } from "@/lib/auth";
import { ok } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Prova cada degrau da escadinha com um pedido de verdade e diz quem está de pé. */
export async function POST() {
  const g = await guard();
  if (g) return g;
  return ok({ results: await Promise.all(ESCADA.chat.map(provaDegrau)) });
}
