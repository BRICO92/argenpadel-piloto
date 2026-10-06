"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, BarChart3, CalendarDays, CircleDot, Clock3, MessageCircle, Repeat2, Trophy, Users, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { readSharedState } from "../../../lib/shared-state";
import styles from "./operacion.module.css";

type Slot={id:string;date:string;time:string;court:string;status:"LIBRE"|"RESERVADA";name?:string;surname?:string};
type Recurring={id:string;court:string;time:string;days:string;from:string;to:string;responsible:string};
type OpenMatch={id:string;date?:string;time?:string;court?:string;level?:string;players?:number;openSpots?:number;status?:string};
const base:Slot[]=[{id:"1",date:"HOY",time:"18:00",court:"Cancha 1",status:"LIBRE"},{id:"2",date:"HOY",time:"19:30",court:"Cancha 1",status:"RESERVADA",name:"Martín",surname:"López"},{id:"3",date:"HOY",time:"18:00",court:"Cancha 2",status:"RESERVADA",name:"Sofía",surname:"Gómez"},{id:"4",date:"HOY",time:"19:30",court:"Cancha 2",status:"LIBRE"},{id:"5",date:"HOY",time:"18:00",court:"Cancha 3",status:"LIBRE"},{id:"6",date:"HOY",time:"19:30",court:"Cancha 3",status:"LIBRE"}];
const recurring:Recurring[]=[{id:"r1",court:"Cancha 1",time:"20:00",days:"Todos los martes",from:"01/09/2026",to:"15/12/2026",responsible:"Club 360"},{id:"r2",court:"Cancha 2",time:"19:30",days:"Todos los jueves",from:"03/09/2026",to:"17/12/2026",responsible:"Martín López"}];

