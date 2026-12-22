"use client";
import { useEffect, useState } from "react";
import Boneco from "@/components/Boneco";
import { Galaxia } from "@/components/Galaxia";
import { api } from "@/lib/client";

export function LoginForm({ hasPassword }: { hasPassword: boolean }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [dia, setDia] = useState(false);
  const setup = !hasPassword;
  useEffect(() => setDia(document.documentElement.dataset.tema === "dia"), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (setup && pw !== pw2) return setErr("As senhas não batem.");
    setBusy(true);
    try {
      await api("/api/auth", { method: "POST", json: { password: pw, mode: setup ? "setup" : "login" } });
      window.location.href = "/";
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não deu.");
      setBusy(false);
    }
  };

  return (
    <div className="entrar">
      <Galaxia dia={dia} />
      <div className="entrar-boneco">
        <span className="atras" aria-hidden>NOVA</span>
        <Boneco tam={560} estado={busy ? "pensando" : "segue"} sombra={0.5} />
      </div>
      <form className="panel" onSubmit={submit}>
        <h1>{setup ? "Crie sua senha" : "Bem-vindo de volta"}</h1>
        <p className="dim">{setup ? "Ela protege o painel e as suas chaves." : "A Nova já está com o dia pronto."}</p>
        <label className="field">
          <span>Senha</span>
          <input className="input" type="password" autoFocus autoComplete={setup ? "new-password" : "current-password"} value={pw} onChange={(e) => setPw(e.target.value)} minLength={6} required />
        </label>
        {setup && (
          <label className="field">
            <span>Repita a senha</span>
            <input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} minLength={6} required />
          </label>
        )}
        {err && <div className="notice neg" role="alert">{err}</div>}
        <button className="btn gold cheia" disabled={busy}>{busy ? "Entrando" : setup ? "Criar senha e entrar" : "Entrar"}</button>
      </form>
    </div>
  );
}
