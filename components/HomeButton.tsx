"use client";
import Link from "next/link";
import "./home-button.css";

function PadelRacket(){
  return <svg viewBox="0 0 44 44" aria-hidden="true" className="apHomeRacket"><ellipse cx="17" cy="15" rx="10" ry="13" transform="rotate(-28 17 15)"/><path d="M23 24 35 38"/><path d="M29 31 36 24"/></svg>;
}

export default function HomeButton(){
  return <Link href="/" className="apHomeButton" aria-label="Volver a Home" title="Home"><PadelRacket/><span>HOME</span></Link>;
}
