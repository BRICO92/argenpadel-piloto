"use client";

import Link from "next/link";
import { CalendarDays, MessageCircle, CircleDot } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import styles from "../canchas/canchas.module.css";
import { supabase } from "../../lib/supabase";

type Slot = {
  id: string;
  date: string;
  time: string;
  court: string;
  duration?: 60 | 90;
  status: "LIBRE" | "RESERVADA";
};

const base: Slot[] = [
  { id: "1", date: "HOY", time: "18:00", court: "Cancha 1", duration: 60, status: "LIBRE" },
  { id: "2", date: "HOY", time: "19:30", court: "Cancha 1", duration: 90, status: "RESERVADA" },
  { id: "3", date: "HOY", time: "18:00", court: "Cancha 2", duration: 60, status: "RESERVADA" },
  { id: "4", date: "HOY", time: "19:30", court: "Cancha 2", duration: 90, status: "LIBRE" },
  { id: "5", date: "HOY", time: "18:00", court: "Cancha 3", duration: 60, status: "LIBRE" },
  { id: "6", date: "HOY", time: "19:30", court: "Cancha 3", duration: 90, status: "LIBRE" },
];

export default function Reservas() {
  const [slots, setSlots] = useState<Slot[]>(supabase ? [] : base);
  const [loadError, setLoadError] = useState("");
  const [wa, setWa] = useState("5491112345678");

  useEffect(() => {
    (async () => {
      try {
        setLoadError("");
        if (supabase) {
          const { data, error } = await supabase
            .from("app_shared_state")
            .select("data")
            .eq("state_key", "court_slots")
            .maybeSingle();
          if (error) throw error;
          const publicSlots = Array.isArray(data?.data?.slots) ? data.data.slots : [];
          setSlots(publicSlots.map((slot: Slot) => ({
            id: String(slot.id),
            date: String(slot.date),
            time: String(slot.time),
            court: String(slot.court),
            duration: slot.duration === 90 ? 90 : 60,
            status: slot.status === "RESERVADA" ? "RESERVADA" : "LIBRE",
          })));
        } else {
          const raw = localStorage.getItem("argenpadel-court-slots");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              setSlots(parsed.map((slot: Slot) => ({
                id: String(slot.id),
                date: String(slot.date),
                time: String(slot.time),
                court: String(slot.court),
                duration: slot.duration === 90 ? 90 : 60,
                status: slot.status === "RESERVADA" ? "RESERVADA" : "LIBRE",
              })));
            }
          }
        }
        try {
          const number = localStorage.getItem("argenpadel-court-whatsapp");
          if (number) setWa(number);
        } catch {
          // El contacto es opcional.
        }
      } catch (error) {
        console.error("No se pudo cargar la disponibilidad", error);
        setSlots([]);
        setLoadError("No se pudo consultar la disponibilidad del servidor. No se mostrarán turnos locales desactualizados.");
      }
    })();
  }, []);

  const libre = useMemo(() => slots.filter((slot) => slot.status === "LIBRE").length, [slots]);
  const link = (slot: Slot) =>
    "https://wa.me/" + wa + "?text=" + encodeURIComponent(
      "Hola, quiero consultar/alquilar " + slot.court + " el " + slot.date + " a las " + slot.time + " por " + (slot.duration || 60) + " minutos.",
    );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/torneos" className={styles.back}>← Torneos</Link>
        <div className={styles.brand}>ARGEN<span>PADEL</span></div>
        <Link href="/admin/canchas" className={styles.admin}>Administrar</Link>
      </header>
      <section className={styles.hero}>
        <div className={styles.eyebrow}>PREDIO · RESERVAS</div>
        <h1>CANCHAS <em>DISPONIBLES</em></h1>
        <p>Consultá los turnos libres del predio y contactá directamente por WhatsApp para reservar.</p>
        <div className={styles.badge}><CircleDot size={15} /> {libre} turnos disponibles</div>
      </section>
      {loadError && <p role="alert" className={styles.info}>{loadError}</p>}
      <section className={styles.info}>
        <div><CalendarDays size={20} /><div><b>Turnos del predio</b><span>Esta sección es exclusivamente para alquiler y reserva de canchas.</span></div></div>
        <div><MessageCircle size={20} /><div><b>Contacto directo</b><span>El botón abre WhatsApp con el día, horario, cancha y duración seleccionados.</span></div></div>
      </section>
      <section className={styles.list}>
        <div className={styles.sectionTitle}><h2>Disponibilidad</h2><span>LIBRE · RESERVADA</span></div>
        {slots.map((slot) => (
          <article key={slot.id} className={slot.status === "LIBRE" ? styles.slot : styles.slotReserved}>
            <div><strong>{slot.court}</strong><span>{slot.date} · {slot.time} · {slot.duration || 60} min</span></div>
            <div className={styles.state}>
              {slot.status === "LIBRE" ? (
                <><b>LIBRE</b><a href={link(slot)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Consultar / reservar</a></>
              ) : (
                <><b>RESERVADA</b><span>Horario ocupado</span></>
              )}
            </div>
          </article>
        ))}
      </section>
      <footer>ARGENPADEL · RESERVAS DE CANCHA · DISPONIBILIDAD</footer>
    </main>
  );
}
