"use client";
import Link from "next/link";
import { Flag, Trophy, Users, CalendarDays, GitBranch, Share2, ChevronRight } from "lucide-react";

const dates=[
 {name:"CAP · Fecha 1",date:"15 MAR",venue:"Club Padel Norte",cat:"6ta Masculino",status:"FINALIZADO"},
 {name:"CAP · Fecha 2",date:"29 MAR",venue:"Arena Padel",cat:"6ta Masculino",status:"FINALIZADO"},
 {name:"CAP · Fecha 3",date:"12 ABR",venue:"Club Central",cat:"6ta Masculino",status:"EN VIVO"},
 {name:"CAP · Fecha 4",date:"26 ABR",venue:"Padel Center",cat:"6ta Masculino",status:"PRÓXIMA"}
];
const pairs=[
 {seed:1,name:"Pérez / Gómez",rating:1530,points:420},
 {seed:2,name:"Díaz / López",rating:1491,points:365},
 {seed:3,name:"Ruiz / Fernández",rating:1473,points:318},
 {seed:4,name:"Silva / Torres",rating:1450,points:274}
];
export default function CAP(){
 const share=async()=>{const data={title:"Circuito Argentino de Pádel · CAP",text:"Mirá el CAP en ARGENPADEL",url:window.location.href};if(navigator.share)await navigator.share(data);else await navigator.clipboard?.writeText(window.location.href)};
 return <main style={{maxWidth:1120,margin:"0 auto",padding:20}}>
  <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:15,marginBottom:24}}><Link href="/torneos">← Torneos</Link><div className="brand"><Trophy size={22}/> ARGEN<span>PADEL</span></div><button className="secondary" onClick={share}><Share2 size={16}/> Compartir CAP</button></header>
  <section className="homeHero" style={{minHeight:280}}><div className="homeHeroText"><div className="eyebrow">CIRCUITO ARGENTINO DE PÁDEL · CAP</div><h1>El circuito competitivo<br/><em>de ARGENPADEL.</em></h1><p>Temporada, ranking, parejas, cuadros, puntos, rivalidades y campeones en un solo circuito.</p><div style={{display:"flex",gap:10,flexWrap:"wrap"}}><Link href="/cuadro" className="primary"><GitBranch size={17}/> Ver cuadro</Link><Link href="/categorias" className="secondary"><Trophy size={17}/> Ranking</Link></div></div></section>
  <section className="panel" style={{marginTop:18}}><div className="sectionHead"><div><div className="eyebrow">TEMPORADA</div><h2>Calendario CAP</h2></div><span className="badge">2026</span></div><div style={{display:"grid",gap:10}}>{dates.map(d=><div className="historyRow" key={d.name}><div className="roundPill">{d.date}</div><div className="grow"><strong>{d.name}</strong><small>{d.venue} · {d.cat}</small></div><b>{d.status}</b><ChevronRight size={16}/></div>)}</div></section>
  <section className="panel" style={{marginTop:18}}><div className="sectionHead"><div><div className="eyebrow">RANKING CAP · PAREJAS</div><h2>Clasificación del circuito</h2></div><Link href="/categorias" className="textButton">Ranking completo <ChevronRight size={15}/></Link></div><div style={{display:"grid",gap:8}}>{pairs.map(p=><div className="playerProfileRow" key={p.seed}><div className="badge">#{p.seed}</div><div className="grow"><strong>{p.name}</strong><small>{p.rating} PadelIQ · {p.points} puntos CAP</small></div><b>{p.points}</b></div>)}</div></section>
  <section className="stats" style={{marginTop:18}}><Stat n="8" t="categorías"/><Stat n="4" t="fechas"/><Stat n="52" t="semanas de vigencia"/><Stat n="∞" t="rivalidades"/></section>
  <footer style={{marginTop:24}}>CAP · Circuito Argentino de Pádel · ARGENPADEL</footer>
 </main>
}
function Stat({n,t}:{n:string,t:string}){return <div><strong>{n}</strong><small>{t}</small></div>}
