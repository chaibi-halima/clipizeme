// Envoi et lecture des vidéos à publier, côté navigateur et app.
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Post, Video } from "@/lib/types.ts";
import { api, API_URL, ApiError, IN_APP } from "./api.ts";

export const MAX_VIDEO = 500 * 1024 * 1024;
const CHUNK = 8 * 1024 * 1024, RETRIES = 5;
export const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: bytes < 10 * 1024 * 1024 ? 1 : 0 })} Mo`;

// Envois en cours, par contenu : ils continuent si la fiche se ferme, et la fiche rouverte retrouve la progression.
export interface Upload { sent: number; size: number; error?: string }
const uploads = new Map<string, Upload>(), watchers = new Set<() => void>(), stopped = new Set<string>();
const set = (id: string, upload: Upload | null) => {
  if (upload) uploads.set(id, upload); else uploads.delete(id);
  for (const w of watchers) w();
};
const watch = (w: () => void) => { watchers.add(w); return () => void watchers.delete(w); };
export const useUpload = (id: string): Upload | undefined => useSyncExternalStore(watch, () => uploads.get(id), () => undefined);
export const cancelUpload = (id: string) => { stopped.add(id); set(id, null); };

/** D'où lire la vidéo : un fichier choisi (navigateur) ou un fichier filmé sur le téléphone. */
export interface VideoSource { name: string; type: string; size: number; read: (offset: number, length: number) => Promise<Blob> }
export const fileSource = (file: File): VideoSource => ({
  name: file.name, size: file.size, type: file.type || (/\.mov$/i.test(file.name) ? "video/quicktime" : "video/mp4"),
  read: async (offset, length) => file.slice(offset, offset + length),
});

/**
 * Envoie la vidéo par morceaux. Après une coupure, reprend où le serveur s'est arrêté.
 * from : position déjà reçue par le serveur (reprise après redémarrage de l'app). Renvoie null si annulé.
 */
export async function uploadVideo(id: string, source: VideoSource, options: { from?: number; chunk?: number; onProgress?: (sent: number) => void } = {}): Promise<Video | null> {
  const { size, type, name } = source, chunk = options.chunk ?? CHUNK;
  if (size > MAX_VIDEO) throw new Error(`Vidéo trop lourde (${megabytes(size)}) : ${megabytes(MAX_VIDEO)} au plus`);
  stopped.delete(id);
  let offset = options.from ?? 0, failures = 0;
  set(id, { sent: offset, size });
  try {
    for (;;) {
      if (stopped.has(id)) return null;
      try {
        const result = await api<{ offset?: number; expected?: number; video?: Video }>(`/api/videos/${id}`, "PUT", await source.read(offset, chunk), {
          "X-Video-Offset": String(offset), "X-Video-Size": String(size), "X-Video-Type": type, "X-Video-Name": encodeURIComponent(name),
        });
        if (result.video) return result.video;
        offset = result.offset ?? result.expected ?? 0;
        failures = 0;
        options.onProgress?.(offset);
        set(id, { sent: offset, size });
      } catch (error) {
        // Erreur du serveur (format, taille, session) : inutile de réessayer. Coupure réseau : on réessaie.
        if (error instanceof ApiError || ++failures > RETRIES) throw error;
        set(id, { sent: offset, size, error: "Connexion perdue, nouvel essai…" });
        await new Promise((r) => setTimeout(r, 1000 * 2 ** failures));
      }
    }
  } finally {
    if (uploads.get(id)) set(id, null);
  }
}

/** Adresse de lecture. Site : l'API directement (le cookie suffit). App : un lien signé, la balise <video> n'envoyant pas le jeton. */
export async function videoLink(post: Post, download = false): Promise<string> {
  const query = download ? "&download=1" : "";
  if (!IN_APP) return `/api/videos/${post.id}?v=${post.video?.version}${query}`;
  const { url } = await api<{ url: string }>(`/api/videos/${post.id}/link`, "GET");
  return API_URL + url + query;
}
export function useVideoLink(post: Post | undefined): string | undefined {
  const version = post?.video?.version, [link, setLink] = useState<{ key: string; url: string }>(), key = `${post?.id}:${version}`;
  useEffect(() => {
    if (!post || !version) return;
    let live = true;
    videoLink(post).then((url) => { if (live) setLink({ key, url }); }, () => {});
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- la clé résume post et version
  return version && link?.key === key ? link.url : undefined;
}
