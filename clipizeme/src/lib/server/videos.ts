// Vidéos à publier : fichiers dans VIDEO_DIR/<compte>/<contenu>, infos dans la table videos.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, rename, rm, stat, truncate } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Readable } from "node:stream";
import type { Video } from "../types.ts";
import { pool } from "./db.ts";
import { HttpError } from "./errors.ts";

export const MAX_VIDEO = 500 * 1024 * 1024, MAX_CHUNK = 8 * 1024 * 1024;
/** Place pour les vidéos d'un compte (vidéos terminées, celle qu'on envoie comprise). */
export const VIDEO_QUOTA = 2 * 1024 * 1024 * 1024;
export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/3gpp", "video/x-matroska"];
const DIR = resolve(/* turbopackIgnore: true */ process.env.VIDEO_DIR ?? "videos"), LINK_HOURS = 6;

// Les noms viennent d'uuid déjà validés : aucun chemin ne peut sortir du dossier.
// turbopackIgnore : ces chemins ne sont connus qu'à l'exécution. Sans ce commentaire, le build serveur embarque tout
// le projet (vidéos des comptes et dossier android compris) dans la sortie de chaque route qui importe ce fichier.
const folder = (userId: string) => join(/* turbopackIgnore: true */ DIR, userId);
const file = (userId: string, postId: string) => join(/* turbopackIgnore: true */ folder(userId), postId);
const part = (userId: string, postId: string) => join(/* turbopackIgnore: true */ folder(userId), `${postId}.part`);
const sizeOf = async (path: string) => (await stat(path).catch(() => null))?.size ?? 0;

/** Refuse un envoi qui ferait dépasser la place du compte (les autres vidéos + celle-ci). */
async function checkQuota(userId: string, postId: string, size: number): Promise<void> {
  const { rows } = await pool.query<{ used: number }>(
    "SELECT coalesce(sum(size), 0)::float8 AS used FROM videos WHERE user_id=$1 AND post_id<>$2", [userId, postId]);
  if (rows[0]!.used + size > VIDEO_QUOTA)
    throw new HttpError(413, `Plus de place pour les vidéos : ${VIDEO_QUOTA / 1024 ** 3} Go au plus par compte. Retire d’anciennes vidéos.`);
}

export async function findVideo(userId: string, postId: string): Promise<Video | null> {
  const { rows } = await pool.query<Video>("SELECT name, type, size::float8 AS size, version::float8 AS version FROM videos WHERE user_id=$1 AND post_id=$2", [userId, postId]);
  return rows[0] ?? null;
}

/**
 * Reçoit un morceau. Le client envoie les morceaux dans l'ordre ; s'il se trompe de position (coupure réseau),
 * il reçoit la position attendue (409) et reprend de là. Au dernier morceau, la vidéo remplace l'ancienne.
 */
export async function receiveChunk(userId: string, postId: string, info: { offset: number; size: number; type: string; name: string }, chunk: Buffer): Promise<{ offset: number } | { expected: number } | { video: Video }> {
  const { offset, size, type, name } = info;
  if (!VIDEO_TYPES.includes(type)) throw new HttpError(400, "Format de vidéo non pris en charge (MP4, MOV, WebM)");
  if (!(size > 0 && size <= MAX_VIDEO)) throw new HttpError(413, `Vidéo trop lourde : ${MAX_VIDEO / 1024 / 1024} Mo au plus`);
  if (!chunk.length || offset + chunk.length > size) throw new HttpError(400, "Morceau de vidéo invalide");
  if (offset === 0) await checkQuota(userId, postId, size);
  await mkdir(folder(userId), { recursive: true });
  const path = part(userId, postId);
  if (offset === 0) await truncate(path, 0).catch(() => {}); // nouvel envoi : on repart de zéro
  const have = await sizeOf(path);
  if (offset !== have) return { expected: have };
  const handle = await open(path, "a");
  try { await handle.write(chunk); } finally { await handle.close(); }
  if (offset + chunk.length < size) return { offset: offset + chunk.length };

  // Vérifié à nouveau à la fin : d'autres vidéos du compte ont pu se terminer pendant l'envoi.
  try { await checkQuota(userId, postId, size); } catch (error) { await rm(path, { force: true }); throw error; }
  await rename(path, file(userId, postId));
  const video: Video = { name: name.slice(0, 200) || "video", type, size, version: Date.now() };
  await pool.query(
    `INSERT INTO videos (user_id, post_id, name, type, size, version) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id, post_id) DO UPDATE SET name=excluded.name, type=excluded.type, size=excluded.size, version=excluded.version, updated_at=now()`,
    [userId, postId, video.name, video.type, video.size, video.version]);
  return { video };
}

