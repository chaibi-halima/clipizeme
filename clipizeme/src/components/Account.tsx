"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { readExport } from "@/lib/legacy.ts";
import { sampleWorkspace } from "@/lib/sample.ts";
import { api, apiBlob, ApiError, IN_APP, session } from "./api.ts";
import { disableReminders, discardPendingVideo, enableReminders, remindersOn, shareFile } from "./native.ts";
import { useStore } from "./store.tsx";
import { Field, firstName, Sheet } from "./ui.tsx";

/** Onglet « Compte » : profil, export, import et déconnexion. */
export function Account() {
  const { ws, name, commit, flush, notify, open } = useStore(), router = useRouter(), file = useRef<HTMLInputElement>(null);
  const [reminding, setReminding] = useState(remindersOn);
  const empty = !ws.deals.length && !ws.rights.length && !ws.posts.length && !ws.ideas.length;
  async function logout() {
    if (!(await flush())) return notify("Tes dernières modifications ne sont pas encore enregistrées");
    try { await api("/api/logout", "POST"); session.clear(); location.assign("/connexion"); } catch { notify("La déconnexion a échoué"); }
  }
  async function download() {
    await flush();
    try {
      const blob = await apiBlob("/api/export");
      if (IN_APP) return await shareFile("clipizeme-export.json", await blob.text());
      const url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url; link.download = "clipizeme-export.json"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch { notify("L’export a échoué"); }
  }
  async function toggleReminders() {
    try {
      if (reminding) { await disableReminders(); setReminding(false); return notify("Rappels désactivés"); }
      if (!(await enableReminders(ws))) return notify("Autorise les notifications de ClipizeMe dans les réglages du téléphone");
      setReminding(true); notify("Rappels activés");
    } catch { notify("Les rappels n’ont pas pu être modifiés"); }
  }
  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    try {
      const { workspace, photos } = readExport(JSON.parse(await picked.text()));
      for (const [post, data] of Object.entries(photos)) await api(`/api/photos/${post}`, "PUT", new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]));
      commit(() => workspace, "Données importées");
      router.push("/");
    } catch (error) {
      notify(error instanceof SyntaxError ? "Ce fichier est illisible" : (error as Error).message);
    }
  }
  return (
    <section className="account">
      <div className="profile">
        <span className="avatar" aria-hidden="true">{firstName(name).charAt(0) || "?"}</span>
        <div><h2>{name}</h2><p className="muted">{ws.deals.length} collabs · {ws.posts.length} contenus</p></div>
      </div>

      <h3>Mes données</h3>
      <ul className="list">
        <li><button className="item" onClick={download}><span><b>Exporter mes données</b><span className="muted">Un fichier .json avec tout ton compte</span></span><span aria-hidden="true">›</span></button></li>
        {empty && <>
          <li><button className="item" onClick={() => file.current?.click()}><span><b>Importer un export</b><span className="muted">Depuis un fichier ClipizeMe (.json)</span></span><span aria-hidden="true">›</span></button>
            <input ref={file} type="file" accept="application/json,.json" onChange={restore} hidden /></li>
          <li><button className="item" onClick={() => { commit(sampleWorkspace, "Exemple chargé"); router.push("/"); }}><span><b>Découvrir avec un exemple</b><span className="muted">Remplit ton compte avec des collabs fictives</span></span><span aria-hidden="true">›</span></button></li>
        </>}
      </ul>
      {IN_APP && <>
        <h3>Sur ce téléphone</h3>
        <ul className="list"><li><button className="item" onClick={toggleReminders} aria-pressed={reminding}><span><b>Rappels</b><span className="muted">La veille d’un livrable à 9 h, et 30 min avant chaque publication</span></span><span className="end">{reminding ? "Activés" : "Désactivés"}</span></button></li></ul>
      </>}
      {!empty && <p className="muted">L’import d’un fichier se fait depuis un compte vide, pour ne rien écraser.</p>}

      <ul className="list"><li><button className="item danger" onClick={logout}><b>Me déconnecter</b></button></li></ul>
      <p className="muted"><Link href="/confidentialite">Règles de confidentialité</Link> · <button className="link danger" onClick={() => open(<DeleteAccount onExport={download} />)}>Supprimer mon compte</button></p>
    </section>
  );
}

/** Suppression définitive du compte, confirmée par le mot de passe. */
function DeleteAccount({ onExport }: { onExport: () => void }) {
  const { name } = useStore(), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true); setError("");
    try {
      await api("/api/account", "DELETE", { password });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "La suppression a échoué. Vérifie ta connexion et réessaie.");
      return setBusy(false);
    }
    // Le compte n'existe plus : on nettoie aussi ce téléphone (rappels programmés, vidéo filmée en attente).
    if (IN_APP) await Promise.allSettled([disableReminders(), discardPendingVideo()]);
    localStorage.removeItem("clipizeme.reminders.sent");
    session.clear();
    location.assign("/connexion?compte-supprime");
  }
  return (
    <Sheet title="Supprimer mon compte">
      <form className="stack" onSubmit={submit}>
        <p>Ton compte <b>{name}</b> et tout ce qu’il contient seront effacés <b>définitivement</b> : collabs, droits, contenus, idées, abonnés, tarifs, photos et vidéos. Personne ne pourra les récupérer.</p>
        <p className="muted">Pour les garder, <button type="button" className="link" onClick={onExport}>exporte tes données</button> avant.</p>
        <Field label="Ton mot de passe, pour confirmer"><input name="password" type="password" autoComplete="current-password" required /></Field>
        {error && <p className="danger" role="alert">{error}</p>}
        <button className="button destroy" disabled={busy}>{busy ? "Suppression…" : "Supprimer définitivement mon compte"}</button>
      </form>
    </Sheet>
  );
}
