import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { pool } from "./db.ts";
import { concurrency } from "./limits.ts";
import { source } from "./origins.ts";

const COOKIE = "clipizeme", DAYS = 30;
/** L'app mobile envoie cet en-tête à la connexion pour recevoir son jeton dans la réponse, au lieu d'un cookie. */
export const CLIENT_HEADER = "X-Clipizeme-Client";
const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, size: number) => Promise<Buffer>;
// Au plus 4 hachages en même temps, 32 en attente : une rafale de connexions ne peut pas saturer le serveur.
const hashing = concurrency(4, 32);
const derive = (password: string, salt: Buffer, size: number) => hashing(() => scryptAsync(password, salt, size));
/** Cookie réservé au https : par défaut en production, sauf COOKIE_SECURE=false (test en http sur l'ordinateur). */
const secureCookie = () => process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production";
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt, 64)).toString("hex")}`;
}
export async function checkPassword(password: string, stored: string | undefined): Promise<boolean> {
  // Même travail si le compte n'existe pas, pour ne pas révéler les noms.
  const [salt = "", key = ""] = (stored ?? `${"0".repeat(32)}:${"0".repeat(128)}`).split(":");
  return timingSafeEqual(Buffer.from(key, "hex"), await derive(password, Buffer.from(salt, "hex"), 64)) && stored !== undefined;
}
/** Le jeton présenté : en-tête Authorization (app mobile), sinon cookie (site). */
async function presentedToken(): Promise<string | undefined> {
  const request = await headers();
  const bearer = /^Bearer ([0-9a-f]{64})$/.exec(request.get("authorization") ?? "")?.[1];
  if (bearer) return bearer;
  // Le cookie ne vaut que pour le site lui-même, jamais pour une requête venue d'une autre origine.
  return source(request) === "same" ? (await cookies()).get(COOKIE)?.value : undefined;
}
/** Ouvre une session. L'app mobile reçoit le jeton ; le site reçoit un cookie httpOnly et rien dans la réponse. */
export async function openSession(userId: string): Promise<{ token?: string }> {
  const token = randomBytes(32).toString("hex");
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
  await pool.query("INSERT INTO sessions VALUES ($1, $2, now() + make_interval(days => $3))", [digest(token), userId, DAYS]);
  if ((await headers()).get(CLIENT_HEADER) === "app") return { token };
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secureCookie(), path: "/", maxAge: DAYS * 86400 });
  return {};
}
export async function closeSession(): Promise<void> {
  const token = await presentedToken(), jar = await cookies();
  if (token) await pool.query("DELETE FROM sessions WHERE token_hash=$1", [digest(token)]);
  if (jar.has(COOKIE)) jar.delete(COOKIE);
}
export async function currentUser(): Promise<{ id: string; name: string } | null> {
  const token = await presentedToken();
  if (!token) return null;
  const { rows } = await pool.query<{ id: string; name: string }>("SELECT u.id, u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at > now()", [digest(token)]);
  return rows[0] ?? null;
}
