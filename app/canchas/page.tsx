"use client";

import Link from "next/link";
import { CalendarDays, MessageCircle, CircleDot, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import styles from "./canchas.module.css";

type Slot={id:string;date:string;time:string;court:string;status:"LIBRE"|"RESERVADA";name?:string;surname?:string};
const baseSlots:Slot[]=[
{id:"1",date:"HOY",time:"18:00",court:"Cancha 1",status:"LIBRE"},{id:"2",date:"HOY",time:"19:30",court:"Cancha 1",status:"RESERVADA",name:"Martín",surname:"López"},{id:"3",date:"HOY",time:"18:00",court:"Cancha 2",status:"RESERVADA",name:"Sofía",surname:"Gómez"},{id:"4",date:"HOY",time:"19:30",court:"Cancha 2",status:"LIBRE"},{id:"5",date:"HOY",time:"18:00",court:"Cancha 3",status:"LIBRE"},{id:"6",date:"HOY",time:"19:30",court:"Cancha 3",status:"LIBRE"},{id:"7",date:"MAÑANA",time:"18:00",court:"Cancha 1",status:"LIBRE"},{id:"8",date:"MAÑANA",time:"19:30",court:"Cancha 2",status:"LIBRE"}];

export default function Canchas(){
 const [slots,setSlots]=useState<Slot[]>(baseSlots); const [wa,setWa]=useState("5491112345678");
 useEffect(()=>{try{const raw=localStorage.getItem("argenpadel-court-slots");if(raw){const parsed=JSON.parse(raw);if(Array.isArray(parsed))setSlots(parsed)}const number=localStorage.getItem("argenpadel-court-whatsapp");if(number)setWa(number)}catch{}},[]);
 const libre=useMemo(()=>slots.filter(s=>s.status==="LIBRE").length,[slots]);
 const whatsapp=(slot:Slot)=>"https://wa.me/"+wa+"?text="+encodeURIComponent("Hola, quiero consultar/alquilar "+slot.court+" el "+slot.date+" a las "+slot.time+".");
 return <main className={styles.page}>
  <header className={styles.header}><Link href="/torneos" className={styles.back}>← Torneos</Link><div className={styles.brand}>ARGEN<span>PADEL</span></div><Link href="/admin/canchas" className={styles.admin}>Administrar</Link></header>
  <section className={styles.hero}><div className={styles.eyebrow}>PREDIO · ALQUILER DE CANCHAS</div><h1>CANCHA <em>ABIERTA</em></h1><p>Consultá qué canchas están libres y contactá al predio directamente por WhatsApp.</p><div className={styles.badge}><CircleDot size={15}/> {libre} turnos disponibles</div></section>
  <section className={styles.info}><div><ShieldCheck size={20}/><div><b>Disponibilidad pública</b><span>El predio puede completar sus reservas y mostrar quién reservó cada turno.</span></div></div><div><CalendarDays size={20}/><div><b>Reserva directa</b><span>El botón de WhatsApp lleva al contacto definido por el administrador.</span></div></div></section>
  <section className={styles.list}><div className={styles.sectionTitle}><h2>Canchas disponibles</h2><span>LIBRE · RESERVADA</span></div>
   {slots.map(slot=><article key={slot.id} className={slot.status==="LIBRE"?styles.slot:styles.slotReserved}><div><strong>{slot.court}</strong><span>{slot.date} · {slot.time}</span></div><div className={styles.state}>{slot.status==="LIBRE"?<><b>LIBRE</b><a href={whatsapp(slot)} target="_blank" rel="noreferrer"><MessageCircle size={16}/> Consultar / alquilar</a></>:<><b>RESERVADA</b><span>{slot.name} {slot.surname}</span></>}</div></article>)}
  </section><footer>ARGENPADEL · CANCHA ABIERTA · DISPONIBILIDAD · ALQUILER</footer>
 </main>;
}
