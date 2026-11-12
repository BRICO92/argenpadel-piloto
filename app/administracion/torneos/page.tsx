"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useCallback,useEffect,useState} from "react";
import {ArrowLeft,Trophy,Plus,PlayCircle,RefreshCw,CheckCircle2} from "lucide-react";
import {supabase} from "../../../lib/supabase";
import {resolveActiveTournamentId,tournamentLocalKey,tournamentSharedKey} from "../../../lib/tournament-state";
import {resolveManagedOrganizationContext} from "../../../lib/organization-context";
type JsonValue=string|number|boolean|null|JsonValue[]|JsonObject;
type JsonObject={ [key:string]:JsonValue|undefined };
type TournamentConfig=JsonObject & {id?:string|number;createdAt?:string;tournamentName?:string;name?:string;clubName?:string;type?:string;category?:string|null;gender?:string;phase?:string;status?:string;courts?:number;suma?:number|string};
type TournamentSnapshot=JsonObject & {pilot_tournament_state?:JsonObject & {phase?:string;status?:string};pilot_tournament_status?:string|(JsonObject & {status?:string})};
type T=JsonObject & {id:string;name:string;type:string;category?:string|null;gender?:string;phase?:string;createdAt?:string;courts?:number;config:TournamentConfig;snapshot?:TournamentSnapshot};
type SharedStateRow={state_key:string;data:JsonValue};
const isJsonObject=(value:unknown):value is JsonObject=>typeof value==="object"&&value!==null&&!Array.isArray(value);
const configFrom=(value:unknown):TournamentConfig=>isJsonObject(value)?value as TournamentConfig:{};
const isTournamentRecord=(value:JsonValue):value is T=>isJsonObject(value)&&typeof value.id==="string"&&typeof value.name==="string"&&typeof value.type==="string"&&isJsonObject(value.config);
const registryKey="pilot_tournament_list";
const stateKeys=["pilot_fixture","pilot_results","pilot_schedule","pilot_tournament_state","pilot_knockout","pilot_padeliq"];
const localKeys:Record<string,string>={pilot_fixture:"argenpadel-piloto-fixture",pilot_results:"argenpadel-piloto-results",pilot_schedule:"argenpadel-piloto-schedule",pilot_tournament_state:"argenpadel-piloto-tournament-state",pilot_knockout:"argenpadel-piloto-knockout",pilot_padeliq:"argenpadel-piloto-padeliq"};
const local=(k:string):JsonValue|null=>{try{const s=localStorage.getItem(k);return s?JSON.parse(s) as JsonValue:null}catch{return null}};
 const isFinalized=(t:T)=>[t.phase,t.snapshot?.pilot_tournament_state?.phase,t.snapshot?.pilot_tournament_state?.status,t.config?.status,typeof t.snapshot?.pilot_tournament_status==="string"?t.snapshot.pilot_tournament_status:t.snapshot?.pilot_tournament_status?.status].some(value=>String(value||"").trim().toUpperCase()==="FINALIZADO");
