"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";
export default function TorneosGuardados(){
 const router=useRouter();
 useEffect(()=>{router.replace("/historial-torneos");},[router]);
 return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",background:"#081316",color:"#eaf6f2",fontFamily:"Arial,sans-serif"}}>Abriendo historial de torneos finalizados…</main>;
}
