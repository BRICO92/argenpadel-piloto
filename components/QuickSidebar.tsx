"use client";

import Link from "next/link";
import { CalendarDays, Camera, Home, LayoutDashboard, Medal, Search, Shuffle, Trophy, Users, Zap } from "lucide-react";
import "./quick-sidebar.css";

const items=[
  {href:"/",label:"Inicio",icon:Home},
  {href:"/torneos",label:"Torneos",icon:Trophy},
  {href:"/jugadores",label:"Jugadores",icon:Users},
  {href:"/partidos-abiertos",label:"Partidos abiertos",icon:Zap},
  {href:"/canchas",label:"Cancha abierta",icon:Shuffle},
  {href:"/reservas",label:"Reservas de cancha",icon:CalendarDays},
  {href:"/galeria",label:"Galería",icon:Camera},
  {href:"/cap",label:"CAP",icon:Medal},
  {href:"/nuevo-torneo",label:"Administración",icon:LayoutDashboard},
];

export default function QuickSidebar(){
 return <aside className="apQuickSidebar" aria-label="Acceso rápido">
  <div className="apQuickSidebarTitle"><Search size={15}/><span>ACCESO RÁPIDO</span></div>
  <nav>{items.map(({href,label,icon:Icon})=><Link key={href} href={href} title={label}><Icon size={17}/><span>{label}</span></Link>)}</nav>
 </aside>;
}
