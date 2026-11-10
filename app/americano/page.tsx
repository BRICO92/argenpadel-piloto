"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Trophy, Clock3, Users, GitBranch, ChevronRight, Check, Settings2, Play } from "lucide-react";
import styles from "./americano.module.css";
import TournamentFlow from "../components/TournamentFlow";
import { supabase } from "../../lib/supabase";
import { resolveActiveTournamentId, tournamentLocalKey, tournamentSharedKey } from "../../lib/tournament-state";
import { resolveManagedOrganizationContext } from "../../lib/organization-context";

type Pair = { id:number; a:number; b:number; name:string };
type FixtureMatch = { round:number; a:number; b:number };
function makeFixture(count:number):FixtureMatch[]{
 const order=Array.from({length:count},(_,i)=>i+1); const rounds:FixtureMatch[]=[];
 for(let round=1;round<count;round++){
  for(let i=0;i<count/2;i++) rounds.push({round,a:order[i],b:order[count-1-i]});
  const fixed=order.slice(1); const last=fixed.pop()!; fixed.unshift(last); order.splice(0,order.length,order[0],...fixed);
 }
 return rounds;
}
export default function Americano(){
 const router=useRouter();
 const [duration,setDuration]=useState("20");
 const [pairCount,setPairCount]=useState(4); const [pairs,setPairs]=useState<Pair[]>([]); const [tournamentConfig,setTournamentConfig]=useState<Record<string,unknown>>({}); const [activeTournamentId,setActiveTournamentId]=useState(""); const [loadError,setLoadError]=useState("");
 useEffect(()=>{
  let active=true;
  void resolveActiveTournamentId().then(async tournamentKey=>{
    if(!tournamentKey||!supabase){if(active&&supabase){setPairs([]);setLoadError("No hay un torneo activo en el servidor.");}return;}
    const {organizationId}=await resolveManagedOrganizationContext();
    const [pairResult,playerResult,configResult]=await Promise.all([
      supabase.from("app_shared_state").select("data").eq("organization_id",organizationId).eq("state_key",tournamentSharedKey("pilot_pairs",tournamentKey)).maybeSingle(),
      supabase.from("app_shared_state").select("data").eq("organization_id",organizationId).eq("state_key","pilot_players").maybeSingle(),
      supabase.from("app_shared_state").select("data").eq("organization_id",organizationId).eq("state_key","active_tournament").maybeSingle()
    ]);
    if(pairResult.error||playerResult.error||configResult.error)throw pairResult.error||playerResult.error||configResult.error;
    const config=(configResult.data?.data||{}) as Record<string,unknown>;
    if(String(config.id||config.createdAt||"")!==tournamentKey)throw new Error("La configuración activa no coincide con el torneo resuelto.");
    const rawPairs=pairResult.data?.data?.pairs;
    const ps=Array.isArray(rawPairs)?rawPairs as Array<[number,number]>:[];
    const rosterRaw=playerResult.data?.data?.players;
    const rosterData:Array<{id:number;name:string}>=Array.isArray(rosterRaw)?rosterRaw.filter((player:unknown):player is {id:number;name:string}=>typeof player==="object"&&player!==null&&"id" in player&&"name" in player&&Number.isFinite(Number((player as {id:unknown}).id))&&typeof (player as {name:unknown}).name==="string").map(player=>({id:Number(player.id),name:player.name})):[];
    if(active){
      setTournamentConfig(config);
      setActiveTournamentId(tournamentKey);
      const configuredCount=Number(config.pairCount);
      setPairCount([4,8,16].includes(configuredCount)?configuredCount:(ps.length||4));
      if(config.americanoDuration==="20"||config.americanoDuration==="30")setDuration(String(config.americanoDuration));
      setPairs(ps.map((p,i)=>{
        const first=rosterData.find(player=>player.id===p[0])?.name;
        const second=rosterData.find(player=>player.id===p[1])?.name;
        return {id:i+1,a:p[0],b:p[1],name:first&&second?first+" / "+second:"Pareja "+(i+1)};
      }));
      setLoadError("");
    }
  }).catch(error=>{
    console.error("No se pudo cargar el fixture cloud",error);
    if(active){setPairs([]);setLoadError("No se pudieron cargar las parejas del torneo desde el servidor.");}
  });
  return()=>{active=false};
 },[]);

 useEffect(()=>{if(supabase)return; (async()=>{try{
   const config=JSON.parse(localStorage.getItem("argenpadel-pilot-config")||"{}");
   setTournamentConfig(config);
   const count=[4,8,16].includes(config.pairCount)?config.pairCount:4;
   setPairCount(count);
   const tournamentKey=await resolveActiveTournamentId();
   if(!tournamentKey)return;
   const savedData=JSON.parse(localStorage.getItem(tournamentLocalKey("argenpadel-piloto-pairs",tournamentKey))||"null");
   const saved=Array.isArray(savedData)?savedData:savedData?.pairs;
   const rosterSaved=JSON.parse(localStorage.getItem("argenpadel-piloto-players")||"[]");
   setPairs(Array.isArray(saved)&&saved.length===count?saved.map((p:[number,number],i:number)=>({id:i+1,a:p[0],b:p[1],name:Array.isArray(rosterSaved)?rosterSaved.find((x:{id:number;name:string})=>x.id===p[0])?.name+" / "+rosterSaved.find((x:{id:number;name:string})=>x.id===p[1])?.name:"Pareja "+(i+1)})):[]);
   if(config.americanoDuration==="20"||config.americanoDuration==="30")setDuration(config.americanoDuration);
 }catch(error){console.error("No se pudo cargar el fixture local",error);}})()},[]);
 const estimatedMinutes=useMemo(()=>((pairCount*(pairCount-1))/2)*Number(duration),[pairCount,duration]);
 const saveDuration=async(value:string)=>{
   if(value!=="20"&&value!=="30")return;
   const next:Record<string,unknown>={...tournamentConfig,americanoDuration:value};
   if(supabase){
     if(!activeTournamentId||String(next.id||next.createdAt||"")!==activeTournamentId){
       setLoadError("No se pudo validar el torneo activo. La duración no fue modificada.");
       return;
     }
     const {organizationId}=await resolveManagedOrganizationContext();const {data,error}=await supabase.from("app_shared_state")
       .update({data:next,updated_at:new Date().toISOString()})
       .eq("organization_id",organizationId).eq("state_key","active_tournament")
       .select("state_key")
       .maybeSingle();
     if(error||!data){
       console.error("No se pudo guardar la duración cloud",error);
       setLoadError("No se pudo guardar la duración en el servidor. No se aplicaron cambios locales.");
       return;
     }
   }else{
     try{
       const current=JSON.parse(localStorage.getItem("argenpadel-pilot-config")||"{}");
       localStorage.setItem("argenpadel-pilot-config",JSON.stringify({...current,americanoDuration:value}));
     }catch{
       setLoadError("No se pudo guardar la duración en este dispositivo.");
       return;
     }
   }
   setTournamentConfig(next);
   setDuration(value);
   setLoadError("");
 };
 const start=async()=>{if(pairs.length!==pairCount){window.alert("Primero completá las inscripciones y formá todas las parejas en el paso anterior.");return;}const fixture=makeFixture(pairCount);const now=new Date().toISOString();const cfg=supabase?tournamentConfig:JSON.parse(localStorage.getItem("argenpadel-pilot-config")||"{}");
 const tournamentKey=await resolveActiveTournamentId();if(!tournamentKey){window.alert("No hay un torneo activo válido para iniciar.");return;}const tournamentState={tournamentId:tournamentKey,version:1,tournament:cfg,phase:"CLASIFICACION",fixture:{tournamentId:tournamentKey,duration,pairs,rounds:fixture,createdAt:now},results:[],schedule:[],knockout:null,updatedAt:now};
 const persistLocal=()=>{try{localStorage.setItem(tournamentLocalKey("argenpadel-piloto-fixture"),JSON.stringify({duration,pairs,rounds:fixture,createdAt:now}));localStorage.setItem(tournamentLocalKey("argenpadel-piloto-results"),"[]");localStorage.setItem(tournamentLocalKey("argenpadel-piloto-tournament-state"),JSON.stringify(tournamentState));}catch{/* El estado cloud ya quedó persistido; la caché local es opcional. */}};if(supabase){const {organizationId}=await resolveManagedOrganizationContext();const {error}=await supabase.rpc("persist_app_shared_state_batch",{p_organization_id:organizationId,p_entries:[{state_key:tournamentSharedKey("pilot_fixture",tournamentKey),data:{tournamentId:tournamentKey,duration,pairs,rounds:fixture,createdAt:now},updated_at:now},{state_key:tournamentSharedKey("pilot_results",tournamentKey),data:{tournamentId:tournamentKey,results:[]},updated_at:now},{state_key:tournamentSharedKey("pilot_schedule",tournamentKey),data:{tournamentId:tournamentKey,matches:[]},updated_at:now},{state_key:tournamentSharedKey("pilot_tournament_state",tournamentKey),data:tournamentState,updated_at:now}]});if(error){window.alert("No se pudo iniciar el torneo compartido de forma segura. Revisá la conexión y los permisos e intentá nuevamente.");return;}persistLocal();const courts=Math.max(1,Number(cfg.courts)||4);const {data:fc}=await supabase.from("club_financial_config").select("court_cost_60,court_cost_90").eq("organization_id",organizationId).limit(1).maybeSingle();if(tournamentKey&&fc){const matches=fixture.length;const slots=Math.ceil(matches/courts);const costPerSlot=duration==="30"?Number(fc.court_cost_60||0)/2:Number(fc.court_cost_60||0);const estimatedCost=slots*courts*costPerSlot;const sourceKey=`TOURNAMENT_COURT_COST-${tournamentKey}`;const {data:existing}=await supabase.from("financial_transactions").select("id").eq("organization_id",organizationId).eq("source_key",sourceKey).maybeSingle();if(!existing&&estimatedCost>0){await supabase.from("financial_transactions").insert({kind:"EGRESO",category:"CANCHA",concept:`Costo estimado de canchas · ${pairCount} parejas · ${duration} min`,amount:estimatedCost,duration_minutes:Number(duration),payment_method:"TRANSFERENCIA_BANCARIA",transaction_date:new Date().toISOString().slice(0,10),source_type:"TOURNAMENT",source_id:tournamentKey,source_key:sourceKey,organization_id:organizationId});}}}else{persistLocal();}router.push("/etapa-clasificacion")};
 return <main className={styles.page}><header><Link href="/vinculacion" className={styles.back}><ArrowLeft size={18}/> Jugadores &amp; parejas</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><div/></header>
 <nav className={styles.flow}><Link href="/nuevo-torneo">1. Torneo</Link><Link href="/vinculacion">2. Parejas</Link><Link className={styles.current} href="/americano">3. Partidos</Link><Link href="/etapa-clasificacion">4. Clasificación</Link><Link href="/cuadro">5. Cuadro</Link></nav><TournamentFlow current="fixture" />
 {loadError&&<p role="alert" className={styles.panel}>{loadError}</p>}
 <section className={styles.hero}><div><div className="eyebrow">AMERICANO · UNA SOLA JORNADA</div><h1>Preparar <em>partidos</em></h1><p>Primero elegís la duración. Después ARGENPADEL genera automáticamente todos los cruces de la etapa.</p></div><div className={styles.timer}><Clock3/><b>{duration} min</b><span>por partido</span></div></section>
 <section className={styles.panel}><div className="eyebrow">PASO 1 · DURACIÓN</div><h2>¿Cuánto dura cada partido?</h2><div className={styles.options}><label>Duración<select value={duration} onChange={e=>saveDuration(e.target.value)}><option value="20">20 minutos</option><option value="30">30 minutos</option></select></label><div><span style={{display:"block",fontSize:12,color:"#84979e",marginBottom:6}}>DESEMPATE OFICIAL</span><strong>Enfrentamiento directo → DG</strong></div></div><div className={styles.rules}><span><Check size={14}/> Parejas fijas</span><span><Check size={14}/> Todos juegan contra todos</span><span><Check size={14}/> La tabla se actualiza con cada resultado</span></div>
 <div className={styles.sectionHead}><div><div className="eyebrow">PASO 2 · PAREJAS</div><h3>{pairCount} parejas · {pairCount*2} jugadores</h3></div><Users size={21}/></div><div className={styles.matchStage}>{pairs.length===0?<p>Primero inscribí jugadores y formá las parejas en el paso anterior. No se van a generar cruces de muestra automáticamente.</p>:pairs.map((p,i)=><div key={p.id}><strong>{i+1}. {p.name}</strong><span> · pareja fija</span></div>)}</div>
 <div className={styles.next}><Settings2 size={18}/><div><strong>Jornada estimada</strong><span>{Math.floor(estimatedMinutes/60)} h {estimatedMinutes%60} min de juego · {pairCount*(pairCount-1)/2} cruces en total.</span></div></div>
 <div className={styles.actions}><button type="button" className={styles.continue} disabled={pairs.length!==pairCount} onClick={start}>Generar fixture y empezar <Play size={17}/><ChevronRight size={17}/></button><Link href="/mesa" className={styles.continue}>Mesa de control <Settings2 size={17}/></Link><Link href="/cuadro" className={styles.continue}>Ver cuadro <GitBranch size={17}/></Link></div>
 </section><footer>ARGENPADEL · 20/30 min → Fixture → Live Score → Tabla → Cuadro → Campeón</footer></main>}
