"use client";

import Link from "next/link";
import { ArrowLeft, Trophy, Share2, Users, TrendingUp, ChevronRight } from "lucide-react";

const players = [
  { name:"Juan Pérez", level:"6ta", iq:1542, points:92, wins:8, losses:2, hand:"Derecha", shot:"Bajada", partner:"Pedro Gómez", instagram:"@juanpadel", facebook:"juan.perez.padel" },
  { name:"Pedro Gómez", level:"6ta", iq:1518, points:86, wins:7, losses:3, hand:"Derecha", shot:"Volea", partner:"Juan Pérez", instagram:"@pedrogomez", facebook:"pedro.gomez" },
  { name:"Carlos Díaz", level:"6ta", iq:1498, points:81, wins:7, losses:3, hand:"Zurda", shot:"Smash", partner:"Martín López", instagram:"@carlosdiazpadel", facebook:"carlos.diaz" },
  { name:"Martín López", level:"6ta", iq:1487, points:76, wins:6, losses:4, hand:"Derecha", shot:"Globo", partner:"Carlos Díaz", instagram:"@martinlopez", facebook:"martin.lopez" },
  { name:"Nicolás Ruiz", level:"6ta", iq:1479, points:71, wins:6, losses:4, hand:"Derecha", shot:"Revés", partner:"Lucas Fernández", instagram:"@nicoruizpadel", facebook:"nicolas.ruiz" },
  { name:"Lucas Fernández", level:"6ta", iq:1465, points:67, wins:5, losses:5, hand:"Derecha", shot:"Remate", partner:"Nicolás Ruiz", instagram:"@lucasfernandez", facebook:"lucas.fernandez" },
  { name:"Tomás Silva", level:"6ta", iq:1458, points:62, wins:5, losses:5, hand:"Zurda", shot:"Víbora", partner:"Santiago Torres", instagram:"@tomassilva", facebook:"tomas.silva" },
  { name:"Santiago Torres", level:"6ta", iq:1441, points:57, wins:4, losses:6, hand:"Derecha", shot:"Bandeja", partner:"Tomás Silva", instagram:"@santiagotorres", facebook:"santiago.torres" },
];

export default function JugadorProfile({params}:{params:{id:string}}){
 const player=players[Math.max(0,Math.min(players.length-1,Number(params.id)-1))] ?? players[0];
 const share=async()=>{const url=window.location.href;try{if(typeof navigator!=="undefined"&&typeof navigator.share==="function")await navigator.share({title:`${player.name} · ARGENPADEL`,text:`Mirá la ficha de ${player.name}`,url});else if(typeof navigator!=="undefined"&&navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){await navigator.clipboard.writeText(url);window.alert("Enlace del jugador copiado.")}}catch{}};
 return <main style={{minHeight:"100vh",padding:"22px 5vw 40px",background:"#f7f8f5",color:"#17201d"}}>
  <header style={{maxWidth:1120,margin:"auto",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><Link href="/torneo" style={{display:"flex",gap:7,alignItems:"center",color:"inherit",textDecoration:"none",fontWeight:800}}><ArrowLeft size={17}/> Torneo</Link><div className="brand"><Trophy size={22}/> ARGEN<span>PADEL</span></div><button type="button" className="secondary" onClick={share}><Share2 size={16}/> Compartir</button></header>
  <section style={{maxWidth:1120,margin:"35px auto 18px",background:"white",border:"1px solid #e1e5e2",borderRadius:22,padding:28}}><div style={{display:"flex",gap:18,alignItems:"center",flexWrap:"wrap"}}><div style={{width:76,height:76,borderRadius:22,background:"#e8ece9",display:"grid",placeItems:"center",fontSize:24,fontWeight:900}}>{player.name.split(" ").map(x=>x[0]).join("")}</div><div><div className="eyebrow">FICHA DEL JUGADOR</div><h1 style={{fontSize:"clamp(34px,6vw,58px)",lineHeight:1,margin:"6px 0"}}>{player.name}</h1><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><span className="badge">{player.level}</span><span className="badge">{player.iq} PadelIQ</span><span className="badge">{player.points} puntos</span></div></div></div></section>
  <section style={{maxWidth:1120,margin:"18px auto",display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>{[[player.iq,"PadelIQ"],[player.wins,"Victorias"],[player.losses,"Derrotas"],[player.points,"Puntos"]].map(([n,t])=><div className="panel" style={{margin:0}} key={String(t)}><strong style={{fontSize:30,display:"block"}}>{n}</strong><small>{t}</small></div>)}</section>
  <section style={{maxWidth:1120,margin:"18px auto",display:"grid",gridTemplateColumns:"1fr 1fr",gap:18}}>
   <div className="panel" style={{margin:0}}><div className="eyebrow">DATOS DEPORTIVOS</div><h2>Cómo juega</h2><div className="guide"><b>MANO</b> {player.hand}</div><div className="guide"><b>GOLPE</b> {player.shot}</div><div className="guide"><b>CATEGORÍA</b> {player.level}</div></div>
   <div className="panel" style={{margin:0}}><div className="eyebrow">PAREJA ACTUAL</div><h2><Users size={19}/> {player.partner}</h2><p className="muted">La pareja tiene un ranking propio independiente de los PadelIQ individuales.</p><Link href="/parejas/1" className="secondary" style={{width:"max-content"}}>Ver ficha de pareja <ChevronRight size={15}/></Link></div>
  </section>
  <section className="panel" style={{maxWidth:1120,margin:"18px auto"}}><div className="eyebrow">REDES SOCIALES</div><h2>Perfil público</h2><div style={{display:"flex",gap:10,flexWrap:"wrap"}}><span className="badge">Instagram · {player.instagram}</span><span className="badge">Facebook · {player.facebook}</span></div></section>
  <section className="panel" style={{maxWidth:1120,margin:"18px auto"}}><div className="eyebrow">EVOLUCIÓN</div><h2>Rendimiento</h2><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:18}}><div><strong>+{Math.round(player.iq/20)}</strong><small style={{display:"block"}}>evolución PadelIQ de referencia</small></div><div><strong>{Math.round((player.wins/(player.wins+player.losses))*100)}%</strong><small style={{display:"block"}}>porcentaje de victorias</small></div></div><p className="muted"><TrendingUp size={15}/> La evolución debe basarse en partidos reales y no en un único resultado.</p></section>
  <footer style={{maxWidth:1120,margin:"28px auto 0",textAlign:"center",fontSize:11,color:"#8a938e"}}>ARGENPADEL · Perfil individual · PadelIQ · categoría · pareja · redes · evolución</footer>
 </main>;
}
