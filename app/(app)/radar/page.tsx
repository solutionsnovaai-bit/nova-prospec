"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Pilula from "@/components/Pilula";
import { RadarView } from "@/components/RadarView";

function Radar() {
  const sp = useSearchParams();
  const router = useRouter();
  const mundo = sp.get("mundo") === "1";
  return (
    <>
      <div className="titlerow">
        <h1>Radar</h1>
        <div className="troca grande" role="group" aria-label="Onde buscar">
          <Pilula />
          <button aria-pressed={!mundo} onClick={() => router.replace("/radar")}>Brasil</button>
          <button aria-pressed={mundo} onClick={() => router.replace("/radar?mundo=1")}>Mundo</button>
        </div>
      </div>
      <RadarView key={mundo ? "mundo" : "br"} intl={mundo} />
    </>
  );
}

export default function RadarPage() {
  return (
    <Suspense>
      <Radar />
    </Suspense>
  );
}
