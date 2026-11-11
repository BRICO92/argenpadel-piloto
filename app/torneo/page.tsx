"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { buildPadelIQState } from "../../lib/padeliq-engine";
import {
  ArrowLeft, Trophy, Radio, Table2, Users,
  Camera, ChevronRight, Share2, CalendarDays, MapPin, HelpCircle, Clock3, Swords
} from "lucide-react";
import styles from "./torneo.module.css";
import { buildTournamentRanking } from "../../lib/tournament-ranking";
import { resolveActiveTournamentId, tournamentLocalKey } from "../../lib/tournament-state";

const menu = [
  ["inicio", "Inicio", "Todo lo importante"],
  ["partidos", "Partidos", "Ahora y próximos"],
  ["clasificacion", "Clasificación", "Tabla + cuadro"],
  ["personas", "Personas", "Jugadores + parejas"],
] as const;

type TournamentPair={id:number|string;name:string;a?:number|string;b?:number|string;rating?:number;[key:string]:unknown};
type TournamentResult={id?:number|string;pairA?:number|string;pairB?:number|string;scoreA?:number|string;scoreB?:number|string;tbA?:number;tbB?:number;status?:string;stage?:number;knockout?:boolean;date?:string;[key:string]:unknown};
type TournamentSchedule={id?:number|string;date?:string;time?:string;court?:number|string;a?:string;b?:string;aId?:number|string;bId?:number|string;status?:string;source?:string;[key:string]:unknown};
type TournamentMeta={organizationId?:string;id?:string|number;name?:string;tournamentName?:string;clubName?:string;club?:string;type?:string;category?:string;gender?:string;duration?:string;date?:string;city?:string;status?:string;[key:string]:unknown};
type KnockoutMatch={a?:TournamentPair|null;b?:TournamentPair|null;winner?:number|string|null;scoreA?:number;scoreB?:number;tbA?:number;tbB?:number;[key:string]:unknown};
type TournamentState={tournament?:TournamentMeta;phase?:string;fixture?:{pairs?:TournamentPair[];rounds?:unknown[]};results?:TournamentResult[];schedule?:TournamentSchedule[];knockout?:{rounds?:KnockoutMatch[][];champion?:TournamentPair|null;closed?:boolean};[key:string]:unknown};
type LivePair={id:number|string;name:string;pos:number;pts:number;record:string;form:string[];iq:number};
type LiveRivalry={aName:string;bName:string;matches:number;winsA:number;winsB:number;lastScore:string};
type RivalryGroup={key:string;a:number;b:number;matches:TournamentResult[]};

