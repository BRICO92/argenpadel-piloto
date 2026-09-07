"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Trophy,
  Radio,
  Table2,
  GitBranch,
  Users,
  Swords,
  UserRound,
  Camera,
  ChevronRight,
  Share2,
  CalendarDays,
  MapPin,
} from "lucide-react";
import styles from "./torneo.module.css";

const pairs = [
  { id: 1, name: "Juan Pérez / Pedro Gómez", pos: 1, pts: 18, record: "4G · 1P", form: ["V", "V", "V", "P", "V"] },
  { id: 2, name: "Carlos Díaz / Martín López", pos: 2, pts: 16, record: "4G · 1P", form: ["V", "P", "V", "V", "V"] },
  { id: 3, name: "Nicolás Ruiz / Lucas Fernández", pos: 3, pts: 13, record: "3G · 2P", form: ["P", "V", "V", "P", "V"] },
  { id: 4, name: "Tomás Silva / Santiago Torres", pos: 4, pts: 11, record: "2G · 3P", form: ["V", "P", "P", "V", "P"] },
];

const matches = [
  { time: "20:30", court: "Cancha 2", a: "Juan Pérez / Pedro Gómez", b: "Nicolás Ruiz / Lucas Fernández", live: true },
  { time: "21:00", court: "Cancha 1", a: "Carlos Díaz / Martín López", b: "Tomás Silva / Santiago Torres", live: false },
];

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
    } catch {
      // Cancelar compartir no rompe la pantalla.
    }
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
          <p>Todo el torneo en una sola pantalla. Mirá qué viene, cómo vas, contra quién jugás y el estado de cada etapa sin ir saltando de sección en sección.</p>
          <div className={styles.meta}>
            <span><CalendarDays size={15} /> Sábado 14 de septiembre</span>
            <span><MapPin size={15} /> Club Central · Buenos Aires</span>
            <span className={styles.status}><Radio size={14} /> EN JUEGO</span>
          </div>
        </div>
        <div className={styles.nextMatch}>
          <span>PRÓXIMO PARTIDO</span>
          <b>20:30 · Cancha 2</b>
          <strong>Juan / Pedro</strong>
          <small>vs Nicolás / Lucas</small>
          <Link href="/etapa-clasificacion" className={styles.liveButton}>Abrir Live Score <ChevronRight size={16} /></Link>
        </div>
      </section>

      <nav className={styles.nav} aria-label="Navegación del torneo">
        {[
          ["resumen", "Resumen"],
          ["tabla", "Tabla"],
          ["partidos", "Partidos"],
          ["cuadro", "Cuadro"],
          ["parejas", "Parejas"],
          ["desafios", "Desafíos"],
          ["jugadores", "Jugadores"],
        ].map(([id, label]) => (
          <button type="button" key={id} className={active === id ? styles.navActive : ""} onClick={() => setActive(id)}>{label}</button>
        ))}
      </nav>

      {active === "resumen" && <section className={styles.content}>
        <div className={styles.gridTop}>
          <Link href="#tabla" onClick={() => setActive("tabla")} className={styles.tile}><Table2 /><div><strong>Tabla</strong><span>4 parejas · posiciones en tiempo real</span></div><ChevronRight /></Link>
          <Link href="#partidos" onClick={() => setActive("partidos")} className={styles.tile}><Radio /><div><strong>Partidos</strong><span>Próximos, en juego y terminados</span></div><ChevronRight /></Link>
          <Link href="/cuadro" className={styles.tile}><GitBranch /><div><strong>Cuadro</strong><span>Cruces finales y etapas</span></div><ChevronRight /></Link>
          <Link href="/historial-parejas" className={styles.tile}><Users /><div><strong>Parejas</strong><span>Ficha, PadelIQ y forma reciente</span></div><ChevronRight /></Link>
          <button type="button" className={styles.tile} onClick={() => setActive("desafios")}><Swords /><div><strong>Desafíos</strong><span>Rivalidades y enfrentamientos</span></div><ChevronRight /></button>
          <button type="button" className={styles.tile} onClick={() => setActive("jugadores")}><UserRound /><div><strong>Jugadores</strong><span>Perfiles y rendimiento</span></div><ChevronRight /></button>
        </div>

        <div className={styles.columns}>
          <section className={styles.panel}>
            <div className={styles.panelHead}><div><div className="eyebrow">CLASIFICACIÓN</div><h2>Cómo vas</h2></div><button type="button" onClick={() => setActive("tabla")}>Ver tabla completa →</button></div>
            {pairs.map(pair => <div className={styles.row} key={pair.id}><span className={styles.position}>{pair.pos}</span><div className={styles.pairName}><strong>{pair.name}</strong><small>{pair.record}</small></div><div className={styles.form}>{pair.form.map((v, i) => <i key={i} className={v === "V" ? styles.win : styles.loss}>{v}</i>)}</div><b>{pair.pts}</b></div>)}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHead}><div><div className="eyebrow">AGENDA</div><h2>Lo próximo</h2></div><button type="button" onClick={() => setActive("partidos")}>Ver partidos →</button></div>
            {matches.map((m, i) => <div className={styles.match} key={i}><div><strong>{m.time}</strong><span>{m.court}</span></div><p>{m.a}<br /><b>vs</b><br />{m.b}</p>{m.live ? <Link href="/etapa-clasificacion" className={styles.liveTag}>LIVE</Link> : <span className={styles.scheduled}>PRÓXIMO</span>}</div>)}
          </section>
        </div>
      </section>}

      {active === "tabla" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">TABLA GENERAL</div><h2>Posiciones del torneo</h2><p className={styles.lead}>La tabla es siempre el mismo lugar para entender quién va arriba, cuántos puntos tiene y qué necesita para avanzar.</p>{pairs.map(pair => <div className={styles.bigRow} key={pair.id}><strong>#{pair.pos}</strong><div><b>{pair.name}</b><span>{pair.record}</span></div><div className={styles.bigForm}>{pair.form.map((v, i) => <i key={i} className={v === "V" ? styles.win : styles.loss}>{v}</i>)}</div><em>{pair.pts} pts</em></div>)}</div></section>}

      {active === "partidos" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">PARTIDOS</div><h2>Agenda completa</h2>{matches.map((m, i) => <div className={styles.fullMatch} key={i}><div><b>{m.time}</b><span>{m.court}</span></div><div><strong>{m.a}</strong><small>vs</small><strong>{m.b}</strong></div>{m.live ? <Link href="/etapa-clasificacion" className={styles.primary}>Live Score</Link> : <button type="button" className={styles.secondary}>Ver detalle</button>}</div>)}</div></section>}

      {active === "cuadro" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">CUADRO</div><h2>Cruces finales</h2><p className={styles.lead}>La clasificación determina estos cruces. Así el recorrido del torneo queda conectado: <b>partido → tabla → cuadro → campeón</b>.</p><Link href="/cuadro" className={styles.primary}>Abrir cuadro completo <ChevronRight size={16} /></Link></div></section>}

      {active === "parejas" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">PAREJAS</div><h2>Fichas de las duplas</h2>{pairs.map(pair => <Link href={`/parejas/${pair.id}`} className={styles.bigRow} key={pair.id}><strong>#{pair.pos}</strong><div><b>{pair.name}</b><span>PadelIQ 1.248 · 4G · 1P</span></div><div className={styles.form}>{pair.form.map((v, i) => <i key={i} className={v === "V" ? styles.win : styles.loss}>{v}</i>)}</div><ChevronRight /></Link>)}</div></section>}

      {active === "desafios" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">DESAFÍOS</div><h2>Rivalidades del torneo</h2><div className={styles.challenge}><Swords /><div><strong>Juan / Pedro vs Carlos / Martín</strong><span>3 enfrentamientos · 2–1 · último partido: 6–4 / 7–5</span></div><b>2–1</b></div><div className={styles.challenge}><Swords /><div><strong>Nicolás / Lucas vs Tomás / Santiago</strong><span>2 enfrentamientos · 1–1 · último partido: 6–3 / 4–6 / 10–8</span></div><b>1–1</b></div></div></section>}

      {active === "jugadores" && <section className={styles.content}><div className={styles.panel}><div className="eyebrow">JUGADORES</div><h2>Quién juega</h2><div className={styles.playerGrid}>{["Juan Pérez", "Pedro Gómez", "Carlos Díaz", "Martín López", "Nicolás Ruiz", "Lucas Fernández", "Tomás Silva", "Santiago Torres"].map((name, i) => <Link href={`/jugadores/${i + 1}`} className={styles.player} key={name}><span>{name.split(" ").map(x => x[0]).join("")}</span><div><strong>{name}</strong><small>6ta · PadelIQ {1214 + i * 7}</small></div><ChevronRight /></Link>)}</div></div></section>}

      <section className={styles.footerLinks}><Link href="/torneos"><ArrowLeft size={15} /> Volver a torneos</Link><Link href="/galeria"><Camera size={15} /> Fotos y Tercer Tiempo</Link></section>
      <footer>ARGENPADEL · Un torneo, una navegación · partido → tabla → cuadro → parejas → desafíos → jugadores</footer>
    </main>
  );
}
