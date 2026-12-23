import { z } from "zod";
import { currentUser } from "@/lib/server/auth.ts";
import { HttpError, preflight, readBody, requireUser, route } from "@/lib/server/http.ts";
import { checkLink, MAX_CHUNK, receiveChunk, removeVideo, streamVideo } from "@/lib/server/videos.ts";

type Context = { params: Promise<{ id: string }> };
const postId = async ({ params }: Context) => z.uuid().parse((await params).id);

/** Lecture : avec la session (site) ou avec un lien signé (balise <video> de l'app). ?download=1 pour l'enregistrer. */
const read = route(async (request, context: Context) => {
  const id = await postId(context), url = new URL(request.url);
  const userId = (await currentUser())?.id ?? checkLink(id, url.searchParams);
  if (!userId) throw new HttpError(401, "Connexion requise");
  return streamVideo(request, userId, id, url.searchParams.has("download"));
});
export const GET = read, HEAD = read;

/** Un morceau de la vidéo, à la position X-Video-Offset. Réponse : la suite à envoyer, ou la vidéo terminée. */
export const PUT = route(async (request, context: Context) => {
  const user = await requireUser(), id = await postId(context), h = request.headers;
  let name: string;
  try { name = decodeURIComponent(h.get("x-video-name") ?? ""); } catch { throw new HttpError(400, "Nom de vidéo illisible"); }
  const info = z.object({ offset: z.coerce.number().int().min(0), size: z.coerce.number().int().min(1), type: z.string().max(100), name: z.string().max(400) })
    .parse({ offset: h.get("x-video-offset"), size: h.get("x-video-size"), type: h.get("x-video-type"), name });
  const result = await receiveChunk(user.id, id, info, await readBody(request, MAX_CHUNK));
  // 409 : le serveur n'a pas la même position (coupure réseau) ; le client reprend à « expected ».
  return Response.json(result, { status: "expected" in result ? 409 : 200 });
});
export const DELETE = route(async (_request, context: Context) => {
  const user = await requireUser();
  await removeVideo(user.id, await postId(context));
  return Response.json({ ok: true });
});
export const OPTIONS = preflight;
