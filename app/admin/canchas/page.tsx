"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, Save, Trash2, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./canchas-admin.module.css";
import { supabase } from "../../../lib/supabase";

type PaymentMethod="EFECTIVO"|"TRANSFERENCIA_BANCARIA";
type Slot={id:string;date:string;time:string;court:string;duration:60|90;status:"LIBRE"|"RESERVADA";name?:string;surname?:string;paymentMethod?:PaymentMethod};
type Recurring={id:string;court:string;time:string;days:string;from:string;to:string;responsible:string};

const initial:Slot[]=[
{id:"1",date:"HOY",time:"18:00",court:"Cancha 1",duration:60,status:"LIBRE"},
{id:"2",date:"HOY",time:"19:30",court:"Cancha 1",duration:90,status:"RESERVADA",name:"Martín",surname:"López",paymentMethod:"EFECTIVO"},
{id:"3",date:"HOY",time:"18:00",court:"Cancha 2",duration:60,status:"RESERVADA",name:"Sofía",surname:"Gómez",paymentMethod:"TRANSFERENCIA_BANCARIA"},
{id:"4",date:"HOY",time:"19:30",court:"Cancha 2",duration:90,status:"LIBRE"},
{id:"5",date:"HOY",time:"18:00",court:"Cancha 3",duration:60,status:"LIBRE"},
{id:"6",date:"HOY",time:"19:30",court:"Cancha 3",duration:90,status:"LIBRE"}];

