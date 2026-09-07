"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, ChevronRight, Check, CalendarDays, Users, Medal } from "lucide-react";
import styles from "./nuevo.module.css";

const categories=["8va","7ma","6ta","5ta","4ta","3ra","2da","1ra"];
const pairOptions=[4,8,16];

export default function NuevoTorneo(){
 const [type,setType]=useState<"CAP"|"AMERICANO">("AMERICANO");
 const [gender,setGender]=useState("MASCULINO");
 const [category,setCategory]=useState("6ta");
 const [pairCount,setPairCount]=useState(4);
 const continueFlow=()=>{localStorage.setItem("argenpadel-pilot-config",JSON.stringify({type,gender,category,pairCount:type==="AMERICANO"?pairCount:null,createdAt:new Date().toISOString()}));window.location.href=type==="AMERICANO"?"/vinculacion":"/cap"};
 return <main className={styles.page}>
  <header><Link href="/" className={styles.back}><ArrowLeft size={18}/> Volver</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><div/></header>
  <section className={styles.hero}><div><div className="eyebrow">ADMINISTRACIÓN · NUEVO TORNEO</div><h1>Crear <em>torneo</em></h1><p>Elegí el formato primero. El CAP concentra el circuito competitivo y el Americano mantiene su dinámica de una sola jornada.</p></div><div className={styles.step}><span>01</span><b>CONFIGURACIÓN</b><small>3 pasos</small></div></section>
  <section className={styles.flow}>
   <div className={styles.progress}><span className={styles.done}>1</span><i/><span className={styles.done}>2</span><i/><span className={styles.done}>3</span><i/><span>✓</span></div>
   <div className={styles.card}><div className="eyebrow">PASO 1</div><h2>Tipo de torneo</h2><p>Elegí entre el Circuito Argentino de Pádel (CAP) o un Americano de una sola jornada.</p><div className={styles.typeGrid}>
    <button className={type==="CAP"?styles.selected:""} onClick={()=>setType("CAP")}><CalendarDays/><strong>CAP · CIRCUITO ARGENTINO DE PÁDEL</strong><span>Calendario · ranking · siembra protegida · cuadro · puntos por etapa</span>{type==="CAP"&&<Check/>}</button>
    <button className={type==="AMERICANO"?styles.selected:""} onClick={()=>setType("AMERICANO")}><Medal/><strong>AMERICANO · UNA SOLA JORNADA</strong><span>Parejas fijas · etapas · puntos acumulados · cruces</span>{type==="AMERICANO"&&<Check/>}</button>
   </div></div>
   <div className={styles.card}><div className="eyebrow">PASO 2</div><h2>Género</h2><div className={styles.pills}>{["MASCULINO","FEMENINO","MIXTO"].map(x=><button className={gender===x?styles.selectedPill:""} onClick={()=>setGender(x)} key={x}>{x}</button>)}</div></div>
   <div className={styles.card}><div className="eyebrow">PASO 3</div><h2>Categoría</h2><p>Todo torneo se crea dentro de una categoría concreta.</p><div className={styles.categories}>{categories.map(x=><button className={category===x?styles.selectedCat:""} onClick={()=>setCategory(x)} key={x}>{x.toUpperCase()}</button>)}</div></div>
   {type==="AMERICANO"&&<div className={styles.card}><div className="eyebrow">PASO 4 · AMERICANO</div><h2>Cantidad de parejas</h2><p>Elegí la cantidad total de parejas fijas: 4, 8 o 16.</p><div className={styles.pills}>{pairOptions.map(n=><button className={pairCount===n?styles.selectedPill:""} onClick={()=>setPairCount(n)} key={n}>{n} PAREJAS</button>)}</div></div>}
   <div className={styles.summary}><div><span>TIPO</span><strong>{type==="AMERICANO"?"Americano · una jornada":"CAP · Circuito Argentino de Pádel"}</strong></div><div><span>GÉNERO</span><strong>{gender}</strong></div><div><span>CATEGORÍA</span><strong>{category}</strong></div>{type==="AMERICANO"&&<div><span>PAREJAS</span><strong>{pairCount}</strong></div>}<button className={styles.primary} onClick={continueFlow}>Continuar <ChevronRight size={17}/></button></div>
   <div className={styles.next}><Users size={18}/><div><strong>Siguiente paso</strong><span>{type==="AMERICANO"?`Vinculación → ${pairCount} parejas → etapas → Live Score → tabla general → cruces`:`CAP → ranking → siembra protegida → cuadro → fechas → resultados → campeón`}</span></div></div>
  </section><footer>ARGENPADEL · Nuevo torneo · Configuración guiada</footer>
 </main>
}