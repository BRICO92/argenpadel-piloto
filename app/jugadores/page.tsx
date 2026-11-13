"use client";
import Link from "next/link";
import { ArrowLeft, Search, Users, Trophy, Shield, Swords, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import styles from "./jugadores.module.css";
import { supabase } from "../../lib/supabase";
import { buildPadelIQState, buildIndividualPadelIQState } from "../../lib/padeliq-engine";
import { buildTournamentRanking } from "../../lib/tournament-ranking";
import { resolveActiveTournamentId, tournamentLocalKey } from "../../lib/tournament-state";

type Player={id:string;name:string;category:string;elo:number;pj:number;pg:number;dg:number;winRate:number;strength:string[];pairId:number;memberIndex:number};
type Pair={id:number;a:Player;b:Player;elo:number;pj:number;pg:number;dg:number};
type RegisteredPlayer={id:number;name:string;level?:string;hand?:string;age?:number;phone?:string;email?:string};
type TournamentPairData={id:number|string;name:string;a:number|string;b:number|string};
type TournamentResultData={pairA:number|string;pairB:number|string;scoreA:number|string;scoreB:number|string;tbA?:number|string;tbB?:number|string;status?:string;date?:string};
type TournamentStateData={tournamentId?:string;phase?:string;tournament?:{category?:string};fixture?:{pairs?:TournamentPairData[]};results?:TournamentResultData[];schedule?:unknown[];knockout?:unknown};
const isTournamentPair=(value:unknown):value is TournamentPairData=>{
 if(!value||typeof value!=="object")return false;
 const pair=value as Record<string,unknown>;
 return (typeof pair.id==="number"||typeof pair.id==="string")&&typeof pair.name==="string"&&
  (typeof pair.a==="number"||typeof pair.a==="string")&&(typeof pair.b==="number"||typeof pair.b==="string");
};
const isTournamentResult=(value:unknown):value is TournamentResultData & {status:"FINALIZADO"}=>{
 if(!value||typeof value!=="object")return false;
 const result=value as Record<string,unknown>;
 return (typeof result.pairA==="number"||typeof result.pairA==="string")&&
  (typeof result.pairB==="number"||typeof result.pairB==="string")&&
  (typeof result.scoreA==="number"||typeof result.scoreA==="string")&&
  (typeof result.scoreB==="number"||typeof result.scoreB==="string")&&result.status==="FINALIZADO"&&
  [result.pairA,result.pairB,result.scoreA,result.scoreB].every(item=>Number.isFinite(Number(item)))&&
  (result.tbA===undefined||Number.isFinite(Number(result.tbA)))&&
  (result.tbB===undefined||Number.isFinite(Number(result.tbB)));
};

function splitMembers(name:string){return String(name||"").split("/").map(x=>x.trim()).filter(Boolean).slice(0,2);}
function toOptionalFiniteNumber(value:number|string|undefined):number|undefined{
 if(value===undefined||value===null||value==="")return undefined;
 const parsed=typeof value==="number"?value:Number(value);
 return Number.isFinite(parsed)?parsed:undefined;
}

export default function Jugadores(){
 const [tab,setTab]=useState<"parejas"|"ranking"|"plantel">("parejas");
 const [registeredPlayers,setRegisteredPlayers]=useState<RegisteredPlayer[]>([]);
 const [q,setQ]=useState("");
 const [pairs,setPairs]=useState<Pair[]>([]);
 const [players,setPlayers]=useState<Player[]>([]);
 const [loading,setLoading]=useState(true);
 const [loadError,setLoadError]=useState("");

 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    let roster:RegisteredPlayer[]=[];
    if(supabase){
      // El plantel maestro puede contener teléfono y correo: nunca se publica en modo cloud.
      roster=[];
    }else{
      const raw=localStorage.getItem("argenpadel-piloto-players");
      roster=raw?JSON.parse(raw):[];
    }
    if(active)setRegisteredPlayers(Array.isArray(roster)?roster:[]);
   }catch(error){
    console.error("No se pudo cargar el plantel",error);
    if(active){setRegisteredPlayers([]);setLoadError("No se pudo cargar el plantel de jugadores. No se usarán fichas locales en modo cloud.");}
   }
  })();
  return()=>{active=false};
 },[]);

 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    let activeTournamentId="";
    let state: TournamentStateData|null=null;
    if(supabase){
      const params=new URLSearchParams(window.location.search);
      activeTournamentId=params.get("tournamentId")?.trim()||"";
      if(activeTournamentId){
        const organizationSlug=params.get("organizationSlug")?.trim().toLowerCase()||undefined;
        const {data,error}=await supabase.functions.invoke("public-read-models",{
          body:{kind:"tournament",tournamentId:activeTournamentId,organizationSlug},
        });
        if(error)throw error;
        const row=data?.state;
        if(row)state={tournamentId:row.tournament_id,phase:row.phase,tournament:row.tournament,fixture:row.fixture,results:row.results,schedule:row.schedule,knockout:row.knockout};
      }
    }else{
      activeTournamentId=await resolveActiveTournamentId();
      const raw=localStorage.getItem(tournamentLocalKey("argenpadel-piloto-tournament-state",activeTournamentId));
      state=raw?JSON.parse(raw) as TournamentStateData:null;
    }
    if(!activeTournamentId||!state){
      if(active){setPairs([]);setPlayers([]);setLoading(false);}
      return;
    }
    const rawPairs=Array.isArray(state?.fixture?.pairs)?state.fixture.pairs.filter(isTournamentPair):[];
    const results=Array.isArray(state?.results)?state.results.filter(isTournamentResult).filter(r=>r.status==="FINALIZADO"):[];
    const ids=rawPairs.map((p: TournamentPairData)=>Number(p.id)).filter(Number.isFinite);
    const ranking=buildTournamentRanking(rawPairs.map((p: TournamentPairData)=>({id:Number(p.id),name:String(p.name||"Pareja")})),results.map((r: TournamentResultData & {status:"FINALIZADO"})=>({
      pairA:Number(r.pairA),pairB:Number(r.pairB),scoreA:Number(r.scoreA||0),scoreB:Number(r.scoreB||0),tbA:toOptionalFiniteNumber(r.tbA),tbB:toOptionalFiniteNumber(r.tbB),status:r.status
    })));
    const normalizedResults=results.map((r: TournamentResultData & {status:"FINALIZADO"})=>({
      pairA:Number(r.pairA),pairB:Number(r.pairB),scoreA:Number(r.scoreA||0),scoreB:Number(r.scoreB||0),tbA:toOptionalFiniteNumber(r.tbA),tbB:toOptionalFiniteNumber(r.tbB),status:r.status,date:r.date
    }));
    const iq=buildPadelIQState(ids,normalizedResults);
    const individualPairs:{id:number;playerIds:number[]}[]=rawPairs.map((p: TournamentPairData)=>({
      id:Number(p.id),playerIds:[Number(p.a),Number(p.b)].filter((id:number)=>Number.isFinite(id))
    }));
    const individualIds:number[]=[];
    individualPairs.forEach(pair=>pair.playerIds.forEach(id=>{if(!individualIds.includes(id))individualIds.push(id);}));
    const individualIQ=buildIndividualPadelIQState(individualIds,individualPairs,normalizedResults);
    const builtPairs:Pair[]=[];
    const builtPlayers:Player[]=[];
    rawPairs.forEach((p: TournamentPairData)=>{
      const id=Number(p.id);const members=splitMembers(p.name);
      if(!Number.isFinite(id)||members.length<2)return;
      const row=ranking.find((x: {id:number})=>x.id===id);const iqRow=iq[String(id)];
      const pj=Number(row?.pj??0),pg=Number(row?.w??0),dg=Number(row?.dg??0),elo=Number(iqRow?.rating??1500);
      const base={category:state?.tournament?.category||"Sin categoría",pj,pg,dg,winRate:pj?Math.round(pg/pj*100):0,strength:[] as string[]};
      const playerAId=Number(p.a);const a:Player={...base,id:String(playerAId),name:members[0],elo:Number(individualIQ[String(playerAId)]?.rating??elo),pairId:id,memberIndex:0};
      const playerBId=Number(p.b);const b:Player={...base,id:String(playerBId),name:members[1],elo:Number(individualIQ[String(playerBId)]?.rating??elo),pairId:id,memberIndex:1};
      builtPlayers.push(a,b);builtPairs.push({id,a,b,elo,pj,pg,dg});
    });
    if(active){setPairs(builtPairs);setPlayers(builtPlayers);setLoading(false);}
   }catch(error){
    console.error("No se pudo cargar el torneo para el ranking",error);
    if(active){setPairs([]);setPlayers([]);setLoading(false);setLoadError("No se pudo cargar el ranking del torneo activo desde el servidor.");}
   }
  })();
  return()=>{active=false};
 },[]);

 const filtered=useMemo(()=>pairs.filter(p=>`${p.a.name} ${p.b.name}`.toLowerCase().includes(q.toLowerCase())),[pairs,q]);
 const rankPlayers=useMemo(()=>[...players].sort((a,b)=>b.elo-a.elo),[players]);

 return <main className={styles.page}>
  <header><Link href="/" className={styles.back}><ArrowLeft size={17}/> Inicio</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><div className={styles.clubBadge}>{loading?"CARGANDO...":"RANKING DEL TORNEO"}</div></header>
  <section className={styles.hero}><div><div className="eyebrow">JUGADORES</div><h1>Competí. <em>Defendé tu lugar.</em></h1><p>Fichas deportivas, parejas y ranking conectados con los resultados oficiales del torneo.</p></div><div className={styles.topBox}><Trophy size={18}/><strong>PADELIQ REAL</strong><span>Actualizado con partidos finalizados</span></div></section>
  {loadError&&<p role="alert" className={styles.content}>{loadError}</p>}
  <nav className={styles.tabs}><button className={tab==="parejas"?styles.active:""} onClick={()=>setTab("parejas")}><Users size={17}/> Parejas</button><button className={tab==="ranking"?styles.active:""} onClick={()=>setTab("ranking")}><TrendingUp size={17}/> Ranking de jugadores</button><button className={tab==="plantel"?styles.active:""} onClick={()=>setTab("plantel")}><Users size={17}/> Plantel de jugadores</button></nav>
  {tab==="parejas"?<section className={styles.content}><div className={styles.toolbar}><div><div className="eyebrow">FICHA DE PAREJAS</div><h2>Parejas del torneo</h2><p>La ficha nace del torneo real: partidos, victorias, diferencia y PadelIQ.</p><Link href="/vinculacion" className={styles.manageLink}>Inscribir jugadores y armar parejas →</Link></div><div className={styles.search}><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar pareja..."/></div></div><div className={styles.pairGrid}>{filtered.map((p,i)=><Link href={`/parejas/${p.id}`} className={styles.pairCard} key={p.id}><div className={styles.pairHead}><span className={styles.position}>#{i+1}</span><span className={styles.pairName}>{p.a.name} <small>/</small> {p.b.name}</span><Swords size={17}/></div><div className={styles.members}><div><b>{p.a.name}</b><span>{p.a.category} · PadelIQ {p.a.elo}</span></div><div><b>{p.b.name}</b><span>{p.b.category} · PadelIQ {p.b.elo}</span></div></div><div className={styles.stats}><span><b>{p.pj}</b>PJ</span><span><b>{p.pg}</b>PG</span><span><b>{p.dg>0?"+"+p.dg:p.dg}</b>DG</span><span><b>{p.elo}</b>PAIR IQ</span></div><div className={styles.strengths}><span><Shield size={13}/> PadelIQ</span><em>{p.elo}</em><em>{p.pg} victorias</em><strong>Ver ficha →</strong></div></Link>)}</div>{!loading&&!filtered.length&&<p className="muted">Todavía no hay parejas cargadas en el torneo activo.</p>}</section>
  :tab==="ranking"?<section className={styles.content}><div className={styles.toolbar}><div><div className="eyebrow">RANKING</div><h2>Jugadores</h2><p>El PadelIQ individual nace de los resultados oficiales de la pareja y se conserva separado para cada jugador.</p></div></div><div className={styles.ranking}>{rankPlayers.map((p,i)=><Link href={`/jugadores/${p.id}`} data-testid="individual-padeliq-row" data-rating={p.elo} className={styles.rankRow} key={p.id}><b className={styles.rankNum}>{i+1}</b><span className={styles.avatar}>{p.name.split(" ").map(x=>x[0]).join("")}</span><div className={styles.rankPlayer}><strong>{p.name}</strong><span>{p.category} · {p.pj} partidos · {p.winRate}% victorias</span></div><div className={styles.rankStats}><span>DG <b>{p.dg>0?"+"+p.dg:p.dg}</b></span><strong>{p.elo}</strong><small>PADELIQ</small></div></Link>)}</div>{!loading&&!rankPlayers.length&&<p className="muted">Todavía no hay jugadores cargados en el torneo activo.</p>}</section>:<section className={styles.content}><div className={styles.toolbar}><div><div className="eyebrow">BASE REUTILIZABLE</div><h2>Plantel de jugadores</h2><p>Listado general de fichas guardadas, independiente de las parejas del torneo activo.</p><Link href="/vinculacion" className={styles.manageLink}>Inscribir jugadores y armar parejas →</Link></div><div className={styles.search}><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar jugador por nombre..."/></div></div><div className={styles.ranking}>{registeredPlayers.filter(p=>p.name.toLowerCase().includes(q.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name,"es")).map((p,i)=><div className={styles.rankRow} key={p.id}><b className={styles.rankNum}>{i+1}</b><span className={styles.avatar}>{p.name.split(" ").map(x=>x[0]).join("")}</span><div className={styles.rankPlayer}><strong>{p.name}</strong><span>{p.level||"Categoría sin definir"} · {p.hand||"Mano sin definir"}{p.phone?` · ${p.phone}`:""}</span></div><div className={styles.rankStats}><span>FICHA</span><strong>#{p.id}</strong><small>REUTILIZABLE</small></div></div>)}</div>{!registeredPlayers.length&&<p className="muted">Todavía no hay fichas guardadas. Creá jugadores desde Inscribir jugadores.</p>}</section>}
  <footer>ARGENPADEL · Jugadores → Parejas → Ranking → Competencia</footer>
 </main>;
}