// Fonctions du téléphone (Capacitor), utilisées seulement dans l'app : les plugins sont chargés à la demande,
// le site ne les télécharge jamais.
import { reminders, type Reminder } from "@/lib/reminders.ts";
import type { Video, Workspace } from "@/lib/types.ts";
import { ApiError, IN_APP } from "./api.ts";
import { uploadVideo, type VideoSource } from "./videos.ts";

const KEY = "clipizeme.reminders", SENT = "clipizeme.reminders.sent";
/** Rappels « tout de suite » déjà envoyés : sans cette liste, chaque modification les renverrait. */
const sent = (): number[] => { try { return JSON.parse(localStorage.getItem(SENT) ?? "[]"); } catch { return []; } };
export const remindersOn = (): boolean => IN_APP && localStorage.getItem(KEY) === "on";
// Attention : un plugin Capacitor ne doit jamais être la valeur d'une promesse (await appellerait plugin.then(),
// que le plugin prend pour une méthode Android inexistante). On le renvoie donc dans un objet.
const notifications = async () => ({ LN: (await import("@capacitor/local-notifications")).LocalNotifications });
type Notifications = Awaited<ReturnType<typeof notifications>>["LN"];

/** Demande l'autorisation d'Android, puis programme les rappels. Répond false si elle est refusée. */
export async function enableReminders(ws: Workspace): Promise<boolean> {
  const { LN } = await notifications();
  if ((await LN.requestPermissions()).display !== "granted") return false;
  localStorage.setItem(KEY, "on");
  await scheduleReminders(ws);
  return true;
}
export async function disableReminders(): Promise<void> {
  localStorage.removeItem(KEY);
  await cancelAll((await notifications()).LN);
}
/** Annule les rappels programmés, sauf ceux de la liste keep (un rappel immédiat sur le point de partir). */
async function cancelAll(LN: Notifications, keep: number[] = []) {
  const { notifications: pending } = await LN.getPending(), drop = pending.filter((n) => !keep.includes(n.id));
  if (drop.length) await LN.cancel({ notifications: drop.map((n) => ({ id: n.id })) });
}
/** Remplace tous les rappels programmés par ceux qui correspondent aux données actuelles. */
export async function scheduleReminders(ws: Workspace): Promise<void> {
  if (!remindersOn()) return;
  const { LN } = await notifications();
  if ((await LN.checkPermissions()).display !== "granted") return;
  const already = sent();
  await cancelAll(LN, already);
  const list = reminders(ws).filter((r) => !r.late || !already.includes(r.id));
  const late = list.filter((r) => r.late).map((r) => r.id);
  if (late.length) localStorage.setItem(SENT, JSON.stringify([...already, ...late].slice(-100)));
  // Rappels « non exacts » : quelques minutes de décalage possibles, mais Android ne réclame pas
  // l'autorisation « Alarmes et rappels » à chaque reprogrammation.
  if (list.length) await LN.schedule({ notifications: list.map((r) => ({ id: r.id, title: r.title, body: r.body, schedule: { at: r.at, allowWhileIdle: true }, isExactNotification: false, extra: r.target })) });
}

export type Target = Reminder["target"];
/** Toucher une notification : Android garde l'évènement jusqu'à l'écoute, même si l'app était fermée. */
export async function listenReminderTaps(open: (target: Target) => void): Promise<() => void> {
  const { LN } = await notifications();
  const listener = await LN.addListener("localNotificationActionPerformed", ({ notification }) => {
    const target = notification.extra as Target | undefined;
    if (target?.id && (target.kind === "post" || target.kind === "deal")) open(target);
  });
  return () => void listener.remove();
}

/** Dans l'app, l'export passe par le menu de partage d'Android (Drive, e-mail, messagerie…). */
export async function shareFile(name: string, text: string): Promise<void> {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try { await Share.share({ title: "Export ClipizeMe", files: [uri] }); }
  catch (error) { if (!/cancel/i.test((error as Error).message)) throw error; } // fermé sans choisir : pas une erreur
}