const tournamentIdOf=(value:unknown)=>{const c=configFrom(value);return String(c.id||c.createdAt||"")};
const nameOf=(value:unknown)=>{const c=configFrom(value);return c.tournamentName||c.name||[c.clubName||"Torneo",c.type,c.category||(c.suma?"SUMA "+c.suma:"")].filter(Boolean).join(" · ")};
export default function TorneosAdmin(){
 const router=useRouter();
 const [items,setItems]=useState<T[]>([]);const [registry,setRegistry]=useState<T[]>([]);const [active,setActive]=useState("");const [loading,setLoading]=useState(true);const [busy,setBusy]=useState("");const [loadError,setLoadError]=useState("");
 const persist=(list:T[])=>{setRegistry(list);setItems(list.filter(t=>!isFinalized(t)));localStorage.setItem("argenpadel-tournament-registry",JSON.stringify(list));};
 const load=useCallback(async()=>{
  setLoading(true);setLoadError("");
  try{
   await resolveActiveTournamentId();
   const organizationId=supabase?(await resolveManagedOrganizationContext()).organizationId:"";
   let list:T[]=[];let activeConfig:TournamentConfig|null=null;let activeId="";
   if(supabase){
    const [registryResult,activeResult]=await Promise.all([
     supabase.from("app_shared_state").select("data").eq("organization_id",organizationId).eq("state_key",registryKey).maybeSingle(),
     supabase.from("app_shared_state").select("data").eq("organization_id",organizationId).eq("state_key","active_tournament").maybeSingle()
    ]);
    if(registryResult.error)throw registryResult.error;
    if(activeResult.error)throw activeResult.error;
    const cloudList=registryResult.data?.data?.tournaments;
    if(!Array.isArray(cloudList))throw new Error("El registro compartido de torneos no tiene un formato válido.");
    list=cloudList.filter((value):value is T=>isTournamentRecord(value));
    activeConfig=activeResult.data?.data?configFrom(activeResult.data.data):null;
    if(activeConfig)localStorage.setItem("argenpadel-pilot-config",JSON.stringify(activeConfig));else localStorage.removeItem("argenpadel-pilot-config");
    activeId=String(activeConfig?.id||activeConfig?.createdAt||"");
    if(activeId&&activeConfig){
     const keys=stateKeys.concat(["pilot_pairs"]).map(k=>tournamentSharedKey(k,activeId));
     const {organizationId}=await resolveManagedOrganizationContext();const {data,error}=await supabase.from("app_shared_state").select("state_key,data").eq("organization_id",organizationId).in("state_key",keys);
     if(error)throw error;
     const snapshot:TournamentSnapshot={};
     (data||[]).forEach((row:SharedStateRow)=>{
      const base=stateKeys.find(k=>row.state_key===tournamentSharedKey(k,activeId));
      if(base)snapshot[base]=row.data;
      else if(row.state_key===tournamentSharedKey("pilot_pairs",activeId))snapshot["pilot_pairs_"+activeId]=row.data;
     });
     const prior=list.find(item=>item.id===activeId);
     list=list.filter(item=>item.id!==activeId).concat({
      ...(prior||{}),id:activeId,name:nameOf(activeConfig),type:activeConfig.type||prior?.type||"TORNEO",
      category:activeConfig.category??prior?.category,gender:activeConfig.gender||prior?.gender,
      phase:snapshot.pilot_tournament_state?.phase||prior?.phase||"EN CURSO",
      createdAt:activeConfig.createdAt||prior?.createdAt||activeId,courts:activeConfig.courts||prior?.courts,
      config:activeConfig,snapshot:{...(prior?.snapshot||{}),...snapshot}
     } as T);
    }
   }else{
    const fallback=local("argenpadel-tournament-registry");
    list=Array.isArray(fallback)?fallback.filter((value):value is T=>isTournamentRecord(value)):[];
    const cfg=configFrom(local("argenpadel-pilot-config"));
    activeConfig=Object.keys(cfg).length?cfg:null;
    activeId=tournamentIdOf(cfg);
    if(activeId){
     const snapshot:TournamentSnapshot={};
     Object.keys(localKeys).forEach(k=>{const value=local(tournamentLocalKey(localKeys[k],activeId));if(value!==null&&value!==undefined)snapshot[k]=value;});
     const pairValue=local(tournamentLocalKey("argenpadel-piloto-pairs",activeId));
     if(pairValue!==null&&pairValue!==undefined)snapshot["pilot_pairs_"+activeId]=pairValue;
     const prior=list.find(item=>item.id===activeId);
     list=list.filter(item=>item.id!==activeId).concat({
      ...(prior||{}),id:activeId,name:nameOf(cfg),type:cfg.type||prior?.type||"TORNEO",
      category:cfg.category??prior?.category,gender:cfg.gender||prior?.gender,
      phase:(isJsonObject(snapshot.pilot_tournament_state)&&typeof snapshot.pilot_tournament_state.phase==="string"?snapshot.pilot_tournament_state.phase:undefined)||prior?.phase||"EN CURSO",
      createdAt:cfg.createdAt||prior?.createdAt||activeId,courts:cfg.courts||prior?.courts,
      config:cfg,snapshot:{...(prior?.snapshot||{}),...snapshot}
     } as T);
    }
   }
   list=list.sort((a,b)=>String(b.createdAt||b.id).localeCompare(String(a.createdAt||a.id)));
   setRegistry(list);setItems(list.filter(t=>!isFinalized(t)));setActive(activeId);
   localStorage.setItem("argenpadel-tournament-registry",JSON.stringify(list));
  }catch(error){
   console.error("No se pudo cargar el registro de torneos",error);
   setItems([]);setRegistry([]);setActive("");
   setLoadError(supabase
    ?"No pudimos leer el registro compartido de torneos. No mostraremos datos locales para evitar una lista desactualizada o mezclar competencias. Verificá el acceso y volvé a intentar."
    :"No se pudo leer el registro local de torneos. Volvé a intentar.");
  }finally{setLoading(false)}
 },[]);
 useEffect(()=>{void load()},[load]);
 const scoped=(key:string,id:string)=>tournamentSharedKey(key,id);
 const localScoped=(key:string,id:string)=>tournamentLocalKey(localKeys[key],id);
 const saveCurrent=async(list:T[])=>{
  const organizationId=supabase?(await resolveManagedOrganizationContext()).organizationId:"";
  const cfg=configFrom(local("argenpadel-pilot-config"));const id=tournamentIdOf(cfg);if(!id)return list;
  const snap:TournamentSnapshot={};
  if(supabase){
   const keys=stateKeys.concat(["pilot_pairs"]).map(k=>scoped(k,id));
   const {data,error}=await supabase.from("app_shared_state").select("state_key,data").eq("organization_id",organizationId).in("state_key",keys);
   if(error)throw error;
   (data||[]).forEach((row:SharedStateRow)=>{
    const base=stateKeys.find(k=>row.state_key===scoped(k,id));
    if(base)snap[base]=row.data;
    else if(row.state_key===scoped("pilot_pairs",id))snap["pilot_pairs_"+id]=row.data;
   });
  }else{
   Object.keys(localKeys).forEach(k=>snap[k]=local(localScoped(k,id)));
   snap["pilot_pairs_"+id]=local(tournamentLocalKey("argenpadel-piloto-pairs",id));
  }
  const prior=list.find(x=>x.id===id);const combinedSnapshot:TournamentSnapshot={...(prior?.snapshot||{})};
  Object.keys(snap).forEach(k=>{if(snap[k]!==null&&snap[k]!==undefined)combinedSnapshot[k]=snap[k];});
  const entry:T={id,name:nameOf(cfg),type:cfg.type||"TORNEO",category:cfg.category,gender:cfg.gender,
   phase:(isJsonObject(snap.pilot_tournament_state)&&typeof snap.pilot_tournament_state.phase==="string"?snap.pilot_tournament_state.phase:undefined)||prior?.phase||"EN CURSO",
   createdAt:cfg.createdAt||id,courts:cfg.courts,config:cfg,snapshot:combinedSnapshot};
  return list.filter(x=>x.id!==id).concat(entry);
 };
 const activate=async(t:T,destination="/administracion")=>{
  if(isFinalized(t)){window.alert("Este torneo ya está finalizado. Consultalo en Historial de finalizados; no se puede reabrir.");return;}
  if(t.id===active){router.push(destination);return;}
  setBusy(t.id);
  try{
   if(supabase&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t.id))throw new Error("Este torneo usa un identificador legado. Antes de activarlo en la nube debemos migrar su identidad y sus datos sin perder el historial.");
   const list=await saveCurrent(registry);
   const rawSnapshot=t.snapshot||{};const snapshot:TournamentSnapshot={...rawSnapshot};
   for(const k of stateKeys){
    const value=snapshot[k];
    if(isJsonObject(value)&&value.tournamentId!=null&&String(value.tournamentId)!==String(t.id))
     throw new Error("El estado "+k+" pertenece a otro torneo ("+value.tournamentId+"). Se canceló el cambio para evitar mezclar datos.");
   }
   const defaults:Record<string,JsonObject>={
    pilot_fixture:{tournamentId:t.id},pilot_results:{tournamentId:t.id,results:[]},
    pilot_schedule:{tournamentId:t.id,matches:[]},
    pilot_tournament_state:{tournamentId:t.id,version:1,phase:"CONFIGURACION",fixture:null,results:[],schedule:[],knockout:null,padeliq:{}},
    pilot_knockout:{tournamentId:t.id,rounds:[]},pilot_padeliq:{tournamentId:t.id}
   };
   const scopedState:Record<string,JsonObject>={};
   for(const k of stateKeys){
    const value=snapshot[k];
    scopedState[k]=isJsonObject(value)?{...value,tournamentId:t.id}:{...defaults[k]};
   }
   const pairValue=snapshot["pilot_pairs_"+t.id];
   if(isJsonObject(pairValue)&&pairValue.tournamentId!=null&&String(pairValue.tournamentId)!==String(t.id))throw new Error("Las parejas guardadas pertenecen a otro torneo. Se canceló el cambio para evitar mezclar datos.");
   const pairState=isJsonObject(pairValue)?{...pairValue,tournamentId:t.id}:{tournamentId:t.id,pairs:[]};
   const nextList=list.map(x=>x.id===t.id?{...x,phase:x.phase||"EN CURSO"}:x);
   if(!nextList.some(x=>x.id===t.id))nextList.push({...t,snapshot:{...snapshot,...scopedState,["pilot_pairs_"+t.id]:pairState}});
   const config={...t.config,id:t.id};
   if(supabase){
    const updatedAt=new Date().toISOString();
    const entries=[
     ...stateKeys.map(k=>({state_key:scoped(k,t.id),data:scopedState[k],updated_at:updatedAt})),
     {state_key:scoped("pilot_pairs",t.id),data:pairState,updated_at:updatedAt},
     {state_key:"club_info",data:{name:config.clubName||"Club"},updated_at:updatedAt},
     {state_key:"active_tournament",data:config,updated_at:updatedAt},
     {state_key:registryKey,data:{tournaments:nextList},updated_at:updatedAt}
    ];
    const {organizationId}=await resolveManagedOrganizationContext();const {error}=await supabase.rpc("create_tournament_transaction",{p_organization_id:organizationId,p_tournament_id:t.id,p_entries:entries});
    if(error)throw error;
   }
   localStorage.setItem("argenpadel-pilot-config",JSON.stringify(config));
   for(const k of stateKeys){
    localStorage.setItem(localScoped(k,t.id),JSON.stringify(scopedState[k]));
   }
   localStorage.setItem(tournamentLocalKey("argenpadel-piloto-pairs",t.id),JSON.stringify(pairState));
   persist(nextList);setActive(t.id);router.push(destination);
  }catch(error){
   console.error("Error al activar torneo",error);
   window.alert("No se pudo cambiar de torneo. La activación compartida se ejecuta en una única transacción y no se confirmó ningún cambio parcial. "+(error instanceof Error?error.message:String(error)));
  }finally{setBusy("")}
 };
 const phase=(p?:string)=>p==="FINALIZADO"?"Finalizado":p==="CUADRO"?"Cuadro final":p==="CLASIFICACION"?"Clasificación":p||"Configuración";
 return <main style={{minHeight:"100vh",background:"#071116",color:"#edf5f3",fontFamily:"Arial,sans-serif"}}><header style={{padding:"18px 5vw",borderBottom:"1px solid #203139",display:"flex",justifyContent:"space-between",alignItems:"center",gap:16}}><Link href="/administracion" style={{color:"#aab9be",textDecoration:"none"}}><ArrowLeft size={16} style={{verticalAlign:"-3px"}}/> Administración</Link><b><Trophy size={20} style={{verticalAlign:"-4px"}}/> ARGEN<span style={{color:"#36d1aa"}}>PADEL</span></b><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><Link href="/historial-torneos" style={{background:"#10252b",color:"#d8e4e7",padding:"10px 14px",borderRadius:9,textDecoration:"none",fontWeight:800}}>Historial finalizados</Link><Link href="/nuevo-torneo" style={{background:"#36d1aa",color:"#071116",padding:"10px 14px",borderRadius:9,textDecoration:"none",fontWeight:900}}><Plus size={16} style={{verticalAlign:"-3px"}}/> Nuevo torneo</Link></div></header>
 <div style={{maxWidth:1120,margin:"0 auto",padding:"42px 20px 70px"}}><small style={{color:"#36d1aa",letterSpacing:1.5,fontWeight:900}}>CENTRO DE COMPETENCIAS</small><h1 style={{fontSize:"clamp(34px,5vw,58px)",margin:"8px 0"}}>Todos tus <i style={{fontFamily:"Georgia",fontWeight:400}}>torneos</i></h1><p style={{color:"#91a4ab",maxWidth:700,lineHeight:1.6}}>Administrá competencias de distintas categorías y formatos desde un solo club. Cada torneo conserva su configuración, parejas, fixture, resultados y programación.</p>
 <div style={{display:"flex",gap:10,flexWrap:"wrap",margin:"24px 0"}}><button onClick={()=>void load()} style={{padding:"11px 14px",borderRadius:10,border:"1px solid #30434b",background:"#0b1a20",color:"#edf5f3",fontWeight:800,cursor:"pointer"}}><RefreshCw size={15} style={{verticalAlign:"-3px"}}/> Actualizar</button><Link href="/nuevo-torneo" style={{padding:"11px 14px",borderRadius:10,background:"#36d1aa",color:"#061014",fontWeight:900,textDecoration:"none"}}><Plus size={16} style={{verticalAlign:"-3px"}}/> Crear competencia</Link></div>
 {loadError?<div role="alert" style={{padding:20,border:"1px solid #8b4a4a",borderRadius:12,color:"#ffc4c4",marginTop:18}}>{loadError}</div>:loading?<p>Cargando torneos…</p>:items.length===0?<div style={{padding:26,border:"1px dashed #30434b",borderRadius:16,color:"#91a4ab"}}>Todavía no hay torneos registrados. Creá el primero para empezar.</div>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:14}}>{items.map(t=><article key={t.id} style={{background:"#0b1a20",border:"1px solid "+(t.id===active?"#36d1aa":"#243840"),borderRadius:16,padding:20}}><div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center"}}><span style={{fontSize:11,fontWeight:900,letterSpacing:1,color:"#36d1aa"}}>{t.type||"TORNEO"}</span>{t.id===active?<span style={{fontSize:11,color:"#36d1aa",fontWeight:900}}><CheckCircle2 size={13} style={{verticalAlign:"-2px"}}/> ACTIVO</span>:<span style={{fontSize:11,color:"#8ea2aa"}}>{phase(t.phase)}</span>}</div><h2 style={{margin:"14px 0 6px",fontSize:22}}>{t.name||"Torneo sin nombre"}</h2><p style={{margin:"0 0 18px",color:"#8ea2aa"}}>{[t.category,t.gender,t.courts?t.courts+" canchas":null].filter(Boolean).join(" · ")||"Competencia del club"}</p><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{t.id===active?<Link href="/mesa" style={{display:"inline-flex",alignItems:"center",gap:6,background:"#36d1aa",color:"#061014",padding:"10px 12px",borderRadius:9,textDecoration:"none",fontWeight:900}}><PlayCircle size={16}/> Abrir torneo</Link>:<button disabled={!!busy} onClick={()=>void activate(t)} style={{display:"inline-flex",alignItems:"center",gap:6,background:"#36d1aa",color:"#061014",padding:"10px 12px",border:0,borderRadius:9,fontWeight:900,cursor:"pointer"}}><PlayCircle size={16}/>{busy===t.id?"Cambiando…":"Activar torneo"}</button>}<button disabled={!!busy} onClick={()=>void activate(t,"/etapa-clasificacion")} style={{padding:"10px 12px",border:"1px solid #30434b",borderRadius:9,background:"transparent",color:"#d8e4e7",cursor:"pointer"}}>Resultados</button><button disabled={!!busy} onClick={()=>void activate(t,"/cuadro")} style={{padding:"10px 12px",border:"1px solid #30434b",borderRadius:9,background:"transparent",color:"#d8e4e7",cursor:"pointer"}}>Cuadro</button></div></article>)}</div>}
 <div style={{marginTop:26,padding:18,borderRadius:14,border:"1px solid #203139",background:"#09171c",color:"#8ea2aa",fontSize:13,lineHeight:1.6}}><CheckCircle2 size={16} style={{verticalAlign:"-3px",color:"#36d1aa"}}/> Cambiá el torneo activo antes de cargar resultados o programar partidos. Así evitás mezclar los datos de competencias diferentes.</div></div></main>;
}