"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Trophy, Clock3, Users, ListOrdered, GitBranch, ChevronRight, Check, Settings2 } from "lucide-react";
import styles from "./americano.module.css";

const baseTeams=["Juan Pérez / Pedro Gómez","Carlos Díaz / Martín López","Nicolás Ruiz / Lucas Fernández","Tomás Silva / Santiago Torres"];

export default function Americano(){
 const [rule,setRule]=useState("games");
 const [duration,setDuration]=useState("20");
 const [pairCount,setPairCount]=useState(4);
 const [teams,setTeams]=useState(baseTeams);

 useEffect(()=>{
   try{
     const raw=localStorage.getItem("argenpadel-pilot-config");
     if(!raw)return;
     const config=JSON.parse(raw);
     if(config.type==="AMERICANO" && [4,8,16].includes(config.pairCount)){
       const count=config.pairCount as number;
       setPairCount(count);
       setTeams(Array.from({length:count},(_,i)=>baseTeams[i] ?? `Pareja ${String(i+1).padStart(2,"0")}`));
     }
     if(config.americanoDuration==="20" || config.americanoDuration==="30") setDuration(config.americanoDuration);
   }catch{}
 },[]);

 const estimatedMinutes=useMemo(()=>{
   const matches=(pairCount*(pairCount-1))/2;
   return matches*Number(duration);
 },[pairCount,duration]);

 const saveDuration=(value:string)=>{
   setDuration(value);
   try{
     const raw=localStorage.getItem("argenpadel-pilot-config");
     const config=raw?JSON.parse(raw):{};
     localStorage.setItem("argenpadel-pilot-config",JSON.stringify({...config,americanoDuration:value}));
   }catch{}
 };

 return <main className={styles.page}>
  <header><Link href="/vinculacion" className={styles.back}><ArrowLeft size={18}/> Jugadores &amp; parejas</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><div/></header>
  <section className={styles.hero}>
   <div><div className="eyebrow">AMERICANO · UNA SOLA JORNADA</div><h1>Etapas de <em>competición</em></h1><p>Primero configurás la duración. Después jugás las etapas. Al cargar cada resultado, ARGENPADEL actualiza la tabla y te lleva al siguiente paso.</p></div>
   <div className={styles.timer}><Clock3/><b>{duration} min</b><span>por partido</span></div>
  </section>

  <section className={styles.panel}>
   <div className="eyebrow">PASO 1 · CONFIGURAR</div>
   <h2>¿Cuánto dura cada partido?</h2>
   <p className={styles.muted}>Para el Americano solo ofrecemos las dos duraciones definidas para la jornada.</p>
   <div className={styles.options}>
    <label>Duración<select value={duration} onChange={e=>saveDuration(e.target.value)}><option value="20">20 minutos</option><option value="30">30 minutos</option></select></label>
    <label>Desempate<select><option>Enfrentamiento directo</option><option>Diferencia de games</option></select></label>
    <label>Criterio de tabla<select value={rule} onChange={e=>setRule(e.target.value)}><option value="games">Games a favor</option><option value="diff">Diferencia GF - GC</option></select></label>
   </div>
   <div className={styles.rules}><span><Check size={14}/> Punto de oro en 40–40</span><span><Check size={14}/> Al terminar el tiempo se cierra el game</span><span><Check size={14}/> Sin descansos</span></div>

   <div className={styles.sectionHead}><div><div className="eyebrow">PASO 2 · PAREJAS</div><h3>Fixture de clasificación</h3></div><Users size={21}/></div>
   <p className={styles.muted}>Hay <b>{pairCount} parejas</b> cargadas. Cada duelo ocupa {duration} minutos.</p>
   <div className={styles.matchStage}>{teams.map((t,i)=><div key={t}><strong>{i+1}. {t}</strong><span> · pareja fija</span></div>)}</div>

   <div className={styles.next} style={{marginTop:18}}><Settings2 size={18}/><div><strong>Jornada estimada</strong><span>{Math.round(estimatedMinutes/60)} h {estimatedMinutes%60} min de juego si se disputan todos los cruces una vez.</span></div></div>

   <div className={styles.actions}>
    <Link href="/etapa-clasificacion" className={styles.continue}>Abrir Etapa 1 <ListOrdered size={17}/><ChevronRight size={17}/></Link>
    <Link href="/cuadro" className={styles.continue}>Tabla &amp; Cuadro <GitBranch size={17}/><ChevronRight size={17}/></Link>
   </div>
  </section>
  <footer>ARGENPADEL · 20/30 min → Etapas → Live Score → Tabla → Cuadro → Campeón</footer>
 </main>
}