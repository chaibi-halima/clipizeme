"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, IN_APP, session } from "./api.ts";
import { Field } from "./ui.tsx";
import Logo from "./Logo.tsx";

export function Login() {
  const [creating, setCreating] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState(false), [deleted, setDeleted] = useState(false);
  // Déjà connecté : direction l'accueil. Dans l'app, sans jeton, inutile de demander au serveur.
  useEffect(() => {
    if (location.search.includes("compte-supprime")) { setDeleted(true); history.replaceState(null, "", location.pathname); return; }
    if (!IN_APP || session.get()) api("/api/workspace", "GET").then(() => location.replace("/"), () => {});
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      const { token } = await api<{ token?: string }>(creating ? "/api/register" : "/api/login", "POST", { name: data.get("name"), password: data.get("password") });
      session.set(token);
      location.assign("/");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "ClipizeMe ne répond pas. Vérifie qu’il est toujours lancé.");
      setBusy(false);
    }
  }
  return (
    <>
      <header className="top"><div className="wrap"><Logo /><h1>Tes collabs, tes droits, ton argent</h1></div></header>
      <main className="wrap"><section style={{ maxWidth: 420 }} className="stack">
        {deleted && <p className="note" role="status">Ton compte et toutes ses données ont été supprimés.</p>}
        <h2>{creating ? "Créer un compte" : "Se connecter"}</h2>
        <form className="stack" method="post" onSubmit={submit}>
          <Field label="Nom"><input name="name" autoComplete="username" required minLength={2} maxLength={60} /></Field>
          <Field label="Mot de passe"><input name="password" type="password" autoComplete={creating ? "new-password" : "current-password"} required minLength={creating ? 8 : undefined} /></Field>
          {error && <p className="danger" role="alert">{error}</p>}
          <button className="button" disabled={busy}>{creating ? "Créer mon compte" : "Me connecter"}</button>
          <button type="button" className="button ghost" onClick={() => { setCreating(!creating); setError(""); }}>{creating ? "J’ai déjà un compte" : "Créer un compte"}</button>
        </form>
        <p className="muted"><Link href="/confidentialite">Règles de confidentialité</Link></p>
      </section></main>
    </>
  );
}
