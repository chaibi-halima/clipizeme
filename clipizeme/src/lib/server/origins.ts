/** Origines de l'app mobile (Capacitor) : iOS sert la page depuis capacitor://localhost, Android depuis https://localhost. */
const APP_ORIGINS = new Set((process.env.APP_ORIGINS ?? "capacitor://localhost,https://localhost").split(",").map((o) => o.trim()).filter(Boolean));

/** same : le site lui-même (ou pas d'en-tête Origin). app : l'app mobile. foreign : tout autre site. */
export type Source = "same" | "app" | "foreign";

export function source(headers: Headers): Source {
  const origin = headers.get("origin");
  if (!origin || URL.parse(origin)?.host === headers.get("host")) return "same";
  return APP_ORIGINS.has(origin) ? "app" : "foreign";
}
