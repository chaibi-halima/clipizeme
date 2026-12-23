import type { Metadata } from "next";
import { Familjen_Grotesk, Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = { title: "ClipizeMe", description: "Tes collabs, tes droits, ton argent" };

// Polices embarquées : téléchargées à la construction et servies par ClipizeMe lui-même,
// aucune requête vers Google pendant l'utilisation (vie privée, et l'app s'affiche bien hors ligne).
const titles = Familjen_Grotesk({ subsets: ["latin"], variable: "--font-titles" });
const text = Instrument_Sans({ subsets: ["latin"], variable: "--font-text" });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${titles.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
