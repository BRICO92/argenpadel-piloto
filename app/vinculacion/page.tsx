"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, UserPlus, Users, Check, ChevronRight, RotateCcw, Share2, ExternalLink } from "lucide-react";
import styles from "./vinculacion.module.css";

type Player={id:number,name:string,level:string,hand:string,age:number,phone:string,email:string,instagram:string,facebook:string};
const players:Player[]=[
{id:1,name:"Juan Pérez",level:"6ta",hand:"Derecha",age:31,phone:"+54 9 11 5555-1001",email:"juan@demo.com",instagram:"@juanpadel",facebook:"juan.perez.padel"},
{id:2,name:"Pedro Gómez",level:"6ta",hand:"Derecha",age:29,phone:"+54 9 11 5555-1002",email:"pedro@demo.com",instagram:"@pedrogomez",facebook:"pedro.gomez"},
{id:3,name:"Carlos Díaz",level:"6ta",hand:"Izquierda",age:34,phone:"+54 9 11 5555-1003",email:"carlos@demo.com",instagram:"@carlosdiazpadel",facebook:"carlos.diaz"},
{id:4,name:"Martín López",level:"6ta",hand:"Derecha",age:30,phone:"+54 9 11 5555-1004",email:"martin@demo.com",instagram:"@martinlopez",facebook:"martin.lopez"},
{id:5,name:"Nicolás Ruiz",level:"6ta",hand:"Izquierda",age:28,phone:"+54 9 11 5555-1005",email:"nico@demo.com",instagram:"@nicoruizpadel",facebook:"nicolas.ruiz"},
{id:6,name:"Lucas Fernández",level:"6ta",hand:"Derecha",age:32,phone:"+54 9 11 5555-1006",email:"lucas@demo.com",instagram:"@lucasfernandez",facebook:"lucas.fernandez"},
{id:7,name:"Tomás Silva",level:"6ta",hand:"Derecha",age:27,phone:"+54 9 11 5555-1007",email:"tomas@demo.com",instagram:"@tomassilva",facebook:"tomas.silva"},
{id:8,name:"Santiago Torres",level:"6ta",hand:"Izquierda",age:33,phone:"+54 9 11 5555-1008",email:"santi@demo.com",instagram:"@santiagotorres",facebook:"santiago.torres"}];

