import { preflight, requireUser, route } from "@/lib/server/http.ts";
import { loadWorkspace } from "@/lib/server/workspace.ts";
import { pool } from "@/lib/server/db.ts";

export const GET = route(async () => {
  const user = await requireUser(), workspace = await loadWorkspace(user.id);
  // Seulement les photos encore affichées par un contenu (pas celles retirées, en attente d'effacement).
  const { rows } = await pool.query<{ post_id: string; data: Buffer }>(
    "SELECT ph.post_id, ph.data FROM photos ph JOIN posts p ON p.user_id=ph.user_id AND p.id=ph.post_id AND p.photo IS NOT NULL WHERE ph.user_id=$1", [user.id]);
  const photos = Object.fromEntries(rows.map((r) => [r.post_id, r.data.toString("base64")]));
  return Response.json({ name: user.name, workspace, photos }, { headers: { "Content-Disposition": 'attachment; filename="clipizeme-export.json"', "Cache-Control": "no-store" } });
});
export const OPTIONS = preflight;
