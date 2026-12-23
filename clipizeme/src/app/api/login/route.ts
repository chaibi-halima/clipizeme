import { checkPassword, openSession } from "@/lib/server/auth.ts";
import { fail, preflight, readJson, route } from "@/lib/server/http.ts";
import { clientIp, Limiter } from "@/lib/server/limits.ts";
import { pool } from "@/lib/server/db.ts";
import { z } from "zod";

const input = z.object({ name: z.string().trim().max(60), password: z.string().max(200) });
const WINDOW = 10 * 60_000;
// Échecs comptés par compte visé (8 en 10 minutes) et par adresse (30 en 10 minutes, tous noms confondus).
const byName = new Limiter(8, WINDOW), byIp = new Limiter(30, WINDOW);
const TOO_MANY = "Trop d’essais. Réessaie dans 10 minutes.";

export const POST = route(async (request) => {
  const { name, password } = input.parse(await readJson(request, 10_000));
  const key = name.toLowerCase(), ip = clientIp(request.headers);
  if (byName.blocked(key) || byIp.blocked(ip)) return fail(429, TOO_MANY);
  const { rows } = await pool.query<{ id: string; pass_hash: string }>("SELECT id, pass_hash FROM users WHERE lower(name)=lower($1)", [name]);
  const user = rows[0];
  if (!(await checkPassword(password, user?.pass_hash)) || !user) {
    byName.hit(key);
    byIp.hit(ip);
    return fail(401, "Nom ou mot de passe incorrect");
  }
  byName.reset(key);
  return Response.json({ ok: true, ...(await openSession(user.id)) });
});
export const OPTIONS = preflight;
