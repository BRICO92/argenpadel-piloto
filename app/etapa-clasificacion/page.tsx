"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, Clock3, ListOrdered, Radio, ChevronRight, CheckCircle2 } from "lucide-react";
import styles from "./etapa.module.css";

type Duel={id:number,stage:number,a:string,b:string,scoreA:number,scoreB:number,status:"FINALIZADO"|"EN VIVO"|"PRÓXIMO"};
const initial:Duel[]=[
{id:1,stage:1,a:"Juan Pérez / Pedro Gómez",b:"Carlos Díaz / Martín López",scoreA:5,scoreB:3,status:"FINALIZADO"},
{id:2,stage:1,a:"Nicolás Ruiz / Lucas Fernández",b:"Tomás Silva / Santiago Torres",scoreA:4,scoreB:4,status:"FINALIZADO"},
{id:3,stage:2,a:"Juan Pérez / Pedro Gómez",b:"Nicolás Ruiz / Lucas Fernández",scoreA:0,scoreB:0,status:"EN VIVO"},
{id:4,stage:2,a:"Carlos Díaz / Martín López",b:"Tomás Silva / Santiago Torres",scoreA:0,scoreB:0,status:"PRÓXIMO"},
{id:5,stage:3,a:"Juan Pérez / Pedro Gómez",b:"Tomás Silva / Santiago Torres",scoreA:0,scoreB:0,status:"PRÓXIMO"},
{id:6,stage:3,a:"Carlos Díaz / Martín López",b:"Nicolás Ruiz / Lucas Fernández",scoreA:0,scoreB:0,status:"PRÓXIMO"}
];
export default function EtapaClasificacion(){
 const [duels,setDuels]=useState(initial); const [stage,setStage]=useState(1); const [live,setLive]=useState<number|null>(3); const [a,setA]=useState(0); const [b,setB]=useState(0);
 const current=duels.find(d=>d.id===live); const finished=duels.filter(d=>d.status==="FINALIZADO").length;
 const rows=useMemo(()=>{const map=new Map<string,{team:string,pj:number,gf:number,gc:number,w:number,pts:number}>();duels.forEach(d=>{[d.a,d.b].forEach(t=>{if(!map.has(t))map.set(t,{team:t,pj:0,gf:0,gc:0,w:0,pts:0})});if(d.status==="FINALIZADO"){const x=map.get(d.a)!;const y=map.get(d.b)!;x.pj++;y.pj++;x.gf+=d.scoreA;x.gc+=d.scoreB;y.gf+=d.scoreB;y.gc+=d.scoreA;if(d.scoreA>d.scoreB){x.w++;x.pts+=d.scoreA;y.pts+=d.scoreB}else if(d.scoreB>d.scoreA){y.w++;y.pts+=d.scoreB;x.pts+=d.scoreA}else{x.pts+=d.scoreA;y.pts+=d.scoreB}}});return [...map.values()].sort((x,y)=>y.pts-x.pts||y.gf-y.gc)},[duels]);
 const addGame=(side:"a"|"b")=>side==="a"?setA(x=>x+1):setB(x=>x+1);
 const finish=()=>{if(!current)return;setDuels(ds=>ds.map(d=>d.id===current.id?{...d,scoreA:a,scoreB:b,status:"FINALIZADO"}:d));setLive(null);setA(0);setB(0)};
 return <main className={styles.page}><header><Link href="/" className={styles.back}><ArrowLeft size={18}/> Volver</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><span className={styles.live}><Radio size={15}/> CLASIFICACIÓN</span></header>
 <section className={styles.hero}><div><div className="eyebrow">AMERICANO · UNA JORNADA</div><h1>Etapa de <em>clasificación</em></h1><p>Todos juegan la fase completa. Live Score alimenta directamente la tabla y el cuadro.</p></div><div className={styles.timer}><Clock3/><b>15:00</b><span>tiempo de partido</span></div></section>
 <div className={styles.stageNav}>{[1,2,3].map(n=><button className={stage===n?styles.active:""} onClick={()=>setStage(n)} key={n}>ETAPA {n}<small>{duels.filter(d=>d.stage===n&&d.status==="FINALIZADO").length} finalizados</small></button>)}</div>
 <section className={styles.grid}><div className={styles.panel}><div className="eyebrow">ETAPA {stage}</div><h2>Duelo y Live Score</h2>{duels.filter(d=>d.stage===stage).map(d=><button key={d.id} className={`${styles.duel} ${live===d.id?styles.liveDuel:""}`} onClick={()=>{if(d.status!=="FINALIZADO"){setLive(d.id);setA(d.scoreA);setB(d.scoreB)}}}><div><span>{d.status}</span><strong>{d.a}</strong><strong>{d.b}</strong></div><b>{d.status==="PRÓXIMO"?"VS":`${d.scoreA} — ${d.scoreB}`}</b><ChevronRight/></button>)}
 {current&&<div className={styles.scorebox}><div className="eyebrow">LIVE SCORE · {current.a} VS {current.b}</div><div className={styles.bigscore}><button onClick={()=>addGame("a")}>{a}</button><span>—</span><button onClick={()=>addGame("b")}>{b}</button></div><div className={styles.scoreActions}><button onClick={()=>{setA(0);setB(0)}}>Reiniciar</button><button className={styles.primary} onClick={finish}><CheckCircle2 size={17}/> Finalizar duelo</button></div><small>Punto de oro en 40–40 · al terminar el tiempo, el game en curso se cierra con punto decisivo.</small></div>}</div>
 <aside className={styles.panel}><div className="eyebrow">TABLA EN TIEMPO REAL</div><h2>Clasificación</h2><div className={styles.table}><div className={styles.th}><span>#</span><span>PAREJA</span><span>PJ</span><span>GF</span><span>GC</span><span>DIF</span><span>PTS</span></div>{rows.map((r,i)=><div className={styles.tr} key={r.team}><b>{i+1}</b><strong>{r.team}</strong><span>{r.pj}</span><span>{r.gf}</span><span>{r.gc}</span><span>{r.gf-r.gc>0?`+${r.gf-r.gc}`:r.gf-r.gc}</span><em>{r.pts}</em></div>)}</div><div className={styles.summary}><span>DUELOS CERRADOS</span><b>{finished}/{duels.length}</b><span>PRÓXIMO</span><b>{duels.find(d=>d.status==="PRÓXIMO")?.a||"—"}</b></div><Link href="/cuadro" className={styles.link}>Ver clasificación y cruces <ChevronRight size={16}/></Link></aside></section><footer>ARGENPADEL · Live Score → Resultados → Clasificación → Cuadro</footer></main>}
