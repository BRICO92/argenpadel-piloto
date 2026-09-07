"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, Medal, Users, ChevronRight } from "lucide-react";
import styles from "./categorias.module.css";

type Player = {
  id: number;
  name: string;
  level: string;
  rating: number;
  wins: number;
  points: number;
};

type Duo = {
  name: string;
  level: string;
  points: number;
  matches: number;
  wins: number;
  playerA: string;
  playerB: string;
};

const fallback: Player[] = [
  { id: 1, name: "Juan Pérez", level: "6ta", rating: 1542, wins: 6, points: 96 },
  { id: 2, name: "Pedro Gómez", level: "6ta", rating: 1518, wins: 5, points: 88 },
  { id: 3, name: "Carlos Díaz", level: "6ta", rating: 1498, wins: 5, points: 83 },
  { id: 4, name: "Martín López", level: "6ta", rating: 1487, wins: 4, points: 76 },
  { id: 5, name: "Nicolás Ruiz", level: "6ta", rating: 1479, wins: 4, points: 70 },
  { id: 6, name: "Lucas Fernández", level: "6ta", rating: 1465, wins: 3, points: 63 },
  { id: 7, name: "Tomás Silva", level: "6ta", rating: 1458, wins: 2, points: 54 },
  { id: 8, name: "Santiago Torres", level: "6ta", rating: 1441, wins: 1, points: 46 },
];

const STORAGE = "argenpadel-piloto-v4";

function isPlayer(value: unknown): value is Player {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "number" &&
    typeof p.name === "string" &&
    typeof p.level === "string" &&
    typeof p.rating === "number" &&
    typeof p.wins === "number" &&
    typeof p.points === "number"
  );
}

function loadPlayers(): Player[] {
  try {
    const raw = localStorage.getItem(STORAGE);
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (data && typeof data === "object") {
      const value = (data as Record<string, unknown>).players;
      if (Array.isArray(value)) {
        const players = value.filter(isPlayer);
        if (players.length > 0) return players;
      }
    }
  } catch {
    // Usamos los datos de demostración ante cualquier error de almacenamiento.
  }
  return fallback;
}

export default function Categorias() {
  const [players, setPlayers] = useState<Player[]>(fallback);

  useEffect(() => {
    setPlayers(loadPlayers());
  }, []);

  const categories = Array.from(new Set(players.map((p: Player) => p.level)));

  const duos: Duo[] = [];
  for (let i = 0; i < players.length; i += 2) {
    const a = players[i];
    const b = players[i + 1];
    if (!a || !b) continue;
    duos.push({
      name: `${a.name} / ${b.name}`,
      level: a.level,
      points: a.points + b.points,
      matches: Math.max(a.wins, b.wins) + 1,
      wins: a.wins + b.wins,
      playerA: a.name,
      playerB: b.name,
    });
  }
  duos.sort((a: Duo, b: Duo) => b.points - a.points);

  return (
    <main className={styles.page}>
      <header>
        <Link href="/" className={styles.back}>
          <ArrowLeft size={18} /> Volver
        </Link>
        <div className={styles.brand}>
          <Trophy size={23} /> ARGEN<span>PADEL</span>
        </div>
        <div />
      </header>

      <section className={styles.hero}>
        <div>
          <div className="eyebrow">RANKING · CATEGORÍAS</div>
          <h1>
            Ranking por <em>categoría</em>
          </h1>
          <p>
            Seguimiento de jugadores y parejas para saber quién lidera cada nivel y cómo evoluciona durante la temporada.
          </p>
        </div>
        <div className={styles.heroStat}>
          <Medal />
          <strong>{categories.length}</strong>
          <span>categorías activas</span>
        </div>
      </section>

      <section className={styles.categoryNav}>
        {["8va", "7ma", "6ta", "5ta", "4ta", "3ra", "2da", "1ra"].map((c: string) => (
          <span className={categories.includes(c) ? styles.on : ""} key={c}>
            {c}
          </span>
        ))}
      </section>

      {categories.map((cat: string) => {
        const list = players
          .filter((p: Player) => p.level === cat)
          .sort((a: Player, b: Player) => b.points - a.points);

        return (
          <section className={styles.panel} key={cat}>
            <div className={styles.sectionHead}>
              <div>
                <div className="eyebrow">CATEGORÍA</div>
                <h2>{cat}</h2>
              </div>
              <span className={styles.count}>{list.length} jugadores</span>
            </div>

            <div className={styles.table}>
              <div className={styles.thead}>
                <span>#</span>
                <span>JUGADOR</span>
                <span>PJ</span>
                <span>VICTORIAS</span>
                <span>PUNTOS</span>
                <span>PADELIQ</span>
              </div>

              {list.map((p: Player, i: number) => (
                <div className={styles.row} key={p.id}>
                  <b>{i + 1}</b>
                  <strong>{p.name}</strong>
                  <span>{p.wins}</span>
                  <span>{p.wins}</span>
                  <em>{p.points}</em>
                  <span>{p.rating}</span>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <section className={styles.panel}>
        <div className={styles.sectionHead}>
          <div>
            <div className="eyebrow">RANKING DE PAREJAS</div>
            <h2>¿Cómo va cada dúo?</h2>
            <p>La pareja fija acumula un ranking propio durante el torneo.</p>
          </div>
          <Users />
        </div>

        <div className={styles.duoList}>
          {duos.map((d: Duo, i: number) => (
            <div className={styles.duoRow} key={d.name}>
              <div className={styles.rank}>{i + 1}</div>
              <div className={styles.avatar}>
                {d.playerA[0]}
                {d.playerB[0]}
              </div>
              <div className={styles.grow}>
                <strong>{d.name}</strong>
                <small>
                  {d.level} · {d.matches} PJ · {d.wins} victorias
                </small>
              </div>
              <div>
                <span>PUNTOS</span>
                <b>{d.points}</b>
              </div>
              <ChevronRight />
            </div>
          ))}
        </div>

        <div className={styles.note}>
          <strong>Importante:</strong> el ranking de dúos se mantiene separado del PadelIQ individual. Si una pareja cambia de compañero, comienza un nuevo registro de pareja.
        </div>
      </section>

      <footer>ARGENPADEL · Ranking individual + ranking de parejas + categorías</footer>
    </main>
  );
}
