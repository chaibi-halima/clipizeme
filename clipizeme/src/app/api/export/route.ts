import { preflight, requireUser, route } from "@/lib/server/http.ts";
import { loadWorkspace } from "@/lib/server/workspace.ts";
import { pool } from "@/lib/server/db.ts";

export const GET = route(async () => {
  const user = await requireUser(), workspace = await loadWorkspace(user.id);
  const { rows } = await pool.query<{ post_id: string; data: Buffer }>("SELECT post_id, data FROM photos WHERE user_id=$1", [user.id]);
  const photos = Object.fromEntries(rows.map((r) => [r.post_id, r.data.toString("base64")]));
  return Response.json({ name: user.name, workspace, photos }, { headers: { "Content-Disposition": 'attachment; filename="clipizeme-export.json"', "Cache-Control": "no-store" } });
});
export const OPTIONS = preflight;
