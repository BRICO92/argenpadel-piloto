"use client";
import Link from "next/link";
import { CalendarDays, MapPin, Users, Plus, MessageCircle, Trophy, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import styles from "./partidos.module.css";
import { supabase } from "../../lib/supabase";

type PaymentMethod="EFECTIVO"|"TRANSFERENCIA_BANCARIA";
type OpenMatch={id:string;date:string;time:string;court:string;level:string;club:string;players:string[];spots:number;status:"ABIERTO"|"COMPLETO";duration?:60|90};

const demo:OpenMatch[]=[
{id:"1",date:"HOY",time:"20:00",court:"Cancha 2",level:"6ta–7ma",club:"Open Club Padel",players:["Martín López","Sofía Gómez"],spots:2,status:"ABIERTO",duration:60},
{id:"2",date:"MAÑANA",time:"19:30",court:"Cancha 1",level:"5ta–6ta",club:"Open Club Padel",players:["Juan Pérez"],spots:3,status:"ABIERTO",duration:90},
{id:"3",date:"SÁBADO",time:"11:00",court:"Cancha 3",level:"7ma",club:"La Quinta Padel",players:["Lucas Fernández","Tomás Silva","Agustín Sosa"],spots:1,status:"ABIERTO",duration:60}
];

export default function PartidosAbiertos(){
 const [matches,setMatches]=useState<OpenMatch[]>(supabase?[]:demo);
 const [loadError,setLoadError]=useState("");
 const [paymentMethod,setPaymentMethod]=useState<PaymentMethod>("EFECTIVO");

 useEffect(()=>{(async()=>{
  try{
   setLoadError("");
   if(supabase){
     const {data,error}=await supabase.from("app_shared_state").select("data").eq("state_key","open_matches").maybeSingle();
     if(error)throw error;
     setMatches(Array.isArray(data?.data?.matches)?data.data.matches:[]);
     return;
   }
   const raw=localStorage.getItem("argenpadel-open-matches");
   if(raw){const p=JSON.parse(raw);if(Array.isArray(p))setMatches(p);else setMatches(demo)}
  }catch(error){
   console.error("No se pudieron cargar los partidos abiertos",error);
   setMatches([]);
   setLoadError("No se pudieron cargar los partidos desde el servidor. No mostraremos partidos de demostración ni datos locales antiguos.");
  }
 })()},[]);
 const open=useMemo(()=>matches.filter(m=>m.status==="ABIERTO"),[matches]);

 const join=async(id:string)=>{
   if(supabase){
     setLoadError("La inscripción online está temporalmente deshabilitada. Se habilitará cuando exista un flujo autenticado y una operación atómica de cupos y caja.");
     return;
   }
   const current=matches.find(m=>m.id===id);
   if(!current||current.status!=="ABIERTO")return;
   const next=matches.map(m=>{
     if(m.id!==id||m.status!=="ABIERTO")return m;
     const players=[...m.players,"Jugador invitado"];
     const spots=Math.max(0,m.spots-1);
     return {...m,players,spots,status:spots===0?"COMPLETO":"ABIERTO"} as OpenMatch;
   });
   try{
     localStorage.setItem("argenpadel-open-matches",JSON.stringify(next));
   }catch{
     setLoadError("No se pudo guardar el cambio en este dispositivo.");
     return;
   }
   setMatches(next);
   setLoadError("");
 };

 return <main className={styles.page}>
  <header><Link href="/torneos">← Torneos</Link><div className={styles.brand}><Trophy size={21}/> ARGEN<span>PADEL</span></div><Link href="/canchas">Cancha Abierta →</Link></header>
  <section className={styles.hero}><div className={styles.eyebrow}>JUGAR · PARTIDOS ABIERTOS</div><h1>Te falta gente. <em>El partido ya está.</em></h1><p>Creá un partido competitivo o sumate a uno que ya tenga lugares. Elegimos el nivel para que el encuentro tenga sentido.</p><div className={styles.actions}><button><Plus size={17}/> Crear partido abierto</button><Link href="/reservas"><CalendarDays size={17}/> Ver canchas disponibles</Link></div></section>
  {loadError&&<p role="alert" className={styles.info}>{loadError}</p>}
  <section className={styles.info}><div><Users size={20}/><b>Jugadores reales</b><span>Se muestran los lugares ocupados y los que faltan.</span></div><div><Trophy size={20}/><b>Nivel parejo</b><span>El partido indica la categoría prevista.</span></div><div><MessageCircle size={20}/><b>WhatsApp</b><span>El club puede confirmar detalles por WhatsApp.</span></div></section>
  <section className={styles.list}><div className={styles.sectionHead}><div><div className={styles.eyebrow}>ABIERTOS AHORA</div><h2>Partidos para sumarte</h2></div><span>{open.length} disponibles</span></div>
  <div className={styles.paymentChoice}><span>Medio de pago</span><select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value as PaymentMethod)}><option value="EFECTIVO">Efectivo</option><option value="TRANSFERENCIA_BANCARIA">Transferencia bancaria</option></select></div>
  {matches.map(m=><article key={m.id} className={styles.card}><div className={styles.cardTop}><span className={styles.tag}>{m.level}</span><span className={m.status==="ABIERTO"?styles.open:styles.full}>{m.status}</span></div><h3>{m.club}</h3><div className={styles.meta}><span><CalendarDays size={15}/>{m.date} · {m.time} · {m.duration||60} min</span><span><MapPin size={15}/>{m.court}</span></div><div className={styles.players}>{m.players.map((p,i)=><span key={i}>{p}</span>)}{Array.from({length:m.spots}).map((_,i)=><span className={styles.empty} key={"e"+i}>Lugar libre</span>)}</div><div className={styles.cardBottom}><span>{m.players.length}/4 jugadores</span>{m.status==="ABIERTO"?<button disabled={Boolean(supabase)} onClick={()=>void join(m.id)}>{supabase?"Inscripción online no disponible":"Quiero jugar"} <ChevronRight size={16}/></button>:<b>Partido completo</b>}</div></article>)}</section>
  <footer>ARGENPADEL · PARTIDOS ABIERTOS · Jugar más, sin complicarse.</footer>
 </main>;
}