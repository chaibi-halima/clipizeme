import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_REMINDERS, reminderId, reminders } from "../src/lib/reminders.ts";
import { sampleWorkspace } from "../src/lib/sample.ts";
import type { Deal, Post, Workspace } from "../src/lib/types.ts";

const now = new Date(2027, 0, 10, 12, 0);
const deal = (over: Partial<Deal>): Deal => ({ id: "d1", brand: "Maison Orsel", stage: 2, cash: 900, gift: 0, signed: true, dueOn: null, usage: "", label: "", items: [], ...over });
const post = (over: Partial<Post>): Post => ({ id: "p1", title: "Tenue du jour", platform: "TikTok", format: "Vidéo", pillar: "Style de vie", status: 0, day: "2027-01-12", time: "18:00", script: "", caption: "", seriesId: null, photo: null, video: null, ...over });
const ws = (over: Partial<Workspace>): Workspace => ({ ...sampleWorkspace(), deals: [], posts: [], ...over });

test("livrable : rappel la veille à 9 h, seulement pour une collab signée ou en production", () => {
  const items = [{ kind: "Reel", dueOn: "2027-01-15", done: false }, { kind: "Story", dueOn: "2027-01-15", done: true }];
  const [r, ...rest] = reminders(ws({ deals: [deal({ items }), deal({ id: "d2", stage: 0, items }), deal({ id: "d3", stage: 6, items })] }), now);
  assert.equal(rest.length, 0);
  assert.deepEqual([r!.at, r!.title, r!.target], [new Date(2027, 0, 14, 9, 0), "Demain : Reel pour Maison Orsel", { kind: "deal", id: "d1" }]);
});
test("contenu : 30 minutes avant l'heure, ou 9 h sans heure ; rien une fois posté", () => {
  const list = reminders(ws({ posts: [post({}), post({ id: "p2", time: "" }), post({ id: "p3", status: 3 })] }), now);
  assert.deepEqual(list.map((r) => [r.at, r.title]), [
    [new Date(2027, 0, 12, 9, 0), "Aujourd’hui : Tenue du jour"],
    [new Date(2027, 0, 12, 17, 30), "À 18:00 : Tenue du jour"],
  ]);
});
test("rien dans le passé, triés, et pas plus que la limite", () => {
  const posts = Array.from({ length: 80 }, (_, i) => post({ id: `p${i}`, day: `2027-01-${String((i % 28) + 1).padStart(2, "0")}` }));
  const list = reminders(ws({ posts }), now);
  assert.equal(list.length, MAX_REMINDERS);
  assert.ok(list.every((r, i) => r.at > now && (i === 0 || list[i - 1]!.at <= r.at)));
});
test("identifiants entiers positifs et stables ; ils changent si la date change", () => {
  const a = reminderId("post:p1:2027-01-12:18:00");
  assert.ok(Number.isInteger(a) && a > 0 && a <= 0x7fffffff);
  assert.equal(a, reminderId("post:p1:2027-01-12:18:00"));
  assert.notEqual(a, reminderId("post:p1:2027-01-13:18:00"));
});
test("moins de 30 minutes avant la publication : rappel tout de suite ; rien une fois l'heure passée", () => {
  const close = new Date(2027, 0, 12, 17, 56);
  const [r, ...rest] = reminders(ws({ posts: [post({}), post({ id: "p2", time: "17:50" })] }), close);
  assert.equal(rest.length, 0);
  assert.equal(r!.late, true);
  assert.equal(r!.title, "À 18:00 : Tenue du jour");
  assert.deepEqual(r!.target, { kind: "post", id: "p1" });
  assert.ok(r!.at > close && r!.at.getTime() - close.getTime() <= 10_000);
  assert.equal(reminders(ws({ posts: [post({})] }), new Date(2027, 0, 12, 17, 0))[0]!.late, undefined);
});
