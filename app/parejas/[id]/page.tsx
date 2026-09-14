"use client";

import Link from "next/link";
import { ArrowLeft, Trophy, Users, TrendingUp, Swords, Share2, ChevronRight } from "lucide-react";

const data = {
  "1": { name: "Juan Pérez / Pedro Gómez", category: "6ta · Masculino", padelIQ: 1528, points: 420, rank: 1, wins: 14, losses: 4, meetings: 7, titles: 2, form: ["V","V","V","P","V"], members: ["Juan Pérez", "Pedro Gómez"] },
  "2": { name: "Carlos Díaz / Martín López", category: "6ta · Masculino", padelIQ: 1492, points: 365, rank: 2, wins: 12, losses: 6, meetings: 6, titles: 1, form: ["V","P","V","V","P"], members: ["Carlos Díaz", "Martín López"] },
  "3": { name: "Nicolás Ruiz / Lucas Fernández", category: "6ta · Masculino", padelIQ: 1472, points: 318, rank: 3, wins: 10, losses: 8, meetings: 5, titles: 0, form: ["P","V","V","P","V"], members: ["Nicolás Ruiz", "Lucas Fernández"] },
  "4": { name: "Tomás Silva / Santiago Torres", category: "6ta · Masculino", padelIQ: 1451, points: 274, rank: 4, wins: 9, losses: 9, meetings: 4, titles: 0, form: ["V","P","P","V","P"], members: ["Tomás Silva", "Santiago Torres"] },
};

export default function ParejaProfile({ params }: { params: { id: string } }) {
  const pair = data[params.id as keyof typeof data] ?? data["1"];
  const share = async () => {
    const url = window.location.href;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: `${pair.name} · ARGENPADEL`, text: `Mirá la ficha de ${pair.name}`, url });
      } else if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(url);
        window.alert("Enlace de la pareja copiado.");
      }
    } catch {}
  };

  return <main style={{minHeight:"100vh",padding:"22px 5vw 40px",background:"#f7f8f5",color:"#17201d"}}>
    <header style={{maxWidth:1120,margin:"auto",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
      <Link href="/torneo" style={{display:"flex",gap:7,alignItems:"center",color:"inherit",textDecoration:"none",fontWeight:800}}><ArrowLeft size={17}/> Volver al torneo</Link>
      <div className="brand"><Trophy size={22}/> ARGEN<span>PADEL</span></div>
      <button type="button" className="secondary" onClick={share}><Share2 size={16}/> Compartir</button>
    </header>

    <section style={{maxWidth:1120,margin:"35px auto 18px",background:"white",border:"1px solid #e1e5e2",borderRadius:22,padding:28}}>
      <div className="eyebrow">FICHA DE PAREJA · {pair.category}</div>
      <h1 style={{fontSize:"clamp(34px,6vw,62px)",lineHeight:1,margin:"8px 0 12px"}}>{pair.name}</h1>
      <p className="muted">La pareja tiene identidad propia. Su historial queda separado del PadelIQ individual de cada jugador.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:16}}><span className="badge">Ranking #{pair.rank}</span><span className="badge">{pair.padelIQ} PadelIQ</span><span className="badge">{pair.points} puntos CAP</span></div>
    </section>

    <section style={{maxWidth:1120,margin:"18px auto",display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
      {[[pair.wins,"Victorias"],[pair.losses,"Derrotas"],[pair.meetings,"H2H registrados"],[pair.titles,"Títulos"]].map(([n,t])=><div className="panel" key={String(t)} style={{margin:0}}><strong style={{fontSize:30,display:"block"}}>{n}</strong><small>{t}</small></div>)}
    </section>

    <section style={{maxWidth:1120,margin:"18px auto",display:"grid",gridTemplateColumns:"1fr 1fr",gap:18}}>
      <div className="panel" style={{margin:0}}><div className="eyebrow">MIEMBROS</div><h2>Los dos jugadores</h2>{pair.members.map((member,i)=><Link href={`/jugadores/${i+1}`} key={member} style={{display:"flex",alignItems:"center",gap:12,padding:"14px 0",borderTop:"1px solid #edf0ee",textDecoration:"none",color:"inherit"}}><span style={{width:42,height:42,borderRadius:"50%",background:"#e8ece9",display:"grid",placeItems:"center",fontWeight:900}}>{member.split(" ").map(x=>x[0]).join("")}</span><strong style={{flex:1}}>{member}</strong><ChevronRight size={16}/></Link>)}</div>
      <div className="panel" style={{margin:0}}><div className="eyebrow">FORMA RECIENTE</div><h2>Últimos 5 partidos</h2><div style={{display:"flex",gap:8,margin:"18px 0"}}>{pair.form.map((v,i)=><span key={i} style={{width:42,height:42,borderRadius:"50%",display:"grid",placeItems:"center",fontWeight:900,background:v==="V"?"#dfe9e2":"#f0e2e0"}}>{v}</span>)}</div><p className="muted">La racha acompaña al ranking y ayuda a entender el momento actual de la dupla.</p></div>
    </section>

    <section style={{maxWidth:1120,margin:"18px auto",display:"grid",gridTemplateColumns:"1.2fr .8fr",gap:18}}>
      <div className="panel" style={{margin:0}}><div className="eyebrow">RIVALIDADES</div><h2>Historial contra otras parejas</h2><div style={{display:"grid",gap:10}}><div className="historyRow"><Swords size={17}/><div className="grow"><strong>Pérez / Gómez vs Díaz / López</strong><small>4 enfrentamientos · 3–1 · último 6-4 / 6-3</small></div><b>3–1</b></div><div className="historyRow"><Swords size={17}/><div className="grow"><strong>Pérez / Gómez vs Ruiz / Fernández</strong><small>2 enfrentamientos · 2–0 · último 6-3 / 6-4</small></div><b>2–0</b></div></div><Link href="/historial-parejas" className="secondary" style={{marginTop:14,width:"max-content"}}>Ver todas las rivalidades <ChevronRight size={15}/></Link></div>
      <div className="panel" style={{margin:0}}><div className="eyebrow">PRÓXIMO</div><h2>Partido</h2><strong style={{display:"block",fontSize:19}}>Juan / Pedro vs Nicolás / Lucas</strong><p className="muted">20:30 · Cancha 2 · Live Score disponible</p><Link href="/etapa-clasificacion" className="primary" style={{marginTop:8}}>Abrir partido <ChevronRight size={16}/></Link></div>
    </section>

    <footer style={{maxWidth:1120,margin:"28px auto 0",textAlign:"center",fontSize:11,color:"#8a938e"}}>ARGENPADEL · Ficha de pareja · PadelIQ + ranking + H2H + forma + títulos</footer>
  </main>;
}
