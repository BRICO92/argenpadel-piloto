"use client";

import Link from "next/link";
import { Building2, ChevronRight, Trophy, Users, CalendarDays, BarChart3, Settings, Share2 } from "lucide-react";

const club = { name: "Club Padel Norte", city: "Buenos Aires", courts: 4, players: 128, activeTournaments: 3 };

export default function ClubPage() {
  return <main className="panel" style={{ maxWidth: 1100, margin: "24px auto" }}>
    <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:16,marginBottom:24}}>
      <div className="brand"><Trophy size={24}/> ARGEN<span>PADEL</span></div>
      <span className="badge">APP OFICIAL DEL CLUB</span>
    </header>

    <section className="homeHero" style={{padding:28,marginBottom:18}}>
      <div className="homeHeroText">
        <div className="eyebrow">TU CLUB · EXPERIENCIA PERSONALIZADA</div>
        <h1>{club.name}</h1>
        <p>{club.city} · {club.courts} canchas · {club.players} jugadores vinculados</p>
        <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
          <Link href="/nuevo-torneo" className="primary"><CalendarDays size={17}/> Crear torneo</Link>
          <button className="secondary" onClick={() => navigator.share?.({title: club.name, text: `La app oficial de ${club.name}`})}><Share2 size={17}/> Compartir club</button>
        </div>
      </div>
    </section>

    <div className="stats" style={{marginBottom:18}}>
      <Stat n={String(club.players)} t="Jugadores"/><Stat n={String(club.activeTournaments)} t="Torneos activos"/><Stat n={String(club.courts)} t="Canchas"/><Stat n="24/7" t="App del club"/>
    </div>

    <div className="homeGrid">
      <Card href="/torneos" icon={<CalendarDays/>} title="Torneos del club" text="Calendario, inscripciones, cuadros, Live Score y campeones." />
      <Card href="/categorias" icon={<Trophy/>} title="Ranking del club" text="PadelIQ individual, categorías y ranking de parejas." />
      <Card href="/vinculacion" icon={<Users/>} title="Jugadores" text="Padrón, vinculación, redes sociales y fichas personales." />
      <Card href="/comercial" icon={<BarChart3/>} title="Sponsors y métricas" text="Inventario comercial, campañas, impresiones y rendimiento." />
    </div>

    <section className="panel" style={{marginTop:18}}>
      <div className="eyebrow">IDENTIDAD DEL CLUB</div>
      <h2>La misma esencia, tu propia casa</h2>
      <p className="muted">Cada contratación debe poder tener nombre, logo, colores, portada, dominio o subdominio, menú, sponsors y contenidos propios. Los jugadores ven primero la actividad de su club y no un mercado abierto de clubes.</p>
      <div className="guide"><b>1</b> Marca y portada del club</div>
      <div className="guide"><b>2</b> Menú y módulos contratados</div>
      <div className="guide"><b>3</b> Jugadores y competencias privadas del club</div>
      <div className="guide"><b>4</b> Administración, sponsors y métricas</div>
    </section>
  </main>;
}

function Stat({n,t}:{n:string,t:string}) { return <div><strong>{n}</strong><small>{t}</small></div>; }
function Card({href,icon,title,text}:{href:string,icon:React.ReactNode,title:string,text:string}) { return <Link href={href} className="panel" style={{margin:0,textDecoration:"none"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>{icon}<ChevronRight/></div><h3>{title}</h3><p className="muted">{text}</p></Link>; }
