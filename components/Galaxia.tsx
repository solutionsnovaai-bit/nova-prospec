"use client";
import { useEffect, useRef, useState } from "react";

/** O fundo do painel: a galáxia da marca em vídeo no escuro e a galáxia clara de dia. */
const POSTER = "https://d8j0ntlcm91z4.cloudfront.net/user_34imSY1MU9eMUrKGNUV5ULpEPmX/hf_20261118_031946_cded3cb2-946e-4876-b7bb-53c8018dc0e3.png";
const VIDEO = "https://d8j0ntlcm91z4.cloudfront.net/user_34imSY1MU9eMUrKGNUV5ULpEPmX/hf_20261118_032010_b44a7e63-b5fa-48a1-a905-579c0cd04d19.mp4";

export function Galaxia({ dia, quieta = false }: { dia: boolean; quieta?: boolean }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const calma = useRef(quieta);
  calma.current = quieta;
  const [parado, setParado] = useState(true);
  useEffect(() => {
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setParado(matchMedia("(prefers-reduced-motion: reduce)").matches || !!save);
    const v = () => {
      if (document.hidden) ref.current?.pause();
      else if (!calma.current) ref.current?.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", v);
    return () => document.removeEventListener("visibilitychange", v);
  }, []);
  /* Nas telas cheias de cartões o vídeo descansa: vidro sobre fundo parado roda liso em qualquer computador. */
  useEffect(() => {
    if (quieta) ref.current?.pause();
    else if (!document.hidden) ref.current?.play().catch(() => undefined);
  }, [quieta, dia, parado]);
  return (
    <div className="cena" aria-hidden>
      <div className="noite" style={{ background: `url(${POSTER}) center/cover, url(/nova/cena-noite.webp) center/cover` }}>
        {!parado && !dia && <video ref={ref} src={VIDEO} poster={POSTER} autoPlay muted loop playsInline preload="auto" />}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="dia" src="/nova/galaxia-dia.webp" alt="" />
    </div>
  );
}
