"use client";

import Link from "next/link";
import { CalendarDays, MapPin, Users, MessageCircle, Trophy, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import styles from "./partidos.module.css";
import { supabase } from "../../lib/supabase";

type OpenMatch = {
  id: string;
  date: string;
  time: string;
  court: string;
  level: string;
  club: string;
  players: string[];
  spots: number;
  status: "ABIERTO" | "COMPLETO";
  duration?: 60 | 90;
};

const demo: OpenMatch[] = [
  { id: "1", date: "HOY", time: "20:00", court: "Cancha 2", level: "6ta–7ma", club: "Open Club Padel", players: ["Martín López", "Sofía Gómez"], spots: 2, status: "ABIERTO", duration: 60 },
  { id: "2", date: "MAÑANA", time: "19:30", court: "Cancha 1", level: "5ta–6ta", club: "Open Club Padel", players: ["Juan Pérez"], spots: 3, status: "ABIERTO", duration: 90 },
  { id: "3", date: "SÁBADO", time: "11:00", court: "Cancha 3", level: "7ma", club: "La Quinta Padel", players: ["Lucas Fernández", "Tomás Silva", "Agustín Sosa"], spots: 1, status: "ABIERTO", duration: 60 },
];

export default function PartidosAbiertos() {
  const [matches, setMatches] = useState<OpenMatch[]>(supabase ? [] : demo);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setLoadError("");
        if (supabase) {
          const { data, error } = await supabase
            .from("app_shared_state")
            .select("data")
            .eq("state_key", "open_matches")
            .maybeSingle();
          if (error) throw error;
          setMatches(Array.isArray(data?.data?.matches) ? data.data.matches : []);
          return;
        }
        const raw = localStorage.getItem("argenpadel-open-matches");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setMatches(parsed);
          else setMatches(demo);
        }
      } catch (error) {
        console.error("No se pudieron cargar los partidos abiertos", error);
        setMatches([]);
        setLoadError("No se pudieron cargar los partidos desde el servidor. No mostraremos partidos de demostración ni datos locales antiguos.");
      }
    })();
  }, []);

  const open = useMemo(() => matches.filter((match) => match.status === "ABIERTO"), [matches]);

  const join = (id: string) => {
    if (supabase) {
      setLoadError("La inscripción online está temporalmente deshabilitada. Se habilitará cuando exista un flujo autenticado y una operación atómica de cupos y caja.");
      return;
    }
    const current = matches.find((match) => match.id === id);
    if (!current || current.status !== "ABIERTO") return;
    const next = matches.map((match) => {
      if (match.id !== id || match.status !== "ABIERTO") return match;
      const players = [...match.players, "Jugador invitado"];
      const spots = Math.max(0, match.spots - 1);
      return { ...match, players, spots, status: spots === 0 ? "COMPLETO" : "ABIERTO" } as OpenMatch;
    });
    try {
      localStorage.setItem("argenpadel-open-matches", JSON.stringify(next));
    } catch {
      setLoadError("No se pudo guardar el cambio en este dispositivo.");
      return;
    }
    setMatches(next);
    setLoadError("");
  };

  return (
    <main className={styles.page}>
      <header>
        <Link href="/torneos">← Torneos</Link>
        <div className={styles.brand}><Trophy size={21} /> ARGEN<span>PADEL</span></div>
        <Link href="/canchas">Cancha Abierta →</Link>
      </header>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>JUGAR · PARTIDOS ABIERTOS</div>
        <h1>Te falta gente. <em>El partido ya está.</em></h1>
        <p>Encontrá un partido de tu nivel y sumate a uno que tenga lugares disponibles.</p>
        <div className={styles.actions}>
          <Link href="/reservas"><CalendarDays size={17} /> Ver canchas disponibles</Link>
        </div>
      </section>
      {loadError && <p role="alert" className={styles.info}>{loadError}</p>}
      <section className={styles.info}>
        <div><Users size={20} /><b>Jugadores reales</b><span>Se muestran los lugares ocupados y los que faltan.</span></div>
        <div><Trophy size={20} /><b>Nivel parejo</b><span>El partido indica la categoría prevista.</span></div>
        <div><MessageCircle size={20} /><b>WhatsApp</b><span>El club puede confirmar detalles por WhatsApp.</span></div>
      </section>
      <section className={styles.list}>
        <div className={styles.sectionHead}>
          <div><div className={styles.eyebrow}>ABIERTOS AHORA</div><h2>Partidos para sumarte</h2></div>
          <span>{open.length} disponibles</span>
        </div>
        {matches.map((match) => (
          <article key={match.id} className={styles.card}>
            <div className={styles.cardTop}>
              <span className={styles.tag}>{match.level}</span>
              <span className={match.status === "ABIERTO" ? styles.open : styles.full}>{match.status}</span>
            </div>
            <h3>{match.club}</h3>
            <div className={styles.meta}>
              <span><CalendarDays size={15} />{match.date} · {match.time} · {match.duration || 60} min</span>
              <span><MapPin size={15} />{match.court}</span>
            </div>
            <div className={styles.players}>
              {match.players.map((player, index) => <span key={index}>{player}</span>)}
              {Array.from({ length: match.spots }).map((_, index) => <span className={styles.empty} key={"e" + index}>Lugar libre</span>)}
            </div>
            <div className={styles.cardBottom}>
              <span>{match.players.length}/4 jugadores</span>
              {match.status === "ABIERTO" ? (
                <button disabled={Boolean(supabase)} onClick={() => join(match.id)}>
                  {supabase ? "Inscripción online no disponible" : "Quiero jugar"} <ChevronRight size={16} />
                </button>
              ) : <b>Partido completo</b>}
            </div>
          </article>
        ))}
      </section>
      <footer>ARGENPADEL · PARTIDOS ABIERTOS · Jugar más, sin complicarse.</footer>
    </main>
  );
}
