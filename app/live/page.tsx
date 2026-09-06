"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, RotateCcw, Trophy, Undo2, Zap } from "lucide-react";

type Player={id:number,name:string,level:string,rating:number,wins:number,points:number};
type Match={court:number,a:number,b:number,c:number,d:number,scoreA:number,scoreB:number};
type Data={players:Player[];current:Match[];round:number;meId:number};
const STORAGE="argenpadel-piloto-v4";
const initialPlayers:Player[]=[
{id:1,name:"Juan Pérez",level:"6ta",rating:1542,wins:0,points:0},{id:2,name:"Pedro Gómez",level:"6ta",rating:1518,wins:0,points:0},{id:3,name:"Carlos Díaz",level:"6ta",rating:1498,wins:0,points:0},{id:4,name:"Martín López",level:"6ta",rating:1487,wins:0,points:0},{id:5,name:"Nicolás Ruiz",level:"6ta",rating:1479,wins:0,points:0},{id:6,name:"Lucas Fernández",level:"6ta",rating:1465,wins:0,points:0},{id:7,name:"Tomás Silva",level:"6ta",rating:1458,wins:0,points:0},{id:8,name:"Santiago Torres",level:"6ta",rating:1441,wins:0,points:0}];
const schedules:number[][][]=[[[0,1,2,3],[4,5,6,7]],[[0,2,4,6],[1,3,5,7]],[[0,3,5,6],[1,2,4,7]],[[0,4,1,5],[2,6,3,7]],[[0,5,2,7],[1,6,3,4]],[[0,6,3,5],[1,7,2,4]]];
function buildMatches(round:number):Match[]{return schedules[Math.max(0,round-1)]?.map((x,i)=>({court:i+1,a:x[0]+1,b:x[1]+1,c:x[2]+1,d:x[3]+1,scoreA:0,scoreB:0}))||[]}
export default function LivePage(){
 const [data,setData]=useState<Data>({players:initialPlayers,current:buildMatches(1),round:1,meId:1});
 const [selected,setSelected]=useState(0); const [events,setEvents]=useState<number[]>([]); const [finished,setFinished]=useState(false); const [showStats,setShowStats]=useState(false);
 useEffect(()=>{try{const raw=localStorage.getItem(STORAGE);if(raw){const d=JSON.parse(raw);setData({players:d.players||initialPlayers,current:d.current||buildMatches(d.round||1),round:d.round||1,meId:d.meId||1})}}catch{}},[]);
 const byId=useMemo(()=>Object.fromEntries(data.players.map(p=>[p.id,p])),[data.players]);
 const match=data.current[selected]||data.current[0];
 const team=(side:"a"|"b")=>side==="a"?[byId[match?.a],byId[match?.b]]:[byId[match?.c],byId[match?.d]];
 const A=team("a"),B=team("b");
 function add(side:0|1){if(finished)return;setData(d=>({...d,current:d.current.map((m,i)=>i===selected?{...m,scoreA:m.scoreA+(side===0?1:0),scoreB:m.scoreB+(side===1?1:0)}:m)}));setEvents(e=>[...e,side]);}
 function undo(){if(!events.length)return;const last=events[events.length-1];setEvents(e=>e.slice(0,-1));setData(d=>({...d,current:d.current.map((m,i)=>i===selected?{...m,scoreA:m.scoreA-(last===0?1:0),scoreB:m.scoreB-(last===1?1:0)}:m)}))}
 function clear(){setEvents([]);setData(d=>({...d,current:d.current.map((m,i)=>i===selected?{...m,scoreA:0,scoreB:0}:m)}));setFinished(false)}
 function finish(){if(!match||match.scoreA===match.scoreB){alert("El partido debe tener un ganador para finalizar.");return}if(confirm(`¿Confirmar resultado ${match.scoreA} — ${match.scoreB}?`)){setFinished(true);const raw=localStorage.getItem(STORAGE);if(raw){try{const d=JSON.parse(raw);const current=(d.current||data.current).map((m:Match,i:number)=>i===selected?match:m);localStorage.setItem(STORAGE,JSON.stringify({...d,current}))}catch{}}}}
 return <main className="livePage"><header><Link href="/" className="backLink"><ArrowLeft size={18}/> Volver al torneo</Link><div className="brand"><Trophy size={24}/> ARGEN<span>PADEL</span></div><div className="liveBadge"><span/> EN VIVO</div></header>
 <section className="liveTop"><div><div className="eyebrow">LIVE SCORE · RONDA {Math.min(data.round,6)}</div><h1>Tu partido</h1><p>Elegí una cancha, cargá el marcador y confirmá el resultado.</p></div><div className="roundCounter"><span>RONDA</span><b>{Math.min(data.round,6)}<small>/6</small></b></div></section>
 <section className="courtPicker">{data.current.map((m,i)=><button className={i===selected?"court active":"court"} onClick={()=>{setSelected(i);setEvents([]);setFinished(false)}} key={i}><span>CANCHA {m.court}</span><strong>{data.players.find(p=>p.id===m.a)?.name.split(" ")[0]} / {data.players.find(p=>p.id===m.b)?.name.split(" ")[0]}</strong><b>{m.scoreA} — {m.scoreB}</b></button>)}</section>
 {match&&<section className="scoreCard"><div className="courtLabel">CANCHA {match.court} · {finished?"RESULTADO CONFIRMADO":"PARTIDO EN JUEGO"}</div><div className="teams"><div className="team"><div className="teamAvatars">{A.map(p=><span key={p?.id}>{p?.name.split(" ").map(x=>x[0]).join("")}</span>)}</div><h2>{A.map(p=>p?.name.split(" ")[0]).join(" / ")}</h2><div className="scoreBig">{match.scoreA}</div><small>{A.map(p=>p?.level).join(" · ")}</small></div><div className="versus">VS<div>•</div></div><div className="team"><div className="teamAvatars">{B.map(p=><span key={p?.id}>{p?.name.split(" ").map(x=>x[0]).join("")}</span>)}</div><h2>{B.map(p=>p?.name.split(" ")[0]).join(" / ")}</h2><div className="scoreBig">{match.scoreB}</div><small>{B.map(p=>p?.level).join(" · ")}</small></div></div>
 <div className="scoreActions"><button className="scoreButton" disabled={finished} onClick={()=>add(0)}>+1 PUNTO<br/><small>{A.map(p=>p?.name.split(" ")[0]).join(" / ")}</small></button><button className="scoreButton" disabled={finished} onClick={()=>add(1)}>+1 PUNTO<br/><small>{B.map(p=>p?.name.split(" ")[0]).join(" / ")}</small></button></div>
 <div className="utilityActions"><button className="secondary" onClick={undo} disabled={!events.length||finished}><Undo2 size={17}/> Deshacer último punto</button><button className="secondary" onClick={clear} disabled={finished}><RotateCcw size={17}/> Reiniciar partido</button><button className="secondary" onClick={()=>setShowStats(v=>!v)}><Zap size={17}/> {showStats?"Ocultar":"Ver"} estadísticas</button></div>
 {showStats&&<div className="miniStats"><div><span>PUNTOS CARGADOS</span><strong>{events.length}</strong></div><div><span>DIFERENCIA</span><strong>{Math.abs(match.scoreA-match.scoreB)}</strong></div><div><span>ESTADO</span><strong>{finished?"CERRADO":"EN JUEGO"}</strong></div></div>}
 {!finished?<button className="finishButton" onClick={finish}><CheckCircle2 size={19}/> FINALIZAR Y CONFIRMAR RESULTADO</button>:<div className="confirmed"><CheckCircle2 size={22}/><div><strong>Resultado confirmado</strong><span>{match.scoreA} — {match.scoreB} · Guardado en el piloto</span></div></div>}
 </section>}
 <section className="liveNote"><strong>Prueba piloto</strong><span>Este Live Score usa los datos guardados en el dispositivo. El próximo paso es conectarlo al motor Supabase para que todos vean el resultado en tiempo real.</span></section>
 </main>
}
