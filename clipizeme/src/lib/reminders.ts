import { shift, toDate } from "./dates.ts";
import type { Workspace } from "./types.ts";

/** late : l'heure normale du rappel est passée, mais pas l'événement : il part tout de suite (une seule fois). */
/** target : ce qu'ouvre un toucher sur la notification (la fiche du contenu ou de la collab). */
export interface Reminder { id: number; at: Date; title: string; body: string; target: { kind: "post" | "deal"; id: string }; late?: boolean }

/** Au plus autant de rappels programmés d'un coup (Android limite le nombre d'alarmes par app). */
export const MAX_REMINDERS = 50;
const MORNING = "09:00", BEFORE_POST = 30, LATE_DELAY = 5_000; // minutes, sauf LATE_DELAY en millisecondes

/** Identifiant entier stable (Android exige un entier 32 bits) : le même rappel garde le même numéro. */
export function reminderId(key: string): number {
  let h = 0;
  for (const c of key) h = (Math.imul(h, 31) + c.codePointAt(0)!) | 0;
  return h & 0x7fffffff || 1;
}
function at(day: string, time: string, minutesBefore = 0): Date {
  const [h = 9, m = 0] = time.split(":").map(Number), date = toDate(day);
  date.setHours(h, m - minutesBefore, 0, 0);
  return date;
}

/**
 * Les rappels à venir :
 * - livrable d'une collab signée ou en production, non fait : la veille à 9 h ;
 * - contenu pas encore posté : 30 minutes avant l'heure prévue (9 h le jour même sans heure) ;
 *   s'il reste moins de 30 minutes (contenu ajouté ou déplacé au dernier moment), le rappel part tout de suite.
 */
export function reminders(ws: Workspace, now: Date = new Date()): Reminder[] {
  const list: Reminder[] = [];
  for (const d of ws.deals) {
    if (d.stage !== 2 && d.stage !== 3) continue;
    d.items.forEach((item, i) => {
      if (item.done) return;
      list.push({ id: reminderId(`deal:${d.id}:${i}:${item.dueOn}`), at: at(shift(item.dueOn, -1), MORNING), title: `Demain : ${item.kind} pour ${d.brand}`, body: "Livrable à rendre demain.", target: { kind: "deal", id: d.id } });
    });
  }
  for (const p of ws.posts) {
    if (p.status >= 3) continue;
    const timed = /^\d\d:\d\d$/.test(p.time), when = timed ? at(p.day, p.time, BEFORE_POST) : at(p.day, MORNING);
    const late = timed && when <= now && at(p.day, p.time) > now;
    list.push({ id: reminderId(`post:${p.id}:${p.day}:${p.time}`), at: late ? new Date(now.getTime() + LATE_DELAY) : when, title: `${timed ? `À ${p.time}` : "Aujourd’hui"} : ${p.title}`, body: `${p.format} à publier sur ${p.platform}.`, target: { kind: "post", id: p.id }, ...(late && { late }) });
  }
  return list.filter((r) => r.at > now).sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_REMINDERS);
}
