"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarClock, CloudRain, GripVertical, MessageCircle, Trophy, RefreshCw } from "lucide-react";
import { supabase } from "../../lib/supabase";

type Match={id:number;time:string;court:number;a:string;b:string};
const fallback:Match[]=[
{id:1,time:"14:00",court:1,a:"Pérez / Gómez",b:"Díaz / López"},
{id:2,time:"14:00",court:2,a:"Ruiz / Fernández",b:"Silva / Torres"},
{id:3,time:"14:30",court:1,a:"Sosa / Benítez",b:"Acosta / Peralta"},
{id:4,time:"14:30",court:2,a:"Molina / Ríos",b:"Castro / Vidal"},
{id:5,time:"15:00",court:1,a:"Pérez / Gómez",b:"Ruiz / Fernández"},
{id:6,time:"15:00",court:2,a:"Díaz / López",b:"Sosa / Benítez"}];

const slots=["14:00","14:30","15:00","15:30","16:00","16:30","17:00","17:30"];

export default function Mesa(){
 const [matches,setMatches]=useState<Match[]>(fallback);
 const [courts,setCourts]=useState(4);
 const [dragged,setDragged]=useState<number|null>(null);
 const [rain,setRain]=useState(false);
 const persistSchedule=async(next:Match[])=>{try{localStorage.setItem("argenpadel-piloto-schedule",JSON.stringify(next));if(supabase)await supabase.from("app_shared_state").upsert({state_key:"pilot_schedule",data:{matches:next},updated_at:new Date().toISOString()},{onConflict:"state_key"});}catch{}};
 useEffect(()=>{try{const c=JSON.parse(localStorage.getItem("argenpadel-pilot-config")||"{}");const configuredCourts=Number(c.courts);if(configuredCourts)setCourts(configuredCourts);const f=JSON.parse(localStorage.getItem("argenpadel-piloto-fixture")||"{}");if(Array.isArray(f.rounds)&&Array.isArray(f.pairs)){const byId=new Map<number,string>(f.pairs.map((p:{id:number,name:string})=>[p.id,p.name]));const generated=f.rounds.slice(0,Math.min(24,f.rounds.length)).map((m:{a:number;b:number;round:number},i:number)=>({id:i+1,time:slots[Math.floor(i/Math.max(1,configuredCourts||courts))%slots.length]||"14:00",court:i%Math.max(1,configuredCourts||courts)+1,a:String(byId.get(m.a)||`Pareja ${m.a}`),b:String(byId.get(m.b)||`Pareja ${m.b}`)}));if(generated.length)setMatches(generated);
   const saved=JSON.parse(localStorage.getItem("argenpadel-piloto-schedule")||"null");if(Array.isArray(saved)&&saved.length)setMatches(saved);}}catch{}},[courts]);
 const conflicts=useMemo(()=>{const map=new Map<string,string[]>();matches.forEach(m=>{const key=m.time;const names=[m.a,m.b];const prev=map.get(key)||[];map.set(key,[...prev,...names])});const bad=new Set<string>();for(const [time,names] of map)if(new Set(names).size<names.length)bad.add(time);return bad},[matches]);
 const move=(id:number,time:string,court:number)=>{setMatches(current=>{const target=current.find(m=>m.id===id);if(!target)return current;const clash=current.find(m=>m.id!==id&&m.time===time&&m.court===court);if(clash)return current;const next=current.map(m=>m.id===id?{...m,time,court}:m);persistSchedule(next);return next});setDragged(null)};
 const notify=(m:Match)=>{const text=encodeURIComponent(`🎾 ARGENPADEL\nTu partido: ${m.a} vs ${m.b}\nCancha ${m.court} · ${m.time}`);window.open(`https://wa.me/?text=${text}`,"_blank")};
 return <main style={{minHeight:"100vh",background:"#081316",color:"#eef7f5",padding:"24px",fontFamily:"Arial, sans-serif"}}>
  <header style={{maxWidth:1180,margin:"0 auto 24px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:16}}><Link href="/americano" style={{color:"#b7c9c8",textDecoration:"none",display:"flex",gap:7,alignItems:"center"}}><ArrowLeft size={17}/> Volver al torneo</Link><div style={{fontWeight:900,letterSpacing:1}}><Trophy size={19} style={{verticalAlign:"middle"}}/> ARGEN<span style={{opacity:.65}}>PADEL</span></div><Link href="/etapa-clasificacion" style={{color:"#dce9e7"}}>Resultados →</Link></header>
  <section style={{maxWidth:1180,margin:"0 auto"}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:20,flexWrap:"wrap"}}><div><div style={{fontSize:12,letterSpacing:2,color:"#8ea8a5"}}>ADMINISTRACIÓN · MESA</div><h1 style={{fontSize:42,margin:"8px 0"}}>Control de <i>cancha</i></h1><p style={{color:"#a9bfbc"}}>Arrastrá un partido para cambiar horario o cancha. ARGENPADEL evita solapamientos automáticamente.</p></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button onClick={()=>setRain(!rain)} style={{padding:"10px 13px",borderRadius:10,border:"1px solid #314746",background:rain?"#233b39":"#111e20",color:"#fff",display:"flex",gap:7,alignItems:"center"}}><CloudRain size={16}/> {rain?"Modo lluvia activo":"Activar lluvia"}</button><label style={{padding:"10px 13px",borderRadius:10,border:"1px solid #314746",background:"#111e20"}}>Canchas <select value={courts} onChange={e=>setCourts(Number(e.target.value))} style={{marginLeft:7,background:"transparent",color:"inherit",border:0}}>{[2,3,4,5,6,8].map(n=><option key={n} value={n}>{n}</option>)}</select></label></div></div>
   {rain&&<div style={{margin:"18px 0",padding:14,borderRadius:12,border:"1px solid #6d5d38",background:"#292415",display:"flex",gap:10,alignItems:"center"}}><RefreshCw size={18}/><div><b>Reprogramación rápida</b><div style={{fontSize:13,color:"#d4c9aa"}}>Podés mover los partidos afectados a nuevos horarios y ARGENPADEL mantiene el control de conflictos.</div></div></div>}
   <div style={{overflowX:"auto",marginTop:22,border:"1px solid #263b3b",borderRadius:16}}>
    <div style={{minWidth:900,display:"grid",gridTemplateColumns:"90px repeat("+courts+",1fr)",background:"#0e1c1e"}}>
     <div style={{padding:14,borderBottom:"1px solid #263b3b",color:"#809694"}}>HORA</div>{Array.from({length:courts},(_,i)=><div key={i} style={{padding:14,borderLeft:"1px solid #263b3b",borderBottom:"1px solid #263b3b",fontWeight:800}}>CANCHA {i+1}</div>)}
     {slots.map(time=>(<div key={time} style={{display:"contents"}}><div style={{padding:14,borderBottom:"1px solid #1e3031",color:"#839b99",fontWeight:700}}>{time}{conflicts.has(time)&&<span style={{display:"block",fontSize:10,color:"#ff9d8f"}}>CONFLICTO</span>}</div>{Array.from({length:courts},(_,ci)=>{const m=matches.find(x=>x.time===time&&x.court===ci+1);return (<div key={time+"-"+ci} onDragOver={e=>e.preventDefault()} onDrop={()=>dragged!==null&&move(dragged,time,ci+1)} style={{minHeight:92,padding:8,borderLeft:"1px solid #263b3b",borderBottom:"1px solid #1e3031"}}>{m ? (<div draggable onDragStart={()=>setDragged(m.id)} style={{cursor:"grab",padding:12,borderRadius:12,background:"#152628",border:"1px solid #355150"}}><div style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:11,color:"#829a98"}}><span><GripVertical size={13} style={{verticalAlign:"middle"}}/> PARTIDO {m.id}</span><button onClick={()=>notify(m)} title="Avisar por WhatsApp" style={{background:"transparent",border:0,color:"#8bd1bb"}}><MessageCircle size={15}/></button></div><b style={{display:"block",marginTop:7}}>{m.a}</b><span style={{display:"block",fontSize:12,color:"#829b98",textAlign:"center",margin:"2px 0"}}>vs</span><b style={{display:"block"}}>{m.b}</b></div>) : null}</div>)})}</div>))}
    </div>
   </div>
   <div style={{marginTop:18,display:"flex",gap:18,flexWrap:"wrap",color:"#9fb3b1",fontSize:13}}><span>🖱️ Arrastrar = reprogramar</span><span>📱 = avisar por WhatsApp</span><span>⚠️ Un partido no puede ocupar una cancha ya tomada.</span></div>
  </section>
 </main>
}
