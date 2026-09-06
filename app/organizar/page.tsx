"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, Users, CalendarDays, Layers, Sparkles, ChevronRight } from "lucide-react";

const categories=["8va","7ma","6ta","5ta","4ta","3ra","2da","1ra"];
const formats=[{id:"ATP",name:"Torneo tradicional",desc:"Cuadro de eliminación estilo ATP",icon:Trophy},{id:"AMERICANO",name:"Americano · 1 jornada",desc:"Fase clasificatoria + cuadro final",icon:Sparkles}];
export default function Organizar(){
 const [format,setFormat]=useState("AMERICANO"),[gender,setGender]=useState("HOMBRES"),[cats,setCats]=useState<string[]>(["6ta"]),[participants,setParticipants]=useState(16);
 const bracket=useMemo(()=>{const n=Math.max(2,Math.pow(2,Math.ceil(Math.log2(Math.max(2,participants)))));return n>=32?"32avos":n===32?"32avos":n===16?"16avos":n===8?"8vos":n===4?"4tos":"2 jugadores"},[participants]);
 const toggle=(c:string)=>setCats(x=>x.includes(c)?x.filter(y=>y!==c):[...x,c]);
 return <main><header><Link href="/" className="backLink"><ArrowLeft size={18}/> Volver</Link><div className="brand"><Trophy size={24}/> ARGEN<span>PADEL</span></div><div/></header>
 <section className="subHero"><div><div className="eyebrow">ORGANIZADOR</div><h1>Crear <em>torneo</em></h1><p>Configurá formato, modalidad, categorías y cantidad de participantes.</p></div></section>
 <section className="panel organizer"><div className="eyebrow">1 · FORMATO</div><h2>¿Qué torneo querés organizar?</h2><div className="formatGrid">{formats.map(f=>{const Icon=f.icon;return <button key={f.id} className={`formatCard ${format===f.id?"selected":""}`} onClick={()=>setFormat(f.id)}><Icon/><strong>{f.name}</strong><span>{f.desc}</span></button>})}</div>
 <div className="configBlock"><div className="eyebrow">2 · MODALIDAD</div><h2>¿Quiénes participan?</h2><div className="segmented">{[["HOMBRES","Caballeros"],["MUJERES","Damas"],["MIXTO","Mixto"]].map(([id,label])=><button key={id} className={gender===id?"selected":""} onClick={()=>setGender(id)}><Users size={17}/>{label}</button>)}</div></div>
 <div className="configBlock"><div className="eyebrow">3 · CATEGORÍAS</div><h2>Seleccioná una o varias</h2><p className="muted">La escala comienza en <strong>8va</strong> como categoría más baja y llega hasta 1ra.</p><div className="categoryGrid">{categories.map(c=><button key={c} className={cats.includes(c)?"selected":""} onClick={()=>toggle(c)}>{c}</button>)}</div></div>
 <div className="configBlock"><div className="eyebrow">4 · PARTICIPANTES</div><h2>¿Cuántos jugadores?</h2><div className="participantBox"><input type="range" min="4" max="128" step="4" value={participants} onChange={e=>setParticipants(Number(e.target.value))}/><strong>{participants}</strong><span>jugadores</span></div></div>
 <div className="setupSummary"><div><Layers size={20}/><div><strong>{format==="AMERICANO"?"Americano · una sola jornada":"Torneo tradicional · formato ATP"}</strong><span>{gender} · {cats.join(", ")||"sin categoría"} · {participants} participantes</span></div></div>{format==="AMERICANO"&&<div className="flow"><b>Clasificatoria</b><ChevronRight/><b>Tabla de puntos</b><ChevronRight/><b>{bracket}</b><ChevronRight/><b>Final</b></div>}{format==="ATP"&&<div className="flow"><b>{bracket}</b><ChevronRight/><b>Semifinales</b><ChevronRight/><b>Final</b></div>}</div>
 <button className="primary organizerButton"><CalendarDays size={18}/> Crear configuración del torneo</button></section>
 <section className="panel"><div className="eyebrow">REGLA DEL CUADRO</div><h2>El tamaño se adapta automáticamente</h2><p className="muted">ARGENPADEL calculará el cuadro según los clasificados. Con 16 participantes empieza en 16avos; con 8 en 8vos; con 4 en 4tos. Si la cantidad no es potencia de 2, se generan pases directos para completar el cuadro.</p></section>
 <footer>ARGENPADEL · Organizador de torneos</footer></main>}
