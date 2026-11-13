"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, MapPin, Search, Trophy, Plus, CalendarDays, ShieldCheck, Share2, Medal, Ticket, Camera } from "lucide-react";
import "./home-premium.css";
import "./home-gallery.css";

const tournaments = [
  { name: "Open Club Padel", type: "AMERICANO", detail: "6ta · 16 parejas", place: "Open Club Padel", status: "EN JUEGO", href: "/torneo-demo", image: "https://images.unsplash.com/photo-1622163642998-1ea32b0bbc67?auto=format&fit=crop&w=1200&q=82" },
  { name: "Padel Zone", type: "COMPETICIÓN", detail: "5ta · 8 parejas", place: "Padel Zone", status: "EN JUEGO", href: "/torneos", image: "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=82" },
  { name: "La Quinta Padel", type: "CAP", detail: "7ma · 12 parejas", place: "La Quinta Padel", status: "PRÓXIMO", href: "/cap", image: "https://images.unsplash.com/photo-1612534847738-b3af9bc31f0c?auto=format&fit=crop&w=1200&q=82" }
];

const sponsors = ["OPEN CLUB", "PADEL ZONE", "LA QUINTA", "SPORT PRO", "BULLPADEL", "CLUB 360"];
const publicPairs = ["Pérez / Gómez", "Díaz / López", "González / Ruiz"];
type GalleryCategory="TORNEO"|"JUGADORES"|"PREDIO"|"PUBLICO"|"PATROCINADORES";
const galleryLabels:Record<GalleryCategory,string>={TORNEO:"FOTOS DE TORNEO",JUGADORES:"JUGADORES",PREDIO:"FOTO DEL PREDIO",PUBLICO:"FOTO DEL PÚBLICO",PATROCINADORES:"PATROCINADORES"};
const defaultGallery:Record<GalleryCategory,string[]>={
 TORNEO:["https://images.unsplash.com/photo-1622163642998-1ea32b0bbc67?auto=format&fit=crop&w=1800&q=88"],
 JUGADORES:["https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1800&q=88"],
 PREDIO:["https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1800&q=88"],
 PUBLICO:["https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1800&q=88"],
 PATROCINADORES:["https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1800&q=88"]
};

function share(title: string, text: string) {
  if (typeof window !== "undefined" && navigator.share) navigator.share({ title, text, url: window.location.origin }).catch(() => {});
  else if (typeof window !== "undefined") navigator.clipboard?.writeText(window.location.href);
}

