"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Camera, CheckCircle2, ChevronRight, GitBranch, History, MapPin, Megaphone, Search, ShieldCheck, Star, Trophy, Users, X } from "lucide-react";

type Player={id:number,name:string,level:string,rating:number,wins:number,points:number,photo:string,height?:string,weight?:string,age?:string,hand?:string,bestShot?:string};
type PairHistory={pairA:string;pairB:string;played:number;winsA:number;winsB:number;last:string;score:string};

const STORAGE="argenpadel-piloto-v4";
const homePhotos=[
  "https://images.unsplash.com/photo-1622163642998-1ea32b0bbc67?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1526232761682-d26e03ac148e?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1521412644187-c49fa049e84d?auto=format&fit=crop&w=1400&q=85"
];
const initialPlayers:Player[]=[
  {id:1,name:"Juan Pérez",level:"6ta",rating:1542,wins:8,points:92,photo:"https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=500&q=80",height:"1,78 m",weight:"78 kg",age:"32",hand:"Derecha",bestShot:"Bajada"},
  {id:2,name:"Pedro Gómez",level:"6ta",rating:1518,wins:7,points:86,photo:"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=500&q=80",height:"1,82 m",weight:"84 kg",age:"35",hand:"Derecha",bestShot:"Volea"},
  {id:3,name:"Carlos Díaz",level:"6ta",rating:1498,wins:7,points:81,photo:"https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=500&q=80",height:"1,76 m",weight:"75 kg",age:"29",hand:"Zurda",bestShot:"Smash"},
  {id:4,name:"Martín López",level:"6ta",rating:1487,wins:6,points:76,photo:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=500&q=80",height:"1,80 m",weight:"81 kg",age:"31",hand:"Derecha",bestShot:"Globo"},
  {id:5,name:"Nicolás Ruiz",level:"6ta",rating:1479,wins:6,points:71,photo:"https://images.unsplash.com/photo-1504593811423-6dd665756598?auto=format&fit=crop&w=500&q=80",height:"1,79 m",weight:"79 kg",age:"34",hand:"Derecha",bestShot:"Revés"},
  {id:6,name:"Lucas Fernández",level:"6ta",rating:1465,wins:5,points:67,photo:"https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&w=500&q=80",height:"1,85 m",weight:"88 kg",age:"37",hand:"Derecha",bestShot:"Remate"},
  {id:7,name:"Tomás Silva",level:"6ta",rating:1458,wins:5,points:62,photo:"https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=500&q=80",height:"1,74 m",weight:"73 kg",age:"27",hand:"Zurda",bestShot:"Víbora"},
  {id:8,name:"Santiago Torres",level:"6ta",rating:1441,wins:4,points:57,photo:"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=500&q=80",height:"1,81 m",weight:"82 kg",age:"33",hand:"Derecha",bestShot:"Bandeja"}
];
const pairs=[
  {name:"Pérez / Gómez",rating:1530,points:188,form:"W W L W",team:"Americano"},
  {name:"Díaz / López",rating:1491,points:171,form:"W W W L",team:"Americano"},
  {name:"Ruiz / Fernández",rating:1473,points:152,form:"L W W W",team:"Americano"},
  {name:"Silva / Torres",rating:1450,points:132,form:"W L L W",team:"Americano"}
];
const pairHistory:PairHistory[]=[
  {pairA:"Pérez / Gómez",pairB:"Díaz / López",played:4,winsA:3,winsB:1,last:"30/08/2026",score:"6-4 · 6-3"},
  {pairA:"Ruiz / Fernández",pairB:"Silva / Torres",played:3,winsA:1,winsB:2,last:"23/08/2026",score:"4-6 · 6-2 · 5-7"},
  {pairA:"Pérez / Gómez",pairB:"Ruiz / Fernández",played:2,winsA:2,winsB:0,last:"16/08/2026",score:"6-3 · 6-4"}
];

const tournaments=[
  {id:"atp-6ta",name:"Open Club Padel Norte",type:"TIPO ATP",cat:"6ta Masculino",status:"EN VIVO",round:"Semifinales",players:"16 parejas",date:"06 SEP",href:"/torneo-atp"},
  {id:"americano-6ta",name:"Domingo Americano · 6ta",type:"AMERICANO",cat:"6ta Masculino",status:"RONDA 4/6",round:"Clasificación por puntos",players:"8 parejas",date:"06 SEP",href:"/americano"},
  {id:"competicion-5ta",name:"COMPETICIÓN · 5ta",type:"COMPETICIÓN",cat:"5ta Mixto",status:"INSCRIPCIONES",round:"Comienza 13 SEP",players:"12 parejas",date:"13 SEP",href:"/nuevo-torneo"}
];

export default function Home(){
  const [photo,setPhoto]=useState(0);
  const [selectedPlayer,setSelectedPlayer]=useState<Player|null>(null);
  const [playerSearch,setPlayerSearch]=useState("");
  const [status,setStatus]=useState("checking");
  const [showSponsors,setShowSponsors]=useState(false);

  useEffect(()=>{const raw=localStorage.getItem(STORAGE);setStatus(raw?"piloto activo":"piloto listo")},[]);
  useEffect(()=>{const timer=setInterval(()=>setPhoto(p=>(p+1)%homePhotos.length),5000);return()=>clearInterval(timer)},[]);
  const players=useMemo(()=>initialPlayers.filter(p=>`${p.name} ${p.level}`.toLowerCase().includes(playerSearch.toLowerCase())),[playerSearch]);
  const featured=initialPlayers[0];

  return <main>
    <header>
      <div className="brand"><Trophy size={24}/> ARGEN<span>PADEL</span></div>
      <div className="headerActions">
        <Link href="/nuevo-torneo" className="help"><Trophy size={17}/> Crear torneo</Link>
        <Link href="/comercial" className="help"><ShieldCheck size={17}/> Comercial</Link>
      </div>
    </header>

    <section className="homeHero" style={{backgroundImage:`linear-gradient(90deg,rgba(5,8,18,.86),rgba(5,8,18,.28)),url(${homePhotos[photo]})`,backgroundSize:"cover",backgroundPosition:"center"}}>
      <div className="homeHeroText">
        <div className="eyebrow">EL TERCER TIEMPO · ARGENPADEL</div>
        <h1>Donde termina el partido,<br/><em>empieza la experiencia.</em></h1>
        <p>Fixture, resultados, rankings, rivalidades, fotos y sponsors en una sola pantalla.</p>
        <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
          <Link href="/torneos" className="primary"><Activity size={18}/> Ver torneos <ArrowRight size={16}/></Link>
          <Link href="/cuadro" className="secondary"><GitBranch size={17}/> Cuadro + tabla</Link>
        </div>
      </div>
      <div className="homeLive"><div className="live"><span/> EN VIVO</div><strong>Open Club Padel Norte</strong><b>SF<small> · HOY</small></b><label>SEMIFINALES · 6TA</label></div>
    </section>

    <section className="homeGrid" style={{marginTop:18}}>
      <div className="panel" style={{margin:0}}>
        <div className="sectionHead"><div><div className="eyebrow">TORNEOS ACTIVOS</div><h2>Todo lo importante, arriba del inicio</h2></div><Link href="/torneos" className="textButton">Ver todos <ChevronRight size={15}/></Link></div>
        <div style={{display:"grid",gap:12}}>{tournaments.map(t=><div key={t.id} className="match" style={{display:"grid",gridTemplateColumns:"1fr auto",alignItems:"center",margin:0}}>
          <div><span>{t.type} · {t.cat}</span><strong>{t.name}</strong><small>{t.date} · {t.players} · {t.round}</small></div>
          <div style={{textAlign:"right",display:"grid",gap:7}}><b>{t.status}</b><label style={{display:"flex",alignItems:"center",gap:7,justifyContent:"flex-end",fontSize:12}}><input type="checkbox" aria-label={`Seleccionar ${t.name}`} onChange={()=>{}}/> SELECCIONAR</label><Link href={t.id==="americano-6ta"?"/cuadro":t.href} className="primary" style={{justifyContent:"center"}}>Cuadro + tabla <ChevronRight size={15}/></Link></div>
        </div>)}</div>
      </div>
      <div className="adStack">
        <div className="sponsor platinum"><Megaphone size={18}/><div><span>SPONSOR PLATINUM</span><strong>Marca principal</strong><small>Hero + Live Score + naming</small></div><ChevronRight/></div>
        <div className="sponsor gold"><Star size={18}/><div><span>SPONSOR ORO</span><strong>Marca destacada</strong><small>Perfil + partido + crónica</small></div><ChevronRight/></div>
        <div className="sponsor silver"><Megaphone size={18}/><div><span>SPONSOR PLATA</span><strong>Espacio comercial</strong><small>Galería + tablas + footer</small></div><ChevronRight/></div>
        <button className="secondary" onClick={()=>setShowSponsors(true)}>Administrar sponsors <ShieldCheck size={16}/></button>
      </div>
    </section>

    <section className="panel" style={{marginTop:18}}>
      <div className="sectionHead"><div><div className="eyebrow">FIXTURE INSTANTÁNEO</div><h2>El partido que se viene</h2></div><Link href="/cuadro" className="textButton">Abrir cuadro <GitBranch size={15}/></Link></div>
      <div className="duoGrid">{[
        ["SF1","Pérez / Gómez","Díaz / López","18:30","Cancha 1"],
        ["SF2","Ruiz / Fernández","Silva / Torres","19:15","Cancha 2"],
      ].map(([round,a,b,time,court])=><div className="duoCard" key={round}><div className="duoHeader"><span>{round} · {court}</span><small>{time}</small></div><div className="duoNames"><strong>{a}</strong><strong>{b}</strong></div><div className="duoVs">VS</div><div style={{display:"flex",justifyContent:"space-between",fontSize:12}}><span>Prob. PadelIQ</span><b>{round==="SF1"?"64%":"53%"}</b></div></div>)} </div>
    </section>

    <section className="panel" style={{marginTop:18}}>
      <div className="sectionHead"><div><div className="eyebrow">RIVALIDADES</div><h2>Historial entre las mismas parejas</h2></div><Link href="/historial-parejas" className="textButton">Ver historial completo <History size={15}/></Link></div>
      <p className="muted">Cada vez que dos parejas vuelven a enfrentarse, ARGENPADEL conserva el antecedente. Esto genera rivalidades, estadísticas y contexto antes del saque.</p>
      <div style={{display:"grid",gap:10}}>{pairHistory.map((h,i)=><div className="historyRow" key={i}><div className="roundPill">{h.played}X</div><div className="grow"><strong>{h.pairA}</strong><small>vs {h.pairB} · Último: {h.last}</small></div><div style={{textAlign:"right"}}><strong>{h.winsA} — {h.winsB}</strong><small>{h.score}</small></div></div>)}</div>
    </section>

    <section className="panel" style={{marginTop:18}}>
      <div className="sectionHead"><div><div className="eyebrow">JUGADORES</div><h2>Todos en lista · una ficha general por jugador</h2></div><span className="badge">{players.length} perfiles</span></div>
      <div style={{display:"flex",gap:10,marginBottom:14,flexWrap:"wrap"}}><div className="searchBox" style={{display:"flex",alignItems:"center",gap:8,flex:1,minWidth:240}}><Search size={16}/><input value={playerSearch} onChange={e=>setPlayerSearch(e.target.value)} placeholder="Buscar jugador..." style={{border:0,outline:0,background:"transparent",width:"100%"}}/></div><Link href="/categorias" className="secondary">Ranking completo <ArrowRight size={15}/></Link></div>
      <div style={{display:"grid",gap:8}}>{players.map((p,i)=><button key={p.id} onClick={()=>setSelectedPlayer(p)} className="playerProfileRow" style={{width:"100%",textAlign:"left",border:0,cursor:"pointer"}}><img src={p.photo} alt={p.name}/><div className="grow"><strong>#{i+1} · {p.name}</strong><small>{p.level} · {p.wins} victorias · {p.points} puntos · {p.rating} PadelIQ</small></div><div className="badge">Ver ficha <ChevronRight size={13}/></div></button>)}</div>
    </section>

    <section className="panel" style={{marginTop:18}}>
      <div className="sectionHead"><div><div className="eyebrow">COMERCIAL</div><h2>Una plataforma pensada para crecer</h2></div><Link href="/comercial" className="textButton">Ver planes <ArrowRight size={15}/></Link></div>
      <div className="stats"><Stat n="BRONCE" t="1 torneo / mes"/><Stat n="PLATA" t="2 torneos / mes"/><Stat n="ORO" t="4 torneos / mes"/><Stat n="PRO" t="ilimitado"/></div>
      <p className="muted" style={{marginTop:12}}>Cada plan puede habilitar más torneos, sponsors, automatizaciones y analítica. La administración comercial queda separada del panel deportivo del club.</p>
    </section>

    <section className="venue" style={{marginTop:18}}><div className="venueCopy"><div className="eyebrow">SEDE</div><h2>Club Padel Norte</h2><p><MapPin size={16}/> Buenos Aires · 4 canchas · Bar & tercer tiempo</p><Link href="/nuevo-torneo" className="primary"><Trophy size={17}/> Organizar aquí</Link></div><div className="fakeMap"><div className="mapRoad r1"/><div className="mapRoad r2"/><div className="mapRoad r3"/><div className="mapWater"/><div className="mapPin"><MapPin size={28}/><span>Club Padel Norte</span></div><small>SEDE VERIFICADA · {status.toUpperCase()}</small></div></section>

    <footer style={{display:"grid",gap:12}}><div>ARGENPADEL · Competencia · comunidad · sponsors · datos</div><div style={{display:"flex",gap:14,flexWrap:"wrap"}}><Link href="/historial-parejas">Rivalidades</Link><Link href="/categorias">Ranking</Link><Link href="/comercial">Plan comercial</Link></div></footer>

    {selectedPlayer&&<div className="modal" onClick={()=>setSelectedPlayer(null)}><div className="modalBox" onClick={e=>e.stopPropagation()}><div style={{display:"flex",justifyContent:"space-between",gap:12}}><div><div className="eyebrow">FICHA GENERAL</div><h2>{selectedPlayer.name}</h2><p className="muted">{selectedPlayer.level} · {selectedPlayer.rating} PadelIQ</p></div><button className="help" onClick={()=>setSelectedPlayer(null)}><X size={17}/></button></div><div style={{display:"flex",gap:14,alignItems:"center",margin:"14px 0"}}><img src={selectedPlayer.photo} alt={selectedPlayer.name} style={{width:84,height:84,borderRadius:"50%",objectFit:"cover"}}/><div className="stats" style={{flex:1}}><Stat n={String(selectedPlayer.points)} t="Puntos"/><Stat n={String(selectedPlayer.wins)} t="Victorias"/><Stat n="+" t="Evolución"/></div></div><div className="profileChips"><span>Altura {selectedPlayer.height}</span><span>Peso {selectedPlayer.weight}</span><span>{selectedPlayer.age} años</span><span>{selectedPlayer.hand}</span><span>Mejor golpe: {selectedPlayer.bestShot}</span></div><div style={{display:"grid",gap:8,marginTop:16}}><Link href="/categorias" className="primary">Ver ranking <ArrowRight size={15}/></Link><Link href="/historial-parejas" className="secondary">Ver historial de parejas <History size={15}/></Link></div></div></div>}
    {showSponsors&&<div className="modal" onClick={()=>setShowSponsors(false)}><div className="modalBox" onClick={e=>e.stopPropagation()}><div style={{display:"flex",justifyContent:"space-between"}}><div><div className="eyebrow">CONTROL COMERCIAL</div><h2>Administración de sponsors</h2></div><button className="help" onClick={()=>setShowSponsors(false)}><X size={17}/></button></div><div className="guide"><b>1</b>Asignar sponsor a torneo, categoría o club</div><div className="guide"><b>2</b>Elegir ubicación: Home, Live Score, ficha, galería o footer</div><div className="guide"><b>3</b>Definir impresiones, vigencia y métricas</div><div className="guide"><b>4</b>Activar / pausar desde el panel comercial</div><Link href="/comercial" className="primary wide">Abrir panel comercial <ArrowRight size={16}/></Link></div></div>}
  </main>
}

function Stat({n,t}:{n:string,t:string}){return <div><strong>{n}</strong><small>{t}</small></div>}
