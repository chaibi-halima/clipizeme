import { preflight, requireUser, route } from "@/lib/server/http.ts";
import { loadWorkspace } from "@/lib/server/workspace.ts";

/** Le compte et toutes ses données, pour les pages qui se chargent côté navigateur (app mobile). */
export const GET = route(async () => {
  const user = await requireUser();
  return Response.json({ name: user.name, workspace: await loadWorkspace(user.id) }, { headers: { "Cache-Control": "no-store" } });
});
export const OPTIONS = preflight;
