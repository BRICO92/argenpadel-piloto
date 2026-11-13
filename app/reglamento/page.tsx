import Link from "next/link";
import { ArrowLeft, BookOpen, CalendarClock, CircleHelp, ShieldCheck, Trophy } from "lucide-react";
import styles from "./reglamento.module.css";

const faqs = [
  { q: "¿Cómo funciona el ranking de puntos del circuito CAP?", a: "El ranking suma todos los puntos obtenidos en torneos oficiales que sigan vigentes dentro de una ventana móvil de 52 semanas. No se limita a los mejores resultados." },
  { q: "¿Los puntos se reinician el 1 de enero?", a: "No. No existe un reinicio general por año calendario. Cada asignación de puntos tiene su propio plazo de vigencia." },
  { q: "¿Cuándo vencen los puntos?", a: "Cada asignación deja de computar al cumplirse 52 semanas desde la fecha oficial de finalización del torneo que la originó. El vencimiento es individual para cada resultado." },
  { q: "¿Se borra el torneo cuando vencen sus puntos?", a: "No. El vencimiento solo afecta el total del ranking vigente. El resultado, la participación, los campeones y el historial deportivo se conservan." },
  { q: "¿Qué puntos recibe cada jugador de una pareja?", a: "El ranking del circuito es individual. Cada integrante recibe los puntos que correspondan al resultado oficial de esa pareja, conforme a la tabla publicada para la categoría y la etapa alcanzada." },
  { q: "¿Dónde se informa cuántos puntos entrega un torneo?", a: "La organización debe publicar antes del comienzo el reglamento particular de la fecha, incluyendo categoría, formato, tabla de puntos y criterios de desempate. No se deben modificar retroactivamente los valores de una competencia ya iniciada." },
  { q: "¿El ranking ya se calcula automáticamente en el piloto?", a: "No todavía. La política está definida y documentada, pero la acreditación, el vencimiento automático y la consulta del detalle deben implementarse y validarse antes de presentarse como funciones operativas." },
  { q: "¿El ranking CAP es lo mismo que PadelIQ?", a: "No. El ranking CAP ordena jugadores por puntos de circuito vigentes. PadelIQ es una medición de rendimiento basada en resultados y es independiente del puntaje de circuito." }
];

export default function ReglamentoPage() {
  return <main className={styles.page}>
    <header className={styles.header}>
      <Link href="/" className={styles.back}><ArrowLeft size={16}/> Inicio</Link>
      <div className={styles.brand}><Trophy size={20}/> ARGEN<span>PADEL</span></div>
    </header>
    <section className={styles.hero}>
      <span className={styles.eyebrow}><BookOpen size={14}/> NORMATIVA PÚBLICA</span>
      <h1>Reglamento y criterios<br/><em>de competencia.</em></h1>
      <p>Reglas transparentes para jugadores, parejas, clubes y administradores. Las condiciones particulares de cada torneo complementan estas disposiciones generales.</p>
      <div className={styles.notice}><ShieldCheck size={19}/><span>La organización debe comunicar las reglas, el formato y la tabla de puntos antes de abrir la competencia. Los cambios no se aplican retroactivamente a una fecha en curso.</span></div>
    </section>
    <section className={styles.section}>
      <div className={styles.sectionHead}><CalendarClock size={22}/><div><span>RANKING DEL CIRCUITO CAP</span><h2>Vigencia móvil de 52 semanas</h2></div></div>
      <div className={styles.ruleGrid}>
        <article><b>01 · Acumulación</b><p>Se suman todos los puntos de torneos oficiales que estén dentro de su período de vigencia. No se aplica un límite de mejores resultados.</p></article>
        <article><b>02 · Vencimiento individual</b><p>Cada asignación vence 52 semanas después de la fecha oficial de finalización del torneo que la generó. Los puntos no se reinician todos juntos.</p></article>
        <article><b>03 · Sin reinicio anual</b><p>El 1 de enero no produce un reinicio general. El ranking se mueve continuamente a medida que entran nuevos resultados y vencen los anteriores.</p></article>
        <article><b>04 · Historial permanente</b><p>Cuando vencen, los puntos dejan de sumar al ranking vigente, pero el torneo, el resultado y los logros permanecen en el historial del jugador.</p></article>
        <article><b>05 · Ranking individual</b><p>Los puntos se acreditan a cada jugador de la pareja según la tabla de la categoría y la etapa alcanzada. Cambiar de compañero no borra los puntos ya obtenidos.</p></article>
        <article><b>06 · Transparencia</b><p>La ficha de cada jugador deberá permitir identificar el torneo de origen, los puntos acreditados y su fecha de vencimiento.</p></article>
      </div>
      <p className={styles.example}><strong>Ejemplo:</strong> si un torneo finaliza el 10 de marzo de 2027, los puntos que origine permanecen computables durante 52 semanas y vencen al cumplirse ese plazo. Los puntos de otros torneos tienen sus propias fechas.</p>
    </section>
    <section className={styles.section}>
      <div className={styles.sectionHead}><CircleHelp size={22}/><div><span>ORIENTACIÓN PARA TODOS</span><h2>Preguntas frecuentes y criterios de juego</h2></div></div>
      <div className={styles.faqs}>{faqs.map(item=><details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}</div>
    </section>
    <section className={styles.section}>
      <h2>Reglamento particular de cada torneo</h2>
      <p>Antes de cada fecha, el club organizador debe publicar como mínimo: modalidad, categoría, cuadro o formato de juego, sistema de puntuación, tabla de puntos CAP cuando corresponda, criterios de desempate, condiciones de inscripción y procedimiento para validar o corregir resultados.</p>
      <p>Si una condición particular no está publicada, la organización debe aclararla antes de iniciar la competencia. No se deben alterar puntos, criterios de clasificación ni reglas de desempate después de comenzada la fecha, salvo una corrección necesaria para subsanar un error material, dejando constancia del motivo.</p>
    </section>
    <footer className={styles.footer}>ARGENPADEL · Reglamento público · Consultá también el <Link href="/manual-admin">manual para administradores</Link>.</footer>
  </main>;
}
