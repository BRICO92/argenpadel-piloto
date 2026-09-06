"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, ChevronRight, Check, CalendarDays, Users, Medal } from "lucide-react";
import styles from "./nuevo.module.css";

const categories=["8va","7ma","6ta","5ta","4ta","3ra","2da","1ra"];
export default function NuevoTorneo(){
 const [type,setType]=useState<"LONG"|"AMERICANO">("AMERICANO"); const [gender,setGender]=useState("MASCULINO"); const [category,setCategory]=useState("6ta");
 return <main className={styles.page}><header><Link href="/" className={styles.back}><ArrowLeft size={18}/> Volver</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><div/></header>
 <section className={styles.hero}><div><div className="eyebrow">ADMINISTRACIÓN · NUEVO TORNEO</div><h1>Crear <em>torneo</em></h1><p>Configurá la competición en tres decisiones simples. Después ARGENPADEL prepara categorías, jugadores, fixture y cuadro.</p></div><div className={styles.step}><span>01</span><b>CONFIGURACIÓN</b><small>3 pasos</small></div></section>
 <section className={styles.flow}><div className={styles.progress}><span className={styles.done}>1</span><i/><span className={gender&&type?styles.done:""}>2</span><i/><span className={category?styles.done:""}>3</span><i/><span>✓</span></div>
 <div className={styles.card}><div className="eyebrow">PASO 1</div><h2>Tipo de torneo</h2><p>Elegí si es una competición larga, estilo ATP, o un Americano concentrado en una sola jornada.</p><div className={styles.typeGrid}><button className={type==="LONG"?styles.selected:""} onClick={()=>setType("LONG")}><CalendarDays/><strong>LARGO · TIPO ATP</strong><span>Varias fechas · ranking por etapas · cuadro final</span>{type==="LONG"&&<Check/>}</button><button className={type==="AMERICANO"?styles.selected:""} onClick={()=>setType("AMERICANO")}><Medal/><strong>AMERICANO · UNA SOLA JORNADA</strong><span>Fases clasificatorias · puntos acumulados · cruces mano a mano</span>{type==="AMERICANO"&&<Check/>}</button></div></div>
 <div className={styles.card}><div className="eyebrow">PASO 2</div><h2>Género</h2><div className={styles.pills}>{["MASCULINO","FEMENINO","MIXTO"].map(x=><button className={gender===x?styles.selectedPill:""} onClick={()=>setGender(x)} key={x}>{x}</button>)}</div></div>
 <div className={styles.card}><div className="eyebrow">PASO 3</div><h2>Categoría</h2><p>La categoría se mantiene dentro de la escala competitiva de ARGENPADEL.</p><div className={styles.categories}>{categories.map(x=><button className={category===x?styles.selectedCat:""} onClick={()=>setCategory(x)} key={x}>{x.toUpperCase()}</button>)}</div></div>
 <div className={styles.summary}><div><span>TIPO</span><strong>{type==="AMERICANO"?"Americano · una jornada":"Largo · tipo ATP"}</strong></div><div><span>GÉNERO</span><strong>{gender}</strong></div><div><span>CATEGORÍA</span><strong>{category}</strong></div><button className={styles.primary} onClick={()=>window.location.href=type==="AMERICANO"?"/americano":"/cuadro"}>Continuar <ChevronRight size={17}/></button></div>
 <div className={styles.next}><Users size={18}/><div><strong>Siguiente paso</strong><span>Vinculación de jugadores → características opcionales → armado de parejas → fixture → Live Score.</span></div></div>
 </section><footer>ARGENPADEL · Nuevo torneo · Configuración guiada</footer></main>}
