"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const steps=[
 {id:"torneo",label:"1. Crear torneo",href:"/nuevo-torneo"},
 {id:"participantes",label:"2. Participantes",href:"/vinculacion"},
 {id:"fixture",label:"3. Fixture",href:"/americano"},
 {id:"mesa",label:"4. Mesa de horarios",href:"/mesa"},
 {id:"resultados",label:"5. Resultados de clasificación",href:"/etapa-clasificacion"},
 {id:"cuadro",label:"6. Cuadro final",href:"/cuadro"},
];
export default function TournamentFlow({current}:{current:string}){
 const [activeLabel,setActiveLabel]=useState("Sin torneo seleccionado");
 useEffect(()=>{try{const raw=localStorage.getItem("argenpadel-pilot-config");if(!raw){setActiveLabel("Sin torneo seleccionado");return;}const cfg=JSON.parse(raw);const type=cfg.type==="AMERICANO"?"Americano":cfg.type==="SUMA"?"Suma":cfg.type==="CAP"?"CAP":cfg.type||"Torneo";const category=cfg.type==="SUMA"?(cfg.suma?`Suma ${cfg.suma}`:""):cfg.category||"";const gender=cfg.gender==="MASCULINO"?"Masculino":cfg.gender==="FEMENINO"?"Femenino":cfg.gender||"";setActiveLabel([cfg.tournamentName?.trim(),type,category,gender].filter(Boolean).join(" · "));}catch{setActiveLabel("Torneo activo");}},[]);
 const index=steps.findIndex(s=>s.id===current);
 const prev=index>0?steps[index-1]:null;
 const next=index>=0&&index<steps.length-1?steps[index+1]:null;
 return <div style={{margin:"16px 0"}}><div aria-live="polite" style={{display:"flex",alignItems:"center",gap:9,marginBottom:9,padding:"9px 12px",border:"1px solid rgba(54,209,170,.35)",borderRadius:10,background:"rgba(54,209,170,.08)",color:"#dffbf3",fontSize:13,fontWeight:800}}><span style={{color:"#36d1aa",fontSize:10,letterSpacing:1}}>TORNEO ACTIVO</span><span>{activeLabel}</span></div><nav aria-label="Pasos del torneo" style={{display:"flex",flexWrap:"wrap",gap:8,alignItems:"center",padding:"12px",border:"1px solid rgba(120,160,170,.25)",borderRadius:14,background:"rgba(8,25,30,.65)"}}>
  {steps.map((s,i)=><Link key={s.id} href={s.href} aria-current={s.id===current?"step":undefined} style={{padding:"8px 10px",borderRadius:9,textDecoration:"none",fontSize:12,fontWeight:800,background:s.id===current?"#36d1aa":"rgba(255,255,255,.05)",color:s.id===current?"#06231d":"#c5d4d8",border:"1px solid rgba(255,255,255,.08)"}}>{s.label}</Link>)}
  <span style={{flexBasis:"100%",fontSize:12,color:"#91a8ae"}}>{prev?<>← <Link href={prev.href} style={{color:"inherit"}}>Volver a {prev.label.replace(/^\d+\. /,"").toLowerCase()}</Link></>:"Inicio del recorrido"}{next?<>　·　<Link href={next.href} style={{color:"#36d1aa",fontWeight:800}}>Pasar a {next.label.replace(/^\d+\. /,"").toLowerCase()} →</Link></>:null}</span>
 </nav></div>;
}