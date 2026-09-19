"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Trophy, Users, BarChart3, CalendarDays, ChevronRight, Medal } from "lucide-react";
import styles from "./torneo.module.css";

type Pair={id:number;name:string;a:string;b:string;levelA:string;levelB:string;rating:number;pj:number;pg:number;pp:number;gf:number;gc:number};
const demo:Pair[]=[
{id:1,name:"Pérez / Gómez",a:"Juan Pérez",b:"Pedro Gómez",levelA:"5ta",levelB:"5ta",rating:1542,pj:5,pg:4,pp:1,gf:42,gc:31},
{id:2,name:"Díaz / López",a:"Carlos Díaz",b:"Martín López",levelA:"6ta",levelB:"7ma",rating:1518,pj:5,pg:4,pp:1,gf:40,gc:29},
{id:3,name:"Ruiz / Fernández",a:"Nicolás Ruiz",b:"Lucas Fernández",levelA:"5ta",levelB:"6ta",rating:1498,pj:5,pg:3,pp:2,gf:37,gc:34},
{id:4,name:"Silva / Torres",a:"Tomás Silva",b:"Santiago Torres",levelA:"7ma",levelB:"7ma",rating:1487,pj:5,pg:3,pp:2,gf:35,gc:32},
{id:5,name:"Sosa / Benítez",a:"Agustín Sosa",b:"Federico Benítez",levelA:"6ta",levelB:"6ta",rating:1479,pj:5,pg:2,pp:3,gf:32,gc:35},
{id:6,name:"Acosta / Peralta",a:"Matías Acosta",b:"Gonzalo Peralta",levelA:"7ma",levelB:"7ma",rating:1465,pj:5,pg:2,pp:3,gf:30,gc:36},
{id:7,name:"Molina / Ríos",a:"Franco Molina",b:"Ezequiel Ríos",levelA:"5ta",levelB:"7ma",rating:1458,pj:5,pg:1,pp:4,gf:28,gc:40},
{id:8,name:"Castro / Vidal",a:"Ramiro Castro",b:"Sebastián Vidal",levelA:"6ta",levelB:"6ta",rating:1441,pj:5,pg:1,pp:4,gf:25,gc:42}
];

export default function TorneoDemo(){
 const [tab,setTab]=useState<"resumen"|"parejas">("resumen");
 const [pairs,setPairs]=useState<Pair[]>(demo);
 useEffect(()=>{try{const f=JSON.parse(localStorage.getItem("argenpadel-piloto-fixture")||"{}");if(Array.isArray(f.pairs)&&f.pairs.length){setPairs(f.pairs.map((p:{id:number,name:string},i:number)=>({...demo[i%demo.length],id:p.id,name:p.name,a:p.name.split(" / ")[0],b:p.name.split(" / ")[1]||"Jugador 2"})))}}catch{}},[]);
 const leaders=useMemo(()=>[...pairs].sort((a,b)=>b.pg-a.pg||b.rating-a.rating),[pairs]);
 return <main className={styles.page}>
  <header><Link href="/torneos" className={styles.back}><ArrowLeft size={17}/> Torneos</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><Link href="/americano" className={styles.admin}>Administrar torneo <ChevronRight size={16}/></Link></header>
  <section className={styles.hero}><div><div className="eyebrow">AMERICANO · 6TA · EN JUEGO</div><h1>Open Club <em>Padel</em></h1><p>Una jornada de competencia con parejas fijas. Consultá resultados, clasificación, próximos partidos y la ficha completa de cada pareja.</p><div className={styles.meta}><span><CalendarDays size={14}/> Hoy · 16 parejas</span><span><Users size={14}/> 32 jugadores</span><span><span className={styles.liveDot}/> EN VIVO</span></div></div><div className={styles.champion}><Medal size={22}/><span>CAMPEÓN</span><b>Por definir</b></div></section>
  <nav className={styles.tabs}><button className={tab==="resumen"?styles.active:""} onClick={()=>setTab("resumen")}>Resumen del torneo</button><button className={tab==="parejas"?styles.active:""} onClick={()=>setTab("parejas")}>Parejas del torneo <span>{pairs.length}</span></button></nav>
  {tab==="resumen"?<section className={styles.content}>
    <div className={styles.cards}><article><span>FORMATO</span><strong>Americano</strong><small>Parejas fijas · 20/30 min</small></article><article><span>CLASIFICACIÓN</span><strong>{leaders[0]?.name||"—"}</strong><small>Mejor registro actual</small></article><article><span>PADELIQ</span><strong>{leaders[0]?.rating||"—"}</strong><small>Rating de la pareja líder</small></article></div>
    <div className={styles.grid}><section className={styles.panel}><div className={styles.panelHead}><div><span>ÚLTIMOS RESULTADOS</span><h2>Partidos</h2></div><Link href="/etapa-clasificacion">Ver todos <ChevronRight size={14}/></Link></div><div className={styles.results}><div><b>Pérez / Gómez</b><span>6 — 4</span><b>Díaz / López</b></div><div><b>Ruiz / Fernández</b><span>6 — 3</span><b>Silva / Torres</b></div><div><b>Sosa / Benítez</b><span>4 — 6</span><b>Acosta / Peralta</b></div></div></section>
    <section className={styles.panel}><div className={styles.panelHead}><div><span>CUADRO FINAL</span><h2>Camino al título</h2></div><Link href="/cuadro">Abrir cuadro <ChevronRight size={14}/></Link></div><div className={styles.brief}><BarChart3 size={24}/><div><strong>Clasificación → siembra → cruces</strong><p>Los mejores registros quedan protegidos en el cuadro final.</p></div></div></section></div>
  </section>:<section className={styles.pairsSection}>
    <div className={styles.pairsHead}><div><span>PAREJAS INSCRIPTAS</span><h2>Todos los jugadores del torneo</h2><p>Cada pareja muestra la categoría individual de sus integrantes y sus estadísticas acumuladas.</p></div><div className={styles.filter}>Orden: <b>posición</b></div></div>
    <div className={styles.pairGrid}>{pairs.map((p,i)=><Link href={`/buscar?pair=${p.id}`} className={styles.pairCard} key={p.id}><div className={styles.pairTop}><span>PAREJA {String(i+1).padStart(2,"0")}</span><strong>#{i+1}</strong></div><h3>{p.name}</h3><div className={styles.players}><div><b>{p.a}</b><span>{p.levelA}</span></div><div><b>{p.b}</b><span>{p.levelB}</span></div></div><div className={styles.stats}><span><b>{p.pj}</b>PJ</span><span><b>{p.pg}</b>PG</span><span><b>{p.pp}</b>PP</span><span><b>{p.gf}-{p.gc}</b>GAMES</span><span><b>{p.rating}</b>PADELIQ</span></div><div className={styles.cardLink}>Ver ficha de la pareja <ChevronRight size={15}/></div></Link>)}</div>
  </section>}
  <footer>ARGENPADEL · Torneo público · Resultados · Parejas · Estadísticas · PadelIQ</footer>
 </main>
}