"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, Clock3, Radio, ChevronRight, CheckCircle2, Play, Swords } from "lucide-react";
import styles from "./etapa.module.css";
import TournamentFlow from "../components/TournamentFlow";
import { supabase } from "../../lib/supabase";
import { buildPadelIQState, type PadelIQState } from "../../lib/padeliq-engine";
import { buildTournamentRanking } from "../../lib/tournament-ranking";

type Duel={id:number;stage:number;a:string;b:string;scoreA:number;scoreB:number;tbA:number;tbB:number;status:"FINALIZADO"|"EN VIVO"|"PRÓXIMO";pairA:number;pairB:number};
type SavedFixture={duration:string;pairs:Array<{id:number;name:string}>;rounds:Array<{round:number;a:number;b:number}>};
type SavedResult={id:number;stage:number;pairA:number;pairB:number;scoreA:number;scoreB:number;tbA?:number;tbB?:number;status:"FINALIZADO"};
type PairRow={id:number;team:string;pj:number;gf:number;gc:number;w:number;pts:number};

function fixtureToDuels(fixture:SavedFixture,results:SavedResult[]):Duel[]{return fixture.rounds.map((m,i)=>{const saved=results.find(r=>r.pairA===m.a&&r.pairB===m.b&&r.stage===m.round)||results.find(r=>r.pairA===m.b&&r.pairB===m.a&&r.stage===m.round);const aName=fixture.pairs.find(p=>p.id===m.a)?.name||`Pareja ${m.a}`;const bName=fixture.pairs.find(p=>p.id===m.b)?.name||`Pareja ${m.b}`;const status:Duel["status"]=saved?"FINALIZADO":"PRÓXIMO";return{id:i+1,stage:m.round,a:aName,b:bName,scoreA:saved?(saved.pairA===m.a?saved.scoreA:saved.scoreB):0,scoreB:saved?(saved.pairA===m.a?saved.scoreB:saved.scoreA):0,tbA:saved?(saved.pairA===m.a?saved.tbA||0:saved.tbB||0):0,tbB:saved?(saved.pairA===m.a?saved.tbB||0:saved.tbA||0):0,status,pairA:m.a,pairB:m.b};});}
export default function EtapaClasificacion(){
 const [duels,setDuels]=useState<Duel[]>([]);const [stage,setStage]=useState(1);const [live,setLive]=useState<number|null>(null);const [a,setA]=useState(0);const [b,setB]=useState(0);const [duration,setDuration]=useState("20");
 const [sharedReady,setSharedReady]=useState(false); const [padelIQ,setPadelIQ]=useState<PadelIQState>({}); const [tbA,setTbA]=useState(0); const [tbB,setTbB]=useState(0);
 useEffect(()=>{(async()=>{try{let fixture:SavedFixture|undefined;let results:SavedResult[]=[];if(supabase){const {data:shared}=await supabase.from("app_shared_state").select("data").eq("state_key","pilot_fixture").maybeSingle();if(shared?.data?.rounds)fixture=shared.data as SavedFixture;const {data:resultState}=await supabase.from("app_shared_state").select("data").eq("state_key","pilot_results").maybeSingle();if(Array.isArray(resultState?.data?.results))results=resultState.data.results}if(!fixture&&!supabase){const raw=localStorage.getItem("argenpadel-piloto-fixture");if(raw){fixture=JSON.parse(raw) as SavedFixture;}}if(!fixture){setDuels([]);setSharedReady(true);return;}if(!results.length&&!supabase){const rawResults=JSON.parse(localStorage.getItem("argenpadel-piloto-results")||"[]");results=Array.isArray(rawResults)?rawResults:[]}const validFixture=fixture;const generated=fixtureToDuels(validFixture,Array.isArray(results)?results:[]);setDuels(generated);setDuration(String(validFixture.duration||"20"));const requestedId=Number(new URLSearchParams(window.location.search).get("match")||0);const requested=generated.find(d=>d.id===requestedId&&d.status!=="FINALIZADO");const first=requested||generated.find(d=>d.status!=="FINALIZADO");setLive(first?.id??null);if(first){setA(first.scoreA);setB(first.scoreB);setTbA(first.tbA);setTbB(first.tbB);}const pairIds=[...new Set(generated.flatMap(d=>[d.pairA,d.pairB]))];const iq=buildPadelIQState(pairIds,Array.isArray(results)?results:[]);setPadelIQ(iq);localStorage.setItem("argenpadel-piloto-padeliq",JSON.stringify(iq));setSharedReady(true)}catch{setSharedReady(true)}})()},[]);
 useEffect(()=>{const client=supabase;if(!client)return;let active=true;const refresh=async()=>{try{const [{data:fixtureState,error:fixtureError},{data:resultState,error:resultError}]=await Promise.all([client.from("app_shared_state").select("data").eq("state_key","pilot_fixture").maybeSingle(),client.from("app_shared_state").select("data").eq("state_key","pilot_results").maybeSingle()]);if(!active||fixtureError||resultError)return;const fixture=fixtureState?.data as SavedFixture|undefined;const results=Array.isArray(resultState?.data?.results)?resultState.data.results as SavedResult[]:[];if(!fixture?.rounds)return;const refreshed=fixtureToDuels(fixture,results);setDuels(current=>{const same=current.length===refreshed.length&&current.every((d,i)=>{const n=refreshed[i];return d.id===n.id&&d.status===n.status&&d.scoreA===n.scoreA&&d.scoreB===n.scoreB&&d.tbA===n.tbA&&d.tbB===n.tbB;});return same?current:refreshed;});const ids=[...new Set(refreshed.flatMap(d=>[d.pairA,d.pairB]))];setPadelIQ(buildPadelIQState(ids,results));}catch{}};const timer=window.setInterval(()=>void refresh(),5000);return()=>{active=false;window.clearInterval(timer)};},[]);
 const current=duels.find(d=>d.id===live);const finished=duels.filter(d=>d.status==="FINALIZADO").length;const stages=[...new Set(duels.map(d=>d.stage))];
 const rows=useMemo<PairRow[]>(()=>buildTournamentRanking(duels.map(d=>({id:d.pairA,name:d.a})).concat(duels.map(d=>({id:d.pairB,name:d.b}))).filter((p,i,a)=>a.findIndex(x=>x.id===p.id)===i),duels.filter(d=>d.status==="FINALIZADO").map(d=>({pairA:d.pairA,pairB:d.pairB,scoreA:d.scoreA,scoreB:d.scoreB,tbA:d.tbA,tbB:d.tbB,status:"FINALIZADO"}))).map(r=>({...r})),[duels]);
 const stageFinished=duels.filter(d=>d.stage===stage&&d.status==="FINALIZADO").length;const stageTotal=duels.filter(d=>d.stage===stage).length;const allFinished=finished===duels.length&&duels.length>0;
 const finish=async()=> {
  if(!current)return;
  let tournamentState:any={};
  let schedule:any[]=[];
  let existingResults:SavedResult[]=[];
  try {
   if(supabase){
    const {data,error}=await supabase.from("app_shared_state").select("data").eq("state_key","pilot_tournament_state").maybeSingle();
    if(error)throw error;
    tournamentState=data?.data||{};
    schedule=Array.isArray(tournamentState.schedule)?tournamentState.schedule:[];
    const {data:resultsData,error:resultsError}=await supabase.from("app_shared_state").select("data").eq("state_key","pilot_results").maybeSingle();
    if(resultsError)throw resultsError;
    existingResults=Array.isArray(resultsData?.data?.results)?resultsData.data.results:[];
   }else{
    tournamentState=JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state")||"{}");
    schedule=Array.isArray(tournamentState.schedule)?tournamentState.schedule:JSON.parse(localStorage.getItem("argenpadel-piloto-schedule")||"[]");
    const localResults=JSON.parse(localStorage.getItem("argenpadel-piloto-results")||"[]");
    existingResults=Array.isArray(localResults)?localResults:[];
   }
  }catch{
   window.alert("No se pudo consultar el estado del torneo. No se guardó el resultado.");
   return;
  }
  const scheduled=schedule.find((m:any)=>m.source!=="CUADRO"&&((Number(m.aId)===Number(current.pairA)&&Number(m.bId)===Number(current.pairB))||(Number(m.aId)===Number(current.pairB)&&Number(m.bId)===Number(current.pairA))||(m.aId===undefined&&m.bId===undefined&&Number(m.id)===Number(current.id))));
  if(!scheduled){window.alert("Primero programá este partido en Mesa: fecha, hora y cancha.");return;}
  if(current.status!=="FINALIZADO"&&scheduled.status!=="EN_JUEGO"){window.alert("Primero iniciá el partido desde Mesa.");return;}
  if(current.status==="FINALIZADO"&&scheduled.status!=="FINALIZADO"){window.alert("Este partido debe figurar como finalizado en Mesa antes de corregirlo.");return;}
  const tie=a===b;
  if(tie&&!(a===6&&b===6)){window.alert("No hay empates. Si el partido llega 6-6, cargá el Super Tie-Break.");return;}
  if(tie&&(tbA<10||tbB<10||Math.abs(tbA-tbB)<2)){window.alert("En 6-6 el Super Tie-Break debe ganarse con 10 puntos y 2 de diferencia.");return;}
  const result:SavedResult={id:current.id,stage:current.stage,pairA:current.pairA,pairB:current.pairB,scoreA:a,scoreB:b,tbA:a===6&&b===6?tbA:undefined,tbB:a===6&&b===6?tbB:undefined,status:"FINALIZADO"};
  const allResults:SavedResult[]=[...existingResults.filter((r:SavedResult)=>r.id!==result.id),result];
  const pairIds=[...new Set(duels.flatMap(d=>[d.pairA,d.pairB]))];
  const iq=buildPadelIQState(pairIds,allResults);
  const nextSchedule=schedule.map((m:any)=>m.source!=="CUADRO"&&((Number(m.aId)===Number(result.pairA)&&Number(m.bId)===Number(result.pairB))||(Number(m.aId)===Number(result.pairB)&&Number(m.bId)===Number(result.pairA))||(m.aId===undefined&&m.bId===undefined&&Number(m.id)===Number(result.id)))?{...m,status:"FINALIZADO"}:m);
  const updatedAt=new Date().toISOString();
  const nextTournamentState={...tournamentState,version:1,phase:allResults.length>=duels.length?"CUADRO":"CLASIFICACION",results:allResults,schedule:nextSchedule,padeliq:iq,updatedAt};
  try{
   if(supabase){
    const writes=await Promise.all([
     supabase.from("app_shared_state").upsert({state_key:"pilot_results",data:{results:allResults,padeliq:iq},updated_at:updatedAt},{onConflict:"state_key"}),
     supabase.from("app_shared_state").upsert({state_key:"pilot_padeliq",data:iq,updated_at:updatedAt},{onConflict:"state_key"}),
     supabase.from("app_shared_state").upsert({state_key:"pilot_schedule",data:{matches:nextSchedule},updated_at:updatedAt},{onConflict:"state_key"}),
     supabase.from("app_shared_state").upsert({state_key:"pilot_tournament_state",data:nextTournamentState,updated_at:updatedAt},{onConflict:"state_key"})
    ]);
    const failed=writes.find(w=>w.error);
    if(failed?.error)throw failed.error;
   }
   localStorage.setItem("argenpadel-piloto-results",JSON.stringify(allResults));
   localStorage.setItem("argenpadel-piloto-padeliq",JSON.stringify(iq));
   localStorage.setItem("argenpadel-piloto-schedule",JSON.stringify(nextSchedule));
   localStorage.setItem("argenpadel-piloto-tournament-state",JSON.stringify(nextTournamentState));
   const nextDuels:Duel[]=duels.map(d=>d.id===current.id?{...d,scoreA:a,scoreB:b,tbA:a===6&&b===6?tbA:0,tbB:a===6&&b===6?tbB:0,status:"FINALIZADO"}:d);
   setDuels(nextDuels);setPadelIQ(iq);
   const next=nextDuels.find(d=>d.status!=="FINALIZADO");
   setLive(next?.id??null);setA(next?.scoreA??0);setB(next?.scoreB??0);setTbA(next?.tbA??0);setTbB(next?.tbB??0);
   if(next)setStage(next.stage);
  }catch{
   window.alert("No se pudo guardar el resultado en el estado compartido. El partido sigue sin finalizar; revisá la conexión e intentá nuevamente.");
  }
 };
 return <main className={styles.page}><header className={styles.topbar}><Link href="/americano" className={styles.back}><ArrowLeft size={17}/> Volver</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><span className={styles.live}><i/> EN JUEGO</span></header><nav className={styles.flow}><Link href="/nuevo-torneo">1. Torneo</Link><Link href="/vinculacion">2. Parejas</Link><Link href="/americano">3. Partidos</Link><Link className={styles.current} href="/etapa-clasificacion">4. Clasificación</Link><Link href="/cuadro">5. Cuadro</Link></nav><TournamentFlow current="resultados" />
 <section className={styles.hero}><div><div className="eyebrow">AMERICANO · UNA JORNADA</div><h1>Partidos <em>en cancha</em></h1><p>Resultados, Live Score y clasificación en una sola vista. Cada resultado queda guardado y actualiza la tabla automáticamente.</p></div><div className={styles.timer}><Clock3 size={19}/><b>{duration}:00</b><span>por partido</span></div></section><section className={styles.progressBar}><div><span>PROGRESO DEL TORNEO</span><b>{finished} / {duels.length} partidos</b></div><div className={styles.progressTrack}><i style={{width:`${duels.length?Math.round(finished/duels.length*100):0}%`}}/></div></section>{duels.length===0&&<div className={styles.panel} style={{margin:"20px 0"}}><h2>Todavía no hay fixture</h2><p>Primero inscribí jugadores, formá las parejas y generá los partidos desde el paso anterior. No se mostrarán encuentros de muestra.</p><Link href="/americano" className={styles.primary}>Ir a preparar partidos <ChevronRight size={17}/></Link></div>}<nav className={styles.stageNav}>{stages.map(n=><button className={stage===n?styles.active:""} onClick={()=>setStage(n)} key={n}><span>RONDA {n}</span><small>{duels.filter(d=>d.stage===n&&d.status==="FINALIZADO").length}/{duels.filter(d=>d.stage===n).length}</small></button>)}</nav><section className={styles.layout}><div className={styles.mainColumn}><div className={styles.sectionTitle}><div><div className="eyebrow">RONDA {stage}</div><h2>Enfrentamientos</h2></div><span className={styles.counter}>{stageFinished}/{stageTotal} completos</span></div><div className={styles.duels}>{duels.filter(d=>d.stage===stage).map(d=><button key={d.id} className={`${styles.duel} ${live===d.id?styles.selected:""}`} onClick={()=>{setLive(d.id);setA(d.scoreA);setB(d.scoreB);setTbA(d.tbA);setTbB(d.tbB)}}><div className={styles.duelHeader}><span>PARTIDO {String(d.id).padStart(2,"0")}</span><b className={d.status==="FINALIZADO"?styles.done:d.status==="EN VIVO"?styles.now:styles.nextStatus}>{d.status==="FINALIZADO"?"FINALIZADO":d.status==="EN VIVO"?"EN VIVO":"PRÓXIMO"}</b></div><div className={styles.teamLine}><strong>{d.a}</strong><b>{d.status==="PRÓXIMO"?"—":d.scoreA}</b></div><div className={styles.teamLine}><strong>{d.b}</strong><b>{d.status==="PRÓXIMO"?"—":d.scoreB}</b></div><div className={styles.duelFooter}>{d.status==="FINALIZADO"?<><CheckCircle2 size={15}/> Resultado cargado</>:live===d.id?<><Radio size={15}/> Cargando Live Score</>:<><Play size={14}/> Abrir partido</>}<ChevronRight size={16}/></div></button>)}</div>{current&&<div className={styles.scorebox}><div className={styles.scoreboxHead}><div><div className="eyebrow">LIVE SCORE</div><h3>{current.a} <span>vs</span> {current.b}</h3></div><span className={styles.livePill}><i/> EN VIVO</span></div><div className={styles.bigscore}><div><button type="button" aria-label="Restar game a la pareja A" onClick={()=>setA(x=>Math.max(0,x-1))}>−</button><input aria-label="Games pareja A" inputMode="numeric" type="number" min="0" value={a} onChange={e=>setA(Math.max(0,Number(e.target.value)||0))}/><button type="button" aria-label="Sumar game a la pareja A" onClick={()=>setA(x=>x+1)}>+</button></div><span>—</span><div><button type="button" aria-label="Restar game a la pareja B" onClick={()=>setB(x=>Math.max(0,x-1))}>−</button><input aria-label="Games pareja B" inputMode="numeric" type="number" min="0" value={b} onChange={e=>setB(Math.max(0,Number(e.target.value)||0))}/><button type="button" aria-label="Sumar game a la pareja B" onClick={()=>setB(x=>x+1)}>+</button></div></div><div className={styles.scoreNames}><span>{current.a}</span><span>{current.b}</span></div><div style={{marginTop:12,display:"flex",gap:12,alignItems:"center",justifyContent:"center",fontSize:13}}><span>Si termina 6-6:</span><label>STB A <input type="number" min="0" value={tbA} onChange={e=>setTbA(Math.max(0,Number(e.target.value)||0))}/></label><span>—</span><label>STB B <input type="number" min="0" value={tbB} onChange={e=>setTbB(Math.max(0,Number(e.target.value)||0))}/></label></div><div className={styles.scoreActions}><button onClick={()=>{setA(0);setB(0)}}>Reiniciar</button><button className={styles.primary} onClick={finish}><CheckCircle2 size={17}/> {current.status==="FINALIZADO"?"Guardar corrección":"Finalizar partido"}</button></div><small>Podés sumar con +, restar con − o escribir el resultado manualmente. No existen empates: si llega 6-6 se define con Super Tie-Break a 10 puntos y 2 de diferencia. Los partidos finalizados también se pueden corregir.</small></div>}{allFinished&&<div className={styles.nextStage}><div className={styles.nextIcon}><Swords size={22}/></div><div><div className="eyebrow">ETAPA COMPLETA</div><h3>Ya están listos los cruces</h3><p>La clasificación final define las parejas que avanzan. Podés abrir el cuadro y simular semifinales y final.</p></div><Link href="/cuadro" className={styles.primary}>Ver cruces <ChevronRight size={17}/></Link></div>}</div><aside className={styles.sideColumn}><div className={styles.panel}><div className={styles.sectionTitle}><div><div className="eyebrow">TABLA EN TIEMPO REAL</div><h2>Clasificación</h2></div><Trophy size={20}/></div><div className={styles.table}>{rows.map((r,i)=>{const diff=r.gf-r.gc;return <div className={`${styles.row} ${i<4?styles.topRow:""}`} key={r.id}><b>{i+1}</b><strong>{r.team}</strong><span>{padelIQ[String(r.id)]?.rating??1500}</span><span>{r.pj}</span><span>{r.w}</span><span className={diff>0?styles.diffPositive:diff<0?styles.diffNegative:styles.diffNeutral}>{diff>0?`+${diff}`:diff}</span><em>{r.pts}</em></div>})}</div><div className={styles.tableLegend}><span>PJ <small>Partidos</small></span><span>PG <small>Ganados</small></span><span>DG <small>Diferencia games</small></span><span>PTS <small>Puntos</small></span></div></div><div className={styles.quickCard}><div className="eyebrow">SIGUIENTE PASO</div><strong>{allFinished?"Cruces eliminatorios":"Completar enfrentamientos"}</strong><span>{allFinished?"La tabla ya está definida.":`${duels.length-finished} partidos pendientes.`}</span><Link href="/cuadro">Ver cuadro <ChevronRight size={15}/></Link></div></aside></section><footer>ARGENPADEL · Live Score → Resultados → Clasificación → Cruces</footer></main>}
