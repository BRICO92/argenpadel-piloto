import Link from "next/link";
import { useMemo, useState } from "react";
import { Trophy, CalendarDays, Shuffle, ChevronRight, Search, Flag, Layers3, CircleDot, Users, Camera } from "lucide-react";
import styles from "./torneos.module.css";

export default function Torneos(){
 const [query,setQuery]=useState("");
 const normalized=query.trim().toLocaleLowerCase("es-AR");
 const cards=[
  {href:"/torneo-demo",title:"Open Club Padel",keywords:"demo open club padel torneo público resultados parejas estadísticas reglamento"},
  {href:"/americano",title:"Americano",keywords:"americano una sola jornada parejas fixture clasificación puntos"},
  {href:"/torneos-guardados",title:"Historial de torneos",keywords:"historial torneos finalizados resultados campeones estadísticas evolución"},
  {href:"/nuevo-torneo",title:"SUMA 10 → SUMA 15",keywords:"suma 10 suma 15 categorías parejas"},
  {href:"/cap",title:"CAP",keywords:"cap circuito argentino padel calendario ranking siembra cuadro temporada"},
  {href:"/canchas",title:"CANCHA ABIERTA",keywords:"cancha abierta recreativo rotaciones comunidad"},
  {href:"/partidos-abiertos",title:"PARTIDOS ABIERTOS",keywords:"partidos abiertos competitivo jugadores nivel horario cancha"},
  {href:"/reservas",title:"RESERVAS DE CANCHA",keywords:"reservas cancha predio turnos whatsapp"},
  {href:"/galeria",title:"GALERÍA",keywords:"galería fotos torneos jugadores predio público patrocinadores"}
 ];
 const filtered=useMemo(()=>normalized?cards.filter(card=>`${card.title} ${card.keywords}`.toLocaleLowerCase("es-AR").includes(normalized)):cards,[normalized]);
 const visible=href=>filtered.some(card=>card.href===href);
 return <main className={styles.page}>
  <header><Link href="/" className={styles.back}>← Volver</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><Link href="/torneo-demo" className={styles.back}>Ver torneo demo →</Link></header>
  <section className={styles.hero}><div><div className="eyebrow">ARGENPADEL · TORNEOS</div><h1>Elegí el tipo de <em>competencia</em></h1><p>Desde una jornada Americano hasta torneos por categoría y nuevos formatos por suma de nivel.</p></div></section>
  <label className={styles.search} htmlFor="tournament-search"><Search size={18}/><input id="tournament-search" aria-label="Buscar torneos y formatos" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Buscá por formato, categoría o sección..." /></label>
  <section className={styles.grid}>
   {visible("/torneo-demo")&&<Link href="/torneo-demo" className={styles.card}><Trophy size={30}/><span>TORNEO PÚBLICO · DEMO</span><h2>Open Club Padel</h2><p>Entrá al torneo para ver resultados, parejas, estadísticas y el reglamento específico: formato, sistema de puntos, desempates, clasificación y camino al campeón.</p><div><b>Ver torneo → reglamento → parejas → estadísticas</b><ChevronRight/></div></Link>
   {visible("/americano")&&<Link href="/americano" className={styles.card}><Shuffle size={30}/><span>UNA SOLA JORNADA</span><h2>Americano</h2><p>Parejas fijas, etapas, Live Score, clasificación por puntos y cruces finales.</p><div><b>Etapas → tabla → cruces</b><ChevronRight/></div></Link>
   {visible("/torneos-guardados")&&<Link href="/torneos-guardados" className={styles.card}><CalendarDays size={30}/><span>HISTORIAL · TORNEOS FINALIZADOS</span><h2>Historial de torneos</h2><p>Consultá las competencias finalizadas, sus resultados, campeones, estadísticas y evolución histórica.</p><div><b>Ver historial</b><ChevronRight/></div></Link>
   {visible("/nuevo-torneo")&&<Link href="/nuevo-torneo" className={styles.card}><Layers3 size={30}/><span>NUEVO FORMATO</span><h2>SUMA 10 → SUMA 15</h2><p>La pareja se define por la suma de las categorías individuales. Ejemplo: 5ta + 5ta = SUMA 10; 6ta + 7ma = SUMA 13.</p><div><b>Elegir suma y validar parejas</b><ChevronRight/></div></Link>
   {visible("/cap")&&<Link href="/cap" className={styles.card}><Flag size={30}/><span>CIRCUITO ARGENTINO DE PÁDEL · CAP</span><h2>CAP</h2><p>Calendario, ranking, siembra, cuadros por parejas, puntos por fase, temporada y campeón.</p><div><b>Ranking → siembra → cuadro → puntos</b><ChevronRight/></div></Link>
   {visible("/canchas")&&<Link href="/canchas" className={styles.card}><Shuffle size={30}/><span>MODALIDAD RECREATIVA</span><h2>CANCHA ABIERTA</h2><p>Te anotás individualmente, jugás con distintos compañeros y rivales y rotás de manera pareja. Sin ranking, sin campeón: jugar, aprender y divertirse.</p><div><b>Rotaciones → todos juegan → comunidad</b><ChevronRight/></div></Link>
   {visible("/partidos-abiertos")&&<Link href="/partidos-abiertos" className={styles.card}><Users size={30}/><span>JUGAR · COMPETITIVO</span><h2>PARTIDOS ABIERTOS</h2><p>Partidos con lugares disponibles para completar 4 jugadores, con nivel, horario y cancha visibles.</p><div><b>Ver partidos → sumarte → jugar</b><ChevronRight/></div></Link>
   {visible("/reservas")&&<Link href="/reservas" className={styles.card}><CalendarDays size={30}/><span>PREDIO · PLAN PRO</span><h2>RESERVAS DE CANCHA</h2><p>Disponibilidad de turnos del predio, nombre de quien reservó y contacto directo por WhatsApp para alquilar.</p><div><b>Disponibilidad → reservar → WhatsApp</b><ChevronRight/></div></Link>
   {visible("/galeria")&&<Link href="/galeria" className={styles.card}><Camera size={30}/><span>FOTOS · CLUB</span><h2>GALERÍA</h2><p>Fotos de torneos, jugadores, predio, público y patrocinadores. Compartí o descargá tus momentos con marca ARGENPADEL.</p><div><b>Ver galería → compartir → descargar</b><ChevronRight/></div></Link>}
  
  </section>
  <section className={styles.search}><Search size={18}/><span>Buscá por torneo, categoría, jugador, pareja o fecha.</span></section>
  {!filtered.length&&<p className="muted" role="status">No encontramos una competencia que coincida con “{query}”.</p>}
  <footer>ARGENPADEL · Torneos · Parejas · Estadísticas · CAP · SUMA 10–15</footer>
 </main>
}