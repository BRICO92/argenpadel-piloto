"use client";

import Link from "next/link";
import { CalendarPlus, Save, Trash2, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./canchas-admin.module.css";
import { supabase } from "../../../lib/supabase";

type Slot={id:string;date:string;time:string;court:string;status:"LIBRE"|"RESERVADA";name?:string;surname?:string};
type Recurring={id:string;court:string;time:string;days:string;from:string;to:string;responsible:string};
const initial:Slot[]=[{id:"1",date:"HOY",time:"18:00",court:"Cancha 1",status:"LIBRE"},{id:"2",date:"HOY",time:"19:30",court:"Cancha 1",status:"RESERVADA",name:"Martín",surname:"López"},{id:"3",date:"HOY",time:"18:00",court:"Cancha 2",status:"RESERVADA",name:"Sofía",surname:"Gómez"},{id:"4",date:"HOY",time:"19:30",court:"Cancha 2",status:"LIBRE"},{id:"5",date:"HOY",time:"18:00",court:"Cancha 3",status:"LIBRE"},{id:"6",date:"HOY",time:"19:30",court:"Cancha 3",status:"LIBRE"}];

export default function AdminCanchas(){
 const [slots,setSlots]=useState<Slot[]>(initial); const [wa,setWa]=useState("5491112345678");
 const [form,setForm]=useState({date:"HOY",time:"20:00",court:"Cancha 1",name:"",surname:""});
 const [recurring,setRecurring]=useState<Recurring[]>([]);
 const [rf,setRf]=useState({court:"Cancha 1",time:"20:00",days:"Todos los martes",from:"01/09/2026",to:"15/12/2026",responsible:""});
 useEffect(()=>{(async()=>{try{let sharedSlots=false;let sharedRecurring=false;if(supabase){const {data}=await supabase.from("app_shared_state").select("data").eq("state_key","court_slots").maybeSingle();if(Array.isArray(data?.data?.slots)){setSlots(data.data.slots);sharedSlots=true}const {data:rec}=await supabase.from("app_shared_state").select("data").eq("state_key","recurring_bookings").maybeSingle();if(Array.isArray(rec?.data?.items)){setRecurring(rec.data.items);sharedRecurring=true}}if(!sharedSlots){const raw=localStorage.getItem("argenpadel-court-slots");if(raw){const p=JSON.parse(raw);if(Array.isArray(p))setSlots(p)}}const n=localStorage.getItem("argenpadel-court-whatsapp");if(n)setWa(n);if(!sharedRecurring){const rr=localStorage.getItem("argenpadel-recurring-bookings");if(rr){const p=JSON.parse(rr);if(Array.isArray(p))setRecurring(p)}}}catch{}})()},[]);
 const save=(next:Slot[])=>{setSlots(next);localStorage.setItem("argenpadel-court-slots",JSON.stringify(next))};
 const reserve=()=>{if(!form.name.trim()||!form.surname.trim())return;const next=slots.map(s=>s.date===form.date&&s.time===form.time&&s.court===form.court?{...s,status:"RESERVADA" as const,name:form.name.trim(),surname:form.surname.trim()}:s);if(!next.some(s=>s.date===form.date&&s.time===form.time&&s.court===form.court)){next.push({id:Date.now().toString(),...form,status:"RESERVADA"});}save(next);setForm({...form,name:"",surname:""})};
 const free=(id:string)=>save(slots.map(s=>s.id===id?{...s,status:"LIBRE",name:undefined,surname:undefined}:s));
 const addRecurring=()=>{if(!rf.responsible.trim())return;const next=[...recurring,{...rf,id:Date.now().toString(),responsible:rf.responsible.trim()}];setRecurring(next);localStorage.setItem("argenpadel-recurring-bookings",JSON.stringify(next));if(supabase)void supabase.from("app_shared_state").upsert({state_key:"recurring_bookings",data:{items:next},updated_at:new Date().toISOString()},{onConflict:"state_key"});setRf({...rf,responsible:""})};
 return <main className={styles.page}><header><Link href="/canchas">← Ver disponibilidad</Link><div className={styles.brand}>ARGEN<span>PADEL</span></div><div className={styles.headerLinks}><Link href="/admin/operacion-pro">Operación PRO</Link><Link href="/torneos">Torneos</Link></div></header>
  <section className={styles.hero}><div className={styles.eyebrow}>PLAN PRO · PREDIO</div><h1>ADMINISTRÁ TUS <em>CANCHAS</em></h1><p>Completá los alquileres a tu gusto. El público ve disponibilidad y, cuando una cancha está reservada, puede ver nombre y apellido del responsable.</p></section>
  <section className={styles.panel}><h2><CalendarPlus size={20}/> Nueva reserva</h2><div className={styles.form}><label>Fecha<select value={form.date} onChange={e=>setForm({...form,date:e.target.value})}><option>HOY</option><option>MAÑANA</option><option>SÁBADO</option><option>DOMINGO</option></select></label><label>Hora<input value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/></label><label>Cancha<select value={form.court} onChange={e=>setForm({...form,court:e.target.value})}><option>Cancha 1</option><option>Cancha 2</option><option>Cancha 3</option><option>Cancha 4</option><option>Cancha 5</option><option>Cancha 6</option></select></label><label>Nombre<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Apellido<input value={form.surname} onChange={e=>setForm({...form,surname:e.target.value})}/></label><button onClick={reserve}><Save size={16}/> Guardar alquiler</button></div></section>
  <section className={styles.panel}><h2>WhatsApp de reservas</h2><div className={styles.wa}><input value={wa} onChange={e=>setWa(e.target.value.replace(/\D/g,""))}/><button onClick={()=>localStorage.setItem("argenpadel-court-whatsapp",wa)}><MessageCircle size={16}/> Guardar contacto</button></div><small>Ejemplo Argentina: 54911XXXXXXXX. Este número recibe las consultas del público.</small></section>
  <section className={styles.panel}><h2>Agenda</h2>{slots.map(s=><div key={s.id} className={styles.row}><div><b>{s.court}</b><span>{s.date} · {s.time}</span></div><div>{s.status==="RESERVADA"?<><strong>{s.name} {s.surname}</strong><button className={styles.free} onClick={()=>free(s.id)}><Trash2 size={15}/> Liberar</button></>:<span className={styles.open}>LIBRE</span>}</div></div>)}</section>
 </main>;
}
