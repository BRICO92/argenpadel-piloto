"use client";
import Link from "next/link";
import { ArrowLeft, Trophy, ListOrdered, ChevronRight, Medal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import styles from "./cuadro.module.css";

type Player={id:number,name:string,level:string,rating:number,wins:number,points:number};
type FirstRoundMatch={a:Player;b:Player;seedA:number;seedB:number};
type NextRoundMatch={a:string;b:string};
type BracketMatch=FirstRoundMatch|NextRoundMatch;

const fallback:Player[]=[
 {id:1,name:"Juan Pérez / Pedro Gómez",level:"6ta",rating:1542,wins:6,points:96},
 {id:2,name:"Carlos Díaz / Martín López",level:"6ta",rating:1518,wins:5,points:88},
 {id:3,name:"Nicolás Ruiz / Lucas Fernández",level:"6ta",rating:1498,wins:5,points:83},
 {id:4,name:"Tomás Silva / Santiago Torres",level:"6ta",rating:1487,wins:4,points:76},
 {id:5,name:"Agustín Sosa / Federico Benítez",level:"6ta",rating:1479,wins:4,points:70},
 {id:6,name:"Matías Acosta / Gonzalo Peralta",level:"6ta",rating:1465,wins:3,points:63},
 {id:7,name:"Franco Molina / Ezequiel Ríos",level:"6ta",rating:1458,wins:2,points:54},
 {id:8,name:"Ramiro Castro / Sebastián Vidal",level:"6ta",rating:1441,wins:1,points:46},
];

const STORAGE="argenpadel-piloto-v4";
const roundNames=(size:number)=>size===16?["Octavos de final","Cuartos de final","Semifinales","Final"]:size===8?["Cuartos de final","Semifinales","Final"]:["Semifinales","Final"];
const seedOrder=(ranking:Player[],size:number):FirstRoundMatch[]=>{
 const selected=ranking.slice(0,size);
 const pairs:FirstRoundMatch[]=[];
 for(let i=0;i<size/2;i++) pairs.push({a:selected[i],b:selected[size-1-i],seedA:i+1,seedB:size-i});
 return pairs;
};

export default function Cuadro(){
 const [storedPlayers,setStoredPlayers]=useState<Player[]|null>(null);
 useEffect(()=>{
  try{
   const d=JSON.parse(localStorage.getItem(STORAGE)||"{}");
   if(Array.isArray(d.players)&&d.players.length) setStoredPlayers(d.players);
  }catch{}
 },[]);
 const ranking=useMemo(()=>[...(storedPlayers?.length?storedPlayers:fallback)].sort((a,b)=>b.points-a.points||b.wins-a.wins||b.rating-a.rating),[storedPlayers]);
 const size=ranking.length>=16?16:ranking.length>=8?8:4;
 const names=roundNames(size);
 const first=seedOrder(ranking,size);
 const later:NextRoundMatch[][]=names.slice(1).map((_,roundIndex)=>{
  const count=Math.floor(size/2**(roundIndex+2));
  return Array.from({length:Math.max(1,count)},(_,i)=>({a:`Ganador cruce ${i*2+1}`,b:`Ganador cruce ${i*2+2}`}));
 });
 const rounds:BracketMatch[][]=[first,...later];

 return <main className={styles.page}>
  <header>
   <Link href="/" className={styles.back}><ArrowLeft size={18}/> Volver</Link>
   <div className={styles.brand}><Trophy size={23}/> ARGEN<span>PADEL</span></div>
   <div className={styles.headerActions}><Link href="/etapa-clasificacion" className={styles.classification}><ListOrdered size={17}/> Ver clasificación</Link></div>
  </header>

  <section className={styles.hero}>
   <div>
    <div className="eyebrow">AMERICANO · 6TA · CUADRO FINAL</div>
    <h1>El <em>Cuadro</em></h1>
    <p>El ranking de la etapa define la siembra. Desde acá se sigue el camino de cada pareja hasta el campeón.</p>
   </div>
   <div className={styles.heroBadge}><span>PAREJAS CLASIFICADAS</span><b>{size}</b><small>siembra 1 → {size}</small></div>
  </section>

  <section className={styles.boardShell}>
   <div className={styles.boardTop}>
    <div><div className="eyebrow">CUADRO DE ELIMINACIÓN DIRECTA</div><h2>Camino al título</h2></div>
    <div className={styles.legend}><span className={styles.dot}/> Clasificación cerrada <i>•</i> Mejor siembra enfrenta peor siembra</div>
   </div>

   <div className={styles.board}>
    {rounds.map((round,ri)=><section className={`${styles.round} ${ri===rounds.length-1?styles.finalRound:""}`} key={names[ri]}>
     <div className={styles.roundHeader}><span>{String(ri+1).padStart(2,"0")}</span><strong>{names[ri]}</strong><small>{round.length} {round.length===1?"cruce":"cruces"}</small></div>
     <div className={styles.roundMatches}>
      {round.map((match,mi)=>{
       const firstRound=ri===0 && "seedA" in match;
       const matchA=match.a;
       const matchB=match.b;
       return <div className={styles.match} key={`${ri}-${mi}`}>
        <div className={styles.matchLabel}>{firstRound?`SIEMBRA ${match.seedA} vs ${match.seedB}`:`CRUCE ${mi+1}`}</div>
        <div className={styles.team}>
         <span className={styles.seed}>{firstRound?match.seedA:""}</span>
         <strong>{typeof matchA==="string"?matchA:matchA.name}</strong>
         <b>{typeof matchA==="string"?"":matchA.points}</b>
        </div>
        <div className={styles.team}>
         <span className={styles.seed}>{firstRound?match.seedB:""}</span>
         <strong>{typeof matchB==="string"?matchB:matchB.name}</strong>
         <b>{typeof matchB==="string"?"":matchB.points}</b>
        </div>
        {ri<rounds.length-1&&<ChevronRight className={styles.connectorIcon} size={17}/>} 
       </div>;
      })}
     </div>
    </section>)}
   </div>

   <div className={styles.champion}><Medal size={20}/><div><span>OBJETIVO DEL CUADRO</span><strong>CAMPEÓN DEL TORNEO</strong></div><Trophy size={25}/></div>
  </section>

  <section className={styles.bottomInfo}>
   <div><span>FORMATO</span><b>Eliminación directa</b></div>
   <div><span>CLASIFICACIÓN</span><b>{size} parejas</b></div>
   <div><span>ORDEN</span><b>Por puntos + PadelIQ</b></div>
   <Link href="/etapa-clasificacion" className={styles.primary}>Volver a clasificación <ChevronRight size={16}/></Link>
  </section>
  <footer>ARGENPADEL · Clasificación → Siembra → Cuadro → Campeón</footer>
 </main>
}