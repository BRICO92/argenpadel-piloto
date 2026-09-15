"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, Clock3, Radio, ChevronRight, CheckCircle2 } from "lucide-react";
import styles from "./etapa.module.css";

type Duel = {
  id: number;
  stage: number;
  a: string;
  b: string;
  scoreA: number;
  scoreB: number;
  status: "FINALIZADO" | "EN VIVO" | "PRÓXIMO";
};

const demoNames = [
  "Juan Pérez / Pedro Gómez", "Carlos Díaz / Martín López", "Nicolás Ruiz / Lucas Fernández", "Tomás Silva / Santiago Torres",
  "Agustín Sosa / Federico Benítez", "Matías Acosta / Gonzalo Peralta", "Franco Molina / Ezequiel Ríos", "Ramiro Castro / Sebastián Vidal",
  "Pablo Medina / Facundo Navarro", "Leandro Suárez / Diego Acuña", "Mariano Ferreyra / Iván Cabrera", "Bruno Méndez / Alan Romero",
  "Gastón Vera / Emiliano Roldán", "Julián Ortiz / Nahuel Correa", "Maximiliano Paz / Rodrigo Arias", "Andrés Luna / Cristian Bravo"
];

function buildDuels(count: number): Duel[] {
  const out: Duel[] = [];
  let id = 1;
  const order = Array.from({ length: count }, (_, i) => i);

  for (let round = 1; round < count; round++) {
    for (let i = 0; i < count / 2; i++) {
      const a = order[i];
      const b = order[count - 1 - i];
      out.push({
        id: id++,
        stage: round,
        a: demoNames[a] || `Pareja ${a + 1}`,
        b: demoNames[b] || `Pareja ${b + 1}`,
        scoreA: 0,
        scoreB: 0,
        status: out.length === 0 ? "EN VIVO" : "PRÓXIMO"
      });
    }

    const fixed = order.slice(1);
    const last = fixed.pop();
    if (last !== undefined) {
      fixed.unshift(last);
      order.splice(0, order.length, order[0], ...fixed);
    }
  }

  return out;
}

