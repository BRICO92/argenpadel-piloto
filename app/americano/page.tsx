"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Trophy, Clock3, Users, GitBranch, ChevronRight, Check, Settings2, Play } from "lucide-react";
import styles from "./americano.module.css";
import { supabase } from "../../lib/supabase";

type Pair = { id:number; a:number; b:number; name:string };
type FixtureMatch = { round:number; a:number; b:number };
const demoNames=["Juan Pérez / Pedro Gómez","Carlos Díaz / Martín López","Nicolás Ruiz / Lucas Fernández","Tomás Silva / Santiago Torres","Agustín Sosa / Federico Benítez","Matías Acosta / Gonzalo Peralta","Franco Molina / Ezequiel Ríos","Ramiro Castro / Sebastián Vidal","Pablo Medina / Facundo Navarro","Leandro Suárez / Diego Acuña","Mariano Ferreyra / Iván Cabrera","Bruno Méndez / Alan Romero","Gastón Vera / Emiliano Roldán","Julián Ortiz / Nahuel Correa","Maximiliano Paz / Rodrigo Arias","Andrés Luna / Cristian Bravo"];
function makePairs(count:number):Pair[]{return Array.from({length:count},(_,i)=>({id:i+1,a:i*2+1,b:i*2+2,name:demoNames[i]||`Pareja ${String(i+1).padStart(2,"0")}`}))}
function makeFixture(count:number):FixtureMatch[]{
 const order=Array.from({length:count},(_,i)=>i+1); const rounds:FixtureMatch[]=[];
 for(let round=1;round<count;round++){
  for(let i=0;i<count/2;i++) rounds.push({round,a:order[i],b:order[count-1-i]});
  const fixed=order.slice(1); const last=fixed.pop()!; fixed.unshift(last); order.splice(0,order.length,order[0],...fixed);
 }
 return rounds;
}
export default function Americano(){
 const [duration,setDuration]=useState("20");
 const [sharedLoaded,setSharedLoaded]=useState(false);
 useEffect(()=>{if(!supabase)return;supabase.from("app_shared_state").select("data").eq("state_key","pilot_pairs").maybeSingle().then(({data})=>{if(data?.data?.pairs?.length){const ps=data.data.pairs as [number,number][];setPairCount(ps.length);setPairs(ps.map((p,i)=>({id:i+1,a:p[0],b:p[1],name:demoNames[i]||`Pareja ${i+1}`})))}setSharedLoaded(true)})},[]); const [pairCount,setPairCount]=useState(4); const [pairs,setPairs]=useState<Pair[]>([]);
 useEffect(()=>{try{const config=JSON.parse(localStorage.getItem("argenpadel-pilot-config")||"{}");const count=[4,8,16].includes(config.pairCount)?config.pairCount:4;setPairCount(count);const saved=JSON.parse(localStorage.getItem("argenpadel-piloto-pairs")||"null");setPairs(Array.isArray(saved)&&saved.length===count?saved.map((p:[number,number],i:number)=>({id:i+1,a:p[0],b:p[1],name:demoNames[i]||`Pareja ${i+1}`})):[]);if(config.americanoDuration==="20"||config.americanoDuration==="30")setDuration(config.americanoDuration)}catch{}}
 ,[]);
 const estimatedMinutes=useMemo(()=>((pairCount*(pairCount-1))/2)*Number(duration),[pairCount,duration]);
 const saveDuration=(value:string)=>{setDuration(value);try{const c=JSON.parse(localStorage.getItem("argenpadel-pilot-config")||"{}");localStorage.setItem("argenpadel-pilot-config",JSON.stringify({...c,americanoDuration:value}))}catch{}};
 const start=async()=>{if(pairs.length!==pairCount){window.alert("Primero completá las inscripciones y formá todas las parejas en el paso anterior.");return;}const fixture=makeFixture(pairCount);const now=new Date().toISOString();const cfg=JSON.parse(localStorage.getItem("argenpadel-pilot-config")||"{}");
 const tournamentState={version:1,tournament:cfg,phase:"CLASIFICACION",fixture:{duration,pairs,rounds:fixture,createdAt:now},results:[],schedule:[],knockout:null,updatedAt:now};
 localStorage.setItem("argenpadel-piloto-fixture",JSON.stringify({duration,pairs,rounds:fixture,createdAt:now}));
 localStorage.setItem("argenpadel-piloto-results","[]");
 localStorage.setItem("argenpadel-piloto-tournament-state",JSON.stringify(tournamentState));
 if(supabase){await supabase.from("app_shared_state").upsert({state_key:"pilot_fixture",data:{duration,pairs,rounds:fixture},updated_at:now},{onConflict:"state_key"});const tournamentKey=String(cfg.id||cfg.createdAt||"");const courts=Math.max(1,Number(cfg.courts)||4);const {data:fc}=await supabase.from("club_financial_config").select("court_cost_60,court_cost_90").limit(1).maybeSingle();if(tournamentKey&&fc){const matches=fixture.length;const slots=Math.ceil(matches/courts);const costPerSlot=duration==="30"?Number(fc.court_cost_60||0)/2:Number(fc.court_cost_60||0);const estimatedCost=slots*courts*costPerSlot;const sourceKey=`TOURNAMENT_COURT_COST-${tournamentKey}`;const {data:existing}=await supabase.from("financial_transactions").select("id").eq("source_key",sourceKey).maybeSingle();if(!existing&&estimatedCost>0){await supabase.from("financial_transactions").insert({kind:"EGRESO",category:"CANCHA",concept:`Costo estimado de canchas · ${pairCount} parejas · ${duration} min`,amount:estimatedCost,duration_minutes:Number(duration),payment_method:"TRANSFERENCIA_BANCARIA",transaction_date:new Date().toISOString().slice(0,10),source_type:"TOURNAMENT",source_id:tournamentKey,source_key:sourceKey});}}}window.location.href="/etapa-clasificacion"};
 return <main className={styles.page}><header><Link href="/vinculacion" className={styles.back}><ArrowLeft size={18}/> Jugadores &amp; parejas</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><div/></header>
 <nav className={styles.flow}><Link href="/nuevo-torneo">1. Torneo</Link><Link href="/vinculacion">2. Parejas</Link><Link className={styles.current} href="/americano">3. Partidos</Link><Link href="/etapa-clasificacion">4. Clasificación</Link><Link href="/cuadro">5. Cuadro</Link></nav><section className={styles.hero}><div><div className="eyebrow">AMERICANO · UNA SOLA JORNADA</div><h1>Preparar <em>partidos</em></h1><p>Primero elegís la duración. Después ARGENPADEL genera automáticamente todos los cruces de la etapa.</p></div><div className={styles.timer}><Clock3/><b>{duration} min</b><span>por partido</span></div></section>
 <section className={styles.panel}><div className="eyebrow">PASO 1 · DURACIÓN</div><h2>¿Cuánto dura cada partido?</h2><div className={styles.options}><label>Duración<select value={duration} onChange={e=>saveDuration(e.target.value)}><option value="20">20 minutos</option><option value="30">30 minutos</option></select></label><div><span style={{display:"block",fontSize:12,color:"#84979e",marginBottom:6}}>DESEMPATE OFICIAL</span><strong>Enfrentamiento directo → DG</strong></div></div><div className={styles.rules}><span><Check size={14}/> Parejas fijas</span><span><Check size={14}/> Todos juegan contra todos</span><span><Check size={14}/> La tabla se actualiza con cada resultado</span></div>
 <div className={styles.sectionHead}><div><div className="eyebrow">PASO 2 · PAREJAS</div><h3>{pairCount} parejas · {pairCount*2} jugadores</h3></div><Users size={21}/></div><div className={styles.matchStage}>{pairs.length===0?<p>Primero inscribí jugadores y formá las parejas en el paso anterior. No se van a generar cruces de muestra automáticamente.</p>:pairs.map((p,i)=><div key={p.id}><strong>{i+1}. {p.name}</strong><span> · pareja fija</span></div>)}</div>
 <div className={styles.next}><Settings2 size={18}/><div><strong>Jornada estimada</strong><span>{Math.floor(estimatedMinutes/60)} h {estimatedMinutes%60} min de juego · {pairCount*(pairCount-1)/2} cruces en total.</span></div></div>
 <div className={styles.actions}><button type="button" className={styles.continue} disabled={pairs.length!==pairCount} onClick={start}>Generar fixture y empezar <Play size={17}/><ChevronRight size={17}/></button><Link href="/mesa" className={styles.continue}>Mesa de control <Settings2 size={17}/></Link><Link href="/cuadro" className={styles.continue}>Ver cuadro <GitBranch size={17}/></Link></div>
 </section><footer>ARGENPADEL · 20/30 min → Fixture → Live Score → Tabla → Cuadro → Campeón</footer></main>}
