import { checkPassword, openSession } from "@/lib/server/auth.ts";
import { fail, preflight, readJson, route } from "@/lib/server/http.ts";
import { pool } from "@/lib/server/db.ts";
import { z } from "zod";

const input = z.object({ name: z.string().trim().max(60), password: z.string().max(200) });
const WINDOW = 10 * 60_000, attempts = new Map<string, { n: number; since: number }>();

export const POST = route(async (request) => {
  const { name, password } = input.parse(await readJson(request, 10_000));
  const key = name.toLowerCase(), seen = attempts.get(key), recent = seen && Date.now() - seen.since < WINDOW ? seen : undefined;
  if (recent && recent.n >= 8) return fail(429, "Trop d’essais. Réessaie dans 10 minutes.");
  const { rows } = await pool.query<{ id: string; pass_hash: string }>("SELECT id, pass_hash FROM users WHERE lower(name)=lower($1)", [name]);
  const user = rows[0];
  if (!(await checkPassword(password, user?.pass_hash)) || !user) {
    if (attempts.size > 1000) attempts.clear();
    attempts.set(key, { n: (recent?.n ?? 0) + 1, since: recent?.since ?? Date.now() });
    return fail(401, "Nom ou mot de passe incorrect");
  }
  attempts.delete(key);
  return Response.json({ ok: true, ...(await openSession(user.id)) });
});
export const OPTIONS = preflight;
