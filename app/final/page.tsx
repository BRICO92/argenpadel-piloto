"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Trophy, ArrowLeft, Medal, RotateCcw } from "lucide-react";

type Player={id:number,name:string,level:string,rating:number,wins:number,points:number};
type Match={court:number,a:number,b:number,c:number,d:number,scoreA:number,scoreB:number};
type RoundRecord={round:number,matches:Match[]};
const initialPlayers:Player[]=[
{id:1,name:"Juan Pérez",level:"6ta",rating:1542,wins:0,points:0},{id:2,name:"Pedro Gómez",level:"6ta",rating:1518,wins:0,points:0},{id:3,name:"Carlos Díaz",level:"6ta",rating:1498,wins:0,points:0},{id:4,name:"Martín López",level:"6ta",rating:1487,wins:0,points:0},{id:5,name:"Nicolás Ruiz",level:"6ta",rating:1479,wins:0,points:0},{id:6,name:"Lucas Fernández",level:"6ta",rating:1465,wins:0,points:0},{id:7,name:"Tomás Silva",level:"6ta",rating:1458,wins:0,points:0},{id:8,name:"Santiago Torres",level:"6ta",rating:1441,wins:0,points:0}];
const STORAGE="argenpadel-piloto-v4";
export default function FinalPage(){
 const [players,setPlayers]=useState<Player[]>(initialPlayers); const [history,setHistory]=useState<RoundRecord[]>([]); const [meId,setMeId]=useState(1);
 useEffect(()=>{try{const raw=localStorage.getItem(STORAGE);if(raw){const d=JSON.parse(raw);setPlayers(d.players||initialPlayers);setHistory(d.history||[]);setMeId(d.meId||1)}}catch{}},[]);
 const ranking=useMemo(()=>[...players].sort((a,b)=>b.points-a.points||b.rating-a.rating),[players]);
 const totalMatches=history.reduce((n,r)=>n+r.matches.length,0); const champion=ranking[0];
 return <main className="finalPage"><header><Link href="/" className="backLink"><ArrowLeft size={18}/> Volver al torneo</Link><div className="brand"><Trophy size={24}/> ARGEN<span>PADEL</span></div><div/></header>
 <section className="finalHero"><div className="eyebrow">RESULTADO OFICIAL · TORNEO PILOTO</div><h1>🏆 Torneo finalizado</h1><p>6 rondas · 8 jugadores · {totalMatches} duelos registrados</p></section>
 {champion&&<section className="podium"><div className="eyebrow">CAMPEÓN DEL PILOTO</div><div className="champion"><div className="championMedal"><Trophy size={34}/></div><div><h2>{champion.name}</h2><p>{champion.level} · {champion.points} puntos · {champion.wins} victorias</p></div></div></section>}
 <section className="finalPanel"><div className="sectionHead"><div><div className="eyebrow">CLASIFICACIÓN FINAL</div><h2>Ranking del torneo</h2></div><span className="badge">6 / 6 rondas</span></div>{ranking.map((p,i)=><div className={`finalRow ${i<3?"topRow":""}`} key={p.id}><div className="position">{i===0?<Trophy size={19}/>:i===1?<Medal size={19}/>:i===2?<Medal size={19}/>:`#${i+1}`}</div><div className="avatar">{p.name.split(" ").map(x=>x[0]).join("").slice(0,2)}</div><div className="grow"><strong>{p.name}{p.id===meId?<span className="youBadge"> YO</span>:null}</strong><small>{p.level} · {p.wins} victorias</small></div><div className="finalNumber"><strong>{p.points}</strong><small>puntos</small></div><div className="finalNumber secondary"><strong>{p.rating}</strong><small>PadelIQ</small></div></div>)}</section>
 <section className="finalActions"><Link href="/" className="primary">Volver al torneo</Link><button className="secondary" onClick={()=>{if(confirm("¿Querés reiniciar el piloto? Esto borra los resultados guardados en este dispositivo.")){localStorage.removeItem(STORAGE);location.href="/"}}}><RotateCcw size={17}/> Reiniciar piloto</button></section>
 <footer>ARGENPADEL · Resultado final del piloto · Guardado en este dispositivo</footer></main>
}
