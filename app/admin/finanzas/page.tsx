"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BarChart3, CalendarDays, CircleDollarSign, Trophy, TrendingDown, TrendingUp } from "lucide-react";
import styles from "./finanzas.module.css";
import { supabase } from "../../../lib/supabase";
type Tx={id:string;kind:"INGRESO"|"EGRESO";category:string;concept:string;amount:number;date:string;duration?:60|90};
type Config={club_name:string;court_cost_60:number;court_cost_90:number;court_price_60:number;court_price_90:number;tournament_entry_price:number;open_match_player_price:number;open_match_court_cost_60:number;open_match_court_cost_90:number};
const demo:Tx[]=[
{id:"1",kind:"INGRESO",category:"CANCHA",concept:"Reserva cancha 1 · 60 min",amount:18000,date:"2026-09-14",duration:60},
{id:"2",kind:"INGRESO",category:"INSCRIPCIÓN",concept:"Torneo Americano · 8 parejas",amount:160000,date:"2026-09-14"},
{id:"3",kind:"INGRESO",category:"PARTIDO_ABIERTO",concept:"Partido abierto · 4 jugadores",amount:32000,date:"2026-09-14",duration:60},
{id:"4",kind:"EGRESO",category:"CANCHA",concept:"Costo operativo cancha 1 · 60 min",amount:7000,date:"2026-09-14",duration:60},
{id:"5",kind:"EGRESO",category:"PREMIO",concept:"Premio torneo",amount:45000,date:"2026-09-14"}];
const money=(n:number)=>n.toLocaleString("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0});
export default function Finanzas(){
const [config,setConfig]=useState<Config>({club_name:"Club",court_cost_60:7000,court_cost_90:10000,court_price_60:18000,court_price_90:25000,tournament_entry_price:20000,open_match_player_price:8000,open_match_court_cost_60:7000,open_match_court_cost_90:10000});
const [saving,setSaving]=useState(false);
useEffect(()=>{(async()=>{if(!supabase)return;const {data}=await supabase.from("club_financial_config").select("*").limit(1).maybeSingle();if(data)setConfig(v=>({...v,...data}));})();},[]);
const saveConfig=async()=>{setSaving(true);try{if(supabase)await supabase.from("club_financial_config").upsert({...config,updated_at:new Date().toISOString()});}finally{setSaving(false)}};
const [tx]=useState<Tx[]>(demo); const [period,setPeriod]=useState("MES");
const income=useMemo(()=>tx.filter(x=>x.kind==="INGRESO").reduce((a,x)=>a+x.amount,0),[tx]);
const expense=useMemo(()=>tx.filter(x=>x.kind==="EGRESO").reduce((a,x)=>a+x.amount,0),[tx]);
const balance=income-expense; const courtIncome=tx.filter(x=>x.kind==="INGRESO"&&x.category==="CANCHA").reduce((a,x)=>a+x.amount,0);
const tournamentIncome=tx.filter(x=>x.kind==="INGRESO"&&x.category==="INSCRIPCIÓN").reduce((a,x)=>a+x.amount,0);
const openIncome=tx.filter(x=>x.kind==="INGRESO"&&x.category==="PARTIDO_ABIERTO").reduce((a,x)=>a+x.amount,0);
const courtCosts=tx.filter(x=>x.kind==="EGRESO"&&x.category==="CANCHA").reduce((a,x)=>a+x.amount,0);
const margin=income?Math.round(balance/income*100):0;
return <main className={styles.page}>
<header><Link href="/admin/operacion-pro"><ArrowLeft size={16}/> Operación PRO</Link><div className={styles.brand}><Trophy size={21}/> ARGEN<span>PADEL</span></div><Link href="/admin/canchas">Agenda de canchas →</Link></header>
<section className={styles.hero}><div className={styles.eyebrow}>ADMINISTRACIÓN · BALANCE</div><h1>Los números del <em>club.</em></h1><p>Ingresos, costos y margen operativo en un solo lugar. El objetivo es saber cuánto genera cada actividad y cuánto cuesta sostenerla.</p><div className={styles.periods}>{["SEMANA","MES","TORNEO"].map(x=><button className={period===x?styles.active:""} onClick={()=>setPeriod(x)} key={x}>{x}</button>)}</div></section>
<section className={styles.kpis}>
<div><CircleDollarSign/><span>INGRESOS</span><strong>{money(income)}</strong><small>cancha + inscripciones + partidos</small></div>
<div><TrendingDown/><span>EGRESOS</span><strong>{money(expense)}</strong><small>costos registrados</small></div>
<div className={balance>=0?styles.positive:styles.negative}><BarChart3/><span>BALANCE</span><strong>{money(balance)}</strong><small>{margin}% margen sobre ingresos</small></div>
<div><CalendarDays/><span>COSTO CANCHAS</span><strong>{money(courtCosts)}</strong><small>60 / 90 minutos</small></div>
</section>
<section className={styles.config}><div className={styles.eyebrow}>CONFIGURACIÓN ECONÓMICA</div><h2>Definí los valores reales del club</h2><p>Estos valores alimentarán el balance y permitirán calcular automáticamente la rentabilidad.</p><div className={styles.formGrid}><label>Club / predio<input value={config.club_name} onChange={e=>setConfig({...config,club_name:e.target.value})}/></label><label>Precio cancha 60 min<input type="number" value={config.court_price_60} onChange={e=>setConfig({...config,court_price_60:Number(e.target.value)})}/></label><label>Costo cancha 60 min<input type="number" value={config.court_cost_60} onChange={e=>setConfig({...config,court_cost_60:Number(e.target.value)})}/></label><label>Precio cancha 90 min<input type="number" value={config.court_price_90} onChange={e=>setConfig({...config,court_price_90:Number(e.target.value)})}/></label><label>Costo cancha 90 min<input type="number" value={config.court_cost_90} onChange={e=>setConfig({...config,court_cost_90:Number(e.target.value)})}/></label><label>Inscripción por jugador<input type="number" value={config.tournament_entry_price} onChange={e=>setConfig({...config,tournament_entry_price:Number(e.target.value)})}/></label><label>Partido abierto por jugador<input type="number" value={config.open_match_player_price} onChange={e=>setConfig({...config,open_match_player_price:Number(e.target.value)})}/></label><label>Costo cancha partido 60 min<input type="number" value={config.open_match_court_cost_60} onChange={e=>setConfig({...config,open_match_court_cost_60:Number(e.target.value)})}/></label></div><button onClick={saveConfig}>{saving?"Guardando...":"Guardar valores"}</button></section><section className={styles.grid}>
<article className={styles.panel}><div className={styles.head}><div><div className={styles.eyebrow}>INGRESOS</div><h2>De dónde entra el dinero</h2></div><TrendingUp/></div>
<div className={styles.metric}><span>Alquiler de canchas</span><b>{money(courtIncome)}</b></div><div className={styles.metric}><span>Inscripciones a torneos</span><b>{money(tournamentIncome)}</b></div><div className={styles.metric}><span>Partidos abiertos</span><b>{money(openIncome)}</b></div><div className={styles.total}><span>Total</span><strong>{money(income)}</strong></div></article>
<article className={styles.panel}><div className={styles.head}><div><div className={styles.eyebrow}>COSTOS</div><h2>Qué cuesta operar</h2></div><TrendingDown/></div>
<div className={styles.metric}><span>Costo de canchas</span><b>{money(courtCosts)}</b></div><div className={styles.metric}><span>Premios</span><b>{money(tx.filter(x=>x.category==="PREMIO"&&x.kind==="EGRESO").reduce((a,x)=>a+x.amount,0))}</b></div><div className={styles.total}><span>Total</span><strong>{money(expense)}</strong></div></article>
<article className={styles.panel}><div className={styles.head}><div><div className={styles.eyebrow}>RENTABILIDAD POR CANCHA</div><h2>60 vs 90 minutos</h2></div><CalendarDays/></div><div className={styles.duration}><span>Turno 60 min</span><b>Ingresos − costo</b><strong>{money(18000-7000)}</strong></div><div className={styles.duration}><span>Turno 90 min</span><b>Configurá precio y costo</b><strong>—</strong></div><p className={styles.note}>El administrador podrá cargar por separado cuánto cobra el turno y cuánto le cuesta al club cada duración.</p></article>
<article className={styles.panel}><div className={styles.head}><div><div className={styles.eyebrow}>MOVIMIENTOS</div><h2>Últimos movimientos</h2></div></div>{tx.slice().reverse().map(x=><div className={styles.tx} key={x.id}><span className={x.kind==="INGRESO"?styles.income:styles.expense}>{x.kind==="INGRESO"?"+":"−"}</span><div><b>{x.concept}</b><small>{x.date} · {x.category}{x.duration?" · "+x.duration+" min":""}</small></div><strong>{money(x.amount)}</strong></div>)}</article>
</section><footer className={styles.footer}>ARGENPADEL · Balance · Ingresos · Costos · Rentabilidad</footer></main>}