import { between, daysUntil, shift, today, weekday } from "./dates.ts";
import { COLLECTIONS, type Changes, type Collections, type Day, type Deal, type Deliverable, type Post, type Rate, type Right, type Workspace } from "./types.ts";

/** Seuil annuel par marque, argent et cadeaux compris, à partir duquel un contrat écrit est requis. */
export const CONTRACT_LIMIT = 1000;

export const euros = (n: number): string => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })}\u00a0€`;
export const count = (n: number): string => Math.round(n).toLocaleString("fr-FR");
export const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? "s" : ""}`;

const sameBrand = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Total de l'année avec une marque. Une simple demande ne compte pas, sauf celle qu'on examine. */
export const brandTotal = (deals: Deal[], brand: string, includeId?: string): number =>
  deals.filter((d) => sameBrand(d.brand, brand) && (d.stage > 0 || d.id === includeId)).reduce((sum, d) => sum + d.cash + d.gift, 0);
export const needsContract = (deals: Deal[], deal: Deal): boolean => !deal.signed && brandTotal(deals, deal.brand, deal.id) >= CONTRACT_LIMIT;
export const cashIn = (deals: Deal[], ...stages: number[]): number =>
  deals.filter((d) => stages.includes(d.stage)).reduce((sum, d) => sum + d.cash, 0);
export const referencePrice = (rates: Rate[], items: Pick<Deliverable, "kind">[]): number =>
  items.reduce((sum, i) => sum + (rates.find((r) => r.name === i.kind)?.price ?? 0), 0);

export function describe(items: Pick<Deliverable, "kind">[], label = ""): string {
  if (label) return label;
  const counts = new Map<string, number>();
  for (const { kind } of items) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts].map(([kind, n]) => (n === 1 ? `1 ${kind}` : kind === "Story" ? `${n} stories` : `${n} ${kind}s`)).join(" + ") || "Livrables à préciser";
}

/** Jours de diffusion constatés après la fin des droits. */
export const overrun = (r: Right): number => (r.lastSeenOn ? Math.max(0, between(r.endsOn, r.lastSeenOn)) : 0);
/** Chaque mois entamé compte. */
export const overrunMonths = (r: Right): number => Math.ceil(overrun(r) / 30);
export const amountToAsk = (r: Right): number => overrunMonths(r) * r.monthly;
export const claimable = (rights: Right[]): Right[] => rights.filter((r) => !r.claimed && overrun(r) > 0);
export function rightStatus(r: Right): { text: string; alert: boolean } {
  if (r.claimed) return { text: "Réclamé", alert: false };
  if (overrun(r) > 0) return { text: "Hors droits", alert: true };
  const left = daysUntil(r.endsOn);
  if (left < 0) return { text: "Terminé, rien vu", alert: false };
  return left <= 14 ? { text: "Fin proche", alert: true } : { text: "Dans les droits", alert: false };
}

export const isLate = (p: Post): boolean => p.status < 3 && daysUntil(p.day) < 0;
/** Replace les contenus en retard sur les prochains jours libres. */
export function reschedule(posts: Post[]): Post[] {
  const taken = new Set(posts.filter((p) => !isLate(p)).map((p) => p.day));
  const moved = new Map<string, Day>();
  let day = shift(today(), 1);
  for (const p of posts.filter(isLate).sort((a, b) => a.day.localeCompare(b.day))) {
    while (taken.has(day)) day = shift(day, 1);
    taken.add(day);
    moved.set(p.id, day);
  }
  return posts.map((p) => (moved.has(p.id) ? { ...p, day: moved.get(p.id)! } : p));
}
export function seriesDays(start: Day, weekdays: number[], weeks: number): Day[] {
  return Array.from({ length: weeks * 7 }, (_, i) => shift(start, i)).filter((d) => weekdays.includes(weekday(d)));
}

/** Différence entre deux états, pour n'envoyer au serveur que ce qui a changé. */
export function diff(before: Workspace, after: Workspace): Changes | null {
  const changes: Changes = { upsert: {}, remove: {} };
  let any = false;
  const compare = <K extends keyof Collections>(key: K) => {
    if (before[key] === after[key]) return;
    const old = new Map<string, unknown>(before[key].map((x) => [x.id, x]));
    const upsert = (after[key] as { id: string }[]).filter((x) => old.get(x.id) !== x);
    const kept = new Set<string>(after[key].map((x) => x.id));
    const remove = [...old.keys()].filter((id) => !kept.has(id));
    if (upsert.length) changes.upsert[key] = upsert as unknown as Collections[K];
    if (remove.length) changes.remove[key] = remove;
    any ||= upsert.length + remove.length > 0;
  };
  COLLECTIONS.forEach(compare);
  if (before.settings !== after.settings) { changes.settings = after.settings; any = true; }
  return any ? changes : null;
}