export default function Vinculacion(){
 const [selected,setSelected]=useState<number[]>([]); const [pairs,setPairs]=useState<[number,number][]>([]); const [expanded,setExpanded]=useState<number|null>(null);
 const toggle=(id:number)=>setSelected(s=>s.includes(id)?s.filter(x=>x!==id):s.length<8?[...s,id]:s);
 const usedIds=pairs.flat();
 const available=players.filter(p=>selected.includes(p.id)&&!usedIds.includes(p.id));
 const addPair=()=>{if(available.length===2){setPairs(current=>[...current,[available[0].id,available[1].id]]);setSelected(s=>s.filter(id=>!available.some(p=>p.id===id)))}};
 const removePair=(i:number)=>setPairs(current=>current.filter((_,n)=>n!==i));
 const ready=pairs.length>=2; const selectedPlayers=useMemo(()=>players.filter(p=>selected.includes(p.id)),[selected]);
 const sharePlayer=async(p:Player)=>{
   const url=`${window.location.origin}/jugadores?player=${p.id}`;
   try {
     if(typeof navigator !== "undefined" && typeof navigator.share === "function") {
       await navigator.share({title:`${p.name} · ARGENPADEL`,text:`Mirá la ficha de ${p.name}`,url});
     } else if(typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
       await navigator.clipboard.writeText(url);
       window.alert("Enlace copiado para compartir la ficha.");
     }
   } catch {
     // Cancelar el diálogo nativo de compartir no debe romper la pantalla.
   }
 };
 return <main className={styles.page}><header className={styles.pageHeader}><Link href="/nuevo-torneo" className={styles.back}><ArrowLeft size={18}/> Configuración</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><span className={styles.step}>02 · JUGADORES</span></header>
 <section className={styles.hero}><div><div className="eyebrow">NUEVO TORNEO · VINCULACIÓN</div><h1>Jugadores <em>&amp; parejas</em></h1><p>Datos personales, redes sociales y ficha deportiva de cada inscripto. Todo queda preparado para compartir el perfil cuando el jugador lo autorice.</p></div><div className={styles.counter}><Users/><b>{pairs.length}</b><span>duplas listas</span></div></section>
 <div className={styles.layout}><section className={styles.panel}><div className={styles.head}><div><div className="eyebrow">LISTADO</div><h2>Jugadores inscriptos</h2></div><span>{selected.length}/8 seleccionados</span></div><div className={styles.players}>{players.map(p=><div key={p.id} className={`${styles.player} ${selected.includes(p.id)?styles.selected:""} ${usedIds.includes(p.id)?styles.used:""}`} style={{display:"flex",alignItems:"center",gap:10}}><button type="button" onClick={()=>toggle(p.id)} disabled={usedIds.includes(p.id)} style={{display:"flex",alignItems:"center",gap:10,flex:1,border:0,background:"transparent",textAlign:"left",cursor:"pointer"}}><span className={styles.avatar}>{p.name.split(" ").map(x=>x[0]).join("")}</span><span><strong>{p.name}</strong><small>{p.level} · {p.hand} · {p.age} años</small></span>{selected.includes(p.id)&&<Check/>}</button><button type="button" className="help" onClick={()=>setExpanded(expanded===p.id?null:p.id)} aria-label={`Ver perfil de ${p.name}`}><ExternalLink size={15}/></button></div>)}
 {expanded&&(()=>{const p=players.find(x=>x.id===expanded); if(!p)return null; return <div className="panel" style={{marginTop:10}}><div className="eyebrow">PERFIL DEL INSCRIPTO</div><h3>{p.name}</h3><p>{p.phone} · {p.email}</p><div className="profileChips"><span>Instagram: {p.instagram}</span><span>Facebook: {p.facebook}</span></div><div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}><a className="secondary" href={`https://instagram.com/${p.instagram.replace(/^@/,"")}`} target="_blank" rel="noreferrer">Instagram</a><a className="secondary" href={`https://facebook.com/${p.facebook}`} target="_blank" rel="noreferrer">Facebook</a><button type="button" className="primary" onClick={()=>sharePlayer(p)}><Share2 size={15}/> Compartir ficha</button></div></div>})()}</div><div className={styles.action}><span>{selectedPlayers.length===2?"Dos jugadores seleccionados":"Seleccioná exactamente dos"}</span><button type="button" onClick={addPair} disabled={selectedPlayers.length!==2}><UserPlus size={17}/> Formar pareja</button></div></section>
 <aside className={styles.panel}><div className="eyebrow">PAREJAS FIJAS</div><h2>Duplas del torneo</h2><p className={styles.muted}>Estas parejas se mantienen durante todas las etapas del Americano y tendrán su propia ficha.</p><div className={styles.pairs}>{pairs.length===0&&<div className={styles.empty}>Todavía no hay parejas.<br/>Seleccioná 2 jugadores para comenzar.</div>}{pairs.map((pair,i)=>{const a=players.find(p=>p.id===pair[0]);const b=players.find(p=>p.id===pair[1]);if(!a||!b)return null;return <div className={styles.pair} key={i}><span>{String(i+1).padStart(2,"0")}</span><div><strong>{a.name}</strong><strong>{b.name}</strong><small>{a.level}</small></div><button type="button" onClick={()=>removePair(i)} aria-label="Quitar pareja"><RotateCcw size={15}/></button></div>})}</div><div className={styles.summary}><span>PAREJAS</span><b>{pairs.length}</b><span>JUGADORES</span><b>{pairs.length*2}</b></div><button type="button" className={styles.continue} disabled={!ready} onClick={()=>window.location.href="/americano"}>Continuar al fixture <ChevronRight size={17}/></button></aside></div>
 <footer className={styles.footer}>ARGENPADEL · Datos personales + redes → parejas → ficha del dúo → fixture → Live Score</footer></main>}
