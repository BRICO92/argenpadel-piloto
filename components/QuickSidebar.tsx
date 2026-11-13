"use client";
import { useState } from "react";

import Link from "next/link";
import { BarChart3, BookOpen, CalendarDays, Camera, FileText, LandPlot, LayoutDashboard, Medal, Search, Shuffle, Trophy, Users, Zap } from "lucide-react";
import "./quick-sidebar.css";

const items=[
  {href:"/",label:"HOME",icon:LandPlot},
  {href:"/torneos",label:"Torneos",icon:Trophy},
  {href:"/jugadores",label:"Jugadores",icon:Users},
  {href:"/partidos-abiertos",label:"Partidos abiertos",icon:Zap},
  {href:"/canchas",label:"Cancha abierta",icon:Shuffle},
  {href:"/reservas",label:"Reservas de cancha",icon:CalendarDays},
  {href:"/galeria",label:"Galería",icon:Camera},
  {href:"/cap",label:"CAP",icon:Medal},
  {href:"/nuevo-torneo",label:"Administración",icon:LayoutDashboard},
  {href:"/administracion/torneos",label:"Torneos del club",icon:Trophy},
  {href:"/admin/finanzas",label:"Balance financiero",icon:BarChart3},{href:"/reglamento",label:"Reglamento público",icon:FileText},{href:"/manual-admin",label:"Manual de administración",icon:BookOpen},
];

export default function QuickSidebar(){
 const [open,setOpen]=useState(false);
 return <aside className={`apQuickSidebar ${open?"open":""}`} aria-label="Acceso rápido">
  <button className="apQuickSidebarToggle" onClick={()=>setOpen(v=>!v)} aria-label={open?"Minimizar acceso rápido":"Abrir acceso rápido"} title={open?"Minimizar":"Acceso rápido"}><Search size={17}/><span>{open?"×":"☰"}</span></button><div className="apQuickSidebarTitle"><Search size={15}/><span>ACCESO RÁPIDO</span></div>
  <nav>{items.map(({href,label,icon:Icon})=><Link key={href} href={href} title={label}><Icon size={17}/><span>{label}</span></Link>)}</nav>
 </aside>;
}
