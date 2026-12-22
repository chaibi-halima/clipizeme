import type { Day } from "./types.ts";

export const toDay = (d: Date): Day =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function toDate(day: Day): Date {
  const [y = 0, m = 1, d = 1] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export const today = (): Day => toDay(new Date());
export function shift(day: Day, days: number): Day {
  const d = toDate(day);
  d.setDate(d.getDate() + days);
  return toDay(d);
}
export function shiftMonths(day: Day, months: number): Day {
  const d = toDate(day), wanted = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  d.setDate(Math.min(wanted, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return toDay(d);
}
export const inDays = (n: number): Day => shift(today(), n);
/** Nombre de jours de a jusqu'à b. */
export const between = (a: Day, b: Day): number => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 864e5);
export const daysUntil = (day: Day): number => between(today(), day);
/** 0 pour lundi, 6 pour dimanche. */
export const weekday = (day: Day): number => (toDate(day).getDay() + 6) % 7;
export const format = (day: Day, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }): string =>
  toDate(day).toLocaleDateString("fr-FR", options);
