// Demande une base PostgreSQL. Crée des comptes temporaires, puis les supprime.
// Les fichiers vidéo vont dans un dossier temporaire, jamais dans videos/.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = await mkdtemp(join(tmpdir(), "clipizeme-test-"));
process.env.VIDEO_DIR = dir; // lu au chargement de videos.ts : à régler avant de l'importer
const { pool } = await import("../src/lib/server/db.ts");
const { HttpError } = await import("../src/lib/server/errors.ts");
const { savePhoto, sweepPhotos } = await import("../src/lib/server/photos.ts");
const { VIDEO_QUOTA, receiveChunk } = await import("../src/lib/server/videos.ts");
const { applyChanges } = await import("../src/lib/server/workspace.ts");
const { sampleWorkspace } = await import("../src/lib/sample.ts");

const user = async () => (await pool.query<{ id: string }>("INSERT INTO users (name, pass_hash) VALUES ($1, 'x') RETURNING id", [`test-${crypto.randomUUID()}`])).rows[0]!.id;
const a = await user();
after(async () => { await pool.query("DELETE FROM users WHERE id=$1", [a]); await pool.end(); await rm(dir, { recursive: true, force: true }); });

const jpeg = (size: number) => { const b = Buffer.alloc(size, 7); b[0] = 0xff; b[1] = 0xd8; return b; };
const refused = (status: number) => (e: unknown) => e instanceof HttpError && e.status === status;
const age = (postId: string) => pool.query("UPDATE photos SET updated_at = now() - interval '2 days' WHERE user_id=$1 AND post_id=$2", [a, postId]);
const hasPhoto = async (postId: string) => (await pool.query("SELECT 1 FROM photos WHERE user_id=$1 AND post_id=$2", [a, postId])).rowCount === 1;

test("photo : JPEG seulement, et pas au-delà de la place du compte", async () => {
  await assert.rejects(savePhoto(a, crypto.randomUUID(), Buffer.from("<svg>")), refused(400));
  const quota = 1000, filler = crypto.randomUUID(); // petite place pour le test (200 Mo en vrai)
  await savePhoto(a, filler, jpeg(990), quota);
  await assert.rejects(savePhoto(a, crypto.randomUUID(), jpeg(11), quota), refused(413));
  await savePhoto(a, crypto.randomUUID(), jpeg(10), quota);
  await savePhoto(a, filler, jpeg(985), quota); // remplacer une photo ne compte pas l'ancienne
  await pool.query("DELETE FROM photos WHERE user_id=$1", [a]);
});

test("les photos retirées ou d'un contenu supprimé partent après un jour, pas avant", async () => {
  const posts = sampleWorkspace().posts.slice(0, 3).map((p, i) => ({ ...p, photo: 1000 + i }));
  const [kept, removed, deleted] = posts.map((p) => p.id) as [string, string, string];
  await applyChanges(a, { upsert: { posts }, remove: {} });
  for (const id of [kept, removed, deleted]) await savePhoto(a, id, jpeg(50));
  const orphan = crypto.randomUUID(); // photo envoyée pour un contenu jamais créé
  await savePhoto(a, orphan, jpeg(50));
  // « Retirer la photo » sur l'un, suppression d'un autre.
  await applyChanges(a, { upsert: { posts: [{ ...posts[1]!, photo: null }] }, remove: { posts: [deleted] } });

  await sweepPhotos(true);
  for (const id of [kept, removed, deleted, orphan]) assert.ok(await hasPhoto(id), "rien n'est effacé avant un jour");

  for (const id of [kept, removed, deleted, orphan]) await age(id);
  await sweepPhotos(true);
  assert.ok(await hasPhoto(kept), "la photo encore affichée reste");
  for (const id of [removed, deleted, orphan]) assert.equal(await hasPhoto(id), false);
});

test("vidéo : refusée d'emblée si elle ferait dépasser la place du compte", async () => {
  // D'autres vidéos occupent déjà presque toute la place (lignes seules, sans fichier).
  await pool.query("INSERT INTO videos (user_id, post_id, name, type, size, version) VALUES ($1, $2, 'v', 'video/mp4', $3, 1)", [a, crypto.randomUUID(), VIDEO_QUOTA - 3]);
  const info = { offset: 0, size: 4, type: "video/mp4", name: "trop.mp4" };
  await assert.rejects(receiveChunk(a, crypto.randomUUID(), info, Buffer.from("abcd")), refused(413));
  assert.deepEqual(await readdir(dir).catch(() => []), [], "aucun fichier écrit");
  const ok = await receiveChunk(a, crypto.randomUUID(), { ...info, size: 3, name: "juste.mp4" }, Buffer.from("abc"));
  assert.ok("video" in ok);
});