export default function TorneoCentral() {
  const [active, setActive] = useState("inicio");
  const [livePairs, setLivePairs] = useState<LivePair[]>([]);
  const [liveMatches, setLiveMatches] = useState<Array<{id?: number|string; date?: string; time: string; court: string; a: string; b: string; live: boolean; status?: string; source?: string}>>([]);
  const [liveResults, setLiveResults] = useState<TournamentResult[]>([]);
  const [liveKnockout, setLiveKnockout] = useState<TournamentState["knockout"]|null>(null);
  const [liveTournament, setLiveTournament] = useState<TournamentMeta|null>(null);
  const [liveChampion, setLiveChampion] = useState<TournamentPair|null>(null);
  const [livePlayers, setLivePlayers] = useState<Array<{id:string;name:string;pairId:number|string;pairName:string}>>([]);
  const [liveRivalry, setLiveRivalry] = useState<LiveRivalry|null>(null);
  const [selectionRequired, setSelectionRequired] = useState(false);


  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      try {
        const requestedTournamentId = typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("tournamentId")?.trim() || ""
          : "";
        let selectedOrganizationId = typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("organizationId")?.trim() || ""
          : "";
        const selectedOrganizationSlug = typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("organizationSlug")?.trim().toLowerCase() || ""
          : "";
        let activeTournamentId = requestedTournamentId;
        if (!activeTournamentId && supabase) {
          setSelectionRequired(true);
          return;
        }
        if (!activeTournamentId) activeTournamentId = await resolveActiveTournamentId();
        if (!activeTournamentId) return;
        let config:TournamentMeta|null = null;
        if (!supabase) {
          try {
            const rawConfig = localStorage.getItem("argenpadel-pilot-config");
            const localConfig = rawConfig ? JSON.parse(rawConfig) : null;
            const localConfigId = String(localConfig?.id || localConfig?.createdAt || "");
            if (!requestedTournamentId || requestedTournamentId === localConfigId) config = localConfig;
          } catch {}
        }
        if (supabase) {
          let registryQuery = supabase
            .from("public_tournament_registry")
            .select("organization_id,organization_slug,organization_name,id,name,type,category,gender,phase,created_at,courts,config")
            .eq("id", activeTournamentId);
          if (selectedOrganizationId) registryQuery = registryQuery.eq("organization_id", selectedOrganizationId);
          if (selectedOrganizationSlug) registryQuery = registryQuery.eq("organization_slug", selectedOrganizationSlug);
          const { data: registryRow, error: registryError } = await registryQuery.maybeSingle();
          if (registryError) throw registryError;
          if (!registryRow) return;
          selectedOrganizationId = String(registryRow.organization_id || "");
            const safeConfig = registryRow.config && typeof registryRow.config === "object" ? registryRow.config : {};
            config = {
              ...safeConfig,
              organizationId: selectedOrganizationId,
              organizationSlug: registryRow.organization_slug,
              id: registryRow.id,
              name: registryRow.name,
              tournamentName: safeConfig.tournamentName || registryRow.name,
              clubName: safeConfig.clubName,
              type: registryRow.type,
              category: registryRow.category,
              gender: registryRow.gender,
              courts: registryRow.courts,
            };
        }
        if (!supabase && requestedTournamentId && !config) {
          try {
            const rawRegistry = localStorage.getItem("argenpadel-tournament-registry");
            const registry = rawRegistry ? JSON.parse(rawRegistry) : [];
            const match = Array.isArray(registry)
              ? registry.find((item) => String(item?.id || "") === requestedTournamentId)
              : null;
            config = match?.config || match || null;
          } catch {}
        }
        let state:TournamentState|null = null;
        if (supabase) {
          let stateQuery = supabase
            .from("public_tournament_state")
            .select("organization_id,organization_name,tournament_id,phase,tournament,fixture,results,schedule,knockout")
            .eq("tournament_id", activeTournamentId);
          if (selectedOrganizationId) stateQuery = stateQuery.eq("organization_id", selectedOrganizationId);
          const { data, error } = await stateQuery.maybeSingle();
          if (error) throw error;
          if (data) state = {
            tournamentId: data.tournament_id,
            phase: data.phase,
            tournament: data.tournament,
            fixture: data.fixture,
            results: data.results,
            schedule: data.schedule,
            knockout: data.knockout,
          };
        }
        if (!state && !supabase) {
          const raw = localStorage.getItem(tournamentLocalKey("argenpadel-piloto-tournament-state",activeTournamentId));
          state = raw ? JSON.parse(raw) : null;
        }
        if (!state || cancelled) return;
        const tournamentMeta = config || state.tournament ? {
          ...(config ? {
            organizationId: config.organizationId,
            organizationSlug: config.organizationSlug,
            id: activeTournamentId,
            name: config.tournamentName || config.name || "Torneo ARGENPADEL",
            club: config.clubName,
            type: config.type,
            category: config.category,
            gender: config.gender,
            duration: config.americanoDuration ? String(config.americanoDuration) + " min" : undefined,
          } : {}),
          ...(state.tournament || {}),
          status: state.tournament?.status || (state.phase === "FINALIZADO" ? "FINALIZADO" : undefined),
        } : null;
        if (tournamentMeta) setLiveTournament(tournamentMeta);
        const fixturePairs = state.fixture?.pairs || [];
        const results: TournamentResult[] = Array.isArray(state.results) ? state.results : [];
        setLiveResults(results.filter((r) => r.status === "FINALIZADO").slice().sort((a,b) => Number(b.id||0)-Number(a.id||0)).slice(0,6));

        if (fixturePairs.length) {
          const players = fixturePairs.flatMap((p) =>
            String(p.name || "").split("/").map((name:string, index:number) => ({
              id:`${p.id}-${index}`,
              name:name.trim(),
              pairId:p.id,
              pairName:p.name
            })).filter((player) => player.name)
          );
          setLivePlayers(players);

          const rivalries = results
            .filter((r) => r.status === "FINALIZADO")
            .map((r) => {
              const a = Math.min(Number(r.pairA), Number(r.pairB));
              const b = Math.max(Number(r.pairA), Number(r.pairB));
              return {key:`${a}-${b}`, a, b, result:r};
            })
            .reduce<RivalryGroup[]>((acc, item) => {
              const current = acc.find(x => x.key === item.key);
              if (current) current.matches.push(item.result);
              else acc.push({key:item.key,a:item.a,b:item.b,matches:[item.result]});
              return acc;
            }, [])
            .sort((a,b) => b.matches.length - a.matches.length)[0];

          if (rivalries) {
            const pairName = (id:number) => fixturePairs.find((p) => Number(p.id) === Number(id))?.name || `Pareja ${id}`;
            const winsA = rivalries.matches.filter((r) => (Number(r.pairA) === rivalries.a && Number(r.scoreA||0) > Number(r.scoreB||0)) || (Number(r.pairB) === rivalries.a && Number(r.scoreB||0) > Number(r.scoreA||0))).length;
            const winsB = rivalries.matches.length - winsA;
            const last = rivalries.matches[rivalries.matches.length - 1];
            setLiveRivalry({
              aName:pairName(rivalries.a),
              bName:pairName(rivalries.b),
              matches:rivalries.matches.length,
              winsA,
              winsB,
              lastScore:`${last.scoreA}–${last.scoreB}`
            });
          } else {
            setLiveRivalry(null);
          }
        }
        if (fixturePairs.length) {
          const iqState = buildPadelIQState(fixturePairs.map((p)=>Number(p.id)), results.filter((r)=>r.status === "FINALIZADO").map(r=>({pairA:Number(r.pairA),pairB:Number(r.pairB),scoreA:Number(r.scoreA||0),scoreB:Number(r.scoreB||0),tbA:r.tbA,tbB:r.tbB,status:r.status||"PENDIENTE",date:r.date})));
          const ranking = buildTournamentRanking(fixturePairs.map((p)=>({id:Number(p.id),name:p.name})), results.filter((r)=>r.status === "FINALIZADO").map((r)=>({pairA:Number(r.pairA),pairB:Number(r.pairB),scoreA:Number(r.scoreA||0),scoreB:Number(r.scoreB||0),tbA:r.tbA,tbB:r.tbB,status:r.status})));
          const stats = ranking.map((r) => {
            const p = fixturePairs.find((x)=>Number(x.id)===r.id) || {id:r.id,name:r.team};
            const played = results.filter((x) => x.status === "FINALIZADO" && (Number(x.pairA)===r.id || Number(x.pairB)===r.id));
            return {...p, pts:r.pts, wins:r.w, losses:r.l, played, dg:r.dg};
          });
          setLivePairs(stats.map((p,i:number) => {
            const form = p.played.slice().sort((a,b) => Number(a.id||0)-Number(b.id||0)).slice(-5).map((r) => ((Number(r.pairA) === Number(p.id) && Number(r.scoreA||0) > Number(r.scoreB||0)) || (Number(r.pairB) === Number(p.id) && Number(r.scoreB||0) > Number(r.scoreA||0))) ? "V" : "P");
            return {id:p.id,name:p.name,pos:i+1,pts:p.pts,record:`${p.wins} ganados · ${p.losses} perdidos`,form,iq:iqState[String(p.id)]?.rating || 1500};
          }));
        }
        if (state.knockout?.rounds) {
          setLiveKnockout(state.knockout);
          setLiveChampion(state.knockout.champion || null);
          const knockoutResults = state.knockout.rounds.flatMap((round, ri:number) =>
            round.filter((m) => m?.winner && m?.a && m?.b).map((m, mi:number) => ({
              id:1000000 + ri * 100 + mi,
              pairA:Number(m.a?.id),
              pairB:Number(m.b?.id),
              scoreA:Number(m.scoreA || 0),
              scoreB:Number(m.scoreB || 0),
              tbA:m.tbA,
              tbB:m.tbB,
              status:"FINALIZADO",
              stage:ri + 1,
              knockout:true
            }))
          );
          setLiveResults([
            ...knockoutResults,
            ...results.filter((r) => r.status === "FINALIZADO")
              .slice().sort((a,b) => Number(b.id||0)-Number(a.id||0))
          ].slice(0,8));
        }
        const schedule = Array.isArray(state.schedule) ? state.schedule : [];
        const pairName = (id:number|string | undefined, fallback:string) => {
          if (id === undefined || id === null) return fallback;
          return fixturePairs.find((p) => Number(p.id) === Number(id))?.name || fallback;
        };
        const upcoming = schedule
          .filter((s) => s.status !== "FINALIZADO")
          .sort((a,b) => `${a.date || ""} ${a.time || ""}`.localeCompare(`${b.date || ""} ${b.time || ""}`))
          .slice(0,4);
        if (upcoming.length) {
          setLiveMatches(upcoming.map((m) => ({
            id:Number(m.id||0),
            time:m.time || "--:--",
            date:m.date || "",
            court:`Cancha ${m.court || "-"}`,
            a:m.a || pairName(m.aId,"Pareja A"),
            b:m.b || pairName(m.bId,"Pareja B"),
            live:m.status === "EN_JUEGO",
            status:m.status || (m.date && m.time ? "PROGRAMADO" : "PENDIENTE"),
            source:m.source
          })));
        }
      } catch {}
    };
    hydrate();
    return () => { cancelled = true; };
  }, []);

  const shareTournament = async () => {
    const shareUrl = new URL(window.location.href);
    const tournamentId = String(liveTournament?.id || "");
    if (tournamentId) shareUrl.searchParams.set("tournamentId", tournamentId);
    if (liveTournament?.organizationId) shareUrl.searchParams.set("organizationId", liveTournament.organizationId);
    if (typeof liveTournament?.organizationSlug === "string" && liveTournament.organizationSlug) {
      shareUrl.searchParams.set("organizationSlug", liveTournament.organizationSlug);
    }
    const url = shareUrl.toString();
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: liveTournament?.name || "ARGENPADEL", text: liveTournament?.name ? `Mirá ${liveTournament.name} en ARGENPADEL` : "Mirá el torneo en ARGENPADEL", url });
      } else if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(url);
        window.alert("Enlace del torneo copiado.");
      }
    } catch {}
  };

  if (supabase && selectionRequired) {
    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <Link href="/torneos" className={styles.back}><ArrowLeft size={17} /> Torneos</Link>
          <div className={styles.brand}><Trophy size={22} /> ARGEN<span>PADEL</span></div>
        </header>
        <section className={styles.hero}>
          <div className="eyebrow">TORNEO PÚBLICO</div>
          <h1>Necesitamos el <em>enlace del torneo</em></h1>
          <p>Para mostrar una competencia sin mezclar clubes, abrí el enlace compartido que incluye su identificador.</p>
          <Link href="/torneos" className={styles.liveButton}>Volver a torneos <ChevronRight size={16} /></Link>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/torneos" className={styles.back}><ArrowLeft size={17} /> Torneos</Link>
        <div className={styles.brand}><Trophy size={22} /> ARGEN<span>PADEL</span></div>
        <button type="button" className={styles.shareButton} onClick={shareTournament}><Share2 size={16} /> Compartir</button>
      </header>

      <section className={styles.hero}>
        <div>
          <div className="eyebrow">TORNEO · {liveTournament?.type || "—"}</div>
          <h1>{liveTournament?.name || "Torneo ARGENPADEL"} <em>· {liveTournament?.club || "Club pendiente"}</em></h1>
          <p>Todo el torneo está ordenado en 4 lugares: inicio, partidos, clasificación y personas.</p>
          <div className={styles.meta}>
            <span><CalendarDays size={15} /> {liveTournament?.date || "Fecha del torneo pendiente"}</span>
            <span><MapPin size={15} /> {liveTournament?.club || "Club Central"}{liveTournament?.city ? ` · ${liveTournament.city}` : ""}</span>
            {(liveTournament?.category || liveTournament?.gender) && <span><Users size={15} /> {[liveTournament?.category, liveTournament?.gender].filter(Boolean).join(" · ")}</span>}
            <span className={styles.status}><Radio size={14} /> {liveKnockout?.closed || liveChampion ? "FINALIZADO" : (liveTournament?.status || "CARGANDO")}</span>
          </div>
        </div>
        <div className={styles.nextMatch}>
          <span>AHORA / PRÓXIMO</span>
          <b>{liveMatches[0]?.date ? `${liveMatches[0].date} · ` : ""}{liveMatches[0]?.time || "--:--"} · {liveMatches[0]?.court || "Cancha pendiente"} · {liveTournament?.duration || "Duración pendiente"}</b>
          <strong>{liveMatches[0]?.a || "Pareja pendiente"}</strong>
          <small>vs {liveMatches[0]?.b || "Rival pendiente"}</small>
          <Link href={liveMatches[0]?.live ? (liveMatches[0]?.source === "CUADRO" ? `/cuadro?match=${liveMatches[0]?.id || ""}` : `/etapa-clasificacion?match=${liveMatches[0]?.id || ""}`) : "/mesa"} className={styles.liveButton}>{liveMatches[0]?.live ? "Ver partido en vivo" : "Ver agenda"} <ChevronRight size={16} /></Link>
        </div>
        {liveChampion && <div className={styles.championCard}><span>CAMPEONES</span><strong>{liveChampion.name}</strong><small>El torneo ya está finalizado.</small></div>}
      </section>

      <section className={styles.explainer} aria-label="Cómo funciona el torneo">
        <div><strong>¿Qué tengo que hacer?</strong><span>Primero mirá el partido. Después revisá cómo quedó la clasificación. El cuadro muestra quién sigue.</span></div>
        <div><strong>¿Dónde está cada cosa?</strong><span>Partidos = cancha. Clasificación = posiciones y cuadro. Personas = jugadores, parejas e historial.</span></div>
        <div><strong>¿No conocés un término?</strong><span>Encontrarás ayudas simples dentro de cada pantalla.</span></div>
      </section>

      <nav className={styles.nav} aria-label="Navegación del torneo">
        {menu.map(([id, label, help]) => (
          <button type="button" key={id} className={active === id ? styles.navActive : ""} onClick={() => setActive(id)}>
            <strong>{label}</strong><small>{help}</small>
          </button>
        ))}
      </nav>

      {active === "inicio" && <section className={styles.content}>
        <div className={styles.sectionTitle}><div><div className="eyebrow">EMPEZÁ ACÁ</div><h2>Tu torneo en una mirada</h2></div><span><HelpCircle size={16}/> Sin términos complicados</span></div>
        <div className={styles.gridTop}>
          <button type="button" onClick={() => setActive("partidos")} className={styles.tile}><Radio /><div><strong>1. Partidos</strong><span>Qué se está jugando y qué viene después.</span></div><ChevronRight /></button>
          <button type="button" onClick={() => setActive("clasificacion")} className={styles.tile}><Table2 /><div><strong>2. Clasificación</strong><span>Quién va ganando y quién sigue en el cuadro.</span></div><ChevronRight /></button>
          <button type="button" onClick={() => setActive("personas")} className={styles.tile}><Users /><div><strong>3. Personas</strong><span>Jugadores, parejas e historial entre rivales.</span></div><ChevronRight /></button>
          <Link href="/galeria" className={styles.tile}><Camera /><div><strong>4. Fotos y Tercer Tiempo</strong><span>Imágenes y recuerdos del torneo.</span></div><ChevronRight /></Link>
        </div>
        <div className={styles.columns}>
          <section className={styles.panel}>
            <div className={styles.panelHead}><div><div className="eyebrow">CLASIFICACIÓN</div><h2>Quién va ganando</h2></div><button type="button" onClick={() => setActive("clasificacion")}>Ver →</button></div>
            {livePairs.map(pair => <div className={styles.row} key={pair.id}><span className={styles.position}>{pair.pos}</span><div className={styles.pairName}><strong>{pair.name}</strong><small>{pair.record}</small></div><div className={styles.form}>{pair.form.map((v, i:number) => <i key={i} className={v === "V" ? styles.win : styles.loss} title={v === "V" ? "Ganado" : "Perdido"}>{v === "V" ? "✓" : "–"}</i>)}</div><b>{pair.pts} pts · IQ {pair.iq}</b></div>)}
          </section>
          <section className={styles.panel}>
            <div className={styles.panelHead}><div><div className="eyebrow">AHORA</div><h2>Qué se juega</h2></div><button type="button" onClick={() => setActive("partidos")}>Ver →</button></div>
            {liveMatches.map((m, i) => <div className={styles.match} key={i}><div><strong>{m.time}</strong><span>{m.court} · {liveTournament?.duration || "20 min"}</span></div><p>{m.a}<br/><b>vs</b><br/>{m.b}</p>{m.live ? <Link href={m.source === "CUADRO" ? `/cuadro?match=${m.id || ""}` : `/etapa-clasificacion?match=${m.id || ""}`} className={styles.liveTag}>EN VIVO</Link> : <span className={styles.scheduled}>SIGUIENTE</span>}</div>)}
          </section>
        </div>
      </section>}

      {active === "partidos" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">PARTIDOS</div><h2>Ahora y próximos</h2><p className={styles.lead}>Entrá acá cuando quieras saber qué pareja juega, a qué hora y en qué cancha.</p>{liveMatches.map((m, i) => <div className={styles.fullMatch} key={i}><div><b>{m.time}</b><span>{m.court} · {liveTournament?.duration || "20 min"}</span></div><div><strong>{m.a}</strong><small>vs</small><strong>{m.b}</strong></div><span className={m.status === "EN_JUEGO" ? styles.liveTag : styles.scheduled}>{m.status === "EN_JUEGO" ? "EN VIVO" : m.status === "PROGRAMADO" ? "PROGRAMADO" : "PENDIENTE"}</span>{m.live ? <Link href={m.source === "CUADRO" ? `/cuadro?match=${m.id || ""}` : `/etapa-clasificacion?match=${m.id || ""}`} className={styles.primary}>Ver en vivo</Link> : <Link href="/mesa" className={styles.secondary}>Ver agenda</Link>}</div>)}</div><div className={styles.panel}><div className="eyebrow">HISTORIAL</div><h2>Últimos resultados</h2>{liveResults.length ? liveResults.map((r,i:number) => <div className={styles.fullMatch} key={i}><div><b>Finalizado</b><span>{r.tbA !== undefined && r.tbB !== undefined ? `Super tie-break ${r.tbA}-${r.tbB}` : "Resultado oficial"}</span></div><div><strong>{livePairs.find((p) => Number(p.id) === Number(r.pairA))?.name || `Pareja ${r.pairA}`}</strong><span>{r.scoreA} — {r.scoreB}</span><strong>{livePairs.find((p) => Number(p.id) === Number(r.pairB))?.name || `Pareja ${r.pairB}`}</strong></div><span className={styles.scheduled}>FINALIZADO</span></div>) : <p className={styles.lead}>Todavía no hay resultados finalizados para mostrar.</p>}</div></section>}

      {active === "clasificacion" && <section className={styles.content}>
        <div className={styles.columns}>
          <div className={styles.panel}><div className="eyebrow">TABLA</div><h2>Quién va ganando</h2><p className={styles.lead}>Las parejas se ordenan por sus resultados.</p>{livePairs.map(pair => <div className={styles.bigRow} key={pair.id}><strong>#{pair.pos}</strong><div><b>{pair.name}</b><span>{pair.record}</span></div><div className={styles.bigForm}>{pair.form.map((v, i:number) => <i key={i} className={v === "V" ? styles.win : styles.loss}>{v === "V" ? "✓" : "–"}</i>)}</div><em>{pair.pts} puntos · PadelIQ {pair.iq}</em></div>)}
          </div>
          <div className={styles.panel}><div className="eyebrow">CUADRO ATP</div><h2>Quién sigue</h2><p className={styles.lead}>El cuadro se actualiza con los ganadores de cada cruce.</p><div className={styles.publicBracket}>
            {(liveKnockout?.rounds || []).map((round, ri:number) => (
              <div className={styles.publicRoundColumn} key={ri}>
                <strong>{(liveKnockout?.rounds?.length === 4 ? ["OCTAVOS","CUARTOS","SEMIS","FINAL"] : liveKnockout?.rounds?.length === 3 ? ["CUARTOS","SEMIS","FINAL"] : ["SEMIS","FINAL"])[ri] || `RONDA ${ri + 1}`}</strong>
                {round.map((m, mi:number) => (
                  <div className={styles.publicMatch} key={mi}>
                    <span>{m.a?.name || "Esperando rival"} <b>{Number(m.scoreA||0) > 0 || Number(m.scoreB||0) > 0 ? m.scoreA : ""}</b></span>
                    <i>vs</i>
                    <span>{m.b?.name || "Esperando rival"} <b>{Number(m.scoreB||0) > 0 || Number(m.scoreA||0) > 0 ? m.scoreB : ""}</b></span>
                    {m.winner ? <small>GANADOR: {m.winner === m.a?.id ? m.a?.name : m.b?.name}</small> : null}
                  </div>
                ))}
              </div>
            ))}
            {!liveKnockout?.rounds?.length && <div className={styles.publicEmpty}>El cuadro aparecerá cuando termine la clasificación.</div>}
          </div><Link href="/cuadro" className={styles.primary}>Abrir cuadro completo <ChevronRight size={16}/></Link><div className={styles.subLinks}><span>También podés consultar el historial de rivales.</span><button type="button" onClick={() => setActive("personas")}><Swords size={15}/> Ver historial</button></div></div>
        </div>
      </section>}

      {active === "personas" && <section className={styles.content}>
        <div className={styles.sectionTitle}><div><div className="eyebrow">PERSONAS</div><h2>Jugadores y parejas</h2></div><span>Todo lo que identifica a las personas del torneo.</span></div>
        <div className={styles.panel}><h3>Parejas</h3><p className={styles.lead}>Una pareja son dos jugadores que compiten juntos en este torneo.</p>{livePairs.map(pair => <Link href={liveTournament?.id ? `/parejas/${pair.id}?tournamentId=${encodeURIComponent(String(liveTournament.id))}` : `/parejas/${pair.id}`} className={styles.bigRow} key={pair.id}><strong>#{pair.pos}</strong><div><b>{pair.name}</b><span>PadelIQ {pair.iq} · rendimiento · historial</span></div><div className={styles.form}>{pair.form.map((v, i:number) => <i key={i} className={v === "V" ? styles.win : styles.loss}>{v === "V" ? "✓" : "–"}</i>)}</div><ChevronRight /></Link>)}</div>
        <div className={styles.panel}><div className="eyebrow">JUGADORES</div><h3>Las personas que participan</h3><div className={styles.playerGrid}>{livePlayers.map(player => <Link href={liveTournament?.id ? `/jugadores/${player.id}?tournamentId=${encodeURIComponent(String(liveTournament.id))}` : `/jugadores/${player.id}`} className={styles.player} key={player.id}><span>{player.name.split(" ").map(x => x[0]).join("").slice(0,3)}</span><div><strong>{player.name}</strong><small>Pareja · {player.pairName}</small></div><ChevronRight /></Link>)}</div>{!livePlayers.length && <p className={styles.lead}>Los jugadores aparecerán cuando el torneo tenga parejas cargadas.</p>}</div>
        <div className={styles.panel}><div className="eyebrow">HISTORIAL</div><h3>Rivalidades</h3>{liveRivalry ? <div className={styles.challenge}><Swords /><div><strong>{liveRivalry.aName} vs {liveRivalry.bName}</strong><span>{liveRivalry.matches} enfrentamiento{liveRivalry.matches === 1 ? "" : "s"} · último resultado: {liveRivalry.lastScore}</span></div><b>{liveRivalry.winsA}–{liveRivalry.winsB}</b></div> : <p className={styles.lead}>Las rivalidades aparecerán a medida que se jueguen partidos.</p>}</div>
      </section>}

      <section className={styles.footerLinks}><Link href="/torneos"><ArrowLeft size={15}/> Volver a torneos</Link><Link href="/galeria"><Camera size={15}/> Fotos y Tercer Tiempo</Link><span><Clock3 size={15}/> La duración se muestra según la configuración del torneo</span></section>
      <footer>ARGENPADEL · partido → clasificación → cuadro → campeón</footer>
    </main>
  );
}
