"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, GitBranch, ListOrdered, ChevronRight, Medal, Swords, CheckCircle2 } from "lucide-react";
import styles from "./cuadro.module.css";

type Player={id:number,name:string,level:string,rating:number,wins:number,points:number};
type Stage={name:string,duels:number,finished:number};
type Duel={stage:string,a:string,b:string,winner:string,loser:string,score:string,points:number};
const fallback:Player[]=[
{id:1,name:"Juan Pérez",level:"6ta",rating:1542,wins:6,points:96},{id:2,name:"Pedro Gómez",level:"6ta",rating:1518,wins:5,points:88},{id:3,name:"Carlos Díaz",level:"6ta",rating:1498,wins:5,points:83},{id:4,name:"Martín López",level:"6ta",rating:1487,wins:4,points:76},{id:5,name:"Nicolás Ruiz",level:"6ta",rating:1479,wins:4,points:70},{id:6,name:"Lucas Fernández",level:"6ta",rating:1465,wins:3,points:63},{id:7,name:"Tomás Silva",level:"6ta",rating:1458,wins:2,points:54},{id:8,name:"Santiago Torres",level:"6ta",rating:1441,wins:1,points:46}];
const stages:Stage[]=[{name:"Etapa 1",duels:4,finished:4},{name:"Etapa 2",duels:4,finished:4},{name:"Etapa 3",duels:4,finished:2}];
const duels:Duel[]=[
{stage:"ETAPA 1",a:"Juan Pérez / Pedro Gómez",b:"Carlos Díaz / Martín López",winner:"Juan Pérez / Pedro Gómez",loser:"Carlos Díaz / Martín López",score:"5–3",points:5},
{stage:"ETAPA 1",a:"Nicolás Ruiz / Lucas Fernández",b:"Tomás Silva / Santiago Torres",winner:"Nicolás Ruiz / Lucas Fernández",loser:"Tomás Silva / Santiago Torres",score:"4–2",points:4},
{stage:"ETAPA 1",a:"Juan Pérez / Pedro Gómez",b:"Nicolás Ruiz / Lucas Fernández",winner:"Juan Pérez / Pedro Gómez",loser:"Nicolás Ruiz / Lucas Fernández",score:"6–3",points:6},
{stage:"ETAPA 1",a:"Carlos Díaz / Martín López",b:"Tomás Silva / Santiago Torres",winner:"Tomás Silva / Santiago Torres",loser:"Carlos Díaz / Martín López",score:"3–5",points:5},
{stage:"ETAPA 2",a:"Juan Pérez / Pedro Gómez",b:"Tomás Silva / Santiago Torres",winner:"Juan Pérez / Pedro Gómez",loser:"Tomás Silva / Santiago Torres",score:"6–2",points:6},
{stage:"ETAPA 2",a:"Carlos Díaz / Martín López",b:"Nicolás Ruiz / Lucas Fernández",winner:"Carlos Díaz / Martín López",loser:"Nicolás Ruiz / Lucas Fernández",score:"5–4",points:5},
{stage:"ETAPA 2",a:"Juan Pérez / Pedro Gómez",b:"Carlos Díaz / Martín López",winner:"Juan Pérez / Pedro Gómez",loser:"Carlos Díaz / Martín López",score:"5–4",points:5},
{stage:"ETAPA 2",a:"Nicolás Ruiz / Lucas Fernández",b:"Tomás Silva / Santiago Torres",winner:"Nicolás Ruiz / Lucas Fernández",loser:"Tomás Silva / Santiago Torres",score:"4–3",points:4},
{stage:"ETAPA 3",a:"Juan Pérez / Pedro Gómez",b:"Carlos Díaz / Martín López",winner:"Juan Pérez / Pedro Gómez",loser:"Carlos Díaz / Martín López",score:"5–3",points:5},
{stage:"ETAPA 3",a:"Nicolás Ruiz / Lucas Fernández",b:"Tomás Silva / Santiago Torres",winner:"Nicolás Ruiz / Lucas Fernández",loser:"Tomás Silva / Santiago Torres",score:"6–2",points:6},
{stage:"ETAPA 3",a:"Carlos Díaz / Martín López",b:"Nicolás Ruiz / Lucas Fernández",winner:"—",loser:"—",score:"PRÓXIMO",points:0},
{stage:"ETAPA 3",a:"Tomás Silva / Santiago Torres",b:"Juan Pérez / Pedro Gómez",winner:"—",loser:"—",score:"PRÓXIMO",points:0}
];
const STORAGE="argenpadel-piloto-v4";
function bracketLabel(n:number){if(n>=32)return "16avos";if(n>=16)return "8vos";if(n>=8)return "4tos";if(n>=4)return "Semifinal";return "Final"}
export default function Cuadro(){
 const [tab,setTab]=useState<"clasificacion"|"cruces">("clasificacion");
 const [selectedStage,setSelectedStage]=useState(1);
 const players=useMemo(()=>{try{const d=JSON.parse(localStorage.getItem(STORAGE)||"{}");return Array.isArray(d.players)&&d.players.length?d.players:fallback}catch{return fallback}},[]);
 const ranking=useMemo(()=>[...players].sort((a,b)=>b.points-a.points||b.wins-a.wins||b.rating-a.rating),[players]);
 const count=ranking.length; const bracketSize=count>=32?32:count>=16?16:count>=8?8:count>=4?4:2; const rounds=Math.max(1,Math.log2(bracketSize));
 const seedings=useMemo(()=>Array.from({length:bracketSize/2},(_,i)=>[ranking[i],ranking[bracketSize-1-i]]),[ranking,bracketSize]);
 const totalDuels=stages.reduce((s,x)=>s+x.duels,0), finishedDuels=stages.reduce((s,x)=>s+x.finished,0);
 const stageDuels=duels.filter(d=>d.stage===`ETAPA ${selectedStage}`);
 return <main className={styles.page}><header><Link href="/" className={styles.back}><ArrowLeft size={18}/> Volver</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><div/></header>
 <section className={styles.hero}><div><div className="eyebrow">TORNEO PILOTO · AMERICANO</div><h1>Clasificación <em>&amp; Cuadro</em></h1><p>Dentro de Cuadro podés seguir cada ronda de clasificación, ver los puntos obtenidos y controlar cómo se forma el ranking final.</p></div><div className={styles.heroBadge}><span>CLASIFICADOS</span><b>{Math.min(count,bracketSize)}</b><small>de {count}</small></div></section>
 <section className={styles.panel}><div className={styles.tabs}><button className={tab==="clasificacion"?styles.active:""} onClick={()=>setTab("clasificacion")}><ListOrdered size={18}/> Clasificación</button><button className={tab==="cruces"?styles.active:""} onClick={()=>setTab("cruces")}><GitBranch size={18}/> Cruces finales</button></div>
 {tab==="clasificacion"?<>
  <div className={styles.sectionHead}><div><div className="eyebrow">ETAPAS · PUNTOS · RANKING</div><h2>Rondas de clasificación</h2><p>Seleccioná una etapa para ver sus duelos. Los puntos de cada resultado se acumulan en la tabla general hasta cerrar la clasificación.</p></div><div className={styles.status}><span/> {finishedDuels}/{totalDuels} DUELOS</div></div>
  <div className={styles.stageCards}>{stages.map((s,i)=><button type="button" className={`${styles.stageCard} ${selectedStage===i+1?styles.stageSelected:""}`} key={s.name} onClick={()=>setSelectedStage(i+1)}><span>0{i+1}</span><strong>{s.name}</strong><small>{s.finished}/{s.duels} duelos cerrados</small><div className={styles.progress}><i style={{width:`${Math.round(s.finished/s.duels*100)}%`}}/></div><b>{selectedStage===i+1?"VIENDO ESTA ETAPA":"VER RONDA"}</b></button>)}</div>
  <div className={styles.stageDetail}><div className={styles.stageDetailHead}><div><div className="eyebrow">ETAPA {selectedStage} · RONDA DE CLASIFICACIÓN</div><h3>Resultados y puntos</h3></div><span>{stageDuels.filter(d=>d.winner!=="—").length}/{stageDuels.length} finalizados</span></div><div className={styles.duels}>{stageDuels.map((d,i)=><div className={styles.duel} key={`${d.stage}-${i}`}><div className={styles.duelTop}><span>Ronda {i+1}</span><b>{d.score}</b></div><div className={styles.duelTeams}><strong className={d.winner===d.a?styles.winner:""}>{d.a}</strong><em>VS</em><strong className={d.winner===d.b?styles.winner:""}>{d.b}</strong></div>{d.winner!=="—"?<div className={styles.result}><span><CheckCircle2 size={14}/> GANADOR</span><strong>{d.winner}</strong><span>+{d.points} PUNTOS · PERDEDOR: {d.loser}</span></div>:<div className={styles.next}><span>PRÓXIMO DUELO · SIN PUNTOS AÚN</span><ChevronRight size={16}/></div>}</div>)}</div></div>
  <div className={styles.summary}><div><span>ETAPAS</span><b>{stages.length}</b></div><div><span>DUELOS</span><b>{totalDuels}</b></div><div><span>FINALIZADOS</span><b>{finishedDuels}</b></div><div><span>LÍDER</span><b>{ranking[0]?.name||"—"}</b></div></div>
  <div className={styles.sectionHead}><div><div className="eyebrow">RANKING ACUMULADO</div><h3>Clasificación general</h3></div><Swords size={21}/></div>
  <div className={styles.table}><div className={styles.thead}><span>#</span><span>DÚO / JUGADOR</span><span>CAT.</span><span>VICTORIAS</span><span>PUNTOS</span><span>PADELIQ</span></div>{ranking.map((p,i)=><div className={`${styles.row} ${i<bracketSize?styles.qualified:""}`} key={p.id}><span className={styles.position}>{i+1}</span><strong>{p.name}</strong><span>{p.level}</span><span>{p.wins}</span><b>{p.points}</b><span>{p.rating}</span></div>)}</div>
  <div className={styles.info}><Medal size={19}/><div><strong>Los puntos de las rondas definen el cuadro</strong><span>Al cerrar la última etapa, el ranking acumulado queda congelado. Los dúos mejor posicionados reciben las mejores posiciones de siembra y evitan enfrentarse entre sí en la primera ronda.</span></div><button onClick={()=>setTab("cruces")} className={styles.primary}>Ver cruces <ChevronRight size={16}/></button></div>
 </>:<>
  <div className={styles.sectionHead}><div><div className="eyebrow">CUADRO DE DESAFÍOS</div><h2>{bracketLabel(count)} · mano a mano</h2><p>Los cruces se generan a partir del orden final de la clasificación por puntos.</p></div><div className={styles.status}><span/> SEMBRADO AUTOMÁTICAMENTE</div></div>
  <div className={styles.bracketMeta}><div><span>FORMATO</span><b>Eliminación directa</b></div><div><span>CLASIFICADOS</span><b>{bracketSize}</b></div><div><span>RECORRIDO</span><b>{rounds===1?"Final":`${rounds} rondas hasta el campeón`}</b></div></div>
  <div className={styles.bracket}>{seedings.map(([a,b],i)=><div className={styles.match} key={i}><div className={styles.matchTitle}>CRUCE {i+1}</div><div className={styles.seed}><small>{i+1}</small><strong>{a?.name||"Pase directo"}</strong><b>{a?.points??"—"}</b></div><div className={styles.seed}><small>{bracketSize-i}</small><strong>{b?.name||"Pase directo"}</strong><b>{b?.points??"—"}</b></div><div className={styles.connector}/></div>)}</div>
  <div className={styles.nextRounds}><span>GANADORES</span><ChevronRight/><b>Semifinales</b><ChevronRight/><b>Final</b><ChevronRight/><Trophy size={18}/><strong>CAMPEÓN</strong></div>
 </>}
 </section><footer>ARGENPADEL · Rondas → Puntos → Clasificación → Cruces → Campeón</footer></main>}
