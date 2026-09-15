"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, UserPlus, Users, Check, ChevronRight, Share2, ExternalLink, Search, UserRoundPlus, CircleCheck } from "lucide-react";
import styles from "./vinculacion.module.css";

type Player={id:number,name:string,level:string,hand:string,age:number,phone:string,email:string,instagram:string,facebook:string};
const names=["Juan Pérez","Pedro Gómez","Carlos Díaz","Martín López","Nicolás Ruiz","Lucas Fernández","Tomás Silva","Santiago Torres","Agustín Sosa","Federico Benítez","Matías Acosta","Gonzalo Peralta","Franco Molina","Ezequiel Ríos","Ramiro Castro","Sebastián Vidal","Pablo Medina","Facundo Navarro","Leandro Suárez","Diego Acuña","Mariano Ferreyra","Iván Cabrera","Bruno Méndez","Alan Romero","Gastón Vera","Emiliano Roldán","Julián Ortiz","Nahuel Correa","Maximiliano Paz","Rodrigo Arias","Andrés Luna","Cristian Bravo"];
const players:Player[]=names.map((name,i)=>({id:i+1,name,level:"6ta",hand:i%3===0?"Izquierda":"Derecha",age:27+(i%11),phone:`+54 9 11 5555-${String(1001+i)}`,email:`jugador${i+1}@demo.com`,instagram:`@${name.toLowerCase().replace(/[^a-záéíóúñ]+/g,"").replace(/[áà]/g,"a").replace(/[éè]/g,"e").replace(/í|ì/g,"i").replace(/ó|ò/g,"o").replace(/ú|ù/g,"u").replace(/ñ/g,"n")}`,facebook:`jugador.${i+1}`}));

