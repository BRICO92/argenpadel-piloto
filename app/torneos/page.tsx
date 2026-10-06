"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Trophy, CalendarDays, Shuffle, ChevronRight, Search, Flag, Layers3, Users, Camera } from "lucide-react";
import styles from "./torneos.module.css";

const options = [
 {href:"/torneo-demo",icon:Trophy,eyebrow:"TORNEO PÚBLICO · DEMO",title:"Open Club Padel",description:"Entrá al torneo para ver resultados, parejas, estadísticas y el reglamento específico: formato, sistema de puntos, desempates, clasificación y camino al campeón.",action:"Ver torneo → reglamento → parejas → estadísticas",keywords:"demo open club padel torneo público resultados parejas estadísticas reglamento"},
 {href:"/americano",icon:Shuffle,eyebrow:"UNA SOLA JORNADA",title:"Americano",description:"Parejas fijas, etapas, Live Score, clasificación por puntos y cruces finales.",action:"Etapas → tabla → cruces",keywords:"americano una sola jornada parejas fixture clasificación puntos"},
 {href:"/torneos-guardados",icon:CalendarDays,eyebrow:"HISTORIAL · TORNEOS FINALIZADOS",title:"Historial de torneos",description:"Consultá las competencias finalizadas, sus resultados, campeones, estadísticas y evolución histórica.",action:"Ver historial",keywords:"historial torneos finalizados resultados campeones estadísticas evolución"},
 {href:"/nuevo-torneo",icon:Layers3,eyebrow:"NUEVO FORMATO",title:"SUMA 10 → SUMA 15",description:"La pareja se define por la suma de las categorías individuales. Ejemplo: 5ta + 5ta = SUMA 10; 6ta + 7ma = SUMA 13.",action:"Elegir suma y validar parejas",keywords:"suma 10 suma 15 categorías parejas"},
 {href:"/cap",icon:Flag,eyebrow:"CIRCUITO ARGENTINO DE PÁDEL · CAP",title:"CAP",description:"Calendario, ranking, siembra, cuadros por parejas, puntos por fase, temporada y campeón.",action:"Ranking → siembra → cuadro → puntos",keywords:"cap circuito argentino padel calendario ranking siembra cuadro temporada"},
 {href:"/canchas",icon:Shuffle,eyebrow:"MODALIDAD RECREATIVA",title:"CANCHA ABIERTA",description:"Te anotás individualmente, jugás con distintos compañeros y rivales y rotás de manera pareja. Sin ranking, sin campeón: jugar, aprender y divertirse.",action:"Rotaciones → todos juegan → comunidad",keywords:"cancha abierta recreativo rotaciones comunidad"},
 {href:"/partidos-abiertos",icon:Users,eyebrow:"JUGAR · COMPETITIVO",title:"PARTIDOS ABIERTOS",description:"Partidos con lugares disponibles para completar 4 jugadores, con nivel, horario y cancha visibles.",action:"Ver partidos → sumarte → jugar",keywords:"partidos abiertos competitivo jugadores nivel horario cancha"},
 {href:"/reservas",icon:CalendarDays,eyebrow:"PREDIO · PLAN PRO",title:"RESERVAS DE CANCHA",description:"Disponibilidad de turnos del predio, nombre de quien reservó y contacto directo por WhatsApp para alquilar.",action:"Disponibilidad → reservar → WhatsApp",keywords:"reservas cancha predio turnos whatsapp"},
 {href:"/galeria",icon:Camera,eyebrow:"FOTOS · CLUB",title:"GALERÍA",description:"Fotos de torneos, jugadores, predio, público y patrocinadores. Compartí o descargá tus momentos con marca ARGENPADEL.",action:"Ver galería → compartir → descargar",keywords:"galería fotos torneos jugadores predio público patrocinadores"}
];

export default function Torneos(){
 const [query,setQuery]=useState("");
 const normalized=query.trim().toLocaleLowerCase("es-AR");
 const filtered=useMemo(()=>normalized?options.filter(option=>[option.title,option.eyebrow,option.description,option.keywords].join(" ").toLocaleLowerCase("es-AR").includes(normalized)):options,[normalized]);

 return <main className={styles.page}>
  <header><Link href="/" className={styles.back}>← Volver</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><Link href="/torneo-demo" className={styles.back}>Ver torneo demo →</Link></header>
  <section className={styles.hero}><div><div className="eyebrow">ARGENPADEL · TORNEOS</div><h1>Elegí el tipo de <em>competencia</em></h1><p>Desde una jornada Americano hasta torneos por categoría y nuevos formatos por suma de nivel.</p></div></section>
  <label className={styles.search} htmlFor="tournament-search"><Search size={18}/><input id="tournament-search" aria-label="Buscar torneos y formatos" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Buscá por formato, categoría o sección..." /></label>
  <section className={styles.grid}>
   {filtered.map(option=>{const Icon=option.icon;return <Link href={option.href} className={styles.card} key={option.href}><Icon size={30}/><span>{option.eyebrow}</span><h2>{option.title}</h2><p>{option.description}</p><div><b>{option.action}</b><ChevronRight/></div></Link>})}
  </section>
  {!filtered.length&&<p className="muted" role="status">No encontramos una competencia que coincida con “{query}”.</p>}
  <footer>ARGENPADEL · Torneos · Parejas · Estadísticas · CAP · SUMA 10–15</footer>
 </main>
}