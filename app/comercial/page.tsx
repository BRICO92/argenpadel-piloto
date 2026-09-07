"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BarChart3, Check, Megaphone, Pause, Play, Plus, ShieldCheck, Target, Trophy, Users } from "lucide-react";

const plans=[
 {name:"BRONCE",torneos:"1 torneo / mes",price:"Plan inicial",features:["Gestión de torneo","Fixture + Live Score","Ranking y PadelIQ","Soporte básico"]},
 {name:"PLATA",torneos:"2 torneos / mes",price:"Plan crecimiento",features:["Todo Bronce","Sponsors en páginas clave","Galería y tercer tiempo","Analítica del torneo"]},
 {name:"ORO",torneos:"4 torneos / mes",price:"Plan destacado",features:["Todo Plata","Mayor presencia de sponsors","Crónicas y contenidos","Analítica comercial"]},
 {name:"PRO",torneos:"Ilimitado",price:"Plan profesional",features:["Torneos ilimitados","Multi-club / operación avanzada","Sponsors y campañas avanzadas","Analítica y soporte prioritario"]}
];

export default function Comercial(){
 const [active,setActive]=useState(true);
 return <main>
  <header><div className="brand"><Trophy size={24}/> ARGEN<span>PADEL</span></div><div className="headerActions"><Link href="/" className="help"><ArrowLeft size={17}/> Volver al Home</Link></div></header>
  <section className="subHero"><div><div className="eyebrow">MODELO COMERCIAL</div><h1>ARGENPADEL <em>para clubes</em></h1><p>Una plataforma deportiva que también vende visibilidad, comunidad y rendimiento comercial.</p></div><div className="subHeroStat"><span>PLANES</span><b>4</b></div></section>
  <section className="panel"><div className="sectionHead"><div><div className="eyebrow">SUSCRIPCIONES</div><h2>Elegí el nivel de operación del club</h2></div><span className="badge">Escalable</span></div><div className="stats" style={{marginBottom:18}}>{plans.map(p=><div key={p.name}><strong>{p.name}</strong><small>{p.torneos}</small></div>)}</div><div className="duoGrid">{plans.map((p,i)=><article className="duoCard" key={p.name} style={{minHeight:250}}><div className="duoHeader"><span>{p.name}</span><small>{p.price}</small></div><h3 style={{margin:"16px 0 8px"}}>{p.torneos}</h3><div style={{display:"grid",gap:8}}>{p.features.map(f=><div key={f} style={{display:"flex",gap:7,alignItems:"center"}}><Check size={15}/>{f}</div>)}</div><button className={i===3?"primary":"secondary"} style={{marginTop:18,width:"100%"}}>Elegir {p.name}</button></article>)}</div></section>
  <section className="panel" style={{marginTop:18}}><div className="sectionHead"><div><div className="eyebrow">SPONSORS</div><h2>Inventario publicitario administrable</h2></div><button className="secondary" onClick={()=>setActive(v=>!v)}>{active?<Pause size={16}/>:<Play size={16}/>} {active?"Pausar campaña":"Activar campaña"}</button></div><p className="muted">El administrador puede vender espacios por torneo, club, categoría o campaña. Cada sponsor tiene ubicación, vigencia, prioridad e indicadores.</p><div className="stats"><Stat n="PLATINUM" t="Home + Live Score + naming"/><Stat n="ORO" t="Partido + ficha + crónica"/><Stat n="PLATA" t="Galería + tablas + footer"/><Stat n="MÉTRICAS" t="Impresiones + clics"/></div></section>
  <section className="panel" style={{marginTop:18}}><div className="sectionHead"><div><div className="eyebrow">UBICACIONES RECOMENDADAS</div><h2>Que la publicidad se vea sin molestar</h2></div><span className="badge">Premium</span></div><div style={{display:"grid",gap:10}}>{[
   ["HOME HERO","Platinum","Máxima visibilidad: marca sobre foto/video del torneo."],
   ["TORNEOS ACTIVOS","Oro / Plata","Sponsor asociado al torneo que el usuario está mirando."],
   ["LIVE SCORE","Platinum / Oro","Marca junto al partido en vivo y al resultado."],
   ["FICHA DE JUGADOR","Oro","Sponsor contextual dentro de la ficha y estadísticas."],
   ["CUADRO + TABLA","Plata","Presencia discreta en zonas de clasificación."],
   ["GALERÍA / TERCER TIEMPO","Plata","Contenido de marca, fotos y activaciones."],
 ].map(([place,tier,desc])=><div className="historyRow" key={place}><div className="roundPill">AD</div><div className="grow"><strong>{place}</strong><small>{tier} · {desc}</small></div><Target size={17}/></div>)}</div></section>
  <section className="panel" style={{marginTop:18}}><div className="sectionHead"><div><div className="eyebrow">PANEL DE RENDIMIENTO</div><h2>Lo que el club podrá medir</h2></div></div><div className="stats"><Stat n="TORNEOS" t="realizados / mes"/><Stat n="JUGADORES" t="activos"/><Stat n="PARTIDOS" t="cargados"/><Stat n="SPONSORS" t="activos"/></div><div className="quickActions" style={{marginTop:16}}><button className="primary"><BarChart3 size={17}/> Ver dashboard comercial</button><button className="secondary"><Megaphone size={17}/> Nueva campaña</button><button className="secondary"><Users size={17}/> Gestionar clubes</button><button className="secondary"><ShieldCheck size={17}/> Permisos</button></div></section>
  <footer>ARGENPADEL · Panel comercial · planes, sponsors, campañas y rendimiento</footer>
 </main>
}
function Stat({n,t}:{n:string,t:string}){return <div><strong>{n}</strong><small>{t}</small></div>}
