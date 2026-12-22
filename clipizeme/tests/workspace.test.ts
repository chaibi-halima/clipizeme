// Demande une base PostgreSQL. Crée des comptes temporaires, puis les supprime.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../src/lib/server/db.ts";
import { applyChanges, loadWorkspace } from "../src/lib/server/workspace.ts";
import { sampleWorkspace } from "../src/lib/sample.ts";

const user = async () => (await pool.query<{ id: string }>("INSERT INTO users (name, pass_hash) VALUES ($1, 'x') RETURNING id", [`test-${crypto.randomUUID()}`])).rows[0]!.id;
const a = await user(), b = await user(), { settings, ...all } = sampleWorkspace();
after(async () => { await pool.query("DELETE FROM users WHERE id = ANY($1)", [[a, b]]); await pool.end(); });
const byId = <T extends { id: string }>(list: T[]) => list.toSorted((x, y) => x.id.localeCompare(y.id));

test("tout est relu à l'identique", async () => {
  await applyChanges(a, { upsert: all, remove: {}, settings });
  const ws = await loadWorkspace(a);
  for (const key of ["deals", "rights", "posts", "ideas", "goals", "readings", "rates"] as const) assert.deepEqual(byId<{ id: string }>(ws[key]), byId<{ id: string }>(all[key]), key);
  assert.deepEqual(ws.settings, settings);
});
test("un compte ne peut ni voir ni modifier l'autre", async () => {
  assert.equal((await loadWorkspace(b)).deals.length, 0);
  const deal = all.deals[0]!;
  await applyChanges(b, { upsert: { deals: [{ ...deal, brand: "Pirate" }] }, remove: { rights: all.rights.map((r) => r.id) } });
  const ws = await loadWorkspace(a);
  assert.equal(ws.deals.find((d) => d.id === deal.id)!.brand, deal.brand);
  assert.equal(ws.rights.length, all.rights.length);
});
test("une erreur annule tout l'envoi", async () => {
  await assert.rejects(applyChanges(a, { upsert: { ideas: [{ ...all.ideas[0]!, title: "Changé" }], goals: [{ id: "TikTok", target: 0, byOn: "2027-01-01" }] }, remove: {} }));
  assert.ok(!(await loadWorkspace(a)).ideas.some((i) => i.title === "Changé"));
});
test("supprimer une collab supprime ses livrables", async () => {
  await applyChanges(a, { upsert: {}, remove: { deals: all.deals.map((d) => d.id) } });
  assert.equal((await pool.query("SELECT 1 FROM deliverables WHERE user_id=$1", [a])).rowCount, 0);
});
