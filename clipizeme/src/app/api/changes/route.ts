import { preflight, readJson, requireUser, route } from "@/lib/server/http.ts";
import { applyChanges } from "@/lib/server/workspace.ts";
import { sweepOrphans } from "@/lib/server/videos.ts";
import { sweepPhotos } from "@/lib/server/photos.ts";
import { changesSchema } from "@/lib/validate.ts";
import type { Changes } from "@/lib/types.ts";

export const POST = route(async (request) => {
  const user = await requireUser();
  await applyChanges(user.id, changesSchema.parse(await readJson(request)) as Changes);
  void sweepOrphans().catch((e) => console.error("Vidéos orphelines :", e)); // au plus une fois par heure
  void sweepPhotos().catch((e) => console.error("Photos orphelines :", e));
  return Response.json({ ok: true });
});
export const OPTIONS = preflight;
