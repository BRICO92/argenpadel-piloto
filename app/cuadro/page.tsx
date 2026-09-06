"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, GitBranch, ListOrdered, ChevronRight, Medal } from "lucide-react";
import styles from "./cuadro.module.css";

type Player={id:number,name:string,level:string,rating:number,wins:number,points:number};
const fallback:Player[]=[
{id:1,name:"Juan Pérez",level:"6ta",rating:1542,wins:6,points:96},{id:2,name:"Pedro Gómez",level:"6ta",rating:1518,wins:5,points:88},{id:3,name:"Carlos Díaz",level:"6ta",rating:1498,wins:5,points:83},{id:4,name:"Martín López",level:"6ta",rating:1487,wins:4,points:76},{id:5,name:"Nicolás Ruiz",level:"6ta",rating:1479,wins:4,points:70},{id:6,name:"Lucas Fernández",level:"6ta",rating:1465,wins:3,points:63},{id:7,name:"Tomás Silva",level:"6ta",rating:1458,wins:2,points:54},{id:8,name:"Santiago Torres",level:"6ta",rating:1441,wins:1,points:46}];
const STORAGE="argenpadel-piloto-v4";
function bracketLabel(n:number){if(n>=32)return "16avos";if(n>=16)return "8vos";if(n>=8)return "4tos";if(n>=4)return "Semifinal";return "Final"}
export default function Cuadro(){
 const [tab,setTab]=useState<"clasificacion"|"cruces">("clasificacion");
 const players=useMemo(()=>{try{const d=JSON.parse(localStorage.getItem(STORAGE)||"{}");return Array.isArray(d.players)&&d.players.length?d.players:fallback}catch{return fallback}},[]);
 const ranking=useMemo(()=>[...players].sort((a,b)=>b.points-a.points||b.wins-a.wins||b.rating-a.rating),[players]);
 const count=ranking.length; const bracketSize=count>=32?32:count>=16?16:count>=8?8:count>=4?4:2; const rounds=Math.max(1,Math.log2(bracketSize));
 const seedings=useMemo(()=>Array.from({length:bracketSize/2},(_,i)=>[ranking[i],ranking[bracketSize-1-i]]),[ranking,bracketSize]);
 return <main className={styles.page}><header><Link href="/" className={styles.back}><ArrowLeft size={18}/> Volver</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><div/></header>
 <section className={styles.hero}><div><div className="eyebrow">TORNEO PILOTO · AMERICANO</div><h1>Clasificación <em>&amp; Cuadro</em></h1><p>La clasificación suma todas las rondas y define automáticamente los cruces finales.</p></div><div className={styles.heroBadge}><span>CLASIFICADOS</span><b>{Math.min(count,bracketSize)}</b><small>de {count}</small></div></section>
 <section className={styles.panel}><div className={styles.tabs}><button className={tab==="clasificacion"?styles.active:""} onClick={()=>setTab("clasificacion")}><ListOrdered size={18}/> Clasificación</button><button className={tab==="cruces"?styles.active:""} onClick={()=>setTab("cruces")}><GitBranch size={18}/> Cruces finales</button></div>
 {tab==="clasificacion"?<>
  <div className={styles.sectionHead}><div><div className="eyebrow">SUMATORIA DE FASES</div><h2>Tabla de puntos</h2><p>Posición determinada por puntos acumulados, victorias y PadelIQ como desempate.</p></div><div className={styles.status}><span/> CLASIFICACIÓN EN CURSO</div></div>
  <div className={styles.table}><div className={styles.thead}><span>#</span><span>JUGADOR</span><span>CAT.</span><span>VICTORIAS</span><span>PUNTOS</span><span>PADELIQ</span></div>{ranking.map((p,i)=><div className={`${styles.row} ${i<bracketSize?styles.qualified:""}`} key={p.id}><span className={styles.position}>{i+1}</span><strong>{p.name}</strong><span>{p.level}</span><span>{p.wins}</span><b>{p.points}</b><span>{p.rating}</span></div>)}</div>
  <div className={styles.info}><Medal size={19}/><div><strong>¿Cómo continúa?</strong><span>Al cerrar la fase clasificatoria, los primeros {bracketSize} pasan al cuadro. El 1 enfrenta al {bracketSize}, el 2 al {bracketSize-1}, y así sucesivamente.</span></div><button onClick={()=>setTab("cruces")} className={styles.primary}>Ver cruces <ChevronRight size={16}/></button></div>
 </>:<>
  <div className={styles.sectionHead}><div><div className="eyebrow">CUADRO DE DESAFÍOS</div><h2>{bracketLabel(count)} · mano a mano</h2><p>Los cruces se generan a partir del orden final de la clasificación.</p></div><div className={styles.status}><span/> SEMBRADO AUTOMÁTICAMENTE</div></div>
  <div className={styles.bracketMeta}><div><span>FORMATO</span><b>Eliminación directa</b></div><div><span>CLASIFICADOS</span><b>{bracketSize}</b></div><div><span>RECORRIDO</span><b>{rounds===1?"Final":`${rounds} rondas hasta el campeón`}</b></div></div>
  <div className={styles.bracket}>{seedings.map(([a,b],i)=><div className={styles.match} key={i}><div className={styles.matchTitle}>CRUCE {i+1}</div><div className={styles.seed}><small>{i+1}</small><strong>{a?.name||"Pase directo"}</strong><b>{a?.points??"—"}</b></div><div className={styles.seed}><small>{bracketSize-i}</small><strong>{b?.name||"Pase directo"}</strong><b>{b?.points??"—"}</b></div><div className={styles.connector}/></div>)}</div>
  <div className={styles.nextRounds}><span>GANADORES</span><ChevronRight/><b>Semifinales</b><ChevronRight/><b>Final</b><ChevronRight/><Trophy size={18}/><strong>CAMPEÓN</strong></div>
 </>}
 </section><footer>ARGENPADEL · Clasificación → Cruces → Campeón</footer></main>}
