import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { pool } from "./db.ts";

const COOKIE = "clipizeme", DAYS = 30;
const derive = promisify(scrypt) as (password: string, salt: Buffer, size: number) => Promise<Buffer>;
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
export async function openSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
  await pool.query("INSERT INTO sessions VALUES ($1, $2, now() + make_interval(days => $3))", [digest(token), userId, DAYS]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "true", path: "/", maxAge: DAYS * 86400 });
}
export async function closeSession(): Promise<void> {
  const jar = await cookies(), token = jar.get(COOKIE)?.value;
  if (token) await pool.query("DELETE FROM sessions WHERE token_hash=$1", [digest(token)]);
  jar.delete(COOKIE);
}
export async function currentUser(): Promise<{ id: string; name: string } | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await pool.query<{ id: string; name: string }>("SELECT u.id, u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at > now()", [digest(token)]);
  return rows[0] ?? null;
}
