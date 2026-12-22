import type { CapacitorConfig } from "@capacitor/cli";

// Lu par `npx cap sync` : l'adresse de l'API à ce moment-là décide des réglages ci-dessous.
// En http (serveur de dev sur l'ordinateur, vu depuis l'émulateur en 10.0.2.2), Android bloque tout par défaut :
// on l'autorise pour tester, jamais pour une version publiée (qui doit parler à une API en https).
const localApi = (process.env.NEXT_PUBLIC_API_URL ?? "").startsWith("http://");

const config: CapacitorConfig = {
  appId: "fr.clipizeme.app", // identifiant définitif une fois publié sur le Play Store
  appName: "ClipizeMe",
  webDir: "build-mobile", // produit par npm run build:mobile
  // Page servie depuis https://localhost : une des origines acceptées par l'API (APP_ORIGINS).
  ...(localApi && { server: { cleartext: true }, android: { allowMixedContent: true } }),
};
export default config;
