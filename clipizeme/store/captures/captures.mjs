// Captures brutes du Play Store (1080×1920 : écran de 360×640 en ×3), prises dans Chrome sans fenêtre.
// Voir LISEZ-MOI.md (« Captures du Play Store ») pour la marche à suivre complète.
//   node store/captures/captures.mjs <port devtools> <adresse de l'app> <jeton> <dossier> [--sample] <page>...
// « /page/#.selecteur|décalage » fait défiler jusqu'à l'élément, moins le décalage en pixels.
import { writeFileSync } from "node:fs";
const [port, base, token, out, ...routes] = process.argv.slice(2);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); pending.get(d.id)?.(d); pending.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { const id = ++n; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 640, deviceScaleFactor: 3, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true });
await send("Page.navigate", { url: `${base}/connexion/` }); await wait(3000);
await run(`localStorage.setItem("clipizeme.token", ${JSON.stringify(token)}); localStorage.setItem("clipizeme.seen", "1")`);
if (routes[0] === "--sample") {
  routes.shift();
  await send("Page.navigate", { url: `${base}/compte/` }); await wait(5000);
  console.log(await run(`(async () => { const b=[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Découvrir avec un exemple")); if(!b) return "pas de bouton"; b.click(); await new Promise(r=>setTimeout(r,4000)); return "exemple chargé"; })()`));
}
for (const spec of routes) {
  const [route, target] = spec.split("#"), [scrollTo, offset = "0"] = (target ?? "").split("|"); // « /page/#.selecteur » : fait défiler jusqu'à l'élément
  await send("Page.navigate", { url: `${base}${route}` }); await wait(6000);
  if (scrollTo) { await run(`document.querySelector(${JSON.stringify(scrollTo)}).scrollIntoView(); scrollBy(0, -${Number(offset)})`); await wait(800); }
  const { result } = await send("Page.captureScreenshot", { format: "png" });
  const name = route.replace(/^\/|\/$/g, "").replaceAll("/", "-") || "accueil";
  writeFileSync(`${out}/${name}.png`, Buffer.from(result.data, "base64"));
  console.log(name);
}
ws.close();
