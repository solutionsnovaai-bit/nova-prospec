import "@fontsource-variable/figtree";
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Nova Prospec",
  description: "Radar de prospecção da Nova",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#04160F",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/* O tema entra antes da primeira pintura, para a tela não piscar. */
const TEMA = `try{if(localStorage.getItem("np_tema")==="dia")document.documentElement.dataset.tema="dia"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
