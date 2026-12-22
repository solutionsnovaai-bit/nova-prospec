"use client";
import Boneco from "@/components/Boneco";

export default function ErrorBoundary() {
  return (
    <main className="entrar">
      <section role="alert" className="nada">
        <Boneco tam={300} estado="jeito" vivo sombra={0.45} />
        <h1>O painel não abriu</h1>
        <p>Pode ser a conexão. Seus dados continuam guardados.</p>
        <button className="btn gold" type="button" onClick={() => window.location.reload()}>Tentar de novo</button>
      </section>
    </main>
  );
}
