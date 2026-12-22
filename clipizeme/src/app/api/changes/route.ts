import { preflight, readJson, requireUser, route } from "@/lib/server/http.ts";
import { applyChanges } from "@/lib/server/workspace.ts";
import { changesSchema } from "@/lib/validate.ts";
import type { Changes } from "@/lib/types.ts";

export const POST = route(async (request) => {
  const user = await requireUser();
  await applyChanges(user.id, changesSchema.parse(await readJson(request)) as Changes);
  return Response.json({ ok: true });
});
export const OPTIONS = preflight;
