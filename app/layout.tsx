import "./globals.css";
import "./home-dynamic.css";
import HomeButton from "../components/HomeButton";
export const metadata={title:"ARGENPADEL — Piloto",description:"Plataforma deportiva de pádel"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body><HomeButton/>{children}</body></html>}