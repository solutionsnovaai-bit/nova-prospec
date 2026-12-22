"use client";
import { useEffect, useState } from "react";
import { api, relTime } from "@/lib/client";
import { Spinner, toast } from "./ui";

type Run = { at: string; scope: string; searches: { q: string; found: number; saved: number; error?: string }[] };
type State = { enabled: boolean; min: number; perDayBr: number; perDayIntl: number; maxQueue: number; runs: Run[] };

/** Cartão do radar automático: liga/desliga, mostra a última rodada e roda na hora. */
export function AutoRadarCard({ onSaved }: { onSaved?: () => void }) {
  const [st, setSt] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [fila, setFila] = useState<number | null>(null);
  useEffect(() => {
    api<{ state: State; fila: number }>("/api/cron/radar", { method: "POST", json: {} }).then((r) => { setSt(r.state); setFila(r.fila); }).catch(() => undefined);
  }, []);
  if (!st) return null;
  const last = st.runs[0];
  const saved = last?.searches.reduce((s, x) => s + x.saved, 0) ?? 0;
  const set = async (patch: Partial<State> & { run?: "br" | "intl" | "obra" | "all" }) => {
    setBusy(true);
    try {
      const r = await api<{ state: State; saved?: number }>("/api/cron/radar", { method: "POST", json: patch });
      setSt(r.state);
      if (patch.run) {
        toast(`${r.saved ?? 0} leads quentes salvos`);
        onSaved?.();
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel auto">
      <header>
        <button className="liga" role="switch" aria-checked={st.enabled} disabled={busy} onClick={() => set({ enabled: !st.enabled })} aria-label="Radar automático"><i /></button>
        <div>
          <h2>Radar automático</h2>
          <p className="dim">
            {st.enabled ? `Toda segunda às 8h: ${st.perDayBr} buscas no Brasil e ${st.perDayIntl} no mundo, só salva nota acima de ${st.min}.` : "Desligado. Ligue para ele buscar sozinho toda segunda às 8h."}
            {st.enabled && ` Pula a semana se houver mais de ${st.maxQueue} quentes esperando${fila !== null ? ` (hoje: ${fila})` : ""}.`}
            {last ? ` Última rodada ${relTime(last.at)}: ${last.searches.length ? `${saved} quentes em ${last.searches.length} buscas` : last.scope}.` : ""}
          </p>
        </div>
      </header>
      <div className="auto-ja">
        <span className="dim">{busy ? <><Spinner size={14} /> Buscando</> : "Rodar agora"}</span>
        <button className="btn" disabled={busy} onClick={() => window.confirm("Buscar agora no Brasil gasta até 4 buscas grátis. Continuar?") && set({ run: "br" })}>Brasil</button>
        <button className="btn" disabled={busy} onClick={() => window.confirm("Buscar agora no mundo gasta até 6 buscas grátis. Continuar?") && set({ run: "intl" })}>Mundo</button>
        <button className="btn" disabled={busy} onClick={() => window.confirm("Buscar engenharia, construtora e reformas gasta até 4 buscas grátis. Continuar?") && set({ run: "obra" })}>Engenharia</button>
      </div>
      {last && (
        <div className="ar-log">
          {last.searches.map((s, i) => (
            <span key={i} className={`chip ${s.saved ? "hot" : ""}`} title={s.error ?? `${s.found} encontrados`}>
              {s.q} <b>{s.error ? "erro" : `+${s.saved}`}</b>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
