import { guard } from "@/lib/auth";
import { fail, ok } from "@/lib/http";
import { getKey } from "@/lib/settings";
import { idFish } from "@/lib/vozes";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

type Modelo = { _id?: string; title?: string; type?: string; state?: string };

/** ?voz=link ou ID: devolve o nome dela no Fish. Sem nada: as vozes da conta dele. Só leitura, não gasta nada. */
export async function GET(req: Request) {
  const g = await guard();
  if (g) return g;
  try {
    const chave = (await getKey("fish"))?.trim();
    if (!chave) return fail(Object.assign(new Error("Falta a chave do Fish Audio em Ajustes → Chaves."), { status: 400 }));
    const pede = async (caminho: string) => {
      const r = await fetch(`https://api.fish.audio/model${caminho}`, { headers: { Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(9000), redirect: "error" });
      if (!r.ok) throw Object.assign(new Error(r.status === 401 ? "O Fish recusou a chave. Gere outra e salve em Chaves." : r.status === 404 ? "O Fish não achou essa voz." : `O Fish não respondeu (${r.status}).`), { status: r.status === 404 ? 404 : 503 });
      return r.json();
    };
    const q = new URL(req.url).searchParams.get("voz");
    if (q !== null) {
      const id = idFish(q);
      if (!id) return fail(Object.assign(new Error("Cole o link da voz ou o ID de 32 letras e números."), { status: 400 }));
      const m = (await pede(`/${id}`)) as Modelo;
      return ok({ voz: { id, nome: String(m.title ?? "").trim().slice(0, 40) || "Sem nome" } });
    }
    const l = (await pede("?self=true&page_size=30&sort_by=created_at")) as { items?: Modelo[] };
    return ok({ vozes: (l.items ?? []).filter((m) => m._id && m.type !== "svc" && m.state !== "failed").map((m) => ({ id: m._id!, nome: String(m.title ?? "").trim().slice(0, 40) || "Sem nome" })) });
  } catch (e) {
    return fail(e, 503);
  }
}
