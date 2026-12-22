"use client";
import { useEffect, useRef } from "react";
import { IN_APP } from "./api.ts";
import { DealSheet } from "./DealSheets.tsx";
import { listenApp, listenReminderTaps, minimizeApp, pendingVideo, resumeCapturedVideo, scheduleReminders } from "./native.ts";
import { PostForm } from "./PostSheets.tsx";
import { patch, useStore } from "./store.tsx";

/** Liens avec le téléphone : enregistrement en quittant, bouton retour, rappels. N'affiche rien. */
export function Native() {
  const store = useStore(), latest = useRef(store);
  useEffect(() => { latest.current = store; });

  // Enregistre dès que la page passe en arrière-plan (onglet caché, app quittée) : beforeunload ne suffit pas sur mobile.
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === "hidden") void latest.current.flush(); };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, []);

  useEffect(() => {
    if (!IN_APP) return;
    let stop: (() => void) | undefined, gone = false;
    void listenApp({
      // Retour : ferme la fiche ouverte, sinon revient à l'écran précédent, sinon met l'app en arrière-plan.
      back: (canGoBack) => { if (latest.current.sheet) latest.current.close(); else if (canGoBack) history.back(); else void minimizeApp(); },
      pause: () => void latest.current.flush(),
    }).then((remove) => { if (gone) remove(); else stop = remove; });
    return () => { gone = true; stop?.(); };
  }, []);

  // Toucher un rappel ouvre la fiche du contenu ou de la collab concernée.
  useEffect(() => {
    if (!IN_APP) return;
    let stop: (() => void) | undefined, gone = false;
    void listenReminderTaps(({ kind, id }) => {
      const { ws, open, notify } = latest.current;
      if (kind === "deal") return ws.deals.some((d) => d.id === id) ? open(<DealSheet id={id} />) : notify("Cette collab n’existe plus");
      const post = ws.posts.find((p) => p.id === id);
      if (post) open(<PostForm post={post} />); else notify("Ce contenu n’existe plus");
    }).then((remove) => { if (gone) remove(); else stop = remove; });
    return () => { gone = true; stop?.(); };
  }, []);

  // Une vidéo filmée n'a pas fini d'être envoyée (app arrêtée par Android pendant le tournage ou l'envoi) : on termine.
  useEffect(() => {
    if (!IN_APP) return;
    const { ws, notify } = latest.current, waiting = pendingVideo();
    if (waiting && ws.posts.some((p) => p.id === waiting.postId)) notify("Envoi de la vidéo filmée…");
    resumeCapturedVideo((id) => ws.posts.some((p) => p.id === id)).then((done) => {
      if (done?.video) latest.current.commit(patch("posts", done.postId, { video: done.video }), "Vidéo filmée enregistrée");
    }, (error) => notify(`Vidéo filmée non envoyée : ${(error as Error).message}. Nouvel essai au prochain démarrage.`));
  }, []);

  // Reprogramme les rappels quand les données changent (regroupé pour ne pas le faire à chaque frappe).
  const { ws } = store;
  useEffect(() => {
    if (!IN_APP) return;
    const timer = setTimeout(() => scheduleReminders(ws).catch((e) => console.error("Rappels :", e)), 2000);
    return () => clearTimeout(timer);
  }, [ws]);
  return null;
}
