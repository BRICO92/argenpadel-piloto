import "./globals.css";
import "./home-dynamic.css";
import HomeButton from "../components/HomeButton";
import QuickSidebar from "../components/QuickSidebar";
export const metadata={title:"ARGENPADEL — Piloto",description:"Plataforma deportiva de pádel"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body><HomeButton/><QuickSidebar/>{children}</body></html>}