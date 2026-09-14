"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft, Trophy, Radio, Table2, GitBranch, Users, Swords, UserRound,
  Camera, ChevronRight, Share2, CalendarDays, MapPin, HelpCircle, Clock3
} from "lucide-react";
import styles from "./torneo.module.css";

const pairs = [
  { id: 1, name: "Juan Pérez / Pedro Gómez", pos: 1, pts: 18, record: "4 ganados · 1 perdido", form: ["V", "V", "V", "P", "V"] },
  { id: 2, name: "Carlos Díaz / Martín López", pos: 2, pts: 16, record: "4 ganados · 1 perdido", form: ["V", "P", "V", "V", "V"] },
  { id: 3, name: "Nicolás Ruiz / Lucas Fernández", pos: 3, pts: 13, record: "3 ganados · 2 perdidos", form: ["P", "V", "V", "P", "V"] },
  { id: 4, name: "Tomás Silva / Santiago Torres", pos: 4, pts: 11, record: "2 ganados · 3 perdidos", form: ["V", "P", "P", "V", "P"] },
];

const matches = [
  { time: "20:30", court: "Cancha 2", a: "Juan Pérez / Pedro Gómez", b: "Nicolás Ruiz / Lucas Fernández", live: true },
  { time: "21:00", court: "Cancha 1", a: "Carlos Díaz / Martín López", b: "Tomás Silva / Santiago Torres", live: false },
];

const menu = [
  ["resumen", "Resumen", "Todo de un vistazo"],
  ["tabla", "Tabla", "Quién va ganando"],
  ["partidos", "Partidos", "Qué se juega ahora"],
  ["cuadro", "Cuadro", "Quién sigue y contra quién"],
  ["parejas", "Parejas", "Ficha de cada dupla"],
  ["desafios", "Desafíos", "Rivalidades y antecedentes"],
  ["jugadores", "Jugadores", "Ficha de cada persona"],
] as const;

