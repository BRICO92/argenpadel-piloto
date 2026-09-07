import Link from "next/link";
import { Trophy, CalendarDays, Shuffle, ChevronRight, Search, Flag } from "lucide-react";
import styles from "./torneos.module.css";

export default function Torneos(){
 return <main className={styles.page}>
  <header><Link href="/" className={styles.back}>← Volver</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><div/></header>
  <section className={styles.hero}><div><div className="eyebrow">ARGENPADEL · CIRCUITOS</div><h1>Elegí el tipo de <em>competencia</em></h1><p>Dos experiencias deportivas independientes: el Circuito Argentino de Pádel (CAP) para torneos de cuadro y el Americano para una sola jornada.</p></div></section>
  <section className={styles.grid}>
   <Link href="/cap" className={styles.card}><Flag size={30}/><span>CIRCUITO ARGENTINO DE PÁDEL · CAP</span><h2>CAP</h2><p>Calendario de fechas, categorías, ranking, siembra, cuadros por parejas, puntos por fase, evolución de temporada y campeón del torneo.</p><div><b>Ranking → siembra → cuadro → puntos</b><ChevronRight/></div></Link>
   <Link href="/americano" className={styles.card}><Shuffle size={30}/><span>UNA SOLA JORNADA</span><h2>Americano</h2><p>Parejas fijas, etapas, duelos, Live Score, clasificación por puntos y cruces finales.</p><div><b>Etapas → tabla → cruces</b><ChevronRight/></div></Link>
  </section>
  <section className={styles.search}><Search size={18}/><span>Buscá por torneo, categoría, jugador, pareja o fecha.</span></section>
  <footer>ARGENPADEL · CAP + Americano · ranking, rivalidades y experiencia competitiva</footer>
 </main>
}