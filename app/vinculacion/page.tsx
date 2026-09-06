"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, UserPlus, Users, Check, ChevronRight, RotateCcw } from "lucide-react";
import styles from "./vinculacion.module.css";

type Player={id:number,name:string,level:string,hand:string,age:number};
const players:Player[]=[
{id:1,name:"Juan Pérez",level:"6ta",hand:"Derecha",age:31},{id:2,name:"Pedro Gómez",level:"6ta",hand:"Derecha",age:29},{id:3,name:"Carlos Díaz",level:"6ta",hand:"Izquierda",age:34},{id:4,name:"Martín López",level:"6ta",hand:"Derecha",age:30},{id:5,name:"Nicolás Ruiz",level:"6ta",hand:"Izquierda",age:28},{id:6,name:"Lucas Fernández",level:"6ta",hand:"Derecha",age:32},{id:7,name:"Tomás Silva",level:"6ta",hand:"Derecha",age:27},{id:8,name:"Santiago Torres",level:"6ta",hand:"Izquierda",age:33}];
export default function Vinculacion(){
 const [selected,setSelected]=useState<number[]>([]); const [pairs,setPairs]=useState<[number,number][]>([]);
 const toggle=(id:number)=>setSelected(s=>s.includes(id)?s.filter(x=>x!==id):s.length<8?[...s,id]:s);
 const available=players.filter(p=>selected.includes(p.id)&&!pairs.flat().includes(p.id));
 const addPair=()=>{if(available.length===2){setPairs([...pairs,[available[0].id,available[1].id]]);setSelected(s=>s.filter(id=>!available.some(p=>p.id===id)))}};
 const removePair=(i:number)=>setPairs(pairs.filter((_,n)=>n!==i));
 const ready=pairs.length>=2;
 const selectedPlayers=useMemo(()=>players.filter(p=>selected.includes(p.id)),[selected]);
 return <main className={styles.page}><header className={styles.pageHeader}><Link href="/nuevo-torneo" className={styles.back}><ArrowLeft size={18}/> Configuración</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><span className={styles.step}>02 · JUGADORES</span></header>
 <section className={styles.hero}><div><div className="eyebrow">NUEVO TORNEO · VINCULACIÓN</div><h1>Jugadores <em>&amp; parejas</em></h1><p>Seleccioná los jugadores registrados y armá las parejas fijas que competirán durante toda la jornada.</p></div><div className={styles.counter}><Users/><b>{pairs.length}</b><span>duplas listas</span></div></section>
 <div className={styles.layout}><section className={styles.panel}><div className={styles.head}><div><div className="eyebrow">LISTADO</div><h2>Jugadores disponibles</h2></div><span>{selected.length}/8 seleccionados</span></div><div className={styles.players}>{players.map(p=><button key={p.id} onClick={()=>toggle(p.id)} className={`${styles.player} ${selected.includes(p.id)?styles.selected:""} ${pairs.flat().includes(p.id)?styles.used:""}`} disabled={pairs.flat().includes(p.id)}><span className={styles.avatar}>{p.name.split(" ").map(x=>x[0]).join("")}</span><div><strong>{p.name}</strong><small>{p.level} · {p.hand} · {p.age} años</small></div>{selected.includes(p.id)&&<Check/>}</button>)}</div><div className={styles.action}><span>{selectedPlayers.length===2?"Dos jugadores seleccionados":"Seleccioná exactamente dos"}</span><button onClick={addPair} disabled={selectedPlayers.length!==2}><UserPlus size={17}/> Formar pareja</button></div></section>
 <aside className={styles.panel}><div className="eyebrow">PAREJAS FIJAS</div><h2>Duplas del torneo</h2><p className={styles.muted}>Estas parejas se mantienen durante todas las etapas del Americano.</p><div className={styles.pairs}>{pairs.length===0&&<div className={styles.empty}>Todavía no hay parejas.<br/>Seleccioná 2 jugadores para comenzar.</div>}{pairs.map((pair,i)=>{const a=players.find(p=>p.id===pair[0])!,b=players.find(p=>p.id===pair[1])!;return <div className={styles.pair} key={i}><span>{String(i+1).padStart(2,"0")}</span><div><strong>{a.name}</strong><strong>{b.name}</strong><small>{a.level}</small></div><button onClick={()=>removePair(i)} aria-label="Quitar pareja"><RotateCcw size={15}/></button></div>})}</div><div className={styles.summary}><span>PAREJAS</span><b>{pairs.length}</b><span>JUGADORES</span><b>{pairs.length*2}</b></div><button className={styles.continue} disabled={!ready} onClick={()=>window.location.href="/americano"}>Continuar al fixture <ChevronRight size={17}/></button></aside></div>
 <footer className={styles.footer}>ARGENPADEL · Jugadores → Parejas fijas → Fixture → Etapas → Live Score</footer></main>}