export default function TorneoCentral() {
  const [active, setActive] = useState("resumen");

  const shareTournament = async () => {
    const url = window.location.href;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: "Americano 6ta · ARGENPADEL", text: "Mirá el torneo en ARGENPADEL", url });
      } else if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(url);
        window.alert("Enlace del torneo copiado.");
      }
    } catch {}
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/torneos" className={styles.back}><ArrowLeft size={17} /> Torneos</Link>
        <div className={styles.brand}><Trophy size={22} /> ARGEN<span>PADEL</span></div>
        <button type="button" className={styles.shareButton} onClick={shareTournament}><Share2 size={16} /> Compartir</button>
      </header>

      <section className={styles.hero}>
        <div>
          <div className="eyebrow">TORNEO · AMERICANO</div>
          <h1>Americano 6ta <em>· Club Central</em></h1>
          <p>Acá está todo lo que necesitás para seguir el torneo. No hace falta conocer de pádel para entender qué está pasando.</p>
          <div className={styles.meta}>
            <span><CalendarDays size={15} /> Sábado 14 de septiembre</span>
            <span><MapPin size={15} /> Club Central · Buenos Aires</span>
            <span className={styles.status}><Radio size={14} /> EN JUEGO</span>
          </div>
        </div>
        <div className={styles.nextMatch}>
          <span>AHORA / PRÓXIMO</span>
          <b>20:30 · Cancha 2 · 20 min</b>
          <strong>Juan / Pedro</strong>
          <small>vs Nicolás / Lucas</small>
          <Link href="/etapa-clasificacion" className={styles.liveButton}>Ver partido en vivo <ChevronRight size={16} /></Link>
        </div>
      </section>

      <section className={styles.explainer} aria-label="Cómo funciona el torneo">
        <div><strong>¿Cómo funciona?</strong><span>Cada partido suma resultados a la tabla. La tabla define quién avanza al cuadro final.</span></div>
        <div><strong>¿Qué tengo que mirar?</strong><span>Primero el partido. Después la tabla. Al final, el cuadro y el campeón.</span></div>
        <div><strong>¿No conocés algún término?</strong><span>Entrá a la sección y ARGENPADEL te muestra una explicación simple.</span></div>
      </section>

      <nav className={styles.nav} aria-label="Navegación del torneo">
        {menu.map(([id, label, help]) => (
          <button type="button" key={id} className={active === id ? styles.navActive : ""} onClick={() => setActive(id)}>
            <strong>{label}</strong><small>{help}</small>
          </button>
        ))}
      </nav>

      {active === "resumen" && <section className={styles.content}>
        <div className={styles.sectionTitle}><div><div className="eyebrow">EMPEZÁ ACÁ</div><h2>Tu torneo en una mirada</h2></div><span><HelpCircle size={16}/> Sin términos complicados</span></div>
        <div className={styles.gridTop}>
          <button type="button" onClick={() => setActive("partidos")} className={styles.tile}><Radio /><div><strong>1. Partidos</strong><span>Mirá qué partido está por empezar o se está jugando.</span></div><ChevronRight /></button>
          <button type="button" onClick={() => setActive("tabla")} className={styles.tile}><Table2 /><div><strong>2. Tabla</strong><span>Te dice quién va primero y quién necesita mejorar.</span></div><ChevronRight /></button>
          <button type="button" onClick={() => setActive("cuadro")} className={styles.tile}><GitBranch /><div><strong>3. Cuadro</strong><span>Muestra los cruces que vienen después.</span></div><ChevronRight /></button>
          <button type="button" onClick={() => setActive("parejas")} className={styles.tile}><Users /><div><strong>4. Parejas</strong><span>Conocé cada dupla y su rendimiento.</span></div><ChevronRight /></button>
          <button type="button" onClick={() => setActive("desafios")} className={styles.tile}><Swords /><div><strong>5. Desafíos</strong><span>Historial entre rivales que ya se enfrentaron.</span></div><ChevronRight /></button>
          <button type="button" onClick={() => setActive("jugadores")} className={styles.tile}><UserRound /><div><strong>6. Jugadores</strong><span>Ficha personal, estadísticas y redes.</span></div><ChevronRight /></button>
        </div>
        <div className={styles.columns}>
          <section className={styles.panel}>
            <div className={styles.panelHead}><div><div className="eyebrow">TABLA</div><h2>Quién va ganando</h2></div><button type="button" onClick={() => setActive("tabla")}>Ver tabla →</button></div>
            {pairs.map(pair => <div className={styles.row} key={pair.id}><span className={styles.position}>{pair.pos}</span><div className={styles.pairName}><strong>{pair.name}</strong><small>{pair.record}</small></div><div className={styles.form}>{pair.form.map((v, i) => <i key={i} className={v === "V" ? styles.win : styles.loss} title={v === "V" ? "Ganado" : "Perdido"}>{v === "V" ? "✓" : "–"}</i>)}</div><b>{pair.pts} pts</b></div>)}
          </section>
          <section className={styles.panel}>
            <div className={styles.panelHead}><div><div className="eyebrow">AHORA</div><h2>Qué se juega</h2></div><button type="button" onClick={() => setActive("partidos")}>Ver partidos →</button></div>
            {matches.map((m, i) => <div className={styles.match} key={i}><div><strong>{m.time}</strong><span>{m.court} · 20 min</span></div><p>{m.a}<br/><b>vs</b><br/>{m.b}</p>{m.live ? <Link href="/etapa-clasificacion" className={styles.liveTag}>EN VIVO</Link> : <span className={styles.scheduled}>SIGUIENTE</span>}</div>)}
          </section>
        </div>
      </section>}

      {active === "tabla" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">PASO 2</div><h2>Tabla · quién va ganando</h2><p className={styles.lead}>La tabla ordena las parejas según los resultados de los partidos.</p>{pairs.map(pair => <div className={styles.bigRow} key={pair.id}><strong>#{pair.pos}</strong><div><b>{pair.name}</b><span>{pair.record}</span></div><div className={styles.bigForm}>{pair.form.map((v, i) => <i key={i} className={v === "V" ? styles.win : styles.loss}>{v === "V" ? "✓" : "–"}</i>)}</div><em>{pair.pts} puntos</em></div>)}</div></section>}

      {active === "partidos" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">PASO 1</div><h2>Partidos · qué se juega ahora</h2><p className={styles.lead}>Cada partido dura 20 o 30 minutos, según la configuración del torneo.</p>{matches.map((m, i) => <div className={styles.fullMatch} key={i}><div><b>{m.time}</b><span>{m.court} · 20 min</span></div><div><strong>{m.a}</strong><small>vs</small><strong>{m.b}</strong></div>{m.live ? <Link href="/etapa-clasificacion" className={styles.primary}>Ver en vivo</Link> : <button type="button" className={styles.secondary}>Ver detalle</button>}</div>)}</div></section>}

      {active === "cuadro" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">PASO 3</div><h2>Cuadro · quién sigue</h2><p className={styles.lead}>Cuando termina la clasificación, el cuadro muestra los próximos cruces hasta llegar al campeón.</p><Link href="/cuadro" className={styles.primary}>Abrir cuadro completo <ChevronRight size={16}/></Link></div></section>}

      {active === "parejas" && <section className={styles.content}><div className="eyebrow">PAREJAS</div><h2>Fichas de las duplas</h2><p className={styles.lead}>Una pareja son dos jugadores que compiten juntos durante este torneo.</p><div className={styles.panel}>{pairs.map(pair => <Link href={`/parejas/${pair.id}`} className={styles.bigRow} key={pair.id}><strong>#{pair.pos}</strong><div><b>{pair.name}</b><span>PadelIQ · rendimiento · historial</span></div><div className={styles.form}>{pair.form.map((v, i) => <i key={i} className={v === "V" ? styles.win : styles.loss}>{v === "V" ? "✓" : "–"}</i>)}</div><ChevronRight /></Link>)}</div></section>}

      {active === "desafios" && <section className={styles.content}><div className="eyebrow">DESAFÍOS</div><h2>Desafíos · historial entre rivales</h2><p className={styles.lead}>Acá podés ver qué pasó las veces anteriores cuando dos parejas se enfrentaron.</p><div className={styles.panel}><div className={styles.challenge}><Swords /><div><strong>Juan / Pedro vs Carlos / Martín</strong><span>3 enfrentamientos · 2 ganados a 1 · último resultado: 6–4 / 7–5</span></div><b>2–1</b></div><div className={styles.challenge}><Swords /><div><strong>Nicolás / Lucas vs Tomás / Santiago</strong><span>2 enfrentamientos · 1–1 · último resultado: 6–3 / 4–6 / 10–8</span></div><b>1–1</b></div></div></section>}

      {active === "jugadores" && <section className={styles.content}><div className="eyebrow">JUGADORES</div><h2>Jugadores · quién participa</h2><p className={styles.lead}>Cada persona tiene una ficha propia, independiente de la pareja con la que esté jugando hoy.</p><div className={styles.playerGrid}>{["Juan Pérez", "Pedro Gómez", "Carlos Díaz", "Martín López", "Nicolás Ruiz", "Lucas Fernández", "Tomás Silva", "Santiago Torres"].map((name, i) => <Link href={`/jugadores/${i + 1}`} className={styles.player} key={name}><span>{name.split(" ").map(x => x[0]).join("")}</span><div><strong>{name}</strong><small>6ta · PadelIQ {1214 + i * 7}</small></div><ChevronRight /></Link>)}</div></section>}

      <section className={styles.footerLinks}><Link href="/torneos"><ArrowLeft size={15}/> Volver a torneos</Link><Link href="/galeria"><Camera size={15}/> Fotos y Tercer Tiempo</Link><span><Clock3 size={15}/> Americano: 20 o 30 min por partido</span></section>
      <footer>ARGENPADEL · primero partido → después tabla → después cuadro → campeón</footer>
    </main>
  );
}