export async function removeVideo(userId: string, postId: string): Promise<void> {
  await pool.query("DELETE FROM videos WHERE user_id=$1 AND post_id=$2", [userId, postId]);
  await Promise.all([rm(file(userId, postId), { force: true }), rm(part(userId, postId), { force: true })]);
}

/** Efface tous les fichiers vidéo d'un compte (suppression du compte ; la base, elle, efface ses lignes en cascade). */
export async function removeAllVideos(userId: string): Promise<void> {
  await rm(folder(userId), { recursive: true, force: true });
}

/** Envoie la vidéo, en entier ou par plage (Range) : la lecture démarre sans tout télécharger. */
export async function streamVideo(request: Request, userId: string, postId: string, download: boolean): Promise<Response> {
  const video = await findVideo(userId, postId), path = file(userId, postId), size = await sizeOf(path);
  if (!video || !size) throw new HttpError(404, "Vidéo introuvable");
  const headers: Record<string, string> = {
    "Content-Type": video.type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600",
    ...(download && { "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(video.name)}` }),
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  let start = 0, end = size - 1, status = 200;
  if (range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  }
  headers["Content-Length"] = String(end - start + 1);
  if (request.method === "HEAD") return new Response(null, { status, headers });
  const body = Readable.toWeb(createReadStream(/* turbopackIgnore: true */ path, { start, end })) as ReadableStream<Uint8Array>;
  return new Response(body, { status, headers });
}

// Liens signés : une balise <video> ne peut pas envoyer le jeton de l'app, le lien prouve donc l'accès.
// Sans VIDEO_SECRET, une clé est tirée au démarrage (les liens ne survivent pas à un redémarrage : sans gravité).
const store = globalThis as typeof globalThis & { ClipizeMeVideoKey?: Buffer };
const key = () => (process.env.VIDEO_SECRET ? Buffer.from(process.env.VIDEO_SECRET) : (store.ClipizeMeVideoKey ??= randomBytes(32)));
const sign = (userId: string, postId: string, until: number) => createHmac("sha256", key()).update(`${userId}:${postId}:${until}`).digest("hex");

export function signedLink(userId: string, postId: string, version: number): string {
  const until = Math.floor(Date.now() / 1000) + LINK_HOURS * 3600;
  return `/api/videos/${postId}?u=${userId}&until=${until}&sig=${sign(userId, postId, until)}&v=${version}`;
}
/** Le compte que désigne un lien signé encore valable, sinon null. */
export function checkLink(postId: string, params: URLSearchParams): string | null {
  const userId = params.get("u") ?? "", until = Number(params.get("until")), sig = params.get("sig") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(userId) || !(until > Date.now() / 1000) || !/^[0-9a-f]{64}$/.test(sig)) return null;
  return timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(sign(userId, postId, until), "hex")) ? userId : null;
}

/** Retire les vidéos dont le contenu a été supprimé depuis plus d'un jour (le délai laisse le temps d'annuler). */
let swept = 0;
export async function sweepOrphans(): Promise<void> {
  if (Date.now() - swept < 3600_000) return;
  swept = Date.now();
  const { rows } = await pool.query<{ user_id: string; post_id: string }>(
    `DELETE FROM videos v WHERE updated_at < now() - interval '1 day'
       AND NOT EXISTS (SELECT 1 FROM posts p WHERE p.user_id=v.user_id AND p.id=v.post_id) RETURNING user_id, post_id`);
  await Promise.all(rows.map((r) => rm(file(r.user_id, r.post_id), { force: true })));
}
