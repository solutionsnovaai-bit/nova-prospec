import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { getKey } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

/** Passe curto para a conversa ao vivo: vale para uma sessão e vence sozinho. A chave nunca sai do servidor. */
export async function POST() {
  const g = await guard();
  if (g) return g;
  const key = (await getKey("gemini"))?.trim();
  if (!key) return NextResponse.json({ error: "Falta a chave do Gemini em Ajustes." }, { status: 503 });
  const at = (min: number) => new Date(Date.now() + min * 60000).toISOString().replace(/\.\d+Z$/, "Z");
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ uses: 1, expireTime: at(30), newSessionExpireTime: at(2) }),
      signal: AbortSignal.timeout(9000),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.name) {
      console.error("aovivo", r.status, JSON.stringify(j)?.slice(0, 300));
      return NextResponse.json({ error: "Voz ao vivo indisponível agora.", codigo: r.status }, { status: 503 });
    }
    return NextResponse.json({ passe: j.name }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Voz ao vivo indisponível agora." }, { status: 503 });
  }
}
