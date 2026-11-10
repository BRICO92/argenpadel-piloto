"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "../../lib/supabase";
import TournamentFlow from "../components/TournamentFlow";
import { resolveActiveTournamentId, tournamentLocalKey, tournamentSharedKey } from "../../lib/tournament-state";

type Match={id:number|string;a?:string;b?:string;date?:string;time?:string;court?:number;source?:string;status?:string};
export default function MesaCuadroFinal(){
 const [matches,setMatches]=useState<Match[]>([]);
 useEffect(()=>{let active=true;const load=async()=>{try{let activeTournamentId="";let schedule:Match[]=[];if(supabase){const {data:activeRow,error:activeError}=await supabase.from("public_active_tournament").select("tournament_id").maybeSingle();if(activeError)throw activeError;activeTournamentId=String(activeRow?.tournament_id||"");if(!activeTournamentId){if(active)setMatches([]);return;}const {data,error}=await supabase.from("public_tournament_state").select("schedule").eq("tournament_id",activeTournamentId).maybeSingle();if(error)throw error;schedule=Array.isArray(data?.schedule)?data.schedule:[];}else{activeTournamentId=await resolveActiveTournamentId();const state=JSON.parse(localStorage.getItem(tournamentLocalKey("argenpadel-piloto-tournament-state",activeTournamentId))||"{}");schedule=Array.isArray(state.schedule)?state.schedule:JSON.parse(localStorage.getItem(tournamentLocalKey("argenpadel-piloto-schedule",activeTournamentId))||"[]");}if(active)setMatches(schedule.filter(m=>m.source==="CUADRO"));}catch{if(active)setMatches([])}};void load();return()=>{active=false}},[]);
 return <main style={{minHeight:"100vh",background:"#081316",color:"#eef7f5",padding:24,fontFamily:"Arial,sans-serif",maxWidth:1180,margin:"0 auto"}}>
 <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><Link href="/cuadro" style={{color:"#c5d4d8"}}>← Volver al cuadro final</Link><strong>ARGENPADEL · MESA DE CUADRO FINAL</strong></header>
 <TournamentFlow current="mesa-final"/>
 <h1 style={{fontSize:36}}>Mesa de <i>cuadro final</i></h1>
 <p style={{color:"#a9bfbc",lineHeight:1.6}}>Esta mesa reúne los cruces eliminatorios que estén programados. Para editar el marcador y confirmar un resultado, abrí el partido correspondiente desde el cuadro.</p>
 {matches.length===0?<section style={{padding:20,border:"1px solid #314746",borderRadius:14,marginTop:20}}><h2>Todavía no hay cruces programados</h2><p style={{color:"#a9bfbc"}}>Cuando el cuadro tenga parejas clasificadas, programá sus partidos desde la Mesa y aparecerán acá.</p><Link href="/cuadro" style={{display:"inline-block",padding:"11px 15px",borderRadius:9,background:"#36d1aa",color:"#06231d",fontWeight:800,textDecoration:"none"}}>Ir al cuadro final →</Link></section>:<section style={{display:"grid",gap:10,marginTop:20}}>{matches.map((m,i)=><article key={String(m.id)} style={{padding:16,border:"1px solid #314746",borderRadius:12,display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><small style={{color:"#8ea8a5"}}>CRUCE {i+1} · {m.status||"PROGRAMADO"}</small><h3 style={{margin:"8px 0"}}>{m.a||"Por definir"} vs {m.b||"Por definir"}</h3><p style={{margin:0,color:"#a9bfbc"}}>{m.date||"Fecha pendiente"} · {m.time||"Hora pendiente"} · Cancha {m.court||"—"}</p></div><Link href={`/cuadro?match=${encodeURIComponent(String(m.id))}`} style={{alignSelf:"center",padding:"10px 13px",borderRadius:9,background:"#36d1aa",color:"#06231d",fontWeight:800,textDecoration:"none"}}>Abrir partido →</Link></article>)}</section>}
 </main>
}