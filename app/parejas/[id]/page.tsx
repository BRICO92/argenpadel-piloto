"use client";

import Link from "next/link";
import { ArrowLeft, Trophy, Share2, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { buildPadelIQState } from "../../../lib/padeliq-engine";
import { buildTournamentRanking } from "../../../lib/tournament-ranking";
import { resolveActiveTournamentId, tournamentLocalKey } from "../../../lib/tournament-state";

const fallback = {
  "1": { name: "Pareja 1", category: "6ta · Masculino", members: ["Jugador 1", "Jugador 2"] },
  "2": { name: "Pareja 2", category: "6ta · Masculino", members: ["Jugador 3", "Jugador 4"] }
};
type PairRow={id:number|string;name:string;a?:number|string;b?:number|string;[key:string]:unknown};
type MatchResult={id?:number|string;pairA?:number|string;pairB?:number|string;scoreA?:number|string;scoreB?:number|string;tbA?:number|string;tbB?:number|string;status?:string;date?:string;[key:string]:unknown};
type TournamentState={fixture?:{pairs?:PairRow[]};results?:MatchResult[];tournament?:{category?:string};schedule?:Array<{id?:number|string;aId?:number|string;bId?:number|string;date?:string;time?:string;status?:string;[key:string]:unknown}>;[key:string]:unknown};
type PairProfile={name:string;category:string;members:string[];titles?:string[]};
type ScheduleMatch={id?:number|string;aId?:number|string;bId?:number|string;a?:string;b?:string;date?:string;time?:string;court?:string|number;status?:string;[key:string]:unknown};
type RivalryGroup={key:string;rival:number;matches:MatchResult[];wins:number;name?:string;last?:MatchResult};

export default function ParejaProfile({ params }: { params: { id: string } }) {
  const [pair, setPair] = useState<PairProfile>(fallback[params.id as keyof typeof fallback] ?? fallback["1"]);
  const [stats, setStats] = useState({wins:0,losses:0,meetings:0,points:0,form:[] as string[],padelIQ:1500,lastChange:0});
  const [rivalries, setRivalries] = useState<RivalryGroup[]>([]);
  const [rank, setRank] = useState(0);
  const [nextMatch, setNextMatch] = useState<ScheduleMatch|null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let activeTournamentId = "";
        let state:TournamentState|null = null;
        const requestedTournamentId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tournamentId")?.trim() || "" : "";
        if (supabase) {
          activeTournamentId = requestedTournamentId;
          if (!activeTournamentId) {
            const { data: activeRow, error: activeError } = await supabase.from("public_active_tournament").select("tournament_id").maybeSingle();
            if (activeError) throw activeError;
            activeTournamentId = String(activeRow?.tournament_id || "");
          }
          if (activeTournamentId) {
            const { data, error } = await supabase.from("public_tournament_state").select("tournament_id,phase,tournament,fixture,results,schedule,knockout").eq("tournament_id",activeTournamentId).maybeSingle();
            if (error) throw error;
            if (data) state = { tournamentId: data.tournament_id, phase: data.phase, tournament: data.tournament, fixture: data.fixture, results: data.results, schedule: data.schedule, knockout: data.knockout } as TournamentState;
          }
        } else {
          activeTournamentId = requestedTournamentId || await resolveActiveTournamentId();
          const raw = localStorage.getItem(tournamentLocalKey("argenpadel-piloto-tournament-state",activeTournamentId));
          state = raw ? JSON.parse(raw) : null;
        }
        const id = Number(params.id);
        const p = state?.fixture?.pairs?.find((x) => Number(x.id) === id);
        const results:MatchResult[] = Array.isArray(state?.results) ? state.results.filter(r=>r.status === "FINALIZADO") : [];
        if (!state?.fixture?.pairs || !p || cancelled) return;
        const pairIds = (state?.fixture?.pairs ?? []).map((x)=>Number(x.id)).filter((x:number)=>Number.isFinite(x));
        const iqResults=results.map(r=>({pairA:Number(r.pairA),pairB:Number(r.pairB),scoreA:Number(r.scoreA||0),scoreB:Number(r.scoreB||0),tbA:r.tbA===undefined?undefined:Number(r.tbA),tbB:r.tbB===undefined?undefined:Number(r.tbB),status:r.status||"PENDIENTE",date:r.date}));
        const iqState = buildPadelIQState(pairIds, iqResults);
        const iq = iqState[String(id)];
        const played = results.filter((r)=>Number(r.pairA)===id || Number(r.pairB)===id);
        const wins = played.filter((r)=>(Number(r.pairA)===id && Number(r.scoreA)>Number(r.scoreB)) || (Number(r.pairB)===id && Number(r.scoreB)>Number(r.scoreA))).length;
        const points = played.reduce((n:number,r)=>n + (Number(r.pairA)===id ? Number(r.scoreA||0) : Number(r.scoreB||0)),0);
        const form = played.slice(-5).map((r)=>((Number(r.pairA)===id && Number(r.scoreA)>Number(r.scoreB)) || (Number(r.pairB)===id && Number(r.scoreB)>Number(r.scoreA))) ? "V":"P");
        const groups:RivalryGroup[] = [];
        played.forEach((r)=>{
          const rival=Number(r.pairA)===id?Number(r.pairB):Number(r.pairA);
          const key=[id,rival].sort((a,b)=>a-b).join("-");
          let g=groups.find(x=>x.key===key);
          if(!g){g={key,rival,matches:[],wins:0};groups.push(g)}
          g.matches.push(r);
          if((Number(r.pairA)===id && Number(r.scoreA)>Number(r.scoreB)) || (Number(r.pairB)===id && Number(r.scoreB)>Number(r.scoreA))) g.wins++;
        });
        const pairName=(pid:number)=>state?.fixture?.pairs?.find((x)=>Number(x.id)===pid)?.name || `Pareja ${pid}`;
        setPair({name:p.name,category:state.tournament?.category ? `${state.tournament.category} · Masculino` : "6ta · Masculino",members:String(p.name).split("/").map((x:string)=>x.trim())});
        const allRows = buildTournamentRanking(pairIds.map((pid:number)=>({id:pid,name:pairName(pid)})),results.map((r)=>({pairA:Number(r.pairA),pairB:Number(r.pairB),scoreA:Number(r.scoreA||0),scoreB:Number(r.scoreB||0),tbA:r.tbA===undefined?undefined:Number(r.tbA),tbB:r.tbB===undefined?undefined:Number(r.tbB),status:r.status||"PENDIENTE"}))); setRank((allRows.findIndex((x)=>x.id===id)+1)||1); const schedule = Array.isArray(state?.schedule) ? state.schedule : []; const next = schedule.filter((m)=>m.status!=="FINALIZADO" && (Number(m.aId)===id || Number(m.bId)===id)).sort((a,b)=>(String(a.date||"")+String(a.time||"")).localeCompare(String(b.date||"")+String(b.time||"")))[0]; setNextMatch(next||null); setStats({wins,losses:played.length-wins,meetings:played.length,points,form,padelIQ:iq?.rating ?? 1500,lastChange:iq?.lastChange ?? 0});
        setRivalries(groups.sort((a,b)=>b.matches.length-a.matches.length).map(g=>({...g,name:pairName(g.rival),last:g.matches[g.matches.length-1]})));
      } catch {}
    })();
    return () => { cancelled=true };
  }, [params.id]);
  const share = async () => {
    const url = window.location.href;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: `${pair.name} · ARGENPADEL`, text: `Mirá la ficha de ${pair.name}`, url });
      } else if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(url);
        window.alert("Enlace de la pareja copiado.");
      }
    } catch {}
  };

  return <main style={{minHeight:"100vh",padding:"22px 5vw 40px",background:"#071522",color:"#eef6ff"}}>
    <header style={{maxWidth:1120,margin:"auto",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
      <Link href="/torneo" style={{display:"flex",gap:7,alignItems:"center",color:"#dceeff",textDecoration:"none",fontWeight:800}}><ArrowLeft size={17}/> Volver al torneo</Link>
      <div className="brand"><Trophy size={22}/> ARGEN<span>PADEL</span></div>
      <button type="button" className="secondary" onClick={share}><Share2 size={16}/> Compartir</button>
    </header>

    <section style={{maxWidth:1120,margin:"35px auto 18px",background:"#0a1c2c",border:"1px solid #245477",borderRadius:22,padding:28}}>
      <div className="eyebrow">FICHA DE PAREJA · {pair.category}</div>
      <h1 style={{fontSize:"clamp(34px,6vw,62px)",lineHeight:1,margin:"8px 0 12px"}}>{pair.name}</h1>
      <p className="muted">La pareja tiene identidad propia. Su historial queda separado del PadelIQ individual de cada jugador.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:16}}><span className="badge">Ranking #{rank || "—"}</span><span className="badge">{stats.padelIQ} PadelIQ</span>{stats.lastChange !== 0 && <span className="badge">{stats.lastChange > 0 ? "+" : ""}{stats.lastChange} último cambio</span>}<span className="badge">{stats.points} puntos CAP</span></div>
    </section>

    <section style={{maxWidth:1120,margin:"18px auto",display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
      {[[stats.wins,"Victorias"],[stats.losses,"Derrotas"],[stats.meetings,"H2H registrados"],[pair.titles,"Títulos"]].map(([n,t])=><div className="panel" key={String(t)} style={{margin:0}}><strong style={{fontSize:30,display:"block"}}>{n}</strong><small>{t}</small></div>)}
    </section>

    <section style={{maxWidth:1120,margin:"18px auto",display:"grid",gridTemplateColumns:"1fr 1fr",gap:18}}>
      <div className="panel" style={{margin:0}}><div className="eyebrow">MIEMBROS</div><h2>Los dos jugadores</h2>{pair.members.map((member:string,i:number)=><Link href={`/jugadores/${params.id}-${i}`} key={member} style={{display:"flex",alignItems:"center",gap:12,padding:"14px 0",borderTop:"1px solid #edf0ee",textDecoration:"none",color:"inherit"}}><span style={{width:42,height:42,borderRadius:"50%",background:"#12314a",color:"#e8f5ff",display:"grid",placeItems:"center",fontWeight:900}}>{member.split(" ").map(x=>x[0]).join("")}</span><strong style={{flex:1}}>{member}</strong><ChevronRight size={16}/></Link>)}</div>
      <div className="panel" style={{margin:0}}><div className="eyebrow">FORMA RECIENTE</div><h2>Últimos 5 partidos</h2><div style={{display:"flex",gap:8,margin:"18px 0"}}>{stats.form.map((v,i)=><span key={i} style={{width:42,height:42,borderRadius:"50%",display:"grid",placeItems:"center",fontWeight:900,background:v==="V"?"#14533b":"#6a2b32",color:"#ffffff"}}>{v}</span>)}</div><p className="muted">La racha acompaña al ranking y ayuda a entender el momento actual de la dupla.</p></div>
    </section>

    <section style={{maxWidth:1120,margin:"18px auto",display:"grid",gridTemplateColumns:"1.2fr .8fr",gap:18}}>
      <div className="panel" style={{margin:0}}><div className="eyebrow">RIVALIDADES</div><h2>Historial contra otras parejas</h2><div style={{display:"grid",gap:10}}>{rivalries.map((r)=><div className="historyRow" key={r.key}><div className="grow"><strong>{pair.name} vs {r.name}</strong><small>{r.matches.length} enfrentamiento{r.matches.length===1?"":"s"} · {r.wins}–{r.matches.length-r.wins}</small></div><b>{r.wins}–{r.matches.length-r.wins}</b></div>)}{!rivalries.length && <p className="muted">Las rivalidades aparecerán cuando se jueguen partidos.</p>}</div><Link href="/historial-parejas" className="secondary" style={{marginTop:14,width:"max-content"}}>Ver todas las rivalidades <ChevronRight size={15}/></Link></div>
      <div className="panel" style={{margin:0}}><div className="eyebrow">PRÓXIMO</div><h2>Partido</h2>{nextMatch ? <><strong style={{display:"block",fontSize:19}}>{nextMatch.a} vs {nextMatch.b}</strong><p className="muted">{nextMatch.date || "Fecha pendiente"} · {nextMatch.time || "Hora pendiente"} · Cancha {nextMatch.court || "—"}</p></> : <p className="muted">Todavía no hay un cruce programado para esta pareja.</p>}<Link href="/mesa" className="primary" style={{marginTop:8}}>Abrir agenda <ChevronRight size={16}/></Link></div>
    </section>

    <footer style={{maxWidth:1120,margin:"28px auto 0",textAlign:"center",fontSize:11,color:"#86a0b5"}}>ARGENPADEL · Ficha de pareja · PadelIQ + ranking + H2H + forma + títulos</footer>
  </main>;
}