export default function Home() {
  const [voted, setVoted] = useState(false); const [email, setEmail] = useState(""); const [pair, setPair] = useState("");
  const [gallery,setGallery]=useState<Record<GalleryCategory,string[]>>(defaultGallery); const [galleryStep,setGalleryStep]=useState(0); const [photoIndex,setPhotoIndex]=useState(0);
  const galleryOrder=useMemo<GalleryCategory[]>(()=>["TORNEO","JUGADORES","PREDIO","PUBLICO","PATROCINADORES"],[]);
  useEffect(()=>{try{const raw=localStorage.getItem("argenpadel-home-gallery");if(raw){const saved=JSON.parse(raw);setGallery(current=>({...current,...saved}))}}catch{}},[]);
  const activeCategory=galleryOrder[galleryStep%galleryOrder.length]; const activePhotos=gallery[activeCategory]?.length?gallery[activeCategory]:defaultGallery[activeCategory]; const activePhoto=activePhotos[photoIndex%activePhotos.length];
  useEffect(()=>{setPhotoIndex(0)},[galleryStep]);
  useEffect(()=>{const timer=window.setInterval(()=>setGalleryStep(step=>step+1),5000);return()=>window.clearInterval(timer)},[]);
  useEffect(()=>{if(activePhotos.length<2)return;const timer=window.setInterval(()=>setPhotoIndex(index=>index+1),3500);return()=>window.clearInterval(timer)},[activePhotos.length,activeCategory]);
  const vote=()=>{const normalized=email.trim().toLowerCase();if(!normalized||!pair)return;const key="argenpadel-public-vote-demo";const used=JSON.parse(localStorage.getItem(key)||"[]") as string[];if(used.includes(normalized)){setVoted(true);return}localStorage.setItem(key,JSON.stringify([...used,normalized]));setVoted(true)};
  return <main className="apHome">
    <header className="apTop"><Link href="/" className="apLogo"><Trophy size={23}/> ARGEN<span>PADEL</span></Link><div className="apTopActions"><Link href="/buscar" className="apIconBtn" aria-label="Buscar jugadores"><Search size={18}/></Link><Link href="/administracion" className="apAdminBtn"><ShieldCheck size={16}/> Administración</Link></div></header>
    <div className="apContainer">
      <section className="apPhotoCarousel">
        <img key={activePhoto} src={activePhoto} alt={galleryLabels[activeCategory]}/>
        <div className="apPhotoShade"/>
        <div className="apPhotoCopy"><div className="apEyebrow"><Camera size={13}/> HOME · {galleryLabels[activeCategory]}</div><h1>Todo lo que pasa en tu club.</h1><p>La historia del torneo también se vive afuera de la cancha.</p><div className="apPhotoDots">{galleryOrder.map((cat,i)=><button key={cat} className={i===galleryStep%galleryOrder.length?"active":""} onClick={()=>{setGalleryStep(i);setPhotoIndex(0)}} aria-label={galleryLabels[cat]}/>)}</div></div>
        <div className="apPhotoCounter">{galleryStep%galleryOrder.length+1} / {galleryOrder.length}</div>
      </section>
      <section className="apPlayNow"><div><div className="apEyebrow">JUGAR AHORA</div><h2>Encontrá cómo jugar hoy.</h2><p>Recreativo, competitivo o alquiler directo: cada opción tiene su lugar.</p></div><div className="apPlayGrid"><Link href="/canchas"><span>🎾</span><b>Cancha Abierta</b><small>Rotación recreativa · sin ranking</small><ChevronRight/></Link><Link href="/partidos-abiertos"><span>⚡</span><b>Partido Abierto</b><small>Sumate a un partido con lugares</small><ChevronRight/></Link><Link href="/reservas"><span>📅</span><b>Cancha disponible</b><small>Consultá alquileres por WhatsApp</small><ChevronRight/></Link></div></section><section className="apHero"><div className="apHeroCopy"><div className="apEyebrow">TORNEOS · JUGADORES · RESULTADOS</div><h1>Tu pasión.<br/><em>En cada partido.</em></h1><p>Todo el pádel de tu club en un solo lugar. Mirá torneos, seguí resultados, descubrí jugadores y acompañá cada desafío.</p><div className="apQuick"><Link href="/torneos" className="primary"><span><Trophy size={19}/><small>EXPLORAR</small>Ver torneos</span><ChevronRight/></Link><Link href="/nuevo-torneo"><span><Plus size={19}/><small>ADMINISTRADOR</small>Crear torneo</span><ChevronRight/></Link><Link href="/jugadores"><span><Search size={19}/><small>RANKING</small>Jugadores y parejas</span><ChevronRight/></Link></div></div><div className="apHeroBadge"><span className="live"><i/> EN VIVO</span><strong>Open Club Padel</strong><span>Americano · 6ta · 16 parejas</span><span style={{marginTop:6}}><MapPin size={12} style={{verticalAlign:"-2px"}}/> Cancha 1 · Fecha 2</span></div></section>
      <section className="apAd apAdPremium"><div><span>SPONSOR PRINCIPAL</span><h2>Tu marca, al frente de todo el torneo.</h2><p>Banner premium · máxima visibilidad · presencia en momentos clave.</p></div><button onClick={()=>share("ARGENPADEL · Sponsor principal","Conocé ARGENPADEL y los torneos de pádel de nuestro club.")}><Share2 size={17}/> Compartir</button></section>
      <section className="apSection"><div className="apSectionHead"><div><div className="apEyebrow">AHORA MISMO</div><h2>Torneos en juego</h2></div><Link href="/torneos">Ver todos <ChevronRight size={14} style={{verticalAlign:"-2px"}}/></Link></div><div className="apTournaments">{tournaments.map(t=><Link className="apTournament" href={t.href} key={t.name}><img src={t.image} alt=""/><div className="apTournamentBody"><span className="apTag">{t.type}</span><h3>{t.name}</h3><p>{t.detail} · {t.place}</p><div className="apTournamentState"><span className="apState">● {t.status}</span><span className="apArrow"><ChevronRight size={17}/></span></div></div></Link>)}</div></section>
      <section className="apSection apTwoCol"><div className="apActivity"><div className="apEyebrow">PARTIDO DESTACADO</div><h2 style={{margin:"0 0 14px"}}>Ahora en cancha</h2><div className="apMatch"><div className="apTeam"><strong>Pérez / Gómez</strong><small>6ta · Pareja 01</small></div><div className="apScore"><b>VS</b><small>18:30 · Cancha 1</small></div><div className="apTeam right"><strong>Díaz / López</strong><small>6ta · Pareja 02</small></div></div><div className="apActionRow"><Link href="/americano" className="apActivityButton">Ver Live Score <ChevronRight size={17}/></Link><button className="apShareButton" onClick={()=>share("Próximo desafío · ARGENPADEL","Pérez / Gómez vs Díaz / López · 18:30 · Cancha 1")}><Share2 size={16}/> Compartir</button></div></div><div className="apBrands"><div className="apEyebrow">PUBLICIDAD DESTACADA</div><h2 style={{margin:"0"}}>Marcas que acompañan</h2><div className="apAdSmallGrid"><div className="apAdSmall"><b>SPORT PRO</b><span>PARTNER OFICIAL</span></div><div className="apAdSmall"><b>BULLPADEL</b><span>PARTNER OFICIAL</span></div><div className="apAdSmall"><b>CLUB 360</b><span>SPONSOR</span></div></div></div></section>
      <section className="apSection apPrizes"><div className="apSectionHead"><div><div className="apEyebrow">TORNEO DESTACADO</div><h2>Premios</h2></div><span className="apPrizeNote">La competencia también se juega afuera de la cancha.</span></div><div className="apPrizeGrid"><div className="apPrizeCard"><Medal size={22}/><span>1° PUESTO</span><strong>Premio campeón</strong><small>Definido por resultados y cuadro.</small></div><div className="apPrizeCard"><Medal size={22}/><span>2° PUESTO</span><strong>Premio subcampeón</strong><small>Reconocimiento a la pareja finalista.</small></div><div className="apPrizeCard public"><Ticket size={22}/><span>PREMIO DEL PÚBLICO</span><strong>Elegí una sola pareja</strong><small>1 voto por persona y por torneo.</small><Link href="#votacion">Votar ahora <ChevronRight size={14}/></Link></div></div></section>
      <section className="apSection apHomeGalleryBottom">
        <div className="apSectionHead">
          <div><div className="apEyebrow">MEMORIA DEL CLUB</div><h2>Galería</h2></div>
          <Link href="/galeria" className="apGalleryLink">Ver toda la galería <ChevronRight size={15}/></Link>
        </div>
        <div className="apGalleryBottomGrid">
          {galleryOrder.map(cat=>{
            const src=(gallery[cat]||[])[0]||defaultGallery[cat][0];
            return <Link href="/galeria" className="apGalleryBottomCard" key={cat}>
              <img src={src} alt={galleryLabels[cat]}/>
              <div><span>{galleryLabels[cat]}</span><strong>Ver fotos →</strong></div>
            </Link>;
          })}
        </div>
      </section>
      <section id="votacion" className="apSection apVote"><div><div className="apEyebrow">🎾 ELECCIÓN DEL PÚBLICO</div><h2>¿Cuál es tu pareja favorita?</h2><p>Elegí una sola pareja. El email se usa para impedir más de un voto en este torneo.</p></div>{voted?<div className="apVoteDone"><strong>🎾 ¡YA TENEMOS TU VOTO!</strong><span>Este email ya participó de la votación de este torneo.</span></div>:<div className="apVoteForm"><select value={pair} onChange={e=>setPair(e.target.value)}><option value="">Elegí una pareja</option>{publicPairs.map(p=><option key={p} value={p}>{p}</option>)}</select><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Tu email"/><button onClick={vote}>🎾 Votar pareja</button></div>}</section>
      <section className="apSection apSocial"><div><div className="apEyebrow">COMPARTÍ EL TORNEO</div><h2>Que el próximo partido se juegue con público.</h2><p>Cruces, cuadro, fotos, resultados y próximos desafíos con horario y cancha: todo listo para compartir.</p></div><div className="apShareGrid"><button onClick={()=>share("Cuadro ARGENPADEL","Mirá el cuadro y los cruces del torneo.")}><Trophy size={18}/> Cuadro</button><button onClick={()=>share("Próximos desafíos ARGENPADEL","Mirá los próximos partidos, horarios y canchas.")}><CalendarDays size={18}/> Próximos desafíos</button><button onClick={()=>share("Fotos del torneo ARGENPADEL","Mirá las fotos del torneo.")}><Share2 size={18}/> Fotos</button></div></section>
      <section className="apSection apSponsors"><div className="apEyebrow">PATROCINADORES</div><h2>Nuestros patrocinadores</h2><div className="apSponsorsGrid">{sponsors.map(s=><div className="apSponsorLogo" key={s}>{s}</div>)}</div><div className="apSponsorScale"><span><b>PREMIUM</b> Banner principal</span><span><b>DESTACADO</b> Banners intermedios</span><span><b>PARTNER</b> Presencia en secciones</span></div></section>
    </div><footer className="apFooter"><span>ARGENPADEL · Más que un juego, una comunidad.</span><span>Competición · Datos · Resultados · Público · <Link href="/reglamento">Reglamento público</Link></span></footer><nav className="apBottomNav"><Link href="/" className="active"><Trophy size={17}/>Inicio</Link><Link href="/torneos"><CalendarDays size={17}/>Torneos</Link><Link href="/galeria"><Camera size={17}/>Galería</Link><Link href="/buscar"><Search size={17}/>Jugadores</Link><Link href="/nuevo-torneo"><ShieldCheck size={17}/>Admin</Link></nav>
  </main>;
}
