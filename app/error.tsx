"use client";

import { Mark } from "@/components/Mark";

export default function ErrorBoundary() {
  return (
    <main style={{
      minHeight: "100dvh", display: "grid", placeItems: "center",
      padding: "24px", background: "#171719", color: "#f5f3ed",
      boxSizing: "border-box"
    }}>
      <section role="alert" style={{
        width: "100%", maxWidth: 440, padding: "32px 24px",
        boxSizing: "border-box", textAlign: "center",
        border: "1px solid #35343a", borderRadius: 16, background: "#202023"
      }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 24 }}>
          <Mark size={190} />
        </div>
        <p style={{ color: "#d6b25e", fontSize: 12, letterSpacing: 2, fontWeight: 600 }}>
          CONEXÃO TEMPORARIAMENTE INDISPONÍVEL
        </p>
        <h1 style={{ fontSize: 24, lineHeight: 1.3, margin: "16px 0 12px" }}>
          Não foi possível carregar o painel.
        </h1>
        <p style={{ color: "#bcb9b3", fontSize: 15, lineHeight: 1.6 }}>
          Tente novamente. O acesso continua protegido e nenhuma alteração nos seus dados é feita por esta tela.
        </p>
        <button className="btn primary" type="button"
          onClick={() => window.location.reload()}
          style={{ width: "100%", justifyContent: "center", minHeight: 44, marginTop: 20 }}>
          Tentar novamente
        </button>
      </section>
    </main>
  );
}
