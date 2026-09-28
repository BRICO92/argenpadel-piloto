"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, PlayCircle, RefreshCw } from "lucide-react";
import { supabase } from "../../lib/supabase";

type SavedTournament={id:string;name:string;type?:string;category?:string;gender?:string;phase?:string;createdAt?:string;courts?:number;config?:any;snapshot?:Record<string,any>};

export default function TorneosGuardados(){
 const [items,setItems]=useState<SavedTournament[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState<string|null>(null);
 const [message,setMessage]=useState("");
 const load=async()=>{
  setLoading(true);
  let list:SavedTournament[]=[];
  try{const raw=localStorage.getItem("argenpadel-tournament-registry");const parsed=raw?JSON.parse(raw):[];if(Array.isArray(parsed))list=parsed;}catch{}
  if(supabase){try{const {data,error}=await supabase!.from("app_shared_state").select("data").eq("state_key","pilot_tournament_list").maybeSingle();if(!error&&Array.isArray(data?.data?.tournaments))list=data.data.tournaments;}catch{}}
  setItems(list.sort((a,b)=>String(b.createdAt||b.id).localeCompare(String(a.createdAt||a.id))));
  setLoading(false);
 };
 useEffect(()=>{void load();},[]);
 const activate=async(item:SavedTournament)=>{
  if(!window.confirm("¿Abrir este torneo? Se guardará el estado del torneo actual y se recuperarán los datos guardados de "+item.name+". No se modificarán los datos del club ni las finanzas."))return;
  setBusy(item.id);setMessage("");
  try{
   let registry:SavedTournament[]=[...items];
   const activeConfig=(()=>{try{return JSON.parse(localStorage.getItem("argenpadel-pilot-config")||"null")}catch{return null}})();
   if(activeConfig?.id&&String(activeConfig.id)===String(item.id)){const state=(()=>{try{return JSON.parse(localStorage.getItem("argenpadel-piloto-tournament-state")||"{}")}catch{return {}}})();const fixture=(()=>{try{return JSON.parse(localStorage.getItem("argenpadel-piloto-fixture")||"{}")}catch{return {}}})();window.location.href=state.knockout?.rounds?.length?"/cuadro":fixture.rounds?.length?"/mesa":activeConfig.type==="AMERICANO"||activeConfig.type==="SUMA"?"/vinculacion":"/cap";return;}
   if(activeConfig?.id&&String(activeConfig.id)!==String(item.id)){
    const activeId=String(activeConfig.id);
    const stateKeys=["pilot_fixture","pilot_results","pilot_schedule","pilot_tournament_state","pilot_knockout","pilot_padeliq","pilot_pairs_"+activeId];
    const snapshot:Record<string,any>={};
    if(supabase){const {data,error}=await supabase!.from("app_shared_state").select("state_key,data").in("state_key",stateKeys);if(error)throw error;(data||[]).forEach((row:any)=>snapshot[row.state_key]=row.data);}
    const localMap:Record<string,string>={"pilot_fixture":"argenpadel-piloto-fixture","pilot_results":"argenpadel-piloto-results","pilot_schedule":"argenpadel-piloto-schedule","pilot_tournament_state":"argenpadel-piloto-tournament-state","pilot_knockout":"argenpadel-piloto-knockout","pilot_padeliq":"argenpadel-piloto-padeliq"};
    for(const [key,localKey] of Object.entries(localMap)){if(snapshot[key]===undefined){try{const raw=localStorage.getItem(localKey);if(raw)snapshot[key]=raw?JSON.parse(raw):undefined;}catch{}}}
    const currentEntry:SavedTournament={id:activeId,name:activeConfig.tournamentName||activeConfig.name||"Torneo activo",type:activeConfig.type,category:activeConfig.category,gender:activeConfig.gender,phase:snapshot.pilot_tournament_state?.phase||"EN CURSO",createdAt:activeConfig.createdAt||activeId,courts:activeConfig.courts,config:activeConfig,snapshot};
    registry=registry.filter(x=>String(x.id)!==activeId).concat(currentEntry);
    localStorage.setItem("argenpadel-tournament-registry",JSON.stringify(registry));
    if(supabase){const {error}=await supabase!.from("app_shared_state").upsert({state_key:"pilot_tournament_list",data:{tournaments:registry},updated_at:new Date().toISOString()},{onConflict:"state_key"});if(error)throw error;}
   }
   const snapshot={...(item.snapshot||{})};
   // Etiquetar cada bloque restaurado para identificar a qué torneo pertenece.
   const restoredTournamentId=String(item.id);
   for(const key of ["pilot_fixture","pilot_results","pilot_schedule","pilot_knockout","pilot_padeliq"]){const value=snapshot[key];if(value&&typeof value==="object"&&!Array.isArray(value))snapshot[key]={...value,tournamentId:restoredTournamentId};}
   snapshot.pilot_tournament_state={...(snapshot.pilot_tournament_state||{}),tournamentId:restoredTournamentId};
   const localKeys:Record<string,string>={"pilot_fixture":"argenpadel-piloto-fixture","pilot_results":"argenpadel-piloto-results","pilot_schedule":"argenpadel-piloto-schedule","pilot_tournament_state":"argenpadel-piloto-tournament-state","pilot_knockout":"argenpadel-piloto-knockout","pilot_padeliq":"argenpadel-piloto-padeliq"};
   const config=item.config||{};
   const active={...config,id:item.id,name:item.name,tournamentName:config.tournamentName||item.name,clubName:config.clubName||"Open Club Padel"};
   if(supabase){
    const updatedAt=new Date().toISOString();
    const defaults:Record<string,any>={"pilot_fixture":{},"pilot_results":{results:[]},"pilot_schedule":{matches:[]},"pilot_tournament_state":{version:1,phase:"CONFIGURACION",fixture:null,results:[],schedule:[],knockout:null,padeliq:{}},"pilot_knockout":{},"pilot_padeliq":{}};
    const stateKeys=["pilot_fixture","pilot_results","pilot_schedule","pilot_tournament_state","pilot_knockout","pilot_padeliq"];
    const writes=stateKeys.map(state_key=>supabase!.from("app_shared_state").upsert({state_key,data:snapshot[state_key]??defaults[state_key],updated_at:updatedAt},{onConflict:"state_key"}));
    writes.push(...Object.entries(snapshot).filter(([state_key])=>!stateKeys.includes(state_key)).map(([state_key,data])=>supabase!.from("app_shared_state").upsert({state_key,data,updated_at:updatedAt},{onConflict:"state_key"})));
    writes.push(supabase!.from("app_shared_state").upsert({state_key:"active_tournament",data:active,updated_at:updatedAt},{onConflict:"state_key"}));
    const results=await Promise.all(writes);
    if(results.some((r:any)=>r.error))throw new Error("No se pudo restaurar todo el estado compartido. El torneo no se abrió.");
   }
   for(const [stateKey,localKey] of Object.entries(localKeys)){const value=snapshot[stateKey];if(value!==undefined&&value!==null)localStorage.setItem(localKey,JSON.stringify(value));else localStorage.removeItem(localKey);}
   localStorage.setItem("argenpadel-pilot-config",JSON.stringify(active));
   setMessage("Torneo recuperado. Abriendo…");
   const state=snapshot.pilot_tournament_state||{};
   const hasKnockout=Boolean(state.knockout?.rounds?.length||snapshot.pilot_knockout?.rounds?.length);
   const hasFixture=Boolean(snapshot.pilot_fixture?.rounds?.length||state.fixture?.rounds?.length);
   const destination=hasKnockout?"/cuadro":hasFixture?"/mesa":config.type==="AMERICANO"||config.type==="SUMA"?"/vinculacion":"/cap";
   window.location.href=destination;
  }catch(error){setMessage(error instanceof Error?error.message:"No se pudo abrir el torneo.")}
  finally{setBusy(null);}
 };
 return <main style={{minHeight:"100vh",padding:"28px 18px 60px",background:"#081316",color:"#eaf6f2",fontFamily:"Arial,sans-serif"}}>
  <header style={{maxWidth:1050,margin:"0 auto 32px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:14,flexWrap:"wrap"}}>
   <Link href="/torneos" style={{color:"#a9c5bd",textDecoration:"none",display:"flex",gap:8,alignItems:"center"}}><ArrowLeft size={18}/> Torneos</Link>
   <strong style={{letterSpacing:2}}><Trophy size={20} style={{verticalAlign:"-4px",marginRight:8}}/>ARGEN<span style={{color:"#62d7b1"}}>PADEL</span></strong>
   <button onClick={()=>void load()} style={{padding:"10px 13px",borderRadius:10,border:"1px solid #35504b",background:"#142725",color:"#d8f4e9",display:"flex",gap:7,alignItems:"center"}}><RefreshCw size={15}/> Actualizar</button>
  </header>
  <section style={{maxWidth:1050,margin:"0 auto"}}>
   <div style={{fontSize:11,letterSpacing:2,color:"#70cdb0",fontWeight:800}}>ADMINISTRACIÓN · ARCHIVO</div>
   <h1 style={{fontSize:"clamp(30px,5vw,48px)",margin:"10px 0"}}>Mis torneos <span style={{color:"#62d7b1"}}>guardados</span></h1>
   <p style={{color:"#a9c0ba",lineHeight:1.6,maxWidth:700}}>Cada competencia queda registrada por separado. Podés abrir un torneo guardado y continuar su fixture, resultados, agenda y cuadro. Solo uno queda activo en las pantallas operativas a la vez.</p>
   {message&&<div role="status" style={{margin:"18px 0",padding:13,borderRadius:10,background:"#17332b",color:"#b8f2d8"}}>{message}</div>}
   {loading?<p>Cargando torneos…</p>:items.length===0?<div style={{marginTop:24,padding:22,border:"1px dashed #35504b",borderRadius:16,color:"#a9c0ba"}}>Todavía no hay torneos archivados. Al crear una nueva competencia, el torneo actual se guarda acá.</div>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14,marginTop:24}}>
    {items.map(item=><article key={item.id} style={{padding:18,borderRadius:16,border:"1px solid #2c4943",background:"#10201f",display:"flex",flexDirection:"column",gap:9}}>
     <div style={{fontSize:10,letterSpacing:1.5,color:"#6fd3b1",fontWeight:800}}>{item.type||"TORNEO"} · {item.phase||"GUARDADO"}</div>
     <h2 style={{margin:0,fontSize:21}}>{item.name||"Torneo sin nombre"}</h2>
     <div style={{fontSize:13,color:"#9eb7af"}}>{[item.category,item.gender,item.courts?item.courts+" canchas":null].filter(Boolean).join(" · ")||"Competencia del club"}</div>
     <div style={{fontSize:12,color:"#7f9b92"}}>Creado: {item.createdAt?new Date(item.createdAt).toLocaleDateString("es-AR"):"—"}</div>
     <button disabled={busy!==null} onClick={()=>void activate(item)} style={{marginTop:8,padding:"12px 14px",borderRadius:10,border:0,background:busy===item.id?"#45635a":"#62d7b1",color:"#09201a",fontWeight:900,display:"flex",justifyContent:"center",alignItems:"center",gap:8,cursor:"pointer"}}><PlayCircle size={17}/>{busy===item.id?"Abriendo…":"Abrir y continuar torneo"}</button>
    </article>)}
   </div>}
   <div style={{marginTop:24}}><Link href="/nuevo-torneo" style={{color:"#62d7b1",fontWeight:800}}>+ Crear otra competencia</Link></div>
  </section>
 </main>;
}