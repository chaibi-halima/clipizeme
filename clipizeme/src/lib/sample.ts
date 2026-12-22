import { format, inDays } from "./dates.ts";
import type { Day, Deal, Platform, Post, Reading, Right, Workspace } from "./types.ts";

const id = () => crypto.randomUUID();
export const defaultRates = () => ["TikTok", "Reel", "Story", "YouTube", "UGC"].map((name, position) => ({ id: id(), name, price: 0, position }));

/** Données entièrement fictives, pour découvrir l'application. */
export function sampleWorkspace(): Workspace {
  const deal = (brand: string, stage: number, cash: number, gift: number, items: [string, number][], rest: Partial<Deal> = {}): Deal =>
    ({ id: id(), brand, stage, cash, gift, signed: false, dueOn: null, usage: "", label: "", items: items.map(([kind, n]) => ({ kind, dueOn: inDays(n), done: stage > 3 })), ...rest });
  const right = (title: string, brand: string, network: Right["network"], start: number, end: number, seen: number | null, monthly: number): Right =>
    ({ id: id(), title, brand, network, startsOn: inDays(start), endsOn: inDays(end), lastSeenOn: seen === null ? null : inDays(seen), monthly, claimed: false });
  const post = (title: string, platform: Platform, format: string, status: number, day: number, pillar: string): Post =>
    ({ id: id(), title, platform, format, status, day: inDays(day), pillar, time: "18:00", script: "", caption: "", seriesId: null, photo: null, video: null });
  const reading = (platform: Platform, n: number, followers: number): Reading => { const day: Day = inDays(n); return { id: `${platform}:${day}`, platform, day, followers }; };
  return {
    deals: [
      deal("Velmio", 5, 1400, 0, [["Reel", -45], ["Story", -44]], { signed: true, dueOn: inDays(-12), usage: "3 mois" }),
      deal("Casa Brune", 1, 950, 180, [["TikTok", 16], ["Story", 17]]),
      deal("Studio Perle", 3, 1800, 0, [["Reel", 3], ["TikTok", 9]], { signed: true, usage: "6 mois" }),
      deal("Lune et Fil", 4, 650, 0, [["TikTok", -2]]),
      deal("Pépin Café", 0, 0, 120, [["Story", 12]]),
      deal("Orsane", 6, 2200, 0, [["YouTube", -70]], { signed: true, usage: "12 mois" }),
      deal("Atelier Nuor", 6, 0, 380, [["Story", -60]]),
    ],
    rights: [
      right("Test de la crème de nuit", "Velmio", "Meta", -128, -38, -1, 210),
      right("Trois looks en lin", "Orsane", "TikTok", -100, -9, -1, 300),
      right("Ma table d’automne", "Lune et Fil", "Meta", -81, 9, -1, 150),
      right("Visite de l’atelier", "Atelier Nuor", "Meta", -60, 120, null, 120),
    ],
    posts: [
      post("Trois façons de porter un blazer", "TikTok", "Vidéo", 0, -3, "Expertise"), post("Ma routine du lundi", "Instagram", "Story", 1, -1, "Coulisses"),
      post("Tenue du jour", "Instagram", "Photo", 2, 1, "Style de vie"), post("Coulisses du shooting", "Instagram", "Reel", 1, 2, "Coulisses"),
      post("Un mois sans rien acheter", "YouTube", "Vidéo", 0, 6, "Expertise"), post("Mes adresses de friperies", "Instagram", "Carrousel", 0, 8, "Expertise"),
      post("Questions du vendredi", "Snapchat", "Story", 0, 3, "Style de vie"), post("Matin au café", "Instagram", "Photo", 3, -6, "Style de vie"),
      post("Avant, après", "Instagram", "Reel", 3, -12, "Tendance"),
    ],
    ideas: [
      { id: id(), title: "Combien coûte vraiment ma garde-robe", pillar: "Expertise", platform: "YouTube" },
      { id: id(), title: "Une journée de tournage", pillar: "Coulisses", platform: "TikTok" },
      { id: id(), title: "La couleur qu’on verra partout", pillar: "Tendance", platform: "TikTok" },
    ],
    goals: [{ id: "TikTok", target: 60000, byOn: inDays(90) }, { id: "Instagram", target: 15000, byOn: inDays(90) }],
    readings: [reading("TikTok", -42, 36800), reading("TikTok", -28, 38900), reading("TikTok", -14, 40700), reading("TikTok", -1, 42300), reading("Instagram", -28, 11200), reading("Instagram", -1, 12050)],
    rates: [650, 600, 90, 1200, 300].map((price, i) => ({ ...defaultRates()[i]!, price })),
    settings: {
      conditions: "- Pas de collaboration non rémunérée.\n- Une série de retouches incluse.\n- Paiement à 30 jours après livraison.",
      message: `Bonjour ! Je suis Léa, de la marque Atelier Nuor. Nous avons adoré ta dernière vidéo et aimerions te proposer 1 TikTok et 3 stories pour notre nouvelle collection, pour 700 €. Publication avant le ${format(inDays(24))}. Es-tu disponible ?`,
    },
  };
}
