"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {ArrowLeft,Trophy,Medal,CalendarCheck} from "lucide-react";
import {supabase} from "../../lib/supabase";
import { mergePlayerHistoryArchives, parseArchiveList, buildArchiveLookupIds } from "../../lib/player-history-sources";
type Archive={id:string;name?:string;finalizedAt?:string;champion?:{name?:string};config?:any;results?:any[];knockout?:any;fixture?:any};
export default function HistorialTorneos(){
 const [items,setItems]=useState<Archive[]>([]);const [loading,setLoading]=useState(true);const [loadError,setLoadError]=useState("");
 useEffect(()=>{(async()=>{
  try{
    setLoadError("");
    if(supabase){
      const {data:listData,error:listError}=await supabase.from("app_shared_state").select("data").eq("state_key","pilot_tournament_list").maybeSingle();
      if(listError)throw listError;
      const cloudRegistry=Array.isArray(listData?.data?.tournaments)?listData.data.tournaments:[];
      const ids=buildArchiveLookupIds([],cloudRegistry,[]);
      let cloudArchives:any[]=[];
      if(ids.length){
        const {data:archives,error:archivesError}=await supabase.from("app_shared_state").select("state_key,data").in("state_key",ids.map((id:string)=>"pilot_tournament_archive_"+id));
        if(archivesError)throw archivesError;
        cloudArchives=archives||[];
      }
      setItems(mergePlayerHistoryArchives([],cloudArchives).map((x:any)=>x as Archive));
      return;
    }
    let localArchives=parseArchiveList(localStorage.getItem("argenpadel-piloto-tournament-history"));
    const registry=parseArchiveList(localStorage.getItem("argenpadel-tournament-registry"));
    const localById=registry.map((item:any)=>{
      for(const key of ["argenpadel-piloto-tournament-archive-"+String(item.id),"argenpadel-piloto-archive-"+String(item.id)]){
        const parsed=parseArchiveList(localStorage.getItem(key));
        if(parsed.length)return parsed[0];
      }
      return null;
    }).filter((x): x is Archive => Boolean(x));
    localArchives=[...localArchives,...localById];
    setItems(mergePlayerHistoryArchives(localArchives,[]).map((x:any)=>x as Archive));
  }catch(error){
    console.error("No se pudo cargar el historial de torneos",error);
    setItems([]);
    setLoadError("No se pudo cargar el historial desde el servidor. No se mezclarán archivos locales con los datos cloud.");
  }finally{setLoading(false)}
 })()},[]);
 return <main style={{minHeight:"100vh",background:"#071116",color:"#edf5f3",fontFamily:"Arial,sans-serif",padding:"24px 18px 70px"}}><header style={{maxWidth:1080,margin:"0 auto 38px",display:"flex",justifyContent:"space-between",alignItems:"center",gap:16}}><Link href="/administracion/torneos" style={{color:"#aab9be",textDecoration:"none"}}><ArrowLeft size={16} style={{verticalAlign:"-3px"}}/> Torneos</Link><b><Trophy size={20} style={{verticalAlign:"-4px"}}/> ARGEN<span style={{color:"#36d1aa"}}>PADEL</span></b></header><section style={{maxWidth:1080,margin:"auto"}}><small style={{color:"#36d1aa",letterSpacing:2,fontWeight:900}}>ARCHIVO HISTÓRICO · SOLO LECTURA</small><h1 style={{fontSize:"clamp(32px,5vw,54px)",margin:"10px 0"}}>Torneos <i style={{fontFamily:"Georgia",fontWeight:400}}>finalizados</i></h1><p style={{color:"#91a4ab",maxWidth:700,lineHeight:1.6}}>Cada ficha conserva el campeón y la información guardada al cierre. Este apartado es de consulta: no permite reabrir ni editar competencias finalizadas.</p>{loadError&&<p role="alert" style={{color:"#ffb4b4"}}>{loadError}</p>}{loading?<p>Cargando historial…</p>:items.length===0?<div style={{padding:24,border:"1px dashed #30434b",borderRadius:14,color:"#91a4ab"}}>Todavía no hay torneos finalizados archivados.</div>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:14,marginTop:24}}>{items.map(t=><article key={t.id} style={{padding:20,border:"1px solid #243840",borderRadius:16,background:"#0b1a20"}}><div style={{fontSize:11,color:"#36d1aa",fontWeight:900,letterSpacing:1}}>FINALIZADO</div><h2 style={{margin:"12px 0 8px",fontSize:22}}>{t.name||t.config?.tournamentName||"Torneo"}</h2><div style={{color:"#91a4ab",fontSize:13}}>{[t.config?.category,t.config?.gender,t.config?.type].filter(Boolean).join(" · ")}</div><div style={{display:"flex",gap:8,alignItems:"center",marginTop:18}}><Medal size={18} color="#36d1aa"/><div><small style={{display:"block",color:"#91a4ab"}}>CAMPEÓN</small><strong>{t.champion?.name||"No registrado"}</strong></div></div><div style={{marginTop:16,color:"#91a4ab",fontSize:13}}><CalendarCheck size={14} style={{verticalAlign:"-2px"}}/> {t.finalizedAt?new Date(t.finalizedAt).toLocaleString("es-AR"):"Fecha no disponible"}</div><div style={{marginTop:12,paddingTop:12,borderTop:"1px solid #243840",fontSize:13,color:"#91a4ab"}}>Resultados guardados: {Array.isArray(t.results)?t.results.length:0} · Cruces de cuadro: {Array.isArray(t.knockout?.rounds)?t.knockout.rounds.flat().filter((m:any)=>m.winner!==null).length:0}</div></article>)}</div>}</section></main>;
}