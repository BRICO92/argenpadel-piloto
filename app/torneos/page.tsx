import Link from "next/link";
import { Trophy, CalendarDays, Shuffle, ChevronRight, Search, Flag, Layers3, CircleDot } from "lucide-react";
import styles from "./torneos.module.css";

export default function Torneos(){
 return <main className={styles.page}>
  <header><Link href="/" className={styles.back}>← Volver</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><Link href="/torneo-demo" className={styles.back}>Ver torneo demo →</Link></header>
  <section className={styles.hero}><div><div className="eyebrow">ARGENPADEL · TORNEOS</div><h1>Elegí el tipo de <em>competencia</em></h1><p>Desde una jornada Americano hasta torneos por categoría y nuevos formatos por suma de nivel.</p></div></section>
  <section className={styles.grid}>
   <Link href="/torneo-demo" className={styles.card}><Trophy size={30}/><span>TORNEO PÚBLICO · DEMO</span><h2>Open Club Padel</h2><p>Entrá al torneo para ver resultados, parejas, estadísticas y el reglamento específico: formato, sistema de puntos, desempates, clasificación y camino al campeón.</p><div><b>Ver torneo → reglamento → parejas → estadísticas</b><ChevronRight/></div></Link>
   <Link href="/americano" className={styles.card}><Shuffle size={30}/><span>UNA SOLA JORNADA</span><h2>Americano</h2><p>Parejas fijas, etapas, Live Score, clasificación por puntos y cruces finales.</p><div><b>Etapas → tabla → cruces</b><ChevronRight/></div></Link>
   <Link href="/nuevo-torneo" className={styles.card}><Layers3 size={30}/><span>NUEVO FORMATO</span><h2>SUMA 10 → SUMA 15</h2><p>La pareja se define por la suma de las categorías individuales. Ejemplo: 5ta + 5ta = SUMA 10; 6ta + 7ma = SUMA 13.</p><div><b>Elegir suma y validar parejas</b><ChevronRight/></div></Link>
   <Link href="/cap" className={styles.card}><Flag size={30}/><span>CIRCUITO ARGENTINO DE PÁDEL · CAP</span><h2>CAP</h2><p>Calendario, ranking, siembra, cuadros por parejas, puntos por fase, temporada y campeón.</p><div><b>Ranking → siembra → cuadro → puntos</b><ChevronRight/></div></Link>\n   <Link href="/canchas" className={styles.card}><CircleDot size={30}/><span>PREDIO · PLAN PRO</span><h2>CANCHA ABIERTA</h2><p>El público consulta qué canchas están disponibles, ve las reservas y entra directo al WhatsApp del predio para alquilar.</p><div><b>Disponibilidad → reserva → WhatsApp</b><ChevronRight/></div></Link>
  </section>
  <section className={styles.search}><Search size={18}/><span>Buscá por torneo, categoría, jugador, pareja o fecha.</span></section>
  <footer>ARGENPADEL · Torneos · Parejas · Estadísticas · CAP · SUMA 10–15</footer>
 </main>
}