export default function EtapaClasificacion() {
  const [duels, setDuels] = useState<Duel[]>(() => buildDuels(4));
  const [stage, setStage] = useState(1);
  const [live, setLive] = useState<number | null>(1);
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [duration, setDuration] = useState("20");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("argenpadel-piloto-fixture");
      const fixture = raw ? JSON.parse(raw) : {};
      const pairs = Array.isArray(fixture.pairs) ? fixture.pairs : [];
      const count = [4, 8, 16].includes(pairs.length) ? pairs.length : 4;
      setDuration(String(fixture.duration || "20"));
      const generated = buildDuels(count);
      const labels = pairs.map((_: unknown, i: number) => demoNames[i] || `Pareja ${i + 1}`);
      const mapped = generated.map((d, i) => ({
        ...d,
        a: labels.length ? labels[i % labels.length] : d.a,
        b: labels.length ? labels[(i + 1) % labels.length] : d.b,
        id: i + 1,
        status: i === 0 ? "EN VIVO" as const : "PRÓXIMO" as const
      }));
      setDuels(mapped);
    } catch {
      // Keep the safe demo fixture when local storage is unavailable or malformed.
    }
  }, []);

  const current = duels.find(d => d.id === live);
  const finished = duels.filter(d => d.status === "FINALIZADO").length;

  const rows = useMemo(() => {
    const map = new Map<string, { team: string; pj: number; gf: number; gc: number; w: number; pts: number }>();
    duels.forEach(d => {
      [d.a, d.b].forEach(team => {
        if (!map.has(team)) map.set(team, { team, pj: 0, gf: 0, gc: 0, w: 0, pts: 0 });
      });
      if (d.status === "FINALIZADO") {
        const x = map.get(d.a)!;
        const y = map.get(d.b)!;
        x.pj++; y.pj++;
        x.gf += d.scoreA; x.gc += d.scoreB;
        y.gf += d.scoreB; y.gc += d.scoreA;
        if (d.scoreA > d.scoreB) { x.w++; x.pts += 3; }
        else if (d.scoreB > d.scoreA) { y.w++; y.pts += 3; }
        else { x.pts++; y.pts++; }
      }
    });
    return [...map.values()].sort((x, y) => y.pts - x.pts || y.gf - y.gc);
  }, [duels]);

  const finish = () => {
    if (!current) return;
    setDuels(ds => ds.map(d => d.id === current.id ? { ...d, scoreA: a, scoreB: b, status: "FINALIZADO" } : d));
    const next = duels.find(d => d.status !== "FINALIZADO" && d.id !== current.id);
    setLive(next?.id ?? null);
    setA(0);
    setB(0);
  };

  return <main className={styles.page}>
    <header>
      <Link href="/americano" className={styles.back}><ArrowLeft size={18}/> Volver</Link>
      <div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div>
      <span className={styles.live}><Radio size={15}/> EN JUEGO</span>
    </header>
    <section className={styles.hero}>
      <div>
        <div className="eyebrow">AMERICANO · UNA JORNADA</div>
        <h1>Partidos <em>y Live Score</em></h1>
        <p>Cargá los games y finalizá cada partido. La clasificación se actualiza automáticamente.</p>
      </div>
      <div className={styles.timer}><Clock3/><b>{duration}:00</b><span>minutos por partido</span></div>
    </section>
    <div className={styles.stageNav}>
      {Array.from(new Set(duels.map(d => d.stage))).map(n => <button className={stage === n ? styles.active : ""} onClick={() => setStage(n)} key={n}>RONDA {n}<small>{duels.filter(d => d.stage === n && d.status === "FINALIZADO").length}/{duels.filter(d => d.stage === n).length} finalizados</small></button>)}
    </div>
    <section className={styles.grid}>
      <div className={styles.panel}>
        <div className="eyebrow">RONDA {stage}</div><h2>Partidos</h2>
        {duels.filter(d => d.stage === stage).map(d => <button key={d.id} className={`${styles.duel} ${live === d.id ? styles.liveDuel : ""}`} onClick={() => { if (d.status !== "FINALIZADO") { setLive(d.id); setA(d.scoreA); setB(d.scoreB); } }}><div><span>{d.status}</span><strong>{d.a}</strong><strong>{d.b}</strong></div><b>{d.status === "PRÓXIMO" ? "VS" : `${d.scoreA} — ${d.scoreB}`}</b><ChevronRight/></button>)}
        {current && <div className={styles.scorebox}><div className="eyebrow">LIVE SCORE</div><div className={styles.bigscore}><button onClick={() => setA(x => x + 1)}>{a}</button><span>—</span><button onClick={() => setB(x => x + 1)}>{b}</button></div><div className={styles.scoreActions}><button onClick={() => { setA(0); setB(0); }}>Reiniciar</button><button className={styles.primary} onClick={finish}><CheckCircle2 size={17}/> Finalizar partido</button></div><small>Cada toque suma un game.</small></div>}
      </div>
      <aside className={styles.panel}>
        <div className="eyebrow">TABLA EN TIEMPO REAL</div><h2>Clasificación</h2>
        <div className={styles.table}><div className={styles.th}><span>#</span><span>PAREJA</span><span>PJ</span><span>GF</span><span>GC</span><span>DIF</span><span>PTS</span></div>{rows.map((r, i) => <div className={styles.tr} key={r.team}><b>{i + 1}</b><strong>{r.team}</strong><span>{r.pj}</span><span>{r.gf}</span><span>{r.gc}</span><span>{r.gf - r.gc > 0 ? `+${r.gf - r.gc}` : r.gf - r.gc}</span><em>{r.pts}</em></div>)}</div>
        <div className={styles.summary}><span>PARTIDOS</span><b>{finished}/{duels.length}</b><span>PRÓXIMO</span><b>{duels.find(d => d.status === "PRÓXIMO")?.a || "—"}</b></div>
        <Link href="/cuadro" className={styles.link}>Ver cuadro <ChevronRight size={16}/></Link>
      </aside>
    </section>
    <footer>ARGENPADEL · {duration} min → Live Score → Resultados → Clasificación → Cuadro</footer>
  </main>;
}
