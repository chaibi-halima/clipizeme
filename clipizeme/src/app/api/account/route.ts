import { checkPassword, closeSession } from "@/lib/server/auth.ts";
import { pool } from "@/lib/server/db.ts";
import { fail, preflight, readJson, requireUser, route } from "@/lib/server/http.ts";
import { removeAllVideos } from "@/lib/server/videos.ts";
import { z } from "zod";

const input = z.object({ password: z.string().max(200) });
const WINDOW = 10 * 60_000, attempts = new Map<string, { n: number; since: number }>();

/**
 * Supprime le compte et tout ce qu'il contient, après confirmation par le mot de passe.
 * La base efface en cascade sessions, collabs, droits, contenus, photos, idées, relevés, tarifs et vidéos ;
 * les fichiers vidéo sont effacés ensuite (les sessions n'existant plus, aucun envoi ne peut repartir).
 * Mauvais mot de passe : 403, pas 401 (qui ferait croire à l'app que la session a expiré).
 */
export const DELETE = route(async (request) => {
  const user = await requireUser(), { password } = input.parse(await readJson(request, 10_000));
  const seen = attempts.get(user.id), recent = seen && Date.now() - seen.since < WINDOW ? seen : undefined;
  if (recent && recent.n >= 5) return fail(429, "Trop d’essais. Réessaie dans 10 minutes.");
  const { rows } = await pool.query<{ pass_hash: string }>("SELECT pass_hash FROM users WHERE id=$1", [user.id]);
  if (!(await checkPassword(password, rows[0]?.pass_hash))) {
    if (attempts.size > 1000) attempts.clear();
    attempts.set(user.id, { n: (recent?.n ?? 0) + 1, since: recent?.since ?? Date.now() });
    return fail(403, "Mot de passe incorrect");
  }
  attempts.delete(user.id);
  await pool.query("DELETE FROM users WHERE id=$1", [user.id]);
  await removeAllVideos(user.id);
  await closeSession(); // efface le cookie du site (la session, elle, est déjà partie avec le compte)
  return Response.json({ ok: true });
});
export const OPTIONS = preflight;
