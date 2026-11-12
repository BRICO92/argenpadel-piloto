"use client";
import Link from "next/link";
import { ArrowLeft, Trophy, Share2, Users, TrendingUp, Target, Medal, CalendarDays } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { buildPadelIQState, buildIndividualPadelIQState, type PadelIQState, type PadelIQEvolution } from "../../../lib/padeliq-engine";
import { buildPlayerHistory, type PlayerHistory } from "../../../lib/player-history";
import { mergePlayerHistoryArchives, parseArchiveList, type PlayerHistoryArchive, type SupabaseArchiveRow } from "../../../lib/player-history-sources";
import { buildTournamentRanking } from "../../../lib/tournament-ranking";
import styles from "./perfil.module.css";
import { resolveActiveTournamentId, tournamentLocalKey } from "../../../lib/tournament-state";

type ProfilePair={id:number|string;name:string;a?:number|string;b?:number|string;playerIds?:number[];[key:string]:unknown};
type ProfileResult={id?:number|string;pairA?:number|string;pairB?:number|string;scoreA?:number|string;scoreB?:number|string;tbA?:number|string;tbB?:number|string;status?:string;date?:string;[key:string]:unknown};
type ProfileState={fixture?:{pairs?:ProfilePair[]};results?:ProfileResult[];tournament?:{category?:string};padelIQIndividual?:PadelIQState;[key:string]:unknown};
type ProfileLive={name:string;category:string;iq:number;pj:number;pg:number;pp:number;gf:number;gc:number;dg:number;pairName:string;pairId:number;rank:number;individualRank:number;iqChange:number;matches:ProfileResult[];members:string[];memberIndex:number;evolution:PadelIQEvolution[];pairNames:Map<number,string>;historical:PlayerHistory};
type TournamentHistoryRow=[string,string,string,string,string];

