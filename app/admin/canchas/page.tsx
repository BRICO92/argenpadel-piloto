"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, Save, Trash2, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./canchas-admin.module.css";
import { supabase } from "../../../lib/supabase";
import { hasAdminRole } from "../../../lib/admin-auth.mjs";
import { buildCourtReservationTransactions } from "../../../lib/court-financial-sync.mjs";
import { resolveManagedOrganizationContext } from "../../../lib/organization-context";

type PaymentMethod="EFECTIVO"|"TRANSFERENCIA_BANCARIA";
type Slot={id:string;date:string;time:string;court:string;duration:60|90;status:"LIBRE"|"RESERVADA";name?:string;surname?:string;paymentMethod?:PaymentMethod};
type Recurring={id:string;court:string;time:string;days:string;from:string;to:string;responsible:string};

const initial:Slot[]=[];

export default function AdminCanchas(){
 const router=useRouter();
 const [slots,setSlots]=useState<Slot[]>(initial);
 const [wa,setWa]=useState("");
 const [form,setForm]=useState({date:"HOY",time:"20:00",court:"Cancha 1",duration:"60" as "60"|"90",name:"",surname:"",paymentMethod:"EFECTIVO" as PaymentMethod});
 const [recurring,setRecurring]=useState<Recurring[]>([]);
 const [rf,setRf]=useState({court:"Cancha 1",time:"20:00",days:"Todos los martes",from:"2026-10-27",to:"2026-12-15",responsible:""});
 const [recurringError,setRecurringError]=useState("");
 const [loadError,setLoadError]=useState("");

 useEffect(()=>{(async()=>{
   if(!supabase){router.replace("/admin/login");return;}
   const {data:{user}}=await supabase.auth.getUser();
   if(!hasAdminRole(user)){router.replace("/admin/login?error=forbidden");return;}
   try{
     const {organizationId}=await resolveManagedOrganizationContext();
     setLoadError("");
     const {data,error}=await supabase.from("app_shared_state").select("data").eq("organization_id",organizationId).eq("state_key","court_slots").maybeSingle();
     if(error)throw error;
     setSlots(Array.isArray(data?.data?.slots)?data.data.slots:[]);
     const {data:rec,error:recError}=await supabase.from("app_shared_state").select("data").eq("organization_id",organizationId).eq("state_key","recurring_bookings").maybeSingle();
     if(recError)throw recError;
     setRecurring(Array.isArray(rec?.data?.items)?rec.data.items:[]);
     try{const n=localStorage.getItem("argenpadel-court-whatsapp");if(n)setWa(n)}catch{/* El contacto local no bloquea la carga cloud. */}
   }catch(error){
     console.error("No se pudo cargar la agenda compartida",error);
     setLoadError("No se pudo cargar la agenda del servidor. No se usarán reservas locales desactualizadas.");
     setSlots([]);setRecurring([]);
   }
 })()},[router]);

 const save=async(next:Slot[]):Promise<boolean>=>{
   const client=supabase;
   if(!client)return false;
   const {organizationId}=await resolveManagedOrganizationContext();
   const {error}=await client.from("app_shared_state").upsert(
     {organization_id:organizationId,state_key:"court_slots",data:{slots:next},updated_at:new Date().toISOString()},
     {onConflict:"organization_id,state_key"}
   );
   if(error){
     setLoadError("No se pudo guardar la agenda en el servidor. No se aplicó el cambio.");
     return false;
   }
   setSlots(next);
   try{localStorage.setItem("argenpadel-court-slots",JSON.stringify(next))}catch{/* La caché local es opcional. */}
   setLoadError("");
   return true;
 };

 const reserve=async()=>{
   if(!form.name.trim()||!form.surname.trim())return;
   const existing=slots.find(s=>s.date===form.date&&s.time===form.time&&s.court===form.court);
   const id=existing?.id||Date.now().toString();
   const reserved:Slot={id,date:form.date,time:form.time,court:form.court,duration:Number(form.duration) as 60|90,status:"RESERVADA",name:form.name.trim(),surname:form.surname.trim(),paymentMethod:form.paymentMethod};
   const next=existing?slots.map(s=>s.id===id?reserved:s):[...slots,reserved];
   if(!await save(next))return;

   if(supabase){
     const {organizationId}=await resolveManagedOrganizationContext();
     const {data:cfg,error:configError}=await supabase.from("club_financial_config").select("court_cost_60,court_cost_90,court_price_60,court_price_90").eq("organization_id",organizationId).limit(1).maybeSingle();
     if(configError){setLoadError("La reserva se guardó, pero no se pudo leer la configuración financiera. Revisá el panel antes de cerrar caja.");return;}
     if(cfg){
       const price=reserved.duration===60?Number(cfg.court_price_60):Number(cfg.court_price_90);
       const cost=reserved.duration===60?Number(cfg.court_cost_60):Number(cfg.court_cost_90);
       const rows=buildCourtReservationTransactions(
         { ...reserved, name: reserved.name ?? "", surname: reserved.surname ?? "", paymentMethod: reserved.paymentMethod ?? "EFECTIVO" },
         reserved.date,
         reserved.time,
         price,
         cost,
         new Date().toISOString().slice(0,10),
       );
       const {data:existingRows,error:existingError}=await supabase
         .from("financial_transactions")
         .select("id,kind")
         .eq("organization_id",organizationId)
         .eq("source_type","COURT_RESERVATION")
         .eq("source_id",reserved.id);
       if(existingError){setLoadError("La reserva se guardó, pero no se pudo verificar su sincronización financiera. Revisá el panel antes de cerrar caja.");return;}
       for(const row of rows){
         const scopedRow={...row,organization_id:organizationId};
         const existing=existingRows?.find((item:{kind:string})=>item.kind===row.kind);
         const result=existing
           ? await supabase.from("financial_transactions").update(scopedRow).eq("id",existing.id).eq("organization_id",organizationId)
           : await supabase.from("financial_transactions").insert(scopedRow);
         if(result.error){setLoadError("La reserva se guardó, pero quedó pendiente la sincronización financiera. Volvé a intentar antes de cerrar caja.");return;}
       }
     }
   }
   setForm({...form,name:"",surname:""});
 };

 const free=async(id:string)=>{await save(slots.map(s=>s.id===id?{...s,status:"LIBRE",name:undefined,surname:undefined,paymentMethod:undefined}:s));};
 const addRecurring=async()=>{if(!supabase){setRecurringError("La autenticación del servidor no está disponible.");return;}if(!rf.responsible.trim()||!rf.from||!rf.to||rf.to<rf.from){setRecurringError("Completá el responsable y un rango de fechas válido.");return;}const next=[...recurring,{...rf,id:crypto.randomUUID(),responsible:rf.responsible.trim()}];if(supabase){const {organizationId}=await resolveManagedOrganizationContext();const {error}=await supabase.from("app_shared_state").upsert({organization_id:organizationId,state_key:"recurring_bookings",data:{items:next},updated_at:new Date().toISOString()},{onConflict:"organization_id,state_key"});if(error){setRecurringError("No se pudo guardar la regla en el servidor. No se modificó la agenda.");return;}}setRecurring(next);try{localStorage.setItem("argenpadel-recurring-bookings",JSON.stringify(next))}catch{/* La caché local es opcional. */}setRecurringError("");setRf({...rf,responsible:""});};
 const removeRecurring=async(id:string)=>{if(!supabase){setRecurringError("La autenticación del servidor no está disponible.");return;}const next=recurring.filter(item=>item.id!==id);if(supabase){const {organizationId}=await resolveManagedOrganizationContext();const {error}=await supabase.from("app_shared_state").upsert({organization_id:organizationId,state_key:"recurring_bookings",data:{items:next},updated_at:new Date().toISOString()},{onConflict:"organization_id,state_key"});if(error){setRecurringError("No se pudo eliminar la regla en el servidor.");return;}}localStorage.setItem("argenpadel-recurring-bookings",JSON.stringify(next));setRecurring(next);setRecurringError("");};

 return <main className={styles.page}>
 <header><Link href="/canchas">← Ver disponibilidad</Link><div className={styles.brand}>ARGEN<span>PADEL</span></div><div className={styles.headerLinks}><Link href="/admin/operacion-pro">Operación PRO</Link><Link href="/torneos">Torneos</Link></div></header>
 <section className={styles.hero}><div className={styles.eyebrow}>PLAN PRO · PREDIO</div><h1>ADMINISTRÁ TUS <em>CANCHAS</em></h1><p>Completá los alquileres. El público ve disponibilidad y, cuando una cancha está reservada, puede ver nombre y apellido del responsable.</p></section>
 {loadError&&<p role="alert" className={styles.panel}>{loadError}</p>}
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
 <section className={styles.panel}><h2>Reservas recurrentes</h2><p>Guardá reglas semanales para reservas habituales. Las reglas quedan registradas en el servidor y se pueden eliminar desde acá.</p><div className={styles.form}><label>Cancha<select value={rf.court} onChange={e=>setRf({...rf,court:e.target.value})}>{Array.from({length:6},(_,i)=><option key={i+1}>Cancha {i+1}</option>)}</select></label><label>Hora<input type="time" value={rf.time} onChange={e=>setRf({...rf,time:e.target.value})}/></label><label>Repetición<select value={rf.days} onChange={e=>setRf({...rf,days:e.target.value})}>{["Todos los lunes","Todos los martes","Todos los miércoles","Todos los jueves","Todos los viernes","Todos los sábados","Todos los domingos"].map(day=><option key={day}>{day}</option>)}</select></label><label>Desde<input type="date" value={rf.from} onChange={e=>setRf({...rf,from:e.target.value})}/></label><label>Hasta<input type="date" min={rf.from} value={rf.to} onChange={e=>setRf({...rf,to:e.target.value})}/></label><label>Responsable<input value={rf.responsible} onChange={e=>setRf({...rf,responsible:e.target.value})} placeholder="Nombre y apellido"/></label><button onClick={()=>void addRecurring()}><Save size={16}/> Guardar regla recurrente</button></div>{recurringError&&<p role="alert" style={{color:"#ffb4ab"}}>{recurringError}</p>}{recurring.length===0?<p>No hay reglas recurrentes guardadas.</p>:recurring.map(item=><div key={item.id} className={styles.row}><div><b>{item.court} · {item.time}</b><span>{item.days} · {item.from} a {item.to} · Responsable: {item.responsible}</span></div><button className={styles.free} onClick={()=>void removeRecurring(item.id)}><Trash2 size={15}/> Eliminar regla</button></div>)}</section>
 <section className={styles.panel}><h2>Agenda</h2>{slots.map(s=><div key={s.id} className={styles.row}><div><b>{s.court}</b><span>{s.date} · {s.time} · {s.duration} min</span></div><div>{s.status==="RESERVADA"?<><strong>{s.name} {s.surname}</strong><button className={styles.free} onClick={()=>free(s.id)}><Trash2 size={15}/> Liberar</button></>:<span className={styles.open}>LIBRE</span>}</div></div>)}</section>
 </main>;
}