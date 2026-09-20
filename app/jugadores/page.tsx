"use client";
import Link from "next/link";
import { ArrowLeft, Search, Users, Trophy, Shield, Swords, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import styles from "./jugadores.module.css";
type Player={id:number;name:string;category:string;elo:number;pj:number;pg:number;dg:number;winRate:number;strength:string[]};
type Pair={id:number;a:Player;b:Player;elo:number;pj:number;pg:number;dg:number};
const names=["Juan Pérez","Pedro Gómez","Carlos Díaz","Martín López","Nicolás Ruiz","Lucas Fernández","Tomás Silva","Santiago Torres","Agustín Sosa","Federico Benítez","Matías Acosta","Gonzalo Peralta","Franco Molina","Ezequiel Ríos","Ramiro Castro","Sebastián Vidal"];
const cats=["5ta","5ta","6ta","6ta","6ta","7ma","5ta","7ma","6ta","7ma","5ta","6ta","7ma","6ta","5ta","7ma"];
const players:Player[]=names.map((name,i)=>({id:i+1,name,category:cats[i],elo:1518-i*17,pj:18-i%5,pg:12-i%4,dg:26-i*3,winRate:Math.round((12-i%4)/(18-i%5)*100),strength:[i%3===0?"Defensa":"Regular",i%2===0?"Red":"Fondo",i%4===0?"Globo":"Transición"]}));
const pairs:Pair[]=Array.from({length:8},(_,i)=>{const a=players[i*2],b=players[i*2+1];return{id:i+1,a,b,elo:Math.round((a.elo+b.elo)/2),pj:10-i%4,pg:7-i%3,dg:18-i*2}});
const rankPlayers=[...players].sort((a,b)=>b.elo-a.elo);
import { useEffect } from "react";
import { supabase } from "../../lib/supabase";
import type { PadelIQState } from "../../lib/padeliq-engine";
export default function Jugadores(){
 const [tab,setTab]=useState<"parejas"|"ranking">("parejas");
 const [q,setQ]=useState("");
 const [livePlayers,setLivePlayers]=useState<Player[]|null>(null); const [pilotIQ,setPilotIQ]=useState<PadelIQState>({});
 const [loading,setLoading]=useState(true);
 useEffect(()=>{try{const raw=localStorage.getItem("argenpadel-piloto-padeliq");if(raw)setPilotIQ(JSON.parse(raw)||{})}catch{}},[]); useEffect(()=>{let active=true;(async()=>{if(!supabase){setLoading(false);return}
  const {data:profiles,error}=await supabase.from("profiles").select("id,display_name,first_name,last_name,avatar_url").eq("is_active",true).order("display_name");
  if(error||!profiles?.length){setLoading(false);return}
  const {data:elos}=await supabase.from("elo_ratings").select("user_id,current_elo,matches_played,wins,losses,current_category_id").in("user_id",profiles.map(p=>p.id));
  const categoryIds=(elos??[]).map(e=>e.current_category_id).filter(Boolean);
  const {data:catsData}=categoryIds.length?await supabase.from("competition_categories").select("id,name").in("id",categoryIds):{data:[]};
  const catsById=new Map((catsData??[]).map(c=>[c.id,c.name]));
  const mapped:Player[]=profiles.map((p,i)=>{const e=(elos??[]).find(x=>x.user_id===p.id);const pj=e?.matches_played??0,pg=e?.wins??0;return{id:i+1,name:p.display_name,category:e?.current_category_id?catsById.get(e.current_category_id)||"Sin categoría":"Sin categoría",elo:Number(e?.current_elo??1200),pj,pg,dg:0,winRate:pj?Math.round(pg/pj*100):0,strength:[]}}).sort((a,b)=>b.elo-a.elo);
  if(active)setLivePlayers(mapped); setLoading(false);
 })();return()=>{active=false}},[]);
 const currentPlayers=(livePlayers?.length?livePlayers:players).map((p,i)=>{const iq=pilotIQ[String(p.id)];return iq?{...p,elo:iq.rating,pj:iq.matches,pg:iq.wins,dg:iq.gf-iq.gc,winRate:iq.matches?Math.round(iq.wins/iq.matches*100):0}:p;});
 const currentPairs=livePlayers?.length?Array.from({length:Math.floor(livePlayers.length/2)},(_,i)=>{const a=livePlayers[i*2],b=livePlayers[i*2+1];return{id:i+1,a,b,elo:Math.round((a.elo+b.elo)/2),pj:0,pg:0,dg:0}}):pairs;
 const filtered=currentPairs.filter(p=>`${p.a.name} ${p.b.name}`.toLowerCase().includes(q.toLowerCase()));
 const rankPlayers=[...currentPlayers].sort((a,b)=>b.elo-a.elo);
 return <main className={styles.page}><header><Link href="/" className={styles.back}><ArrowLeft size={17}/> Inicio</Link><div className={styles.brand}><Trophy size={22}/> ARGEN<span>PADEL</span></div><div className={styles.clubBadge}>{loading?"CARGANDO...":"RANKING DEL CLUB"}</div></header><section className={styles.hero}><div><div className="eyebrow">JUGADORES</div><h1>Competí. <em>Defendé tu lugar.</em></h1><p>Fichas deportivas, parejas, aptitudes y ranking. Cada partido puede cambiar tu posición en el club.</p></div><div className={styles.topBox}><Trophy size={18}/><strong>TOP DEL CLUB</strong><span>Ranking PadelIQ</span></div></section><nav className={styles.tabs}><button className={tab==="parejas"?styles.active:""} onClick={()=>setTab("parejas")}><Users size={17}/> Parejas</button><button className={tab==="ranking"?styles.active:""} onClick={()=>setTab("ranking")}><TrendingUp size={17}/> Ranking de jugadores</button></nav>{tab==="parejas"?<section className={styles.content}><div className={styles.toolbar}><div><div className="eyebrow">FICHA DE PAREJAS</div><h2>Parejas del club</h2><p>Consultá quiénes juegan juntos y cómo están rindiendo.</p></div><div className={styles.search}><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar pareja..."/></div></div><div className={styles.pairGrid}>{filtered.map((p,i)=><Link href={"/historial-parejas?pair="+p.id} className={styles.pairCard} key={p.id}><div className={styles.pairHead}><span className={styles.position}>#{i+1}</span><span className={styles.pairName}>{p.a.name} <small>/</small> {p.b.name}</span><Swords size={17}/></div><div className={styles.members}><div><b>{p.a.name}</b><span>{p.a.category} · PadelIQ {p.a.elo}</span></div><div><b>{p.b.name}</b><span>{p.b.category} · PadelIQ {p.b.elo}</span></div></div><div className={styles.stats}><span><b>{p.pj}</b>PJ</span><span><b>{p.pg}</b>PG</span><span><b>{p.dg>0?"+"+p.dg:p.dg}</b>DG</span><span><b>{p.elo}</b>PAIR IQ</span></div><div className={styles.strengths}><span><Shield size={13}/> Aptitudes</span>{p.a.strength.slice(0,2).map((x,j)=><em key={j}>{x}</em>)}<strong>Ver ficha →</strong></div></Link>)}</div></section>:<section className={styles.content}><div className={styles.toolbar}><div><div className="eyebrow">RANKING CLUB</div><h2>Top jugadores</h2><p>El ranking se mueve con los resultados oficiales. Cada jugador defiende su posición.</p></div></div><div className={styles.ranking}>{rankPlayers.map((p,i)=><Link href={"/jugadores/"+p.id} className={styles.rankRow} key={p.id}><b className={styles.rankNum}>{i+1}</b><span className={styles.avatar}>{p.name.split(" ").map(x=>x[0]).join("")}</span><div className={styles.rankPlayer}><strong>{p.name}</strong><span>{p.category} · {p.pj} partidos · {p.winRate}% victorias</span></div><div className={styles.rankStats}><span>DG <b>{p.dg>0?"+"+p.dg:p.dg}</b></span><strong>{p.elo}</strong><small>PADELIQ</small></div></Link>)}</div></section>}<footer>ARGENPADEL · Jugadores → Parejas → Ranking → Competencia</footer></main>
}