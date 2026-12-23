import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, concurrency, Limiter } from "../src/lib/server/limits.ts";
import { HttpError } from "../src/lib/server/errors.ts";

test("bloque après le nombre d'essais permis, puis libère à la fin de la fenêtre", () => {
  let now = 0;
  const limit = new Limiter(3, 1000, 100, () => now);
  for (let i = 0; i < 3; i++) { assert.equal(limit.blocked("halima"), false); limit.hit("halima"); }
  assert.equal(limit.blocked("halima"), true);
  assert.equal(limit.blocked("autre"), false);
  now = 999;
  assert.equal(limit.blocked("halima"), true);
  now = 1000;
  assert.equal(limit.blocked("halima"), false);
});
test("une réussite remet le compteur de ce compte à zéro", () => {
  const limit = new Limiter(2, 1000);
  limit.hit("halima"); limit.hit("halima");
  limit.reset("halima");
  assert.equal(limit.blocked("halima"), false);
});
test("inonder la table de noms inventés ne remet pas à zéro un compte récemment visé", () => {
  const limit = new Limiter(3, 60_000, 50);
  for (let i = 0; i < 49; i++) limit.hit(`vieux-${i}`);
  for (let i = 0; i < 3; i++) limit.hit("halima");
  for (let i = 0; i < 40; i++) limit.hit(`invente-${i}`); // 49 + 1 + 40 clés pour 50 places
  assert.equal(limit.size, 50);
  assert.equal(limit.blocked("halima"), true);
  assert.equal(limit.blocked("vieux-0"), false); // ce sont les plus anciennes qui partent
});
test("adresse du client : la dernière de X-Forwarded-For", () => {
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" })), "10.0.0.1");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "5.6.7.8" })), "5.6.7.8");
  assert.equal(clientIp(new Headers()), "inconnue");
});
test("calculs coûteux : au plus N en même temps, une file limitée, puis refus 503", async () => {
  const run = concurrency(2, 1);
  let active = 0, most = 0;
  const releases: (() => void)[] = [];
  const job = () => run(() => new Promise<void>((resolve) => { active++; most = Math.max(most, active); releases.push(() => { active--; resolve(); }); }));
  const a = job(), b = job(), c = job(); // 2 en cours, 1 en attente
  await assert.rejects(job(), (e: unknown) => e instanceof HttpError && e.status === 503);
  await new Promise((r) => setImmediate(r));
  assert.equal(releases.length, 2);
  releases.shift()!();
  await a;
  await new Promise((r) => setImmediate(r));
  assert.equal(releases.length, 2); // l'attente a pris la place libérée
  releases.splice(0).forEach((release) => release());
  await Promise.all([b, c]);
  assert.equal(most, 2);
});
