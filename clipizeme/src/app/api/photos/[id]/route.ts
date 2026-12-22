import { z } from "zod";
import { fail, preflight, readBody, requireUser, route } from "@/lib/server/http.ts";
import { pool } from "@/lib/server/db.ts";

type Context = { params: Promise<{ id: string }> };

export const GET = route(async (_request, { params }: Context) => {
  const user = await requireUser(), id = z.uuid().parse((await params).id);
  const { rows } = await pool.query<{ data: Buffer }>("SELECT data FROM photos WHERE user_id=$1 AND post_id=$2", [user.id, id]);
  if (!rows[0]) return fail(404, "Photo introuvable");
  return new Response(new Uint8Array(rows[0].data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" } });
});
export const PUT = route(async (request, { params }: Context) => {
  const user = await requireUser(), id = z.uuid().parse((await params).id), data = await readBody(request, 3e6);
  if (data[0] !== 0xff || data[1] !== 0xd8) return fail(400, "Photo JPEG attendue");
  await pool.query("INSERT INTO photos VALUES ($1, $2, $3) ON CONFLICT (user_id, post_id) DO UPDATE SET data=excluded.data", [user.id, id, data]);
  return Response.json({ photo: Math.floor(Date.now() / 1000) });
});
export const OPTIONS = preflight;
