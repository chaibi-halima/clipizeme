import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants.js";

// Racine du projet pour Turbopack : ce dossier. Sinon Next la cherche en remontant jusqu'à un fichier de verrouillage
// (package-lock.json, yarn.lock…) et peut tomber sur un fichier sans rapport plus haut dans le dossier personnel.
const turbopack = { root: import.meta.dirname };

/**
 * Deux builds à partir du même code :
 * - serveur (npm run build) : le site + l'API + la base, comme avant ;
 * - mobile (npm run build:mobile) : les pages seules, en fichiers statiques pour Capacitor.
 *   Les routes API sont des fichiers .ts et les pages des .tsx : en ne gardant que .tsx, l'API est laissée de côté.
 */
const mobile = process.env.BUILD_TARGET === "mobile";
// Image Docker (Dockerfile) : le serveur et les seuls fichiers dont il a besoin, dans .next/standalone.
const docker = process.env.BUILD_TARGET === "docker";
if (mobile && !process.env.NEXT_PUBLIC_API_URL?.startsWith("https://") && !process.env.NEXT_PUBLIC_API_URL?.startsWith("http://"))
  throw new Error("Build mobile : indique l'adresse du serveur, par exemple NEXT_PUBLIC_API_URL=https://clipizeme.fr npm run build:mobile");

const server: NextConfig = {
  turbopack,
  ...(docker && { output: "standalone" as const }),
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
};
const app: NextConfig = {
  turbopack,
  output: "export",
  distDir: "build-mobile", // séparé de .next : ne touche ni au serveur de dev ni au build serveur
  pageExtensions: ["tsx"],
  trailingSlash: true, // /connexion → /connexion/index.html, que la WebView trouve sans serveur
};
export default (phase: string): NextConfig => {
  // Sur le site, NEXT_PUBLIC_API_URL ferait passer les pages en « mode app » (jeton au lieu du cookie).
  if (phase === PHASE_PRODUCTION_BUILD && !mobile && process.env.NEXT_PUBLIC_API_URL)
    throw new Error("NEXT_PUBLIC_API_URL ne sert qu'au build mobile : retire-la de l'environnement (ou de .env) pour npm run build.");
  return mobile ? app : server;
};
