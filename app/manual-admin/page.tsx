"use client";
import Link from "next/link";
import { ArrowLeft, BookOpen, CheckCircle2, ChevronDown, CircleHelp, Flag, Medal, MessageCircle, PlayCircle, Settings, ShieldCheck, Trophy, Users } from "lucide-react";
import { useState } from "react";
import "./manual-admin.css";

const sections=[
 {title:"1. ¿Qué es ARGENPADEL?",icon:BookOpen,text:"ARGENPADEL es la herramienta que usa el club para organizar pádel. Vos no necesitás saber de torneos para usarla. El sistema te guía paso a paso."},
 {title:"2. Antes de empezar un torneo",icon:Settings,steps:["Creá el torneo.","Elegí el formato y la categoría.","Definí fecha, horarios y canchas.","Configurá el premio si corresponde.","Revisá los datos y guardá."]},
 {title:"3. Cargar jugadores",icon:Users,steps:["Buscá al jugador por nombre.","Si ya tiene ficha, usá esa ficha.","Si no tiene ficha, enviále el enlace para completarla.","Confirmá que la inscripción esté paga antes de incluirlo en el torneo."]},
 {title:"4. Armar parejas",icon:Users,steps:["Entrá en Parejas.","Elegí dos jugadores.","El sistema te avisa si la combinación cumple la categoría o SUMA elegida.","Guardá la pareja.","No hace falta crear una ficha nueva para cada torneo."]},
 {title:"5. Generar y organizar partidos",icon:PlayCircle,steps:["Generá los partidos desde el torneo.","Revisá horario y cancha.","Usá la Mesa de Control para mover un partido si hace falta.","Si llueve, activá el modo lluvia y reorganizá la agenda."]},
 {title:"6. Cargar un resultado",icon:CheckCircle2,steps:["Abrí el partido terminado.","Cargá los games de cada pareja.","Guardá el resultado.","Si te equivocaste, podés volver a abrirlo y corregir el marcador.","La clasificación se calcula a partir de los resultados."]},
 {title:"7. Clasificación y cuadro",icon:Flag,steps:["La tabla ordena las parejas según las reglas del torneo.","PJ significa partidos jugados.","PG significa partidos ganados.","DG significa diferencia de games: games a favor menos games en contra.","PTS significa puntos.","Cuando corresponde, el sistema genera los cruces y el camino a semifinal y final."]},
 {title:"8. PadelIQ y ranking",icon:Medal,text:"PadelIQ es el indicador deportivo de cada jugador. No tenés que calcularlo manualmente. El sistema toma los resultados y actualiza el valor. El ranking permite ver quién está defendiendo su lugar dentro del club."},
 {title:"9. Cancha Abierta, Partidos Abiertos y Reservas",icon:CircleHelp,steps:["CANCHA ABIERTA: actividad recreativa, con rotación de compañeros y rivales. No hay campeón ni ranking.","PARTIDO ABIERTO: alguien publica un partido al que todavía le faltan jugadores y otros pueden sumarse.","RESERVAS DE CANCHA: sirve para consultar y gestionar el alquiler de una cancha."]},
 {title:"10. Galería",icon:BookOpen,steps:["Subí fotos desde el apartado de galería del administrador.","Separalas por torneo, jugadores, predio, público o patrocinadores.","El público podrá verlas, compartirlas o descargarlas.","ARGENPADEL agrega una marca de agua suave al compartir y algo más visible al descargar."]},
 {title:"11. Premios y patrocinadores",icon:Trophy,steps:["Podés definir el premio del torneo.","Podés agregar descripción, foto y patrocinador.","Los patrocinadores pueden aparecer en distintos espacios de la plataforma.","El Premio del Público es independiente del campeón deportivo."]},
 {title:"12. ¿Qué hago si me equivoco?",icon:ShieldCheck,text:"No te preocupes. Primero revisá el dato. Los resultados pueden corregirse. Si una operación administrativa importante no te permite continuar, no borres información al azar: consultá al responsable de la plataforma."},
 {title:"13. El recorrido completo",icon:PlayCircle,text:"CREAR TORNEO → INSCRIBIR JUGADORES → ARMAR PAREJAS → GENERAR PARTIDOS → ORGANIZAR CANCHAS → CARGAR RESULTADOS → REVISAR CLASIFICACIÓN → GENERAR CUADRO → SEMIFINAL → FINAL → CAMPEÓN."}
];

export default function ManualAdmin(){
 const [open,setOpen]=useState<number|null>(0);
 return <main className="manualPage">
  <header className="manualHeader"><Link href="/nuevo-torneo" className="manualBack"><ArrowLeft size={17}/> Administración</Link><div className="manualBrand"><BookOpen size={20}/> Manual ARGENPADEL</div></header>
  <section className="manualHero"><div className="manualEyebrow">MANUAL PARA ADMINISTRADORES</div><h1>Cómo usar ARGENPADEL<br/><em>sin saber de pádel.</em></h1><p>Una guía simple para llevar un torneo, una reserva o una actividad del club desde el principio hasta el final.</p><div className="manualNote"><CircleHelp size={19}/><span><b>No hace falta saber de torneos.</b> Seguí el orden de las pantallas y el sistema te va indicando qué hacer.</span></div></section>
  <section className="manualGrid">{sections.map((s,i)=>{const Icon=s.icon;const isOpen=open===i;return <article className={`manualCard ${isOpen?"open":""}`} key={s.title}><button className="manualTitle" onClick={()=>setOpen(isOpen?null:i)}><span className="manualIcon"><Icon size={19}/></span><span>{s.title}</span><ChevronDown size={18}/></button>{isOpen&&<div className="manualBody">{s.text&&<p>{s.text}</p>}{s.steps&&<ol>{s.steps.map(step=><li key={step}>{step}</li>)}</ol>}</div>}</article>})}</section>
  <section className="manualEmergency"><MessageCircle size={21}/><div><strong>Regla de oro</strong><span>Si no sabés qué hacer, no borres nada. Volvé al paso anterior, revisá los datos y avanzá nuevamente.</span></div></section>
  <footer>ARGENPADEL · Manual de administración</footer>
 </main>;
}