export default function OperacionPro(){
 const router=useRouter();
 const [slots,setSlots]=useState<Slot[]>(base);
 const [wa,setWa]=useState("5491112345678");
 const [openMatches,setOpenMatches]=useState<OpenMatch[]>([]);
 const [monthIncome,setMonthIncome]=useState(0);
 const [monthExpense,setMonthExpense]=useState(0);
 const [activePlayers,setActivePlayers]=useState(48);
 useEffect(()=>{(async()=>{if(!supabase){router.replace("/admin/login");return;}const {data:{user}}=await supabase.auth.getUser();if(!user){router.replace("/admin/login");return;}try{
   const sharedSlots=await readSharedState<Slot[]>("court_slots");
   if(Array.isArray(sharedSlots)) setSlots(sharedSlots); else {const raw=localStorage.getItem("argenpadel-court-slots");if(raw){const p=JSON.parse(raw);if(Array.isArray(p))setSlots(p)}}
   const sharedRecurring=await readSharedState<Recurring[]>("recurring_bookings");
   if(Array.isArray(sharedRecurring)) setRecurringState(sharedRecurring);
   const sharedOpen=await readSharedState<OpenMatch[]>("open_matches");
   if(Array.isArray(sharedOpen)) setOpenMatches(sharedOpen);
   const n=localStorage.getItem("argenpadel-court-whatsapp");if(n)setWa(n);
   if(supabase){
     const start=new Date(); start.setDate(1); start.setHours(0,0,0,0);
     const {data}=await supabase.from("financial_transactions").select("kind,amount").gte("transaction_date",start.toISOString().slice(0,10));
     if(Array.isArray(data)){setMonthIncome(data.filter((x:any)=>x.kind==="INGRESO").reduce((s:number,x:any)=>s+Number(x.amount||0),0));setMonthExpense(data.filter((x:any)=>x.kind==="EGRESO").reduce((s:number,x:any)=>s+Number(x.amount||0),0))}
     const {count}=await supabase.from("profiles").select("id",{count:"exact",head:true}); if(typeof count==="number") setActivePlayers(count);
   }
  }catch{}})()},[]);
 const [recurringState,setRecurringState]=useState<Recurring[]>(recurring);
 const reserved=useMemo(()=>slots.filter(s=>s.status==="RESERVADA").length,[slots]);
 const free=slots.length-reserved;
 const occupancy=slots.length?Math.round(reserved/slots.length*100):0;
 return <main className={styles.page}>
  <header><Link href="/nuevo-torneo">← Administración</Link><div className={styles.brand}><Trophy size={21}/> ARGEN<span>PADEL</span></div><Link href="/admin/canchas">Agenda de canchas →</Link></header>
  <section className={styles.hero}><div className={styles.eyebrow}>PLAN PRO · OPERACIÓN</div><h1>El club, <em>de un vistazo.</em></h1><p>Una mesa central para ver reservas, actividades, partidos abiertos, torneos y los números que importan.</p></section>
  <section className={styles.kpis}><div><CircleDot/><span>OCUPACIÓN</span><strong>{occupancy}%</strong><small>agenda cargada</small></div><div><CalendarDays/><span>RESERVAS HOY</span><strong>{reserved}</strong><small>{free} turnos libres</small></div><div><Users/><span>JUGADORES ACTIVOS</span><strong>48</strong><small>últimos 30 días</small></div><div><BarChart3/><span>INGRESOS</span><strong>{monthIncome?"$"+Math.round(monthIncome).toLocaleString("es-AR"):"$480K"}</strong><small>mes actual · ver balance →</small></div></section>
  <section className={styles.grid}>
   <article className={styles.panel}><div className={styles.panelHead}><div><div className={styles.eyebrow}>AGENDA</div><h2>Estado de canchas</h2></div><Link href="/admin/canchas">Abrir agenda <ChevronRight size={15}/></Link></div>{slots.map(s=><div className={styles.row} key={s.id}><div><b>{s.court}</b><span>{s.date} · {s.time}</span></div><strong className={s.status==="RESERVADA"?styles.busy:styles.available}>{s.status==="RESERVADA"?(s.name+" "+s.surname):"LIBRE"}</strong></div>)}</article>
   <article className={styles.panel}><div className={styles.panelHead}><div><div className={styles.eyebrow}>ACTIVIDADES</div><h2>Qué está pasando</h2></div></div><Link className={styles.activity} href="/canchas"><CircleDot/><div><b>Cancha Abierta</b><span>Sábado · rotación recreativa · 8 lugares</span></div><ChevronRight/></Link><Link className={styles.activity} href="/partidos-abiertos"><Users/><div><b>Partido Abierto</b><span>{openMatches.length||2} partidos con lugares disponibles</span></div><ChevronRight/></Link><Link className={styles.activity} href="/torneos"><Trophy/><div><b>Torneos</b><span>1 en juego · 2 próximos</span></div><ChevronRight/></Link></article>
   <article className={styles.panel}><div className={styles.panelHead}><div><div className={styles.eyebrow}>TURNOS FIJOS</div><h2>Reservas recurrentes</h2></div><Repeat2/></div>{recurringState.map(r=><div className={styles.recurring} key={r.id}><b>{r.court} · {r.time}</b><span>{r.days}</span><small>{r.from} → {r.to} · {r.responsible}</small></div>)}</article>
   <article className={styles.panel}><div className={styles.panelHead}><div><div className={styles.eyebrow}>NEGOCIO</div><h2>Métricas útiles</h2></div><BarChart3/></div><div className={styles.metrics}><div><span>Hora más pedida</span><b>19:30</b></div><div><span>Cancha más usada</span><b>Cancha 1</b></div><div><span>Horario con baja ocupación</span><b>16:00</b></div><div><span>Ingresos por torneos</span><b>$160K</b></div><div><span>Jugadores frecuentes</span><b>{activePlayers}</b></div><div><span>Balance del mes</span><b>{monthIncome||monthExpense?"$"+Math.round(monthIncome-monthExpense).toLocaleString("es-AR"):"$320K"}</b></div><div><span>Consultas WhatsApp</span><b>37</b></div></div><a className={styles.whatsapp} href={"https://wa.me/"+wa} target="_blank" rel="noreferrer"><MessageCircle size={16}/> Abrir WhatsApp del club</a></article>
  </section>
  <footer>ARGENPADEL PRO · Operación · Canchas · Actividades · <Link href="/admin/finanzas">Balance financiero</Link></footer>
 </main>
}
