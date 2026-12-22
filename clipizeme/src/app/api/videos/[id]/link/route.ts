import { z } from "zod";
import { HttpError, preflight, requireUser, route } from "@/lib/server/http.ts";
import { findVideo, signedLink } from "@/lib/server/videos.ts";

/** Un lien de lecture valable quelques heures, pour la balise <video> et le téléchargement dans l'app. */
export const GET = route(async (_request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser(), id = z.uuid().parse((await params).id), video = await findVideo(user.id, id);
  if (!video) throw new HttpError(404, "Vidéo introuvable");
  return Response.json({ url: signedLink(user.id, id, video.version) }, { headers: { "Cache-Control": "no-store" } });
});
export const OPTIONS = preflight;
