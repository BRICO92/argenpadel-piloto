"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, CalendarDays, CircleDot, MessageCircle, Repeat2, Trophy, Users, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { resolveManagedOrganizationContext } from "../../../lib/organization-context";
import { readSharedState } from "../../../lib/shared-state";
import styles from "./operacion.module.css";

type Slot={id:string;date:string;time:string;court:string;status:"LIBRE"|"RESERVADA";name?:string;surname?:string};
type Recurring={id:string;court:string;time:string;days:string;from:string;to:string;responsible:string};
type OpenMatch={id:string;date?:string;time?:string;court?:string;level?:string;players?:number;openSpots?:number;status?:string};
const base:Slot[]=[];
const recurring:Recurring[]=[];

export default function OperacionPro(){
 const router=useRouter();
 const [slots,setSlots]=useState<Slot[]>(base);
 const [wa,setWa]=useState("");
 const [openMatches,setOpenMatches]=useState<OpenMatch[]>([]);
 const [monthIncome,setMonthIncome]=useState(0);
 const [monthExpense,setMonthExpense]=useState(0);
 const [activePlayers,setActivePlayers]=useState(0);
 const [loadError,setLoadError]=useState("");
 useEffect(()=>{(async()=>{
   if(!supabase){router.replace("/admin/login");return;}
   let organizationId: string;
   try {
     ({organizationId}=await resolveManagedOrganizationContext());
   } catch {
     router.replace("/admin/login?error=forbidden"); return;
   }
   try{
     setLoadError("");
     const sharedSlots=await readSharedState<{slots?:Slot[]}>("court_slots");
     setSlots(Array.isArray(sharedSlots?.slots)?sharedSlots.slots:[]);
     const sharedRecurring=await readSharedState<{items?:Recurring[]}>("recurring_bookings");
     setRecurringState(Array.isArray(sharedRecurring?.items)?sharedRecurring.items:[]);
     const sharedOpen=await readSharedState<{matches?:OpenMatch[]}>("open_matches");
     setOpenMatches(Array.isArray(sharedOpen?.matches)?sharedOpen.matches:[]);
     try{const n=localStorage.getItem("argenpadel-court-whatsapp");if(n)setWa(n)}catch{/* El contacto local no bloquea la carga cloud. */}
     const start=new Date();start.setDate(1);start.setHours(0,0,0,0);
     const {data:transactions,error:transactionsError}=await supabase.from("financial_transactions").select("kind,amount").eq("organization_id",organizationId).gte("transaction_date",start.toISOString().slice(0,10));
     if(transactionsError)throw transactionsError;
     if(Array.isArray(transactions)){
       setMonthIncome(transactions.filter(x=>x.kind==="INGRESO").reduce((sum:number,x:{amount:number|string|null})=>sum+Number(x.amount||0),0));
       setMonthExpense(transactions.filter(x=>x.kind==="EGRESO").reduce((sum:number,x:{amount:number|string|null})=>sum+Number(x.amount||0),0));
     }
     const {count,error:profilesError}=await supabase.from("profiles").select("id",{count:"exact",head:true});
     if(profilesError)throw profilesError;
     if(typeof count==="number")setActivePlayers(count);
   }catch(error){
     console.error("No se pudo cargar la operación compartida",error);
     setLoadError("No se pudieron cargar los datos del servidor. No mostraremos información local desactualizada. Volvé a intentar.");
     setSlots([]);setRecurringState([]);setOpenMatches([]);
   }
 })()},[router]);
 const [recurringState,setRecurringState]=useState<Recurring[]>(recurring);
 const reserved=useMemo(()=>slots.filter(s=>s.status==="RESERVADA").length,[slots]);
 const free=slots.length-reserved;
 const occupancy=slots.length?Math.round(reserved/slots.length*100):0;
 return <main className={styles.page}>
  <header><Link href="/nuevo-torneo">← Administración</Link><div className={styles.brand}><Trophy size={21}/> ARGEN<span>PADEL</span></div><nav style={{display:"flex",gap:12,alignItems:"center"}}><Link href="/admin/organizaciones">Alta de clubes</Link><Link href="/admin/canchas">Agenda de canchas →</Link></nav></header>
  <section className={styles.hero}><div className={styles.eyebrow}>PLAN PRO · OPERACIÓN</div><h1>El club, <em>de un vistazo.</em></h1><p>Una mesa central para ver reservas, actividades, partidos abiertos, torneos y los números que importan.</p></section>
  {loadError&&<p role="alert" className={styles.panel}>{loadError}</p>}
  <section className={styles.kpis}><div><CircleDot/><span>OCUPACIÓN</span><strong>{occupancy}%</strong><small>agenda cargada</small></div><div><CalendarDays/><span>RESERVAS HOY</span><strong>{reserved}</strong><small>{free} turnos libres</small></div><div><Users/><span>JUGADORES ACTIVOS</span><strong>{activePlayers}</strong><small>perfiles registrados</small></div><div><BarChart3/><span>INGRESOS</span><strong>{monthIncome?"$"+Math.round(monthIncome).toLocaleString("es-AR"):"$0"}</strong><small>mes actual · ver balance →</small></div></section>
  <section className={styles.grid}>
   <article className={styles.panel}><div className={styles.panelHead}><div><div className={styles.eyebrow}>AGENDA</div><h2>Estado de canchas</h2></div><Link href="/admin/canchas">Abrir agenda <ChevronRight size={15}/></Link></div>{slots.map(s=><div className={styles.row} key={s.id}><div><b>{s.court}</b><span>{s.date} · {s.time}</span></div><strong className={s.status==="RESERVADA"?styles.busy:styles.available}>{s.status==="RESERVADA"?(s.name+" "+s.surname):"LIBRE"}</strong></div>)}</article>
   <article className={styles.panel}><div className={styles.panelHead}><div><div className={styles.eyebrow}>ACTIVIDADES</div><h2>Qué está pasando</h2></div></div><Link className={styles.activity} href="/canchas"><CircleDot/><div><b>{openMatches.length?"Partido abierto":"Sin partidos abiertos"}</b><span>{openMatches.length?`${openMatches[0].date||"Fecha pendiente"} · ${openMatches[0].time||"Horario pendiente"} · ${openMatches[0].openSpots??0} lugares disponibles`:"No hay partidos con datos registrados"}</span></div><ChevronRight/></Link><Link className={styles.activity} href="/partidos-abiertos"><Users/><div><b>Partido Abierto</b><span>{openMatches.length} partidos con lugares disponibles</span></div><ChevronRight/></Link><Link className={styles.activity} href="/torneos"><Trophy/><div><b>Torneos</b><span>datos reales del catálogo</span></div><ChevronRight/></Link></article>
   <article className={styles.panel}><div className={styles.panelHead}><div><div className={styles.eyebrow}>TURNOS FIJOS</div><h2>Reservas recurrentes</h2></div><Repeat2/></div>{recurringState.map(r=><div className={styles.recurring} key={r.id}><b>{r.court} · {r.time}</b><span>{r.days}</span><small>{r.from} → {r.to} · {r.responsible}</small></div>)}</article>
   <article className={styles.panel}><div className={styles.panelHead}><div><div className={styles.eyebrow}>NEGOCIO</div><h2>Métricas útiles</h2></div><BarChart3/></div><div className={styles.metrics}><div><span>Hora más pedida</span><b>Sin datos</b></div><div><span>Cancha más usada</span><b>Sin datos</b></div><div><span>Horario con baja ocupación</span><b>Sin datos</b></div><div><span>Ingresos por torneos</span><b>$0</b></div><div><span>Jugadores frecuentes</span><b>{activePlayers}</b></div><div><span>Balance del mes</span><b>{monthIncome||monthExpense?"$"+Math.round(monthIncome-monthExpense).toLocaleString("es-AR"):"$0"}</b></div><div><span>Consultas WhatsApp</span><b>Sin datos</b></div></div><a className={styles.whatsapp} href={"https://wa.me/"+wa} target="_blank" rel="noreferrer"><MessageCircle size={16}/> Abrir WhatsApp del club</a></article>
  </section>
  <footer>ARGENPADEL PRO · Operación · Canchas · Actividades · <Link href="/admin/finanzas">Balance financiero</Link></footer>
 </main>
}
