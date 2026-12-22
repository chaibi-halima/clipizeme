import { hashPassword, openSession } from "@/lib/server/auth.ts";
import { fail, preflight, readJson, route } from "@/lib/server/http.ts";
import { transaction } from "@/lib/server/db.ts";
import { credentials } from "@/lib/validate.ts";
import { defaultRates } from "@/lib/sample.ts";

export const POST = route(async (request) => {
  const { name, password } = credentials.parse(await readJson(request, 10_000));
  const pass = await hashPassword(password);
  const id = await transaction(async (db) => {
    const { rows } = await db.query<{ id: string }>("INSERT INTO users (name, pass_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id", [name, pass]);
    if (rows[0]) for (const r of defaultRates()) await db.query("INSERT INTO rates VALUES ($1, $2, $3, $4, $5)", [rows[0].id, r.id, r.name, 0, r.position]);
    return rows[0]?.id;
  });
  if (!id) return fail(409, "Ce nom est déjà pris");
  return Response.json({ ok: true, ...(await openSession(id)) }, { status: 201 });
});
export const OPTIONS = preflight;
