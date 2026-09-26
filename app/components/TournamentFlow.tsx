"use client";
import Link from "next/link";

const steps=[
 {id:"torneo",label:"1. Crear torneo",href:"/nuevo-torneo"},
 {id:"participantes",label:"2. Participantes",href:"/vinculacion"},
 {id:"fixture",label:"3. Fixture",href:"/americano"},
 {id:"mesa",label:"4. Mesa de horarios",href:"/mesa"},
 {id:"resultados",label:"5. Resultados",href:"/etapa-clasificacion"},
 {id:"cuadro",label:"6. Cuadro final",href:"/cuadro"},
 {id:"mesa-final",label:"7. Mesa de cuadro final",href:"/mesa-cuadro-final"},
];
export default function TournamentFlow({current}:{current:string}){
 const index=steps.findIndex(s=>s.id===current);
 const prev=index>0?steps[index-1]:null;
 const next=index>=0&&index<steps.length-1?steps[index+1]:null;
 return <nav aria-label="Pasos del torneo" style={{display:"flex",flexWrap:"wrap",gap:8,alignItems:"center",margin:"16px 0",padding:"12px",border:"1px solid rgba(120,160,170,.25)",borderRadius:14,background:"rgba(8,25,30,.65)"}}>
  {steps.map((s,i)=><Link key={s.id} href={s.href} aria-current={s.id===current?"step":undefined} style={{padding:"8px 10px",borderRadius:9,textDecoration:"none",fontSize:12,fontWeight:800,background:s.id===current?"#36d1aa":"rgba(255,255,255,.05)",color:s.id===current?"#06231d":"#c5d4d8",border:"1px solid rgba(255,255,255,.08)"}}>{s.label}</Link>)}
  <span style={{flexBasis:"100%",fontSize:12,color:"#91a8ae"}}>{prev?<>← <Link href={prev.href} style={{color:"inherit"}}>Volver a {prev.label.replace(/^\d+\. /,"").toLowerCase()}</Link></>:"Inicio del recorrido"}{next?<>　·　<Link href={next.href} style={{color:"#36d1aa",fontWeight:800}}>Pasar a {next.label.replace(/^\d+\. /,"").toLowerCase()} →</Link></>:null}</span>
 </nav>;
}