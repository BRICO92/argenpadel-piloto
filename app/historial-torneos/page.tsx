"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Trophy, Medal, CalendarCheck } from "lucide-react";
import { supabase } from "../../lib/supabase";
import {
  mergePlayerHistoryArchives,
  parseArchiveList,
  type PlayerHistoryArchive,
} from "../../lib/player-history-sources";

type ClubChoice={slug:string;name:string;city?:string};
const isRecord=(value:unknown):value is Record<string,unknown>=>typeof value==="object"&&value!==null&&!Array.isArray(value);
type Archive = {
  id: string;
  name?: string;
  finalizedAt?: string;
  champion?: PlayerHistoryArchive["champion"];
  config?: { tournamentName?: string; category?: string; gender?: string; type?: string };
  results?: PlayerHistoryArchive["results"];
  knockoutMatchCount?: number;
  knockout?: { rounds?: unknown[][] };
};

export default function HistorialTorneos() {
  const [items, setItems] = useState<Archive[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [clubs,setClubs]=useState<ClubChoice[]>([]);

  useEffect(() => {
    (async () => {
      try {
        setLoadError("");
        if (supabase) {
          let organizationSlug=new URLSearchParams(window.location.search).get("organizationSlug")?.trim().toLowerCase()||"";
          if(!organizationSlug){
            const {data:directory,error:directoryError}=await supabase.functions.invoke("public-read-models",{body:{kind:"organizations"}});
            if(directoryError)throw directoryError;
            const activeClubs=(directory?.data||[]) as ClubChoice[];
            if(activeClubs.length!==1){
              setClubs(activeClubs);
              if(activeClubs.length===0)setLoadError("Todavía no hay clubes activos para consultar.");
              return;
            }
            organizationSlug=activeClubs[0].slug;
          }
          const {data:response,error}=await supabase.functions.invoke("public-read-models",{
            body:{kind:"archives",organizationSlug},
          });
          if(error)throw error;
          setItems(((response?.data||[]) as Array<{
            id:string|number;name:string;finalized_at?:string;champion?:PlayerHistoryArchive["champion"];
            config?:Archive["config"];results?:PlayerHistoryArchive["results"];knockout_match_count?:number;
          }>).map((archive)=>({
            id:String(archive.id),name:archive.name||"Torneo",finalizedAt:archive.finalized_at||undefined,
            champion:archive.champion,config:archive.config,results:Array.isArray(archive.results)?archive.results:[],
            knockoutMatchCount:Number(archive.knockout_match_count)||0,
          })));
          return;
        }

        let localArchives = parseArchiveList(localStorage.getItem("argenpadel-piloto-tournament-history"));
        const registry = parseArchiveList(localStorage.getItem("argenpadel-tournament-registry"));
        const localById: PlayerHistoryArchive[] = registry.map((item) => {
          for (const key of [
            "argenpadel-piloto-tournament-archive-" + String(item.id),
            "argenpadel-piloto-archive-" + String(item.id),
          ]) {
            const parsed = parseArchiveList(localStorage.getItem(key));
            if (parsed.length) return parsed[0];
          }
          return null;
        }).filter((archive): archive is PlayerHistoryArchive => archive !== null);
        localArchives = [...localArchives, ...localById];
        setItems(mergePlayerHistoryArchives(localArchives, []).map((archive) => ({
          id: String(archive.id),
          name: archive.name,
          finalizedAt: archive.finalizedAt,
          champion: archive.champion,
          config: archive.config,
          results: archive.results,
          knockoutMatchCount: Array.isArray(archive.knockout?.rounds)
            ? archive.knockout.rounds.flat().filter((match: unknown) => isRecord(match) && match.winner !== null && match.winner !== undefined).length
            : 0,
        })));
      } catch (error) {
        console.error("No se pudo cargar el historial de torneos", error);
        setItems([]);
        setLoadError("No se pudo cargar el historial desde el servidor. No se mezclarán archivos locales con los datos cloud.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <main style={{ minHeight: "100vh", background: "#071116", color: "#edf5f3", fontFamily: "Arial,sans-serif", padding: "24px 18px 70px" }}>
      <header style={{ maxWidth: 1080, margin: "0 auto 38px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
        <Link href="/administracion/torneos" style={{ color: "#aab9be", textDecoration: "none" }}><ArrowLeft size={16} style={{ verticalAlign: "-3px" }} /> Torneos</Link>
        <b><Trophy size={20} style={{ verticalAlign: "-4px" }} /> ARGEN<span style={{ color: "#36d1aa" }}>PADEL</span></b>
      </header>
      <section style={{ maxWidth: 1080, margin: "auto" }}>
        <small style={{ color: "#36d1aa", letterSpacing: 2, fontWeight: 900 }}>ARCHIVO HISTÓRICO · SOLO LECTURA</small>
        <h1 style={{ fontSize: "clamp(32px,5vw,54px)", margin: "10px 0" }}>Torneos <i style={{ fontFamily: "Georgia", fontWeight: 400 }}>finalizados</i></h1>
        <p style={{ color: "#91a4ab", maxWidth: 700, lineHeight: 1.6 }}>Cada ficha conserva el campeón y la información guardada al cierre. Este apartado es de consulta: no permite reabrir ni editar competencias finalizadas.</p>
        {loadError && <p role="alert" style={{ color: "#ffb4b4" }}>{loadError}</p>}
        {clubs.length>1&&<section style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:18}}><strong>Elegí el club:</strong>{clubs.map(club=><Link key={club.slug} href={`/historial-torneos?organizationSlug=${encodeURIComponent(club.slug)}`} style={{color:"#d8e7e3"}}>{club.name}{club.city?` · ${club.city}`:""} →</Link>)}</section>}
        {loading ? <p>Cargando historial…</p> : items.length === 0 ? (
          <div style={{ padding: 24, border: "1px dashed #30434b", borderRadius: 14, color: "#91a4ab" }}>Todavía no hay torneos finalizados archivados.</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 14, marginTop: 24 }}>
            {items.map((tournament) => (
              <article key={tournament.id} style={{ padding: 20, border: "1px solid #243840", borderRadius: 16, background: "#0b1a20" }}>
                <div style={{ fontSize: 11, color: "#36d1aa", fontWeight: 900, letterSpacing: 1 }}>FINALIZADO</div>
                <h2 style={{ margin: "12px 0 8px", fontSize: 22 }}>{tournament.name || tournament.config?.tournamentName || "Torneo"}</h2>
                <div style={{ color: "#91a4ab", fontSize: 13 }}>{[tournament.config?.category, tournament.config?.gender, tournament.config?.type].filter(Boolean).join(" · ")}</div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 18 }}>
                  <Medal size={18} color="#36d1aa" />
                  <div><small style={{ display: "block", color: "#91a4ab" }}>CAMPEÓN</small><strong>{tournament.champion?.name || "No registrado"}</strong></div>
                </div>
                <div style={{ marginTop: 16, color: "#91a4ab", fontSize: 13 }}>
                  <CalendarCheck size={14} style={{ verticalAlign: "-2px" }} /> {tournament.finalizedAt ? new Date(tournament.finalizedAt).toLocaleString("es-AR") : "Fecha no disponible"}
                </div>
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #243840", fontSize: 13, color: "#91a4ab" }}>
                  Resultados guardados: {Array.isArray(tournament.results) ? tournament.results.length : 0} · Cruces de cuadro: {tournament.knockoutMatchCount || 0}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