export default function AdminCanchas(){
 const router=useRouter();
 const [slots,setSlots]=useState<Slot[]>(initial);
 const [wa,setWa]=useState("5491112345678");
 const [form,setForm]=useState({date:"HOY",time:"20:00",court:"Cancha 1",duration:"60" as "60"|"90",name:"",surname:"",paymentMethod:"EFECTIVO" as PaymentMethod});
 const [recurring,setRecurring]=useState<Recurring[]>([]);
 const [rf,setRf]=useState({court:"Cancha 1",time:"20:00",days:"Todos los martes",from:"01/09/2026",to:"15/12/2026",responsible:""});

 useEffect(()=>{(async()=>{if(!supabase){router.replace("/admin/login");return;}const {data:{user}}=await supabase.auth.getUser();if(!user){router.replace("/admin/login");return;}try{
   let sharedSlots=false; let sharedRecurring=false;
   if(supabase){
     const {data}=await supabase.from("app_shared_state").select("data").eq("state_key","court_slots").maybeSingle();
     if(Array.isArray(data?.data?.slots)){setSlots(data.data.slots);sharedSlots=true}
     const {data:rec}=await supabase.from("app_shared_state").select("data").eq("state_key","recurring_bookings").maybeSingle();
     if(Array.isArray(rec?.data?.items)){setRecurring(rec.data.items);sharedRecurring=true}
   }
   if(!sharedSlots){const raw=localStorage.getItem("argenpadel-court-slots");if(raw){const p=JSON.parse(raw);if(Array.isArray(p))setSlots(p)}}
   const n=localStorage.getItem("argenpadel-court-whatsapp");if(n)setWa(n);
   if(!sharedRecurring){const rr=localStorage.getItem("argenpadel-recurring-bookings");if(rr){const p=JSON.parse(rr);if(Array.isArray(p))setRecurring(p)}}
 }catch{}})()},[]);

 const save=async(next:Slot[])=>{
   setSlots(next);
   localStorage.setItem("argenpadel-court-slots",JSON.stringify(next));
   if(supabase) await supabase.from("app_shared_state").upsert({state_key:"court_slots",data:{slots:next},updated_at:new Date().toISOString()},{onConflict:"state_key"});
 };

 const reserve=async()=>{
   if(!form.name.trim()||!form.surname.trim())return;
   const existing=slots.find(s=>s.date===form.date&&s.time===form.time&&s.court===form.court);
   const id=existing?.id||Date.now().toString();
   const reserved:Slot={id,date:form.date,time:form.time,court:form.court,duration:Number(form.duration) as 60|90,status:"RESERVADA",name:form.name.trim(),surname:form.surname.trim(),paymentMethod:form.paymentMethod};
   const next=existing?slots.map(s=>s.id===id?reserved:s):[...slots,reserved];
   await save(next);

   if(supabase){
     const {data:cfg}=await supabase.from("club_financial_config").select("court_cost_60,court_cost_90,court_price_60,court_price_90").limit(1).maybeSingle();
     if(cfg){
       const price=reserved.duration===60?Number(cfg.court_price_60):Number(cfg.court_price_90);
       const cost=reserved.duration===60?Number(cfg.court_cost_60):Number(cfg.court_cost_90);
       const sourceKey="COURT-"+reserved.id+"-"+reserved.date+"-"+reserved.time;
       const {data:existingTx}=await supabase.from("financial_transactions").select("id").eq("source_key",sourceKey).limit(1).maybeSingle();
       if(!existingTx){
         await supabase.from("financial_transactions").insert([
           {kind:"INGRESO",category:"CANCHA",concept:"Reserva "+reserved.court+" · "+reserved.duration+" min · "+reserved.name+" "+reserved.surname,amount:price,duration_minutes:reserved.duration,payment_method:reserved.paymentMethod,transaction_date:new Date().toISOString().slice(0,10),source_type:"COURT_RESERVATION",source_id:reserved.id,source_key:sourceKey+"-IN"},
           {kind:"EGRESO",category:"CANCHA",concept:"Costo "+reserved.court+" · "+reserved.duration+" min",amount:cost,duration_minutes:reserved.duration,payment_method:"TRANSFERENCIA_BANCARIA",transaction_date:new Date().toISOString().slice(0,10),source_type:"COURT_RESERVATION",source_id:reserved.id,source_key:sourceKey+"-OUT"}
         ]);
       }
     }
   }
   setForm({...form,name:"",surname:""});
 };

 const free=async(id:string)=>{await save(slots.map(s=>s.id===id?{...s,status:"LIBRE",name:undefined,surname:undefined,paymentMethod:undefined}:s));};
 const addRecurring=()=>{if(!rf.responsible.trim())return;const next=[...recurring,{...rf,id:Date.now().toString(),responsible:rf.responsible.trim()}];setRecurring(next);localStorage.setItem("argenpadel-recurring-bookings",JSON.stringify(next));if(supabase)void supabase.from("app_shared_state").upsert({state_key:"recurring_bookings",data:{items:next},updated_at:new Date().toISOString()},{onConflict:"state_key"});setRf({...rf,responsible:""})};

 return <main className={styles.page}>
 <header><Link href="/canchas">← Ver disponibilidad</Link><div className={styles.brand}>ARGEN<span>PADEL</span></div><div className={styles.headerLinks}><Link href="/admin/operacion-pro">Operación PRO</Link><Link href="/torneos">Torneos</Link></div></header>
 <section className={styles.hero}><div className={styles.eyebrow}>PLAN PRO · PREDIO</div><h1>ADMINISTRÁ TUS <em>CANCHAS</em></h1><p>Completá los alquileres. El público ve disponibilidad y, cuando una cancha está reservada, puede ver nombre y apellido del responsable.</p></section>
 <section className={styles.panel}><h2><CalendarPlus size={20}/> Nueva reserva</h2><div className={styles.form}>
 <label>Fecha<select value={form.date} onChange={e=>setForm({...form,date:e.target.value})}><option>HOY</option><option>MAÑANA</option><option>SÁBADO</option><option>DOMINGO</option></select></label>
 <label>Hora<input value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/></label>
 <label>Cancha<select value={form.court} onChange={e=>setForm({...form,court:e.target.value})}><option>Cancha 1</option><option>Cancha 2</option><option>Cancha 3</option><option>Cancha 4</option><option>Cancha 5</option><option>Cancha 6</option></select></label>
 <label>Duración<select value={form.duration} onChange={e=>setForm({...form,duration:e.target.value as "60"|"90"})}><option value="60">60 minutos</option><option value="90">90 minutos</option></select></label>
 <label>Medio de pago<select value={form.paymentMethod} onChange={e=>setForm({...form,paymentMethod:e.target.value as PaymentMethod})}><option value="EFECTIVO">Efectivo</option><option value="TRANSFERENCIA_BANCARIA">Transferencia bancaria</option></select></label>
 <label>Nombre<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
 <label>Apellido<input value={form.surname} onChange={e=>setForm({...form,surname:e.target.value})}/></label>
 <button onClick={reserve}><Save size={16}/> Guardar alquiler</button></div></section>
 <section className={styles.panel}><h2>WhatsApp de reservas</h2><div className={styles.wa}><input value={wa} onChange={e=>setWa(e.target.value.replace(/\D/g,""))}/><button onClick={()=>localStorage.setItem("argenpadel-court-whatsapp",wa)}><MessageCircle size={16}/> Guardar contacto</button></div><small>Ejemplo Argentina: 54911XXXXXXXX. Este número recibe las consultas del público.</small></section>
 <section className={styles.panel}><h2>Agenda</h2>{slots.map(s=><div key={s.id} className={styles.row}><div><b>{s.court}</b><span>{s.date} · {s.time} · {s.duration} min</span></div><div>{s.status==="RESERVADA"?<><strong>{s.name} {s.surname}</strong><button className={styles.free} onClick={()=>free(s.id)}><Trash2 size={15}/> Liberar</button></>:<span className={styles.open}>LIBRE</span>}</div></div>)}</section>
 </main>;
}