"use client";
import Link from "next/link";
import { Camera, Download, Share2, Trophy, Filter, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import styles from "./galeria.module.css";

type GalleryCategory="TORNEO"|"JUGADORES"|"PREDIO"|"PUBLICO"|"PATROCINADORES";
type Photo={id:string;src:string;category:GalleryCategory;title:string};\ntype ClubChoice={slug:string;name:string;city?:string;province?:string};
const labels:Record<GalleryCategory,string>={TORNEO:"Fotos de torneo",JUGADORES:"Jugadores",PREDIO:"Predio",PUBLICO:"Público",PATROCINADORES:"Patrocinadores"};
const defaults:Photo[]=[
 {id:"t1",src:"https://images.unsplash.com/photo-1622163642998-1ea32b0bbc67?auto=format&fit=crop&w=1400&q=88",category:"TORNEO",title:"Acción en cancha"},
 {id:"j1",src:"https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1400&q=88",category:"JUGADORES",title:"Jugadores ARGENPADEL"},
 {id:"p1",src:"https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1400&q=88",category:"PREDIO",title:"Nuestro predio"},
 {id:"u1",src:"https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1400&q=88",category:"PUBLICO",title:"El público"},
 {id:"s1",src:"https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1400&q=88",category:"PATROCINADORES",title:"Nuestros patrocinadores"}
];

async function makeBrandedImage(src:string, strength:"share"|"download", clubName:string){
 return new Promise<Blob>((resolve,reject)=>{
  const img=new Image(); img.crossOrigin="anonymous"; img.onload=()=>{
   const canvas=document.createElement("canvas"); canvas.width=img.naturalWidth; canvas.height=img.naturalHeight;
   const ctx=canvas.getContext("2d"); if(!ctx)return reject(new Error("canvas"));
   ctx.drawImage(img,0,0);
   const size=Math.max(18,Math.round(canvas.width*.024)); const pad=Math.round(size*.9); const appSize=Math.max(26,Math.round(canvas.width*.045)); const clubSize=Math.max(15,Math.round(canvas.width*.018));
   ctx.save(); ctx.textAlign="right"; ctx.textBaseline="bottom";
   const alpha=strength==="download"?.58:.22;
   ctx.shadowColor="rgba(0,0,0,.32)";ctx.shadowBlur=4;
   ctx.fillStyle=`rgba(255,255,255,${alpha})`;
   ctx.font=`900 ${appSize}px Arial`;
   ctx.fillText("ARGENPADEL",canvas.width-pad,canvas.height-pad-clubSize*1.45);
   ctx.font=`700 ${clubSize}px Arial`;
   ctx.fillStyle=`rgba(255,255,255,${Math.min(.7,alpha+.08)})`;
   ctx.fillText(clubName.toUpperCase(),canvas.width-pad,canvas.height-pad);
   ctx.restore();
   canvas.toBlob(b=>b?resolve(b):reject(new Error("blob")),"image/jpeg",.92);
  }; img.onerror=()=>reject(new Error("image")); img.src=src;
 });
}

export default function Galeria(){
 const [photos,setPhotos]=useState<Photo[]>(supabase?[]:defaults); const [filter,setFilter]=useState<GalleryCategory|"TODAS">("TODAS"); const [notice,setNotice]=useState(""); const [clubName,setClubName]=useState("OPEN CLUB PADEL"); const [loadError,setLoadError]=useState(""); const [clubs,setClubs]=useState<ClubChoice[]>([]);
 useEffect(()=>{let active=true;(async()=>{
  try{
   setLoadError("");
   if(supabase){
     let organizationSlug=new URLSearchParams(window.location.search).get("organizationSlug")?.trim().toLowerCase()||"";
     if(!organizationSlug){
       const {data:directory,error:directoryError}=await supabase.functions.invoke("public-read-models",{body:{kind:"organizations"}});
       if(directoryError)throw directoryError;
       const activeClubs=(directory?.data||[]) as ClubChoice[];
       if(activeClubs.length!==1){
         if(active)setClubs(activeClubs);
         if(active&&activeClubs.length===0)setLoadError("Todavía no hay clubes activos para mostrar.");
         return;
       }
       organizationSlug=activeClubs[0].slug;
     }
     const {data,error}=await supabase.functions.invoke("public-read-models",{
       body:{kind:"gallery",organizationSlug},
     });
     if(error)throw error;
     if(data?.organization?.name&&active)setClubName(String(data.organization.name));
     const livePhotos:Photo[]=(data?.photos||[]).map((item:{id:string;category:GalleryCategory;title:string;public_url:string})=>({id:item.id,src:item.public_url,category:item.category,title:item.title}));
     if(active)setPhotos(livePhotos);
     return;
   }
   const raw=localStorage.getItem("argenpadel-home-gallery");
   if(raw){
     const saved=JSON.parse(raw) as Record<GalleryCategory,string[]>;
     const extra:Photo[]=[];
     (Object.keys(labels) as GalleryCategory[]).forEach(cat=>(saved[cat]||[]).forEach((src,i)=>extra.push({id:cat+"-"+i+"-"+src.slice(-12),src,category:cat,title:labels[cat]})));
     if(extra.length&&active)setPhotos(extra);
   }
  }catch(error){
   console.error("No se pudo cargar la galería",error);
   if(active){setPhotos([]);setLoadError("No se pudo cargar la galería del servidor. No mostraremos fotos locales de otro contexto.");}
  }
 })();return()=>{active=false}},[]);
 const visible=useMemo(()=>filter==="TODAS"?photos:photos.filter(p=>p.category===filter),[photos,filter]);
 const download=async(p:Photo)=>{try{const blob=await makeBrandedImage(p.src,"download",clubName);const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`argenpadel-${p.id}.jpg`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice(`Foto descargada con ARGENPADEL · ${clubName}.`);}catch{window.open(p.src,"_blank");setNotice("La foto se abrió en una pestaña nueva.")}};
 const share=async(p:Photo)=>{try{const blob=await makeBrandedImage(p.src,"share",clubName);const file=new File([blob],`argenpadel-${p.id}.jpg`,{type:"image/jpeg"});if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({title:"ARGENPADEL",text:"Foto compartida desde ARGENPADEL 🎾",files:[file]});setNotice("Foto lista para compartir.");return}await navigator.clipboard?.writeText(window.location.href);setNotice("En este dispositivo la foto no admite compartir directo; copiamos el enlace de la galería.");}catch{}};
 return <main className={styles.page}>
  <header><Link href="/" className={styles.back}>← Inicio</Link><div className={styles.brand}><Trophy size={21}/> ARGEN<span>PADEL</span></div><Link href="/torneos" className={styles.back}>Torneos →</Link></header>
  <section className={styles.hero}><div className={styles.eyebrow}>ARGENPADEL · FOTOS</div><h1>GALERÍA <em>DEL CLUB</em></h1><p>Descargá tus fotos o compartilas directamente. Al compartir, la marca ARGENPADEL queda más suave para que la foto viaje con la app sin tapar el momento.</p></section>
  {loadError&&<p role="alert" className={styles.notice}>{loadError}</p>}
  {clubs.length>1&&<section className={styles.controls} aria-label="Elegir club"><strong>Elegí el club para ver su galería</strong>{clubs.map(club=><Link key={club.slug} href={`/galeria?organizationSlug=${encodeURIComponent(club.slug)}`}>{club.name}{club.city? ` · ${club.city}`:""} →</Link>)}</section>}
  <section className={styles.controls}><Filter size={16}/>{(["TODAS",...Object.keys(labels)] as const).map(x=><button key={x} className={filter===x?styles.active:""} onClick={()=>setFilter(x as GalleryCategory|"TODAS")}>{x==="TODAS"?"Todas":labels[x as GalleryCategory]}</button>)}</section>
  <section className={styles.grid}>{visible.map(p=><article className={styles.card} key={p.id}><div className={styles.imageWrap}><img src={p.src} alt={p.title}/><span>{labels[p.category]}</span></div><div className={styles.body}><strong>{p.title}</strong><div className={styles.actions}><button onClick={()=>share(p)}><Share2 size={15}/> Compartir</button><button onClick={()=>download(p)}><Download size={15}/> Descargar</button></div></div></article>)}</section>
  {notice&&<div className={styles.notice} onClick={()=>setNotice("")}>{notice}</div>}
  <section className={styles.explain}><Camera size={20}/><div><b>Marca de agua inteligente</b><span>La marca aparece grande en la parte inferior y debajo identifica el club/predio. Compartida: más sutil. Descargada: más visible. La idea es que compartir sea la opción natural y que cada foto también haga visible la plataforma.</span></div><ChevronRight/></section>
  <footer className={styles.footer}>ARGENPADEL · GALERÍA · Compartí el momento</footer>
 </main>;
}
