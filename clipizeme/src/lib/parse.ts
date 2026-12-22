import { shift, shiftMonths, toDay, today } from "./dates.ts";
import type { Day } from "./types.ts";

export interface Offer { brand: string; cash: number; gift: number; kinds: string[]; day: Day; usage: string }
const NUMBERS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };
const KINDS: [RegExp, string][] = [[/tik/i, "TikTok"], [/reel/i, "Reel"], [/stor/i, "Story"], [/you/i, "YouTube"], [/ugc/i, "UGC"]];
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function amount(raw: string): number {
  const s = raw.replace(/\s/g, "").replace(/[.,]$/, "");
  return Number(/[.,]\d{3}$/.test(s) ? s.replace(/[.,]/g, "") : s.replace(",", ".")) || 0;
}

/** Lit un message de marque avec des règles simples. Tout reste corrigeable à la main. */
export function parseMessage(text: string): Offer {
  let cash = 0, gift = 0, from = 0;
  for (const m of text.matchAll(/(\d[\d\s.,]*)\s*(?:€|euros?)/gi)) {
    const value = amount(m[1]!);
    if (/valeur|offert|cadeau/i.test(text.slice(from, m.index))) gift += value;
    else cash ||= value;
    from = m.index + m[0].length;
  }
  const kinds: string[] = [];
  for (const m of text.matchAll(/(\d+|une?|deux|trois|quatre|cinq)\s+(?:vidéos?\s+|posts?\s+)?(tiktoks?|reels?|stor(?:y|ies|ys)|youtube|ugc)/gi)) {
    const kind = KINDS.find(([test]) => test.test(m[2]!))![1];
    const n = Math.min(Number(m[1]) || NUMBERS[m[1]!.toLowerCase()] || 1, 12);
    for (let i = 0; i < n; i++) kinds.push(kind);
  }
  let day = shift(today(), 21);
  const date = text.match(new RegExp(`(\\d{1,2})(?:er)?\\s+(${MONTHS.join("|")})`, "i"));
  if (date) {
    day = toDay(new Date(new Date().getFullYear(), MONTHS.indexOf(date[2]!.toLowerCase()), Number(date[1])));
    if (day < today()) day = shiftMonths(day, 12);
  }
  return {
    brand: text.match(/(?:marque|chez)\s+((?:[A-ZÀ-Ý][\wÀ-ÿ'’&-]*[ ]?){1,3})/)?.[1]?.trim() ?? "",
    cash, gift, kinds, day, usage: text.match(/\d+\s*mois/i)?.[0] ?? "",
  };
}
