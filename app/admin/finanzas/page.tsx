"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BarChart3, CalendarDays, CircleDollarSign, Trophy, TrendingDown, TrendingUp } from "lucide-react";
import styles from "./finanzas.module.css";
import { supabase } from "../../../lib/supabase";
import { resolveManagedOrganizationContext } from "../../../lib/organization-context";
type PaymentMethod="EFECTIVO"|"TRANSFERENCIA_BANCARIA";
type Tx={id:string;kind:"INGRESO"|"EGRESO";category:string;concept:string;amount:number;date:string;duration?:number;paymentMethod?:PaymentMethod;sourceKey?:string|null};
type Visibility={public_show_court_prices:boolean;public_show_tournament_price:boolean;public_show_open_match_price:boolean;public_show_prize:boolean;public_show_registration_price:boolean};
type CashClose={id?:string;closing_date:string;expected_cash:number;counted_cash:number;difference:number;notes?:string|null};
type Config={id?:string;club_name:string;court_cost_60:number;court_cost_90:number;court_price_60:number;court_price_90:number;tournament_entry_price:number;open_match_player_price:number;open_match_court_cost_60:number;open_match_court_cost_90:number};
const demo:Tx[]=[];
const money=(n:number)=>n.toLocaleString("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0});
export default function Finanzas(){
const router=useRouter();
const [config,setConfig]=useState<Config>({club_name:"",court_cost_60:0,court_cost_90:0,court_price_60:0,court_price_90:0,tournament_entry_price:0,open_match_player_price:0,open_match_court_cost_60:0,open_match_court_cost_90:0});
const [saving,setSaving]=useState(false); const [movementSaving,setMovementSaving]=useState(false); const [operationError,setOperationError]=useState(""); const [countedCash,setCountedCash]=useState(0); const [closeNotes,setCloseNotes]=useState(""); const [closeSaving,setCloseSaving]=useState(false); const [lastClose,setLastClose]=useState<CashClose|null>(null);
const [tx,setTx]=useState<Tx[]>(demo); const [period,setPeriod]=useState("MES"); const [tournamentKey,setTournamentKey]=useState(""); const [tournamentName,setTournamentName]=useState(""); const [tournamentCourtCost,setTournamentCourtCost]=useState(0);
const [visibility,setVisibility]=useState<Visibility>({public_show_court_prices:true,public_show_tournament_price:true,public_show_open_match_price:true,public_show_prize:true,public_show_registration_price:true});
const [movement,setMovement]=useState({kind:"INGRESO" as "INGRESO"|"EGRESO",category:"OTROS",concept:"",amount:0,duration:"" as ""|"60"|"90",paymentMethod:"EFECTIVO" as PaymentMethod}); const [movementForTournament,setMovementForTournament]=useState(false);
const saveConfig=async()=>{
 setSaving(true);setOperationError("");
 try{
  if(!supabase)throw new Error("La conexión segura con Supabase no está disponible.");
  const {organizationId}=await resolveManagedOrganizationContext();
  const payload={...config,...visibility,organization_id:organizationId,updated_at:new Date().toISOString(),singleton_key:"main"};
  if(config.id){
   const {error}=await supabase.from("club_financial_config").update(payload).eq("id",config.id).eq("organization_id",organizationId);
   if(error)throw error;
  }else{
   const {data,error}=await supabase.from("club_financial_config").upsert(payload,{onConflict:"organization_id,singleton_key"}).select().single();
   if(error)throw error;
   if(!data)throw new Error("La base no confirmó la configuración guardada.");
   setConfig(v=>({...v,...data}));
  }
 }catch(error){
  console.error("No se pudo guardar la configuración financiera",error);
  setOperationError("No se pudo guardar la configuración. No se confirmó ningún cambio; revisá la conexión e intentá nuevamente.");
 }finally{setSaving(false)}
};
const registerTournamentCourtCost=async()=>{
 if(!tournamentKey||tournamentCourtCost<=0)return;
 setMovementSaving(true);setOperationError("");
 try{
  const organizationId=supabase?(await resolveManagedOrganizationContext()).organizationId:null;
  const sourceKey=`TOURNAMENT_COURT_COST-${tournamentKey}`;
  const row={organization_id:organizationId,kind:"EGRESO",category:"CANCHA",concept:`Costo de canchas · ${config.club_name}`,amount:tournamentCourtCost,payment_method:movement.paymentMethod,transaction_date:new Date().toISOString().slice(0,10),source_type:"TOURNAMENT",source_id:tournamentKey,source_key:sourceKey};
  if(supabase){
   const {data,error}=await supabase.from("financial_transactions").upsert(row,{onConflict:"organization_id,source_key"}).select().single();
   if(error)throw error;
   if(!data)throw new Error("La base no confirmó el movimiento.");
   setTx(v=>[{id:data.id,kind:data.kind,category:data.category,concept:data.concept,amount:Number(data.amount),date:data.transaction_date,paymentMethod:data.payment_method||"EFECTIVO",sourceKey:data.source_key},...v.filter(x=>x.sourceKey!==sourceKey)]);
  }else{
   setTx(v=>[{id:crypto.randomUUID(),kind:"EGRESO",category:"CANCHA",concept:row.concept,amount:tournamentCourtCost,date:row.transaction_date,paymentMethod:movement.paymentMethod,sourceKey},...v.filter(x=>x.sourceKey!==sourceKey)]);
  }
  setTournamentCourtCost(0);
 }catch(error){
  console.error("No se pudo registrar el costo de cancha del torneo",error);
  setOperationError("No se pudo registrar el costo de cancha. El importe sigue pendiente y no se dio por guardado.");
 }finally{setMovementSaving(false)}
};
const addMovement=async()=>{
 if(!movement.concept.trim()||!Number.isFinite(movement.amount)||movement.amount<=0)return;
 setMovementSaving(true);setOperationError("");
 try{
  const organizationId=supabase?(await resolveManagedOrganizationContext()).organizationId:null;
  const sourceKey=movementForTournament&&tournamentKey?`TOURNAMENT_OTHER-${tournamentKey}-${Date.now()}`:undefined;
  const row={organization_id:organizationId,kind:movement.kind,category:movement.category,concept:movement.concept.trim(),amount:movement.amount,duration_minutes:movement.duration?Number(movement.duration):null,payment_method:movement.paymentMethod,transaction_date:new Date().toISOString().slice(0,10),source_type:movementForTournament?"TOURNAMENT":"MANUAL",source_id:movementForTournament?tournamentKey:undefined,source_key:sourceKey};
  if(supabase){
   const {data,error}=await supabase.from("financial_transactions").insert(row).select().single();
   if(error)throw error;
   if(!data)throw new Error("La base no confirmó el movimiento.");
   setTx(v=>[{id:data.id,kind:data.kind,category:data.category,concept:data.concept,amount:Number(data.amount),date:data.transaction_date,duration:data.duration_minutes||undefined,paymentMethod:data.payment_method||"EFECTIVO",sourceKey:data.source_key},...v]);
  }else{
   setTx(v=>[{id:crypto.randomUUID(),...movement,concept:movement.concept.trim(),date:row.transaction_date,duration:movement.duration?Number(movement.duration) as 60|90:undefined,paymentMethod:movement.paymentMethod,sourceKey},...v]);
  }
  setMovement({kind:movement.kind,category:"OTROS",concept:"",amount:0,duration:"",paymentMethod:"EFECTIVO"});
  setMovementForTournament(false);
 }catch(error){
  console.error("No se pudo registrar el movimiento financiero",error);
  setOperationError("No se pudo registrar el movimiento. Los datos siguen en el formulario y no se informó como guardado.");
 }finally{setMovementSaving(false)}
};
useEffect(()=>{(async()=>{if(!supabase){router.replace("/admin/login");return;}let organizationId:string;try{({organizationId}=await resolveManagedOrganizationContext());}catch{router.replace("/admin/login?error=forbidden");return;}const active=await supabase.from("app_shared_state").select("data").eq("organization_id",organizationId).eq("state_key","active_tournament").maybeSingle();if(active.data?.data){setTournamentKey(String(active.data.data.createdAt||active.data.data.id||""));setTournamentName(String(active.data.data.name||"Competencia activa"));}const {data}=await supabase.from("club_financial_config").select("*").eq("organization_id",organizationId).limit(1).maybeSingle();if(data){setConfig(v=>({...v,...data}));setVisibility(v=>({...v,...data}));}const t=await supabase.from("financial_transactions").select("*").eq("organization_id",organizationId).order("transaction_date",{ascending:false}).limit(100);if(Array.isArray(t.data)&&t.data.length)setTx(t.data.map((x:{id:string;kind:"INGRESO"|"EGRESO";category:string;concept:string;amount:number|string;transaction_date:string;duration_minutes?:number|null;payment_method?:string|null;source_key?:string|null})=>({id:x.id,kind:x.kind,category:x.category,concept:x.concept,amount:Number(x.amount),date:x.transaction_date,duration:x.duration_minutes||undefined,paymentMethod:x.payment_method==="TRANSFERENCIA_BANCARIA"?"TRANSFERENCIA_BANCARIA":"EFECTIVO",sourceKey:x.source_key})));})();},[router]);
const filteredTx=useMemo(()=>{const now=new Date();if(period==="TORNEO")return tournamentKey?tx.filter(x=>x.sourceKey?.includes(tournamentKey)):[];const days=period==="SEMANA"?7:30;const cutoff=new Date(now);cutoff.setDate(cutoff.getDate()-days);return tx.filter(x=>new Date(x.date)>=cutoff)},[tx,period,tournamentKey]);
const income=useMemo(()=>filteredTx.filter(x=>x.kind==="INGRESO").reduce((a,x)=>a+x.amount,0),[filteredTx]);
const expense=useMemo(()=>filteredTx.filter(x=>x.kind==="EGRESO").reduce((a,x)=>a+x.amount,0),[filteredTx]);
const balance=income-expense; const courtIncome=filteredTx.filter(x=>x.kind==="INGRESO"&&x.category==="CANCHA").reduce((a,x)=>a+x.amount,0);
const tournamentIncome=filteredTx.filter(x=>x.kind==="INGRESO"&&x.category==="INSCRIPCIÓN").reduce((a,x)=>a+x.amount,0);
const openIncome=filteredTx.filter(x=>x.kind==="INGRESO"&&x.category==="PARTIDO_ABIERTO").reduce((a,x)=>a+x.amount,0);
const courtCosts=filteredTx.filter(x=>x.kind==="EGRESO"&&x.category==="CANCHA").reduce((a,x)=>a+x.amount,0);
const margin=income?Math.round(balance/income*100):0;
const cashIncome=filteredTx.filter(x=>x.kind==="INGRESO"&&x.paymentMethod==="EFECTIVO").reduce((a,x)=>a+x.amount,0);
const bankIncome=filteredTx.filter(x=>x.kind==="INGRESO"&&x.paymentMethod==="TRANSFERENCIA_BANCARIA").reduce((a,x)=>a+x.amount,0);
const cashExpense=filteredTx.filter(x=>x.kind==="EGRESO"&&x.paymentMethod==="EFECTIVO").reduce((a,x)=>a+x.amount,0);
const bankExpense=filteredTx.filter(x=>x.kind==="EGRESO"&&x.paymentMethod==="TRANSFERENCIA_BANCARIA").reduce((a,x)=>a+x.amount,0);
const cashBalance=cashIncome-cashExpense; const bankBalance=bankIncome-bankExpense; const cashDifference=countedCash-cashBalance;
return <main className={styles.page}>
<header><Link href="/admin/operacion-pro"><ArrowLeft size={16}/> Operación PRO</Link><div className={styles.brand}><Trophy size={21}/> ARGEN<span>PADEL</span></div><Link href="/admin/canchas">Agenda de canchas →</Link></header>
<section className={styles.hero}><div className={styles.eyebrow}>ADMINISTRACIÓN · BALANCE</div><h1>Los números del <em>club.</em></h1><p>Ingresos, costos y margen operativo en un solo lugar. El objetivo es saber cuánto genera cada actividad y cuánto cuesta sostenerla.</p><div className={styles.periods}>{["SEMANA","MES","TORNEO"].map(x=><button className={period===x?styles.active:""} onClick={()=>setPeriod(x)} key={x}>{x}</button>)}</div></section>
<section className={styles.config}><div className={styles.eyebrow}>RESULTADO POR COMPETENCIA</div><h2>Costos de cancha de este torneo</h2><p>El torneo activo se vincula automáticamente. Así no tenés que copiar identificadores y evitamos mezclar costos entre competencias.</p><div className={styles.formGrid}><label>Competencia activa<input value={tournamentName?`${tournamentName} · ${tournamentKey}`:tournamentKey} readOnly placeholder="Se toma automáticamente del torneo activo" /></label><label>Costo total de canchas<input type="number" min="0" value={tournamentCourtCost} onChange={e=>setTournamentCourtCost(Number(e.target.value))}/></label><label>Medio de pago<select value={movement.paymentMethod} onChange={e=>setMovement({...movement,paymentMethod:e.target.value as PaymentMethod})}><option value="EFECTIVO">Efectivo</option><option value="TRANSFERENCIA_BANCARIA">Transferencia bancaria</option></select></label></div><button onClick={registerTournamentCourtCost}>{movementSaving?"Guardando...":"Registrar costo de canchas"}</button></section>{operationError&&<p role="alert" className={styles.config}>{operationError}</p>}<section className={styles.kpis}><div><CircleDollarSign/><span>INGRESOS</span><strong>{money(income)}</strong><small>cancha + inscripciones + partidos</small></div><div><TrendingDown/><span>EGRESOS</span><strong>{money(expense)}</strong><small>costos registrados</small></div><div className={balance>=0?styles.positive:styles.negative}><BarChart3/><span>BALANCE</span><strong>{money(balance)}</strong><small>{margin}% margen sobre ingresos</small></div><div><CalendarDays/><span>COSTO CANCHAS</span><strong>{money(courtCosts)}</strong><small>60 / 90 minutos</small></div></section>
<section className={styles.config}><div className={styles.eyebrow}>CONFIGURACIÓN ECONÓMICA</div><h2>Definí los valores reales del club</h2><p>Estos valores alimentarán el balance y permitirán calcular automáticamente la rentabilidad.</p><div className={styles.formGrid}><label>Club / predio<input value={config.club_name} onChange={e=>setConfig({...config,club_name:e.target.value})}/></label><label>Precio cancha 60 min<input type="number" value={config.court_price_60} onChange={e=>setConfig({...config,court_price_60:Number(e.target.value)})}/></label><label>Costo cancha 60 min<input type="number" value={config.court_cost_60} onChange={e=>setConfig({...config,court_cost_60:Number(e.target.value)})}/></label><label>Precio cancha 90 min<input type="number" value={config.court_price_90} onChange={e=>setConfig({...config,court_price_90:Number(e.target.value)})}/></label><label>Costo cancha 90 min<input type="number" value={config.court_cost_90} onChange={e=>setConfig({...config,court_cost_90:Number(e.target.value)})}/></label><label>Inscripción por jugador<input type="number" value={config.tournament_entry_price} onChange={e=>setConfig({...config,tournament_entry_price:Number(e.target.value)})}/></label><label>Partido abierto por jugador<input type="number" value={config.open_match_player_price} onChange={e=>setConfig({...config,open_match_player_price:Number(e.target.value)})}/></label><label>Costo cancha partido 60 min<input type="number" value={config.open_match_court_cost_60} onChange={e=>setConfig({...config,open_match_court_cost_60:Number(e.target.value)})}/></label></div><button onClick={saveConfig}>{saving?"Guardando...":"Guardar valores"}</button></section>
<section className={styles.config}><div className={styles.eyebrow}>VISIBILIDAD PÚBLICA</div><h2>Vos decidís qué precios ve el público</h2><p>Esto controla la información comercial. Los costos internos y el balance siguen siendo privados del administrador.</p><div className={styles.checks}><label><input type="checkbox" checked={visibility.public_show_court_prices} onChange={e=>setVisibility({...visibility,public_show_court_prices:e.target.checked})}/> Turnos de cancha 60 / 90 min</label><label><input type="checkbox" checked={visibility.public_show_tournament_price} onChange={e=>setVisibility({...visibility,public_show_tournament_price:e.target.checked})}/> Precio de torneo</label><label><input type="checkbox" checked={visibility.public_show_registration_price} onChange={e=>setVisibility({...visibility,public_show_registration_price:e.target.checked})}/> Inscripción</label><label><input type="checkbox" checked={visibility.public_show_open_match_price} onChange={e=>setVisibility({...visibility,public_show_open_match_price:e.target.checked})}/> Partido abierto</label><label><input type="checkbox" checked={visibility.public_show_prize} onChange={e=>setVisibility({...visibility,public_show_prize:e.target.checked})}/> Premio</label></div><button onClick={saveConfig}>{saving?"Guardando...":"Guardar visibilidad"}</button></section>
<section className={styles.config}><div className={styles.eyebrow}>MOVIMIENTO PRIVADO</div><h2>Registrar ingreso o egreso del club</h2><p>Acá entran costos como pelotitas, fotógrafo, premios, mantenimiento, servicios y también ingresos de patrocinadores.</p><div className={styles.formGrid}><label>Tipo<select value={movement.kind} onChange={e=>setMovement({...movement,kind:e.target.value as "INGRESO"|"EGRESO"})}><option>INGRESO</option><option>EGRESO</option></select></label><label>Categoría<select value={movement.category} onChange={e=>setMovement({...movement,category:e.target.value})}><option>OTROS</option><option>CANCHA</option><option>INSCRIPCIÓN</option><option>PARTIDO_ABIERTO</option><option>TORNEO</option><option>PREMIO</option><option>PELOTITAS</option><option>FOTOGRAFO</option><option>MANTENIMIENTO</option><option>SERVICIOS</option><option>PATROCINADOR</option></select></label><label>Concepto<input value={movement.concept} onChange={e=>setMovement({...movement,concept:e.target.value})} placeholder="Ej. Patrocinio septiembre"/></label><label>Importe<input type="number" min="0" value={movement.amount} onChange={e=>setMovement({...movement,amount:Number(e.target.value)})}/></label><label>Medio de pago<select value={movement.paymentMethod} onChange={e=>setMovement({...movement,paymentMethod:e.target.value as PaymentMethod})}><option value="EFECTIVO">Efectivo</option><option value="TRANSFERENCIA_BANCARIA">Transferencia bancaria</option></select></label><label><input type="checkbox" checked={movementForTournament} onChange={e=>setMovementForTournament(e.target.checked)} disabled={!tournamentKey}/> Vincular a competencia activa</label><label>Duración<select value={movement.duration} onChange={e=>setMovement({...movement,duration:e.target.value as ""|"60"|"90"})}><option value="">No aplica</option><option value="60">60 min</option><option value="90">90 min</option></select></label></div><button onClick={addMovement}>{movementSaving?"Guardando...":"Registrar movimiento"}</button></section>
<section className={styles.config}><div className={styles.eyebrow}>CAJA Y BANCO</div><h2>Dónde está la plata</h2><p>La app separa automáticamente los movimientos cobrados o pagados en efectivo y por transferencia bancaria.</p><div className={styles.kpis}><div><CircleDollarSign/><span>EFECTIVO</span><strong>{money(cashBalance)}</strong><small>ingresos − egresos en efectivo</small></div><div><CircleDollarSign/><span>BANCO</span><strong>{money(bankBalance)}</strong><small>ingresos − egresos por transferencia</small></div></div></section>
<section className={styles.config}><div className={styles.eyebrow}>ARQUEO DE CAJA</div><h2>Cierre de caja</h2><p>Compará el efectivo teórico con el dinero contado físicamente y registrá la diferencia.</p><div className={styles.cashGrid}><div><span>Efectivo teórico</span><strong>{money(cashBalance)}</strong></div><div><label>Efectivo contado<input type="number" min="0" value={countedCash} onChange={e=>setCountedCash(Number(e.target.value))}/></label></div><div className={cashDifference===0?styles.cashOk:styles.cashDiff}><span>Diferencia</span><strong>{money(cashDifference)}</strong></div></div><label className={styles.notes}>Observación<input value={closeNotes} onChange={e=>setCloseNotes(e.target.value)} placeholder="Ej. faltaron $2.000 por vuelto"/></label><button disabled={closeSaving} onClick={async()=>{setCloseSaving(true);setOperationError("");try{if(!supabase)throw new Error("La conexión segura con Supabase no está disponible.");const {organizationId}=await resolveManagedOrganizationContext();const row={organization_id:organizationId,closing_date:new Date().toISOString().slice(0,10),expected_cash:cashBalance,counted_cash:countedCash,difference:cashDifference,notes:closeNotes||null};const {data,error}=await supabase.from("cash_closings").insert(row).select().single();if(error)throw error;if(!data)throw new Error("La base no confirmó el cierre de caja.");setLastClose(data);}catch(error){console.error("No se pudo registrar el cierre de caja",error);setOperationError("No se pudo registrar el cierre de caja. No se confirmó el arqueo.");}finally{setCloseSaving(false)}}}>{closeSaving?"Guardando...":"Cerrar caja y registrar arqueo"}</button>{lastClose&&<small className={styles.closeSaved}>Último cierre: {lastClose.closing_date} · diferencia {money(lastClose.difference)}</small>}</section>
<section className={styles.grid}>
<article className={styles.panel}><div className={styles.head}><div><div className={styles.eyebrow}>INGRESOS</div><h2>De dónde entra el dinero</h2></div><TrendingUp/></div><div className={styles.metric}><span>Alquiler de canchas</span><b>{money(courtIncome)}</b></div><div className={styles.metric}><span>Inscripciones a torneos</span><b>{money(tournamentIncome)}</b></div><div className={styles.metric}><span>Partidos abiertos</span><b>{money(openIncome)}</b></div><div className={styles.total}><span>Total</span><strong>{money(income)}</strong></div></article>
<article className={styles.panel}><div className={styles.head}><div><div className={styles.eyebrow}>COSTOS</div><h2>Qué cuesta operar</h2></div><TrendingDown/></div><div className={styles.metric}><span>Costo de canchas</span><b>{money(courtCosts)}</b></div><div className={styles.metric}><span>Premios</span><b>{money(tx.filter(x=>x.category==="PREMIO"&&x.kind==="EGRESO").reduce((a,x)=>a+x.amount,0))}</b></div><div className={styles.total}><span>Total</span><strong>{money(expense)}</strong></div></article>
<article className={styles.panel}><div className={styles.head}><div><div className={styles.eyebrow}>RENTABILIDAD POR CANCHA</div><h2>60 vs 90 minutos</h2></div><CalendarDays/></div><div className={styles.duration}><span>Turno 60 min</span><b>Ingresos − costo</b><strong>{money(config.court_price_60-config.court_cost_60)}</strong></div><div className={styles.duration}><span>Turno 90 min</span><b>Ingresos − costo</b><strong>{money(config.court_price_90-config.court_cost_90)}</strong></div><p className={styles.note}>El administrador podrá cargar por separado cuánto cobra el turno y cuánto le cuesta al club cada duración.</p></article>
<article className={styles.panel}><div className={styles.head}><div><div className={styles.eyebrow}>MOVIMIENTOS</div><h2>Últimos movimientos</h2></div></div>{tx.slice().reverse().map(x=><div className={styles.tx} key={x.id}><span className={x.kind==="INGRESO"?styles.income:styles.expense}>{x.kind==="INGRESO"?"+":"−"}</span><div><b>{x.concept}</b><small>{x.date} · {x.category}{x.duration?" · "+x.duration+" min":""} · {x.paymentMethod==="EFECTIVO"?"Efectivo":"Transferencia"}</small></div><strong>{money(x.amount)}</strong></div>)}</article>
</section>
<footer className={styles.footer}>ARGENPADEL · Balance · Ingresos · Costos · Rentabilidad</footer>
</main>;
}