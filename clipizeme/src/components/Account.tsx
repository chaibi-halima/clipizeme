"use client";
import { useRouter } from "next/navigation";
import { useRef, type ChangeEvent } from "react";
import { readExport } from "@/lib/legacy.ts";
import { sampleWorkspace } from "@/lib/sample.ts";
import { api } from "./api.ts";
import { useStore } from "./store.tsx";
import { firstName } from "./ui.tsx";

/** Onglet « Compte » : profil, export, import et déconnexion. */
export function Account() {
  const { ws, name, commit, flush, notify } = useStore(), router = useRouter(), file = useRef<HTMLInputElement>(null);
  const empty = !ws.deals.length && !ws.rights.length && !ws.posts.length && !ws.ideas.length;
  async function logout() {
    if (!(await flush())) return notify("Tes dernières modifications ne sont pas encore enregistrées");
    try { await api("/api/logout", "POST"); location.assign("/connexion"); } catch { notify("La déconnexion a échoué"); }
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
        <li><a className="item" href="/api/export" download><span><b>Exporter mes données</b><span className="muted">Un fichier .json avec tout ton compte</span></span><span aria-hidden="true">›</span></a></li>
        {empty && <>
          <li><button className="item" onClick={() => file.current?.click()}><span><b>Importer un export</b><span className="muted">Depuis un fichier ClipizeMe (.json)</span></span><span aria-hidden="true">›</span></button>
            <input ref={file} type="file" accept="application/json,.json" onChange={restore} hidden /></li>
          <li><button className="item" onClick={() => { commit(sampleWorkspace, "Exemple chargé"); router.push("/"); }}><span><b>Découvrir avec un exemple</b><span className="muted">Remplit ton compte avec des collabs fictives</span></span><span aria-hidden="true">›</span></button></li>
        </>}
      </ul>
      {!empty && <p className="muted">L’import d’un fichier se fait depuis un compte vide, pour ne rien écraser.</p>}

      <ul className="list"><li><button className="item danger" onClick={logout}><b>Me déconnecter</b></button></li></ul>
    </section>
  );
}