export default function JugadorProfile({params}:{params:Promise<{id:string}>}){
 const [live,setLive]=useState<ProfileLive|null>(null);
 useEffect(()=>{let active=true;(async()=>{
  try{
   let activeTournamentId="";
   let state:ProfileState|null=null;
   const requestedTournamentId=typeof window!=="undefined"?new URLSearchParams(window.location.search).get("tournamentId")?.trim()||"": "";
   if(supabase){
    activeTournamentId=requestedTournamentId;
    if(activeTournamentId){
     const organizationSlug=new URLSearchParams(window.location.search).get("organizationSlug")?.trim().toLowerCase()||undefined;
     const {data,error}=await supabase.functions.invoke("public-read-models",{
      body:{kind:"tournament",tournamentId:activeTournamentId,organizationSlug},
     });
     if(error)throw error;
     const row=data?.state;
     if(row)state={tournamentId:row.tournament_id,phase:row.phase,tournament:row.tournament,fixture:row.fixture,results:row.results,schedule:row.schedule,knockout:row.knockout} as ProfileState;
    }
   }else{
    activeTournamentId=requestedTournamentId||await resolveActiveTournamentId();
    const raw=localStorage.getItem(tournamentLocalKey("argenpadel-piloto-tournament-state",activeTournamentId));
    state=raw?JSON.parse(raw):null;
   }
   const resolvedParams=await params;
   const rawPlayerRoute=String(resolvedParams.id);
   const legacyParts=rawPlayerRoute.split("-");
   let memberPlayerId=Number(rawPlayerRoute);
   let pair:ProfilePair|null=null;
   let memberIndex=0;
   if(legacyParts.length===2){
     const legacyPairId=Number(legacyParts[0]);
     const legacyMemberIndex=Number(legacyParts[1]);
     if(Number.isFinite(legacyPairId)&&Number.isFinite(legacyMemberIndex)){
       pair=state?.fixture?.pairs?.find((x)=>Number(x.id)===legacyPairId)||null;
       memberIndex=legacyMemberIndex===1?1:0;
       memberPlayerId=Number(pair?.[memberIndex===0?"a":"b"]);
     }
   }else if(Number.isFinite(memberPlayerId)){
     pair=state?.fixture?.pairs?.find((x)=>Number(x.a)===memberPlayerId||Number(x.b)===memberPlayerId)||null;
     memberIndex=Number(pair?.a)===memberPlayerId?0:1;
   }
   if(!state?.fixture?.pairs||!pair||!Number.isFinite(memberPlayerId))return;
   const pairId=Number(pair.id);
   const members=String(pair.name||"").split("/").map((x:string)=>x.trim()).filter(Boolean);
   const name=members[memberIndex]||"Jugador";
   const results:ProfileResult[]=Array.isArray(state?.results)?state.results.filter(r=>r.status==="FINALIZADO"):[];
   const played=results.filter((r)=>Number(r.pairA)===pairId||Number(r.pairB)===pairId);
   const won=(r:ProfileResult)=>{if(Number(r.scoreA)!==Number(r.scoreB))return Number(r.pairA)===pairId?Number(r.scoreA)>Number(r.scoreB):Number(r.scoreB)>Number(r.scoreA);if(Number(r.scoreA)===6&&Number(r.scoreB)===6&&r.tbA!==undefined&&r.tbB!==undefined)return Number(r.pairA)===pairId?Number(r.tbA)>Number(r.tbB):Number(r.tbB)>Number(r.tbA);return false;};
   const wins=played.filter(won).length;
   const ids=(state.fixture.pairs||[]).map((x)=>Number(x.id));
   const iqResults=results.map(r=>({pairA:Number(r.pairA),pairB:Number(r.pairB),scoreA:Number(r.scoreA||0),scoreB:Number(r.scoreB||0),tbA:r.tbA===undefined?undefined:Number(r.tbA),tbB:r.tbB===undefined?undefined:Number(r.tbB),status:r.status||"PENDIENTE",date:r.date}));
   const iqState=buildPadelIQState(ids,iqResults);
   const individualPairs=(state.fixture.pairs||[]).map((x)=>({id:Number(x.id),playerIds:[Number(x.a),Number(x.b)].filter((id:number)=>Number.isFinite(id))}));
   const individualIds:number[]=[]; individualPairs.forEach((p)=>p.playerIds.forEach((id:number)=>{if(!individualIds.includes(id))individualIds.push(id)}));
   const calculatedIndividualIQ=buildIndividualPadelIQState(individualIds,individualPairs,iqResults);
   const persistedIndividualIQ=state?.padelIQIndividual&&typeof state.padelIQIndividual==="object"?state.padelIQIndividual:null;
   const individualIQ=persistedIndividualIQ||calculatedIndividualIQ;

   let localArchives:PlayerHistoryArchive[]=[];
   if(!supabase){
    localArchives.push(...parseArchiveList(localStorage.getItem("argenpadel-piloto-tournament-history")));
    try{
     const registry=parseArchiveList(localStorage.getItem("argenpadel-tournament-registry"));
     const ids=[...new Set(registry.map((item)=>String(item.id)).filter(Boolean))];
     const localById=ids.map((id:string)=>{
       const keys=["argenpadel-piloto-tournament-archive-"+id,"argenpadel-piloto-archive-"+id];
       for(const key of keys){
         const parsed=parseArchiveList(localStorage.getItem(key));
         if(parsed.length)return parsed[0];
       }
       return null;
     }).filter((archive):archive is PlayerHistoryArchive=>archive!==null&&archive!==undefined);
     localArchives=[...localArchives,...localById];
    }catch{}
   }
   const supabaseRows:SupabaseArchiveRow[]=[];
   if(supabase){try{
    const organizationSlug=new URLSearchParams(window.location.search).get("organizationSlug")?.trim().toLowerCase()||undefined;
    const {data:archiveResponse,error:archiveError}=await supabase.functions.invoke("public-read-models",{
     body:{kind:"archives",organizationSlug},
    });
    if(archiveError)throw archiveError;
    const archiveRows=(archiveResponse?.data||[]) as Array<{
     id:string|number;name:string;finalized_at?:string;config?:PlayerHistoryArchive["config"];
     champion?:PlayerHistoryArchive["champion"];fixture?:PlayerHistoryArchive["fixture"];results?:PlayerHistoryArchive["results"];
    }>;
    supabaseRows.push(...archiveRows.map((row)=>({
      state_key:"pilot_tournament_archive_"+String(row.id),
      data:{id:row.id,name:row.name,finalizedAt:row.finalized_at,phase:"FINALIZADO",config:row.config,champion:row.champion,fixture:row.fixture,results:row.results}
    })));
   }catch(error){console.error("No se pudo cargar el historial público del club",error);}}
   const uniqueArchives=mergePlayerHistoryArchives(localArchives,supabaseRows);
   const historical=buildPlayerHistory(memberPlayerId,uniqueArchives);

   const individual=individualIQ[String(memberPlayerId)];
   const iq=individual?.rating??iqState[String(pairId)]?.rating??1500;
   const individualRanking=Object.values(individualIQ).sort((a,b)=>b.rating-a.rating);
   const individualRank=(individualRanking.findIndex((x)=>Number(x.id)===memberPlayerId)+1)||0;
   const evolution=individual?.evolution??[];
   const individualMatches=Number(individual?.matches??played.length);
   const individualWins=Number(individual?.wins??wins);
   const individualLosses=Number(individual?.losses??Math.max(0,individualMatches-individualWins));
   const individualGf=Number(individual?.gf??0);
   const individualGc=Number(individual?.gc??0);
   const individualDg=individualGf-individualGc;
   const ranking=buildTournamentRanking((state.fixture.pairs||[]).map((x)=>({id:Number(x.id),name:String(x.name||"Pareja")})),results.map((r)=>({pairA:Number(r.pairA),pairB:Number(r.pairB),scoreA:Number(r.scoreA||0),scoreB:Number(r.scoreB||0),tbA:r.tbA===undefined?undefined:Number(r.tbA),tbB:r.tbB===undefined?undefined:Number(r.tbB),status:r.status||"PENDIENTE"})));
   const rank=ranking.findIndex((x)=>x.id===pairId)+1;
   const pairNames=new Map((state.fixture.pairs||[]).map((x)=>[Number(x.id),String(x.name||"Pareja")]));
   if(active)setLive({name,category:state.tournament?.category||"Sin categoría",iq,pj:individualMatches,pg:individualWins,pp:individualLosses,gf:individualGf,gc:individualGc,dg:individualDg,pairName:pair.name,pairId,rank:rank>0?rank:1,individualRank,iqChange:individual?.lastChange??iqState[String(pairId)]?.lastChange??0,matches:played.slice().reverse(),members,memberIndex,evolution,pairNames,historical});
  }catch{}
 })();return()=>{active=false}},[params]);

 const name=live?.name??"Jugador"; const category=live?.category??"Sin categoría"; const iq=live?.iq??1500; const individualRank=live?.individualRank??0; const iqChange=live?.iqChange??0;
 const pj=live?.pj??0,pg=live?.pg??0,pp=live?.pp??Math.max(0,pj-pg),win=pj?Math.round(pg/pj*1000)/10:0,dg=live?.dg??0;
 const tournaments:TournamentHistoryRow[]=live?.historical?.tournaments?.length?live.historical.tournaments.map((t)=>[t.name,t.finalizedAt?new Date(t.finalizedAt).toLocaleDateString("es-AR"):"Torneo finalizado",`${t.wins} victorias · ${t.losses} derrotas`,`${t.change>0?"+":""}${t.change} IQ`,String(t.matches)]):live?.pairName?[[live.pairName,"Torneo actual","Participando","",String(pj)]]:[]; const matches:ProfileResult[]=live?.matches??[]; const partner=live?.members?.[live?.memberIndex===0?1:0]??"—";
 const activeEvolution:PadelIQEvolution[]=live?.evolution??[];
 const historicalEvolution:PadelIQEvolution[]=live?.historical?.evolution??[];
 const historicalBase=historicalEvolution.length?Number(historicalEvolution[historicalEvolution.length-1].after):1500;
 const evolution:PadelIQEvolution[]=historicalEvolution.length?[...historicalEvolution,...activeEvolution.map((e,i:number)=>({...e,before:historicalBase+(Number(e.before)-1500),after:historicalBase+(Number(e.after)-1500),match:historicalEvolution.length+i+1}))]:activeEvolution;
 const points=[1500,...evolution.map(e=>Number(e.after))]; const min=Math.min(...points,1500)-25; const max=Math.max(...points,1500)+25; const range=Math.max(1,max-min);
 const chartWidth=760,chartHeight=220,padX=24,padY=20;
 const chartPoints=points.map((v:number,i:number)=>{const x=padX+(i/Math.max(1,points.length-1))*(chartWidth-padX*2);const y=chartHeight-padY-((v-min)/range)*(chartHeight-padY*2);return {x,y,v}});
 const polyline=chartPoints.map((p)=>p.x+","+p.y).join(" ");
 const share=async()=>{try{if(navigator.share)await navigator.share({title:name+" · ARGENPADEL",text:"Ficha deportiva de "+name,url:window.location.href});else await navigator.clipboard.writeText(window.location.href)}catch{}};

 return <main className={styles.page}><header><Link href="/jugadores" className={styles.back}><ArrowLeft size={17}/> Jugadores</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><button className={styles.share} onClick={share}><Share2 size={16}/> Compartir</button></header>
 <section className={styles.hero}><div className={styles.identity}><div className={styles.avatar}>{name.split(" ").map((x:string)=>x[0]).join("")}</div><div><span className={styles.kicker}>FICHA DE JUGADOR</span><h1>{name}</h1><p>{category} · Caballeros · Open Club Padel</p><div className={styles.badges}><span>PADELIQ {iq}</span><span>PADELIQ RANKING #{individualRank||"—"}</span><span>{category}</span></div></div></div><div className={styles.trend}><TrendingUp size={18}/><b>{iqChange>0?"+":""}{iqChange}</b><span>cambio PadelIQ individual</span></div></section>
 <nav className={styles.tabs}><a href="#resumen">Resumen</a><a href="#estadisticas">Estadísticas</a><a href="#torneos">Torneos</a><a href="#parejas">Parejas</a><a href="#logros">Logros</a></nav>
 <section id="resumen" className={styles.statsGrid}>{[["PJ",pj],["PG",pg],["PP",pp],["VICTORIAS",win+"%"],["DG",dg>0?"+"+dg:dg],["PADELIQ",iq]].map(([a,b])=><article key={a}><span>{a}</span><strong>{b}</strong></article>)}</section>
 <section id="estadisticas" className={styles.panel}><div className={styles.panelTitle}><div><span>PADELIQ</span><h2>Evolución competitiva</h2></div><Target size={22}/></div>
  <div className={styles.chart} style={{height:260,position:"relative",overflow:"hidden"}}>
   {evolution.length?<svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} width="100%" height="100%" preserveAspectRatio="none" aria-label="Evolución PadelIQ"><polyline points={polyline} fill="none" stroke="currentColor" strokeWidth="4" vectorEffect="non-scaling-stroke"/>{chartPoints.map((p,i:number)=><circle key={i} cx={p.x} cy={p.y} r="5" fill="currentColor"/>)}</svg>:<div style={{height:"100%",display:"grid",placeItems:"center"}}>El gráfico aparecerá cuando la dupla tenga partidos oficiales.</div>}
  </div>
  <div className={styles.chartLabels}><span>Inicio 1500</span><b>{iq} PadelIQ</b><span>{iqChange>0?"+":""}{iqChange} último cambio</span></div>
  {evolution.length>0&&<div className={styles.matches}>{evolution.slice().reverse().map((e,i:number)=><div key={i}><span className={e.result==="W"?styles.win:styles.loss}>{e.result==="W"?"Victoria":"Derrota"}</span><strong>{e.after} <small>{e.change>0?"+":""}{e.change} IQ</small></strong><span>vs {live?.pairNames?.get(Number(e.rivalId))||("Pareja "+e.rivalId)}</span><small>{e.date||("Partido "+e.match)}</small></div>)}</div>}
 </section>
 <div className={styles.twoCol}><section id="torneos" className={styles.panel}><div className={styles.panelTitle}><div><span>HISTORIAL</span><h2>Torneos</h2></div><CalendarDays size={20}/></div>{tournaments.length?tournaments.map((t)=><div className={styles.tournament} key={`${t[0]}-${t[1]}`}><div><strong>{t[0]}</strong><span>{t[1]}</span></div><b>{t[2]}</b><small>{t[3]} IQ · {t[4]} partidos</small></div>):<div className={styles.tournament}><div><strong>Torneo actual</strong><span>Participando</span></div><b>{pj} partidos</b><small>El historial de torneos finalizados aparecerá aquí.</small></div>}</section>
 <section id="logros" className={styles.panel}><div className={styles.panelTitle}><div><span>LOGROS</span><h2>Palmarés</h2></div><Medal size={20}/></div><div className={styles.achievements}><div>🎾<b>Participante del torneo</b><span>{category}</span></div><div>📊<b>{pj} partidos registrados</b><span>{pg} victorias · {pp} derrotas</span></div><div>📈<b>PadelIQ actual</b><span>{iq} puntos individuales</span></div><div>🎯<b>Diferencia de games</b><span>{dg>0?"+"+dg:dg}</span></div></div></section></div>
 <section id="parejas" className={styles.panel}><div className={styles.panelTitle}><div><span>HISTORIAL DE PAREJAS</span><h2>Compañeros y rendimiento</h2></div><Users size={20}/></div>{live?.pairName&&<div className={styles.pairHistory}><div><strong>{live.pairName}</strong><span>Compañero actual: {partner}</span></div><b>{win}%</b></div>}</section>
 <section className={styles.panel}><div className={styles.panelTitle}><div><span>PARTIDOS</span><h2>Últimos resultados</h2></div></div><div className={styles.matches}>{matches.map((m,i:number)=>{const isA=Number(m.pairA)===Number(live?.pairId);const scoreA=Number(m.scoreA),scoreB=Number(m.scoreB),tbA=Number(m.tbA||0),tbB=Number(m.tbB||0);const wonMatch=scoreA!==scoreB?(isA?scoreA>scoreB:scoreB>scoreA):(scoreA===6&&scoreB===6&&tbA!==tbB?(isA?tbA>tbB:tbB>tbA):false);const rival=isA?m.pairB:m.pairA;return <div key={`${m.id||i}-${i}`}><span className={wonMatch?styles.win:styles.loss}>{wonMatch?"Victoria":"Derrota"}</span><strong>{m.scoreA} — {m.scoreB}</strong><span>vs {live?.pairNames?.get(Number(rival))||("Pareja "+rival)}</span><small>Resultado oficial</small></div>})}</div></section><footer>ARGENPADEL · Ficha deportiva pública</footer></main>
}
