"use client";
import { useMemo, useState } from "react";
import { Trophy, Users, CalendarDays, Activity, HelpCircle, Plus, Play, CheckCircle2, ChevronRight } from "lucide-react";

type Player={id:number,name:string,level:string,rating:number,wins:number};
const initialPlayers:Player[]=[
{id:1,name:"Juan Pérez",level:"6ta",rating:1542,wins:4},{id:2,name:"Pedro Gómez",level:"6ta",rating:1518,wins:3},
{id:3,name:"Carlos Díaz",level:"6ta",rating:1498,wins:3},{id:4,name:"Martín López",level:"6ta",rating:1487,wins:2},
{id:5,name:"Nicolás Ruiz",level:"6ta",rating:1479,wins:2},{id:6,name:"Lucas Fernández",level:"6ta",rating:1465,wins:2},
{id:7,name:"Tomás Silva",level:"6ta",rating:1458,wins:1},{id:8,name:"Santiago Torres",level:"6ta",rating:1441,wins:1},
];

export default function Home(){
 const [tab,setTab]=useState("inicio"); const [players,setPlayers]=useState(initialPlayers);
 const [started,setStarted]=useState(false); const [round,setRound]=useState(1);
 const [scores,setScores]=useState<Record<number,[number,number]>>({});
 const [showHelp,setShowHelp]=useState(false);
 const matches=useMemo(()=>[[players[0],players[1],players[2],players[3]],[players[4],players[5],players[6],players[7]]],[players]);
 function point(i:number,side:0|1){setScores(s=>({...s,[i]:[(s[i]?.[0]||0)+(side===0?1:0),(s[i]?.[1]||0)+(side===1?1:0)]}))}
 return <main>
  <header><div className="brand"><Trophy size={24}/> ARGEN<span>PADEL</span></div><button className="help" onClick={()=>setShowHelp(true)}><HelpCircle size={18}/> Manual</button></header>
  <section className="hero"><div><div className="eyebrow">CLUB BETA · TORNEO PILOTO</div><h1>Todo tu pádel.<br/><em>En modo competición.</em></h1><p>Gestioná torneos, seguí partidos en vivo y convertí cada resultado en evolución competitiva.</p><button className="primary" onClick={()=>{setStarted(true);setTab("torneo")}}><Play size={18}/> {started?"Continuar torneo":"Iniciar torneo piloto"}</button></div><div className="heroCard"><div className="live"><span/> EN VIVO</div><strong>Americano · 6ta</strong><div className="big">{round}<small>/ 6</small></div><div className="muted">RONDA ACTUAL</div></div></section>
  <nav>{[["inicio","Inicio",Activity],["torneo","Torneo",Trophy],["jugadores","Jugadores",Users],["fixture","Fixture",CalendarDays]].map(([id,label,Icon]:any)=><button className={tab===id?"active":""} onClick={()=>setTab(id)} key={id}><Icon size={18}/>{label}</button>)}</nav>
  {tab==="inicio"&&<section className="grid">
   <Card icon={<Users/>} title="8 jugadores" text="Todos confirmados" action="Ver jugadores" onClick={()=>setTab("jugadores")}/>
   <Card icon={<CalendarDays/>} title="6 rondas" text="Fixture optimizado" action="Ver fixture" onClick={()=>setTab("fixture")}/>
   <Card icon={<Activity/>} title="PadelIQ activo" text="Actualización por resultado" action="Ver ranking" onClick={()=>setTab("jugadores")}/>
   <div className="admin"><div><div className="eyebrow">ADMINISTRACIÓN</div><h2>¿Qué tenés que hacer ahora?</h2></div><div className="check"><CheckCircle2/> Inscripciones confirmadas</div><div className="check"><CheckCircle2/> Fixture preparado</div><div className="check warn">● Iniciar ronda 1</div></div>
  </section>}
  {tab==="jugadores"&&<section className="panel"><div className="sectionHead"><div><div className="eyebrow">COMPETIDORES</div><h2>Jugadores</h2></div><button className="secondary"><Plus size={17}/> Agregar</button></div>{[...players].sort((a,b)=>b.rating-a.rating).map((p,i)=><div className="row" key={p.id}><b>#{i+1}</b><div className="avatar">{p.name.split(" ").map(x=>x[0]).join("").slice(0,2)}</div><div className="grow"><strong>{p.name}</strong><small>{p.level} · {p.wins} victorias</small></div><div className="rating">{p.rating}<small> PadelIQ</small></div></div>)}</section>}
  {tab==="fixture"&&<section className="panel"><div className="eyebrow">FIXTURE INTELIGENTE</div><h2>Ronda {round} · Canchas 1–2</h2><p className="muted">Parejas balanceadas por PadelIQ. El motor prioriza diversidad de compañeros, rivales y descansos.</p>{matches.map((m,i)=>{let sc=scores[i]||[0,0];return <div className="match" key={i}><div><span>CANCHA {i+1}</span><strong>{m[0].name} / {m[1].name}</strong><b>{sc[0]}</b></div><div className="vs">VS</div><div><span>AMARILLO</span><strong>{m[2].name} / {m[3].name}</strong><b>{sc[1]}</b></div><button onClick={()=>point(i,0)}>+ A</button><button onClick={()=>point(i,1)}>+ B</button></div>})}<div className="actions"><button className="secondary" onClick={()=>setScores({})}>Deshacer</button><button className="primary" onClick={()=>{setRound(r=>Math.min(6,r+1));setScores({})}}>Finalizar ronda <ChevronRight size={17}/></button></div></section>}
  {tab==="torneo"&&<section className="panel"><div className="eyebrow">TORNEO PILOTO</div><h2>Americano · 6ta</h2><div className="stats"><Stat n="8" t="Jugadores"/><Stat n="6" t="Rondas"/><Stat n="2" t="Canchas"/><Stat n="1" t="En vivo"/></div><button className="primary wide" onClick={()=>setTab("fixture")}><Play size={18}/> Ir al Live Score</button></section>}
  {showHelp&&<div className="modal" onClick={()=>setShowHelp(false)}><div className="modalBox" onClick={e=>e.stopPropagation()}><div className="eyebrow">MANUAL DEL ADMINISTRADOR</div><h2>Tu torneo en 6 pasos</h2>{["Crear torneo y elegir formato","Confirmar jugadores","Generar y revisar fixture","Publicar torneo","Cargar resultados en Live Score","Finalizar y consultar PadelIQ"].map((x,i)=><div className="guide" key={x}><b>{i+1}</b>{x}</div>)}<button className="primary wide" onClick={()=>setShowHelp(false)}>Entendido</button></div></div>}
  <footer>ARGENPADEL · Piloto · Datos de demostración</footer>
 </main>
}
function Card({icon,title,text,action,onClick}:any){return <div className="card">{icon}<h3>{title}</h3><p>{text}</p><button onClick={onClick}>{action} <ChevronRight size={15}/></button></div>}
function Stat({n,t}:{n:string,t:string}){return <div><strong>{n}</strong><small>{t}</small></div>}