/** Partage la vidéo vers l'app choisie (TikTok, Instagram…) : elle est d'abord copiée sur le téléphone. */
export async function shareVideo(url: string, postId: string, name: string, text: string): Promise<void> {
  const [{ Filesystem, Directory }, { FileTransfer }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/file-transfer"), import("@capacitor/share")]);
  const file = `video-${postId}${/\.[a-z0-9]{2,4}$/i.exec(name)?.[0] ?? ".mp4"}`;
  // Une seule vidéo gardée en cache à la fois : les précédentes ont déjà été partagées.
  const { files } = await Filesystem.readdir({ path: "", directory: Directory.Cache });
  await Promise.all(files.filter((f) => f.name.startsWith("video-") && f.name !== file).map((f) => Filesystem.deleteFile({ path: f.name, directory: Directory.Cache })));
  const { uri } = await Filesystem.getUri({ path: file, directory: Directory.Cache });
  await FileTransfer.downloadFile({ url, path: uri });
  try { await Share.share({ title: name, text, files: [uri] }); }
  catch (error) { if (!/cancel/i.test((error as Error).message)) throw error; }
}

// --- Vidéo filmée (plugin natif VideoCapture, dans android/app/src/main/java/fr/clipizeme/app/) ---
// Avant d'ouvrir la caméra, on note quel contenu attend quelle vidéo. Si Android arrête l'app pendant le tournage,
// ou pendant l'envoi, le prochain démarrage retrouve la note et termine l'envoi (resumeCapturedVideo).
interface VideoCapturePlugin { record(options: { name: string }): Promise<{ size: number; saved: boolean }> }
const capture = async () => ({ plugin: (await import("@capacitor/core")).registerPlugin<VideoCapturePlugin>("VideoCapture") });
const PENDING = "clipizeme.pendingVideo", CAPTURE_CHUNK = 4 * 1024 * 1024; // morceaux lus par le pont natif, en base64
export interface PendingVideo { postId: string; file: string; name: string; sent: number }
export function pendingVideo(): PendingVideo | null {
  try { return IN_APP ? JSON.parse(localStorage.getItem(PENDING) ?? "null") : null; } catch { return null; }
}
const savePending = (p: PendingVideo | null) => { if (p) localStorage.setItem(PENDING, JSON.stringify(p)); else localStorage.removeItem(PENDING); };
export async function discardPendingVideo(): Promise<void> {
  const p = pendingVideo();
  savePending(null);
  if (!p) return;
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  await Filesystem.deleteFile({ path: p.file, directory: Directory.Data }).catch(() => {});
}
/** Le fichier filmé, lu morceau par morceau (une vidéo de 500 Mo ne tient pas en mémoire d'un coup). */
async function capturedSource(p: PendingVideo): Promise<VideoSource | null> {
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const info = await Filesystem.stat({ path: p.file, directory: Directory.Data }).catch(() => null);
  if (!info?.size) return null;
  return {
    name: p.name, type: "video/mp4", size: info.size,
    read: async (offset, length) => {
      const { data } = await Filesystem.readFile({ path: p.file, directory: Directory.Data, offset, length: Math.min(length, CAPTURE_CHUNK) });
      return typeof data === "string" ? (await fetch(`data:application/octet-stream;base64,${data}`)).blob() : data;
    },
  };
}
/** Envoie la vidéo filmée en attente, depuis là où l'envoi s'était arrêté. Le fichier est effacé une fois envoyé. */
async function sendPending(p: PendingVideo, source: VideoSource): Promise<Video | null> {
  const video = await uploadVideo(p.postId, source, { from: p.sent, chunk: CAPTURE_CHUNK, onProgress: (sent) => savePending({ ...p, sent }) });
  if (video) await discardPendingVideo();
  return video;
}
/** Filme pour ce contenu puis envoie. null : tournage annulé ou envoi annulé. */
export async function recordAndSend(postId: string): Promise<Video | null> {
  await discardPendingVideo();
  const stamp = new Date(), p: PendingVideo = {
    postId, file: `captures/${postId}-${stamp.getTime()}.mp4`, sent: 0,
    name: `Vidéo du ${stamp.toLocaleDateString("fr-FR").replaceAll("/", "-")} à ${stamp.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h")}.mp4`,
  };
  savePending(p);
  const { plugin } = await capture();
  const { saved } = await plugin.record({ name: p.file.slice("captures/".length) });
  const source = saved ? await capturedSource(p) : null;
  if (!source) { await discardPendingVideo(); return null; }
  return sendPending(p, source);
}
/** Au démarrage : une vidéo filmée attend-elle encore d'être envoyée ? postExists évite d'envoyer pour un contenu supprimé. */
export async function resumeCapturedVideo(postExists: (id: string) => boolean): Promise<{ postId: string; video: Video | null } | null> {
  const p = pendingVideo();
  if (!p) return null;
  const source = postExists(p.postId) ? await capturedSource(p) : null;
  if (!source) { await discardPendingVideo(); return null; }
  try { return { postId: p.postId, video: await sendPending(p, source) }; }
  catch (error) {
    // Refus définitif du serveur (format, taille) : inutile de réessayer à chaque démarrage. Session ou réseau : on garde.
    if (error instanceof ApiError && error.status !== 401) await discardPendingVideo();
    throw error;
  }
}

/** Bouton retour et mise en arrière-plan. Renvoie de quoi retirer les écouteurs. */
export async function listenApp(handlers: { back: (canGoBack: boolean) => void; pause: () => void }): Promise<() => void> {
  const { App } = await import("@capacitor/app");
  const listeners = await Promise.all([
    App.addListener("backButton", ({ canGoBack }) => handlers.back(canGoBack)),
    App.addListener("pause", handlers.pause),
  ]);
  return () => { for (const l of listeners) void l.remove(); };
}
export const minimizeApp = async (): Promise<void> => { await (await import("@capacitor/app")).App.minimizeApp(); };
