import { test } from "node:test";
import assert from "node:assert/strict";
import { inDays, shift, shiftMonths, weekday } from "../src/lib/dates.ts";
import { amountToAsk, brandTotal, claimable, describe, diff, isLate, needsContract, overrun, reschedule, seriesDays } from "../src/lib/domain.ts";
import { readExport } from "../src/lib/legacy.ts";
import { parseMessage } from "../src/lib/parse.ts";
import { sampleWorkspace } from "../src/lib/sample.ts";
import { changesSchema } from "../src/lib/validate.ts";

test("lit un message de marque", () => {
  const o = parseMessage("Bonjour, je suis Léa de la marque Maison Orsel. 1 TikTok et trois stories pour 1.200 €, avec un sac offert de 320 €. Droits 6 mois.");
  assert.deepEqual([o.brand, o.cash, o.gift, o.usage], ["Maison Orsel", 1200, 320, "6 mois"]);
  assert.equal(describe(o.kinds.map((kind) => ({ kind }))), "1 TikTok + 3 stories");
});
test("le seuil de contrat additionne argent et cadeaux par marque", () => {
  const { deals } = sampleWorkspace(), brune = deals.find((d) => d.brand === "Casa Brune")!;
  assert.equal(brandTotal(deals, " casa brune "), 1130);
  assert.equal(needsContract(deals, brune), true);
  assert.equal(needsContract(deals, { ...brune, signed: true }), false);
});
test("chaque mois de dépassement entamé est compté", () => {
  const { rights } = sampleWorkspace(), r = rights[0]!;
  assert.equal(overrun(r), 37);
  assert.equal(amountToAsk(r), 420);
  assert.equal(amountToAsk({ ...r, lastSeenOn: shift(r.endsOn, 30) }), 210);
  assert.equal(overrun({ ...r, lastSeenOn: r.endsOn }), 0);
  assert.equal(claimable(rights).length, 2);
});
test("les retards vont sur des jours libres différents", () => {
  const before = sampleWorkspace().posts, after = reschedule(before), late = before.filter(isLate).map((p) => p.id);
  const days = after.filter((p) => late.includes(p.id)).map((p) => p.day);
  assert.equal(after.filter(isLate).length, 0);
  assert.equal(new Set(days).size, days.length);
  for (const day of days) assert.equal(after.filter((p) => p.day === day).length, 1);
});
test("dates : fins de mois et séries", () => {
  assert.equal(shiftMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(shift("2027-03-27", 2), "2027-03-29");
  assert.equal(weekday("2026-12-22"), 1);
  assert.deepEqual(seriesDays("2026-12-22", [1, 4], 2), ["2026-12-22", "2026-12-25", "2026-12-29", "2027-01-01"]);
});
test("diff n'envoie que les changements", () => {
  const a = sampleWorkspace(), first = a.ideas[0]!;
  assert.equal(diff(a, a), null);
  const b = { ...a, ideas: a.ideas.slice(1).map((x, i) => (i ? x : { ...x, title: "Nouveau" })) };
  assert.deepEqual(diff(a, b), { upsert: { ideas: [b.ideas[0]] }, remove: { ideas: [first.id] } });
});
test("reprend un export de la première version", () => {
  const { workspace, photos } = readExport({ state: { deals: [{ id: 1, brand: "Nuor", stage: 4, cash: 900.5, gift: 0, due: "", use: "3 mois", lab: "", items: [{ t: "TikTok", d: inDays(2), ok: true }] }], posts: [{ id: 5, t: "Photo", p: "Instagram", f: "Photo", pil: "Expertise", st: 0, d: inDays(1), h: "18:00", ser: "", img: "/api/photos/5?v=1" }], stats: { TikTok: { goal: 0, by: inDays(1), log: [[inDays(0), 10]] } }, rates: { TikTok: 650 }, cond: "", msg: "" }, photos: { 5: "AAAA" } });
  assert.equal(workspace.deals[0]!.cash, 900.5);
  assert.deepEqual(Object.keys(photos), [workspace.posts[0]!.id]);
  const { settings, ...upsert } = workspace;
  assert.ok(changesSchema.parse({ upsert, remove: {}, settings }));
});
