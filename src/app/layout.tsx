import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import ConfirmHost from "@/components/ui/ConfirmDialog";
import ConnectionStatus from "@/components/ui/ConnectionStatus";
import Toaster from "@/components/ui/Toaster";
import "./globals.css";

// Self-hosted by next/font, so there is no extra request to Google at runtime.
const font = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = { title: "Furnace & AC Experts", description: "Business manager" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable} suppressHydrationWarning>
      {/* Applies the saved theme and sidebar size before the first paint, so nothing flashes. */}
      <head><script dangerouslySetInnerHTML={{ __html: `try{var d=document.documentElement;if(localStorage.getItem("theme")==="dark")d.dataset.theme="dark";if(localStorage.getItem("sidebar")==="mini")d.dataset.sb="mini"}catch(e){}` }} /></head>
      <body>{children}<Toaster /><ConfirmHost /><ConnectionStatus /></body>
    </html>
  );
}