export default function Vinculacion(){
 const [selected,setSelected]=useState<number[]>([]);
 const [pairs,setPairs]=useState<[number,number][]>([]);
 const [expanded,setExpanded]=useState<number|null>(null);
 const [query,setQuery]=useState("");
 const [paid,setPaid]=useState<number[]>([]);
 const [pairCount]=useState(()=>{try{const raw=localStorage.getItem("argenpadel-pilot-config");const n=raw?Number(JSON.parse(raw)?.pairCount):8;return [4,8,16].includes(n)?n:8}catch{return 8}});
 const playerCapacity=pairCount*2;
 const usedIds=pairs.flat();
 const filteredPlayers=useMemo(()=>players.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())||p.email.toLowerCase().includes(query.toLowerCase())),[query]);
 const selectedPlayers=useMemo(()=>players.filter(p=>selected.includes(p.id)),[selected]);
 const toggle=(id:number)=>setSelected(s=>s.includes(id)?s.filter(x=>x!==id):(paid.includes(id)&&s.length<playerCapacity?[...s,id]:s));
 const markPaid=(id:number)=>{setPaid(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);setSelected(s=>s.filter(x=>x!==id));};
 const addPair=()=>{if(selectedPlayers.length===2&&selectedPlayers.every(p=>paid.includes(p.id))){setPairs(current=>[...current,[selectedPlayers[0].id,selectedPlayers[1].id]]);setSelected([])}};
 const removePair=(i:number)=>setPairs(current=>current.filter((_,n)=>n!==i));
 const ready=pairs.length===pairCount;
 const sharePlayer=async(p:Player)=>{const url=`${window.location.origin}/jugadores?player=${p.id}`;try{if(typeof navigator!=="undefined"&&typeof navigator.share==="function"){await navigator.share({title:`${p.name} · ARGENPADEL`,text:`Completá tu ficha ARGENPADEL para participar del torneo`,url});}else if(typeof navigator!=="undefined"&&navigator.clipboard){await navigator.clipboard.writeText(url);window.alert("Enlace de la ficha copiado.")}}catch{}};
 const startDemoPairs=()=>{const ids=players.slice(0,playerCapacity).map(p=>p.id);setPaid(ids);setPairs(Array.from({length:pairCount},(_,i)=>[i*2+1,i*2+2] as [number,number]));setSelected([])};
 return <main className={styles.page}>
  <header className={styles.pageHeader}><Link href="/nuevo-torneo" className={styles.back}><ArrowLeft size={18}/> Configuración</Link><div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div><span className={styles.step}>02 · INSCRIBIR JUGADORES</span></header>
  <section className={styles.hero}><div><div className="eyebrow">NUEVO TORNEO · PASO 2</div><h1>Inscribir <em>jugadores</em></h1><p>El administrador busca una ficha existente y la incorpora al torneo. No hace falta crear una cuenta nueva.</p></div><div className={styles.counter}><Users/><b>{pairs.length}/{pairCount}</b><span>parejas listas</span></div></section>
  <div className={styles.layout}>
   <section className={styles.panel}>
    <div className={styles.head}><div><div className="eyebrow">FICHAS EXISTENTES</div><h2>Buscar e inscribir</h2></div><span>{paid.length}/{playerCapacity} inscriptos</span></div>
    <div style={{display:"flex",gap:8,alignItems:"center",border:"1px solid var(--line,#ddd)",borderRadius:12,padding:"9px 12px",marginBottom:12}}><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nombre o email" style={{border:0,outline:0,background:"transparent",width:"100%",fontSize:15}} /></div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}><button type="button" className="secondary" onClick={startDemoPairs}>Cargar parejas demo</button><span className={styles.muted}>La inscripción no gestiona pagos: el administrador solo confirma quién ya abonó.</span></div>
    <div className={styles.players}>{filteredPlayers.map(p=>{const isSelected=selected.includes(p.id);const isUsed=usedIds.includes(p.id);const isPaid=paid.includes(p.id);return <div key={p.id} className={`${styles.player} ${isSelected?styles.selected:""} ${isUsed?styles.used:""}`} style={{display:"flex",alignItems:"center",gap:8}}>
      <button type="button" onClick={()=>toggle(p.id)} disabled={isUsed||!isPaid} title={!isPaid?"Confirmá la inscripción antes de formar la pareja":"Seleccionar jugador"} style={{display:"flex",alignItems:"center",gap:10,flex:1,border:0,background:"transparent",textAlign:"left",cursor:isUsed||!isPaid?"default":"pointer",opacity:!isPaid?.72:1}}><span className={styles.avatar}>{p.name.split(" ").map(x=>x[0]).join("")}</span><span><strong>{p.name}</strong><small>{p.level} · {p.hand} · {p.age} años{!isPaid?" · Pendiente de inscripción":" · Inscripto"}</small></span>{isSelected&&<Check/>}{isUsed&&<CircleCheck size={17}/>}</button>
      <button type="button" className="help" onClick={()=>setExpanded(expanded===p.id?null:p.id)} aria-label={`Ver ficha de ${p.name}`}><ExternalLink size={15}/></button>
      <button type="button" className="help" onClick={()=>markPaid(p.id)} aria-label={isPaid?`Quitar inscripción de ${p.name}`:`Confirmar inscripción de ${p.name}`} title={isPaid?"Quitar inscripción":"Confirmar inscripción"}><span style={{fontSize:12,fontWeight:700}}>{isPaid?"OK":"$"}</span></button>
     </div>})}
     {filteredPlayers.length===0&&<div className={styles.empty}>No encontramos esa ficha. Podés enviarle un enlace para completar sus datos.</div>}
    </div>
    {expanded&&(()=>{const p=players.find(x=>x.id===expanded);if(!p)return null;return <div className="panel" style={{marginTop:10}}><div className="eyebrow">FICHA DEL JUGADOR</div><h3>{p.name}</h3><p>{p.phone} · {p.email}</p><div className="profileChips"><span>{p.level}</span><span>{p.hand}</span><span>Instagram: {p.instagram}</span></div><div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}><a className="secondary" href={`https://instagram.com/${p.instagram.replace(/^@/,"")}`} target="_blank" rel="noreferrer">Instagram</a><a className="secondary" href={`https://facebook.com/${p.facebook}`} target="_blank" rel="noreferrer">Facebook</a><button type="button" className="primary" onClick={()=>sharePlayer(p)}><Share2 size={15}/> Compartir ficha</button></div></div>})()}
    <div className={styles.action}><span>{selectedPlayers.length===2?"Dos fichas inscriptas seleccionadas · listas para formar pareja":`Primero confirmá la inscripción y luego seleccioná dos fichas para formar una pareja (${pairs.length}/${pairCount})`}</span><button type="button" onClick={addPair} disabled={selectedPlayers.length!==2}><UserPlus size={17}/> Formar pareja</button></div>
   </section>
   <aside className={styles.panel}><div className="eyebrow">PAREJAS DEL TORNEO</div><h2>Parejas fijas</h2><p className={styles.muted}>Una vez formadas, quedan fijas durante toda la jornada.</p><div className={styles.pairs}>{pairs.length===0&&<div className={styles.empty}>Todavía no hay parejas.<br/>Seleccioná 2 fichas inscriptas para empezar.</div>}{pairs.map((pair,i)=>{const a=players.find(p=>p.id===pair[0]);const b=players.find(p=>p.id===pair[1]);if(!a||!b)return null;return <div className={styles.pair} key={i}><span>{String(i+1).padStart(2,"0")}</span><div><strong>{a.name}</strong><strong>{b.name}</strong><small>{a.level}</small></div><button type="button" onClick={()=>removePair(i)} aria-label="Quitar pareja"><span style={{fontSize:14}}>×</span></button></div>})}</div><div className={styles.summary}><span>PAREJAS</span><b>{pairs.length}/{pairCount}</b><span>JUGADORES</span><b>{pairs.length*2}/{playerCapacity}</b></div><button type="button" className={styles.continue} disabled={!ready} onClick={()=>{localStorage.setItem("argenpadel-piloto-pairs",JSON.stringify(pairs));window.location.href="/americano"}}>Continuar al fixture <ChevronRight size={17}/></button><button type="button" className="secondary" style={{width:"100%",marginTop:8}} onClick={()=>alert("Para un jugador sin ficha: compartí su enlace de registro y luego buscá su ficha acá.")}><UserRoundPlus size={16}/> Invitar jugador sin ficha</button></aside>
  </div>
  <footer className={styles.footer}>ARGENPADEL · {pairCount} parejas · {playerCapacity} jugadores → fixture → Live Score → clasificación</footer>
 </main>
}