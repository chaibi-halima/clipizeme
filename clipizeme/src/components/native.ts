// Fonctions du téléphone (Capacitor), utilisées seulement dans l'app : les plugins sont chargés à la demande,
// le site ne les télécharge jamais.
import { reminders, type Reminder } from "@/lib/reminders.ts";
import type { Workspace } from "@/lib/types.ts";
import { IN_APP } from "./api.ts";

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
