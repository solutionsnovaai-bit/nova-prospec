"use client";
import { Check, ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { outrasDores, Pains, Score, Spinner, toast, WebLabel } from "./ui";
import { api, fmt, useLeads, useSettings, useUsage } from "@/lib/client";
import { useDesliza } from "@/lib/movimento";
import Boneco from "./Boneco";
import { AutoRadarCard } from "./AutoRadarCard";
import { ProductPreview } from "./product-preview";
import { NICHES } from "@/lib/niches";
import { REGIONS } from "@/lib/regions";
import { COUNTRIES, INTL_NICHES, REGION_LABEL, intlNicheId, intlQuery, type Region } from "@/lib/countries";
import type { FoundPlace, SourceId } from "@/lib/types";

/* A trilha de circuito da marca: cresce com o número real de sites conferidos. */
const TRILHA = "M2 11H120L132 3H250L262 19H380L392 11H598";
type Src = "auto" | "serpapi" | "serper" | "searchapi" | "osm";
const QUICK = ["engenharia", "construtora", "reformas", "advocacia-trabalhista", "advocacia-previdenciaria", "advocacia-bancaria", "advocacia", "odontologia", "estetica-premium", "energia-solar", "imobiliaria", "escola", "autoescola", "seminovos", "seguros", "credito", "contabilidade", "consorcio"];

export function RadarView({ intl = false }: { intl?: boolean }) {
  const { settings } = useSettings();
  const { usage, reload: reloadUsage } = useUsage();
  const { reload: reloadLeads } = useLeads();
  const [niche, setNiche] = useState("");
  const [location, setLocation] = useState("");
  const [source, setSource] = useState<Src>("auto");
  const [busy, setBusy] = useState(false);
  const [auditing, setAuditing] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<FoundPlace[]>([]);
  const [meta, setMeta] = useState<{ used?: SourceId; note?: string; hasMore?: boolean; page: number; q?: { niche: string; nicheId?: string; location: string } }>({ page: 0 });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [onlyMobile, setOnlyMobile] = useState(false);
  const [onlyNoSite, setOnlyNoSite] = useState(false);
  const [conf, setConf] = useState<[number, number] | null>(null);
  const [err, setErr] = useState("");
  const [region, setRegion] = useState<Region>("americas");
  const [country, setCountry] = useState("us");
  const [intlNiche, setIntlNiche] = useState("cleaning");
  const cty = COUNTRIES.find((c) => c.id === country) ?? COUNTRIES[0];

  const nicheId = intl ? undefined : NICHES.find((n) => n.label.toLowerCase() === niche.trim().toLowerCase())?.id;
  const loc = location.trim() || (intl ? cty.cities[0] : settings?.defaultCity) || "";
  const places = loc.split(";").map((s) => s.trim()).filter(Boolean);

  const auditBatch = async (list: FoundPlace[]) => {
    const own = (p: FoundPlace) => ["proprio", "construtor"].includes(p.websiteKind);
    // audita quem tem site e confere (grátis) se quem aparece "sem site" não tem mesmo
    const need = list.filter((p) => (own(p) ? p.website && !p.audit : !p.siteCheck));
    if (need.length) setConf([0, need.length]);
    for (let i = 0; i < need.length; i += 6) {
      const chunk = need.slice(i, i + 6);
      setAuditing((s) => new Set([...s, ...chunk.map((c) => c.id)]));
      try {
        const r = await api<{ places: FoundPlace[] }>("/api/audit", { method: "POST", json: { places: chunk } });
        const map = new Map(r.places.map((p) => [p.id, p]));
        setResults((cur) => cur.map((p) => (map.has(p.id) ? { ...map.get(p.id)!, saved: p.saved } : p)));
      } catch {
        /* segue sem auditoria */
      } finally {
        setAuditing((s) => {
          const n = new Set(s);
          chunk.forEach((c) => n.delete(c.id));
          return n;
        });
      }
      setConf([Math.min(i + 6, need.length), need.length]);
    }
    /* A ordem muda uma vez só, no fim: os cartões deslizam para o lugar em vez de piscar a cada lote. */
    setConf(null);
    setResults((cur) => [...cur].sort((a, b) => b.score - a.score));
  };

  const run = async (page = 0, q: { niche: string; nicheId?: string; location: string } = { niche: niche.trim() || (intl ? intlQuery(intlNiche, cty.lang) ?? "" : NICHES.find((n) => n.id === nicheId)?.label || ""), nicheId, location: loc }) => {
    if (!q.niche) return setErr("Escolha ou digite um nicho.");
    if (!q.location) return setErr("Digite o bairro e a cidade.");
    const locs = q.location.split(";").map((s) => s.trim()).filter(Boolean);
    if (locs.length > 1 && page === 0 && source !== "osm" && !window.confirm(`Isso vai usar ${locs.length} buscas da cota grátis (uma por bairro). Continuar?`)) return;
    setErr("");
    setBusy(true);
    if (page === 0) {
      setResults([]);
      setSel(new Set());
    }
    try {
      let all: FoundPlace[] = page === 0 ? [] : results;
      let last: { used?: SourceId; note?: string; hasMore?: boolean } = {};
      for (const l of locs) {
        const r = await api<{ places: FoundPlace[]; used: SourceId; note?: string; hasMore: boolean }>("/api/search", {
          method: "POST",
          json: { niche: q.niche, nicheId: intl ? intlNicheId(intlNiche) : q.nicheId, location: l, source, page, country: intl ? country : undefined },
        });
        const seen = new Set(all.map((p) => p.id));
        all = [...all, ...r.places.filter((p) => !seen.has(p.id))].sort((a, b) => b.score - a.score);
        setResults(all);
        last = r;
      }
      setMeta({ ...last, page, q: { ...q } });
      reloadUsage();
      if (!all.length) toast("Nenhum resultado. Tente outro termo ou um bairro vizinho.");
      await auditBatch(all);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erro na busca");
    } finally {
      setBusy(false);
    }
  };

  const visible = useMemo(
    () => results.filter((p) => (!onlyMobile || p.phoneKind === "celular") && (!onlyNoSite || p.pains.includes("sem_site") || p.pains.includes("site_fraco"))),
    [results, onlyMobile, onlyNoSite],
  );

  const grade = useRef<HTMLDivElement>(null);
  useDesliza(grade, visible);

  const save = async (list: FoundPlace[]) => {
    if (!list.length) return;
    try {
      const r = await api<{ saved: number }>("/api/leads", { method: "POST", json: { places: list } });
      const ids = new Set(list.map((p) => p.id));
      setResults((cur) => cur.map((p) => (ids.has(p.id) ? { ...p, saved: true } : p)));
      setSel(new Set());
      reloadLeads();
      toast(`${r.saved} salvos na base`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro ao salvar", true);
    }
  };

  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const u = (id: SourceId) => usage?.find((x) => x.id === id);
  const srcLabel = (id: Src) => {
    if (id === "auto") return "Automático";
    const x = u(id as SourceId);
    if (id === "osm") return "OpenStreetMap";
    if (!x?.configured) return `${x?.label ?? id} · sem chave`;
    return `${x.label} · ${x.left === null || x.left === undefined ? "—" : fmt.format(x.left)}`;
  };
  const hot = visible.filter((p) => p.temperature === "quente" && !p.saved);

  return (
    <>
      <div className="varre">
        <form className="varre-form panel" onSubmit={(e) => { e.preventDefault(); run(0); }}>
          <label className="field">
            <span>O que procurar</span>
            <input className="input" list={intl ? undefined : "nichos"} placeholder={intl ? `${intlQuery(intlNiche, cty.lang)} (ou no idioma local)` : "Advocacia trabalhista"} value={niche} onChange={(e) => setNiche(e.target.value)} />
            <datalist id="nichos">{NICHES.map((n) => <option key={n.id} value={n.label} />)}</datalist>
          </label>
          <div className="chips rola">
            {intl
              ? INTL_NICHES.map((n) => <button type="button" key={n.id} className="chip" aria-pressed={intlNiche === n.id && !niche} onClick={() => { setIntlNiche(n.id); setNiche(""); }}>{n.label}</button>)
              : QUICK.map((id) => { const n = NICHES.find((x) => x.id === id)!; return <button type="button" key={id} className="chip" aria-pressed={nicheId === id} onClick={() => setNiche(n.label)}>{n.label}</button>; })}
          </div>
          {intl && (
            <div className="field">
              <span>Onde no mundo</span>
              <div className="dupla">
                <select className="select" aria-label="Região" value={region} onChange={(e) => { const r = e.target.value as Region; setRegion(r); const first = COUNTRIES.find((c) => c.region === r); if (first) { setCountry(first.id); setLocation(""); } }}>
                  {(Object.keys(REGION_LABEL) as Region[]).map((r) => <option key={r} value={r}>{REGION_LABEL[r]}</option>)}
                </select>
                <select className="select" aria-label="País" value={country} onChange={(e) => { setCountry(e.target.value); setLocation(""); }}>
                  {COUNTRIES.filter((c) => c.region === region).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          )}
          <label className="field">
            <span>{intl ? `Cidade em ${cty.name}` : "Bairro e cidade"}</span>
            <input className="input" placeholder={intl ? cty.cities[0] : "Tatuapé, São Paulo"} value={location} onChange={(e) => setLocation(e.target.value)} />
          </label>
          <div className="chips rola">
            {(intl ? cty.cities : REGIONS.prioridade).map((c) => <button type="button" key={c} className="chip" aria-pressed={location === c} onClick={() => setLocation(c)}>{c.split(",")[0]}</button>)}
          </div>
          <button className="btn gold cheia" disabled={busy}>{busy ? <Spinner /> : <Search size={17} />} {busy ? "Varrendo" : "Buscar empresas"}</button>
          {err && <div className="notice neg">{err}</div>}
          <p className="dim">
            {source === "osm" ? "Fonte aberta: sem gastar cota, mas com menos telefones e sem avaliações." : `Até 20 empresas por busca, 1 crédito grátis${places.length > 1 ? ` por bairro (${places.length} no total)` : ""}.`}
            {intl && <> A mensagem sai em {({ en: "inglês", es: "espanhol", ptpt: "português de Portugal", fr: "francês", de: "alemão", it: "italiano", nl: "holandês", tr: "turco", ar: "árabe", id: "indonésio", ja: "japonês", ko: "coreano", pt: "português" } as const)[cty.lang]}; moeda {cty.currency}.{(cty.id === "jp" || cty.id === "kr") && " Lá quase ninguém usa WhatsApp, espere menos respostas."}</>}
          </p>
          <details className="mais">
            <summary>Mais regiões e fontes <ChevronDown size={16} /></summary>
            <div>
              {!intl && ([["SP e interior", REGIONS.cidades], ["Brasil", REGIONS.brasil], ["Regional SP", REGIONS.regional]] as const).map(([label, list]) => (
                <div key={label} className="field"><span>{label}</span><div className="chips">{list.map((r) => <button type="button" key={r} className="chip" aria-pressed={location === r} onClick={() => setLocation(r)}>{r.split(",")[0]}</button>)}</div></div>
              ))}
              <label className="field">
                <span>Fonte da busca</span>
                <select className="select" value={source} onChange={(e) => setSource(e.target.value as Src)}>
                  {((intl ? ["auto", "serpapi", "serper", "searchapi"] : ["auto", "serpapi", "serper", "searchapi", "osm"]) as Src[]).map((x) => <option key={x} value={x}>{srcLabel(x)}</option>)}
                </select>
              </label>
              <p className="dim">Para vários bairros numa busca só, separe com ponto e vírgula.</p>
            </div>
          </details>
        </form>
        <div className="varre-lado">
          {!results.length && !busy && (
            <section className="varre-vazio">
              <span className="atras" aria-hidden>{intl ? "MUNDO" : "RADAR"}</span>
              <Boneco tam={420} estado="segue" sombra={0.5} />
              <p>{intl ? "Escolha o país e o tipo de negócio. Eu busco no idioma de lá." : "Escolha o nicho e o bairro. Eu trago quem mais precisa de você."}</p>
            </section>
          )}
          {!results.length && !busy && <AutoRadarCard onSaved={reloadLeads} />}
          {(results.length > 0 || busy) && (
            <section className="achados">
              <header>
                <h2>{busy && !results.length ? "Varrendo o mapa" : `${visible.length} negócios`}</h2>
                {meta.q && <span className="dim">{meta.q.niche}, {meta.q.location}</span>}
                <div className="chips">
                  <button className="chip" aria-pressed={onlyMobile} onClick={() => setOnlyMobile((v) => !v)}>Só celular</button>
                  <button className="chip" aria-pressed={onlyNoSite} onClick={() => setOnlyNoSite((v) => !v)}>Sem site ou site fraco</button>
                </div>
              </header>
              {conf && <p className="trilha" role="status" style={{ "--p": conf[0] / conf[1] } as CSSProperties}><i aria-hidden>{[0, 1].map((x) => <svg key={x} viewBox="0 0 600 22" preserveAspectRatio="none"><path d={TRILHA} /></svg>)}</i><span>{conf[0]} de {conf[1]} sites conferidos</span></p>}
              {meta.note && <div className="notice">{meta.note}</div>}
              {busy && !results.length ? (
                <div className="varrendo"><Boneco tam={260} estado="pensando" sombra={0.45} /><p>Procurando telefone, site e nota de cada um.</p></div>
              ) : (
                <div className="cartoes" ref={grade}>
                  {visible.map((p) => (
                    <article key={p.id} data-id={p.id} className="cartao panel" data-sel={sel.has(p.id) || undefined} data-salvo={p.saved || undefined}>
                      <button className="cartao-toca" onClick={() => !p.saved && toggle(p.id)} aria-pressed={sel.has(p.id)} aria-label={p.saved ? `${p.name}, já está na base` : `Selecionar ${p.name}`} disabled={p.saved}>
                        <Score value={p.score} temp={p.temperature} />
                        <span>
                          <b>{p.name}</b>
                          <small>{[p.category, p.district || p.address].filter(Boolean).join(" · ")}</small>
                        </span>
                        <i className="marca">{(p.saved || sel.has(p.id)) && <Check size={15} strokeWidth={3} />}</i>
                      </button>
                      <div className="cartao-dados">
                        <span>{p.phone ? <><span className="num">{p.phone}</span> {p.phoneKind === "celular" ? "celular" : "fixo"}</> : "Sem telefone"}</span>
                        <span>{p.rating ? `Nota ${p.rating.toFixed(1)}, ${fmt.format(p.reviews ?? 0)} avaliações` : "Sem avaliações"}</span>
                        <span>{auditing.has(p.id) ? <><Spinner size={12} /> Conferindo o site</> : <WebLabel l={p} />}</span>
                      </div>
                      {outrasDores(p).length > 0 && <Pains pains={outrasDores(p)} max={3} />}
                      <ProductPreview place={p} />
                    </article>
                  ))}
                </div>
              )}
              {meta.hasMore && !busy && <button className="btn" onClick={() => meta.q && run(meta.page + 1, meta.q)}>Mais 20 resultados (1 crédito)</button>}
              {busy && results.length > 0 && <p className="dim"><Spinner /> Buscando mais</p>}
            </section>
          )}
        </div>
      </div>

      {results.length > 0 && (
        <div className="sel-bar">
          <span className="dim" style={{ marginRight: "auto" }}>
            {sel.size ? `${sel.size} selecionados` : `${hot.length} quentes ainda fora da base`}
          </span>
          {sel.size > 0 && (
            <button className="btn sm" onClick={() => setSel(new Set())}>
              Limpar
            </button>
          )}
          <button className="btn sm" disabled={!hot.length} onClick={() => save(hot)}>
            Salvar os {hot.length} quentes
          </button>
          <button className="btn sm gold" disabled={!sel.size} onClick={() => save(results.filter((p) => sel.has(p.id)))}>
            Salvar selecionados
          </button>
          <Link href={intl ? "/leads?origem=intl" : "/leads?origem=br"} className="btn sm ghost">Ver na base</Link>
        </div>
      )}
    </>
  );
}
