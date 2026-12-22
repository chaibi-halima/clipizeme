"use client";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { format, inDays, weekday } from "@/lib/dates.ts";
import { seriesDays } from "@/lib/domain.ts";
import { FORMATS, PILLARS, PLATFORMS, STATUSES, type Platform, type Post } from "@/lib/types.ts";
import { api, apiBlob, IN_APP } from "./api.ts";
import { drop, patch, useStore } from "./store.tsx";
import { Field, Options, reader, Sheet, useCopy } from "./ui.tsx";

const UPLOAD: Record<Platform, string> = { TikTok: "https://www.tiktok.com/upload", Instagram: "https://www.instagram.com/", YouTube: "https://www.youtube.com/upload", Snapchat: "https://www.snapchat.com/" };
const WEEK = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function PostForm({ post, preset = {}, ideaId }: { post?: Post; preset?: Partial<Post>; ideaId?: string }) {
  const { commit, open, close, notify } = useStore(), form = useRef<HTMLFormElement>(null), [weekly, setWeekly] = useState(false);
  const p = { title: "", platform: "TikTok" as Platform, format: "Vidéo", pillar: PILLARS[0] as string, day: inDays(1), time: "18:00", script: "", caption: "", status: 0, ...preset, ...post };
  function values(el: HTMLFormElement) {
    const f = reader(el);
    return { title: f.text("title"), format: f.text("format"), pillar: f.text("pillar"), day: f.text("day"), time: f.text("time"), caption: f.text("caption"), script: f.text("script") };
  }
  const edited = (el: HTMLFormElement): Partial<Post> => { const f = reader(el); return { ...values(el), platform: f.text("platform") as Platform, status: STATUSES.indexOf(f.text("status") as (typeof STATUSES)[number]) }; };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const el = event.currentTarget, f = reader(el), v = values(el);
    if (!v.title) return;
    if (post) { commit(patch("posts", post.id, edited(el)), "Contenu enregistré"); return close(); }
    const platforms = f.all("platforms") as Platform[], weekdays = f.all("weekdays").map(Number);
    if (!platforms.length) return notify("Choisis au moins une plateforme");
    const days = weekly ? seriesDays(v.day, weekdays, Math.min(12, Math.max(1, f.number("weeks")))) : [v.day];
    if (!days.length) return notify("Choisis au moins un jour");
    const created = platforms.flatMap((platform) => { const seriesId = weekly ? crypto.randomUUID() : null; return days.map((day): Post => ({ ...v, id: crypto.randomUUID(), platform, day, status: 0, seriesId, photo: null })); });
    commit((ws) => ({ ...ws, posts: [...ws.posts, ...created], ideas: ideaId ? ws.ideas.filter((i) => i.id !== ideaId) : ws.ideas }), created.length > 1 ? `${created.length} contenus ajoutés` : "Contenu ajouté");
    close();
  }
  function publish() {
    if (!post || !form.current?.reportValidity()) return;
    commit(patch("posts", post.id, edited(form.current)));
    open(<PublishSheet id={post.id} />);
  }
  return (
    <Sheet title={post ? "Modifier le contenu" : "Nouveau contenu"}><form ref={form} className="stack" onSubmit={submit}><div className="form">
      <Field label="Titre ou sujet" full><input name="title" required maxLength={300} defaultValue={p.title} /></Field>
      {post ? <Field label="Plateforme"><select name="platform" defaultValue={p.platform}><Options of={PLATFORMS} /></select></Field>
        : <fieldset className="picks full"><legend>Plateformes (une fiche par plateforme)</legend>{PLATFORMS.map((x) => <label key={x}><input type="checkbox" name="platforms" value={x} defaultChecked={x === p.platform} /><span>{x}</span></label>)}</fieldset>}
      <Field label="Format"><select name="format" defaultValue={p.format}><Options of={FORMATS} /></select></Field><Field label="Pilier"><select name="pillar" defaultValue={p.pillar}><Options of={PILLARS} /></select></Field>
      {post && <Field label="Étape"><select name="status" defaultValue={STATUSES[p.status]}><Options of={STATUSES} /></select></Field>}
      <Field label="Date"><input name="day" type="date" required defaultValue={p.day} /></Field><Field label="Heure"><input name="time" type="time" defaultValue={p.time} /></Field>
      {!post && <Field label="Répéter"><select value={weekly ? "1" : ""} onChange={(e) => setWeekly(!!e.target.value)}><option value="">Ne se répète pas</option><option value="1">Chaque semaine</option></select></Field>}
      {weekly && <><Field label="Nombre de semaines"><input name="weeks" type="number" min={1} max={12} defaultValue={4} /></Field><fieldset className="picks full"><legend>Jours de publication</legend>{WEEK.map((name, i) => <label key={name}><input type="checkbox" name="weekdays" value={i} aria-label={name} defaultChecked={i === weekday(p.day)} /><span>{name[0]}</span></label>)}</fieldset></>}
      <Field label="Légende" full><textarea name="caption" rows={3} maxLength={5000} placeholder="Texte et hashtags à publier" defaultValue={p.caption} /></Field><Field label="Script et notes" full><textarea name="script" rows={4} maxLength={50000} defaultValue={p.script} /></Field>
    </div><div className="row">
      <button className="button">{post ? "Enregistrer" : "Ajouter au planning"}</button>
      {post && post.status < 3 && <button type="button" className="button ghost" onClick={publish}>Préparer la publication</button>}
      {post && <button type="button" className="button ghost danger" onClick={() => { close(); commit(drop("posts", post.id), "Contenu supprimé"); }}>Supprimer</button>}
      {post?.seriesId && <button type="button" className="button ghost danger" onClick={() => { close(); commit((ws) => ({ ...ws, posts: ws.posts.filter((x) => x.seriesId !== post.seriesId || x.day < post.day) }), "Suite de la série supprimée"); }}>Supprimer aussi la suite de la série</button>}
    </div></form></Sheet>
  );
}
export function PublishSheet({ id }: { id: string }) {
  const { ws, commit, close } = useStore(), copy = useCopy(), post = ws.posts.find((p) => p.id === id);
  if (!post) return <Sheet title="Contenu supprimé"><p>Ce contenu n’existe plus.</p></Sheet>;
  const caption = post.caption || post.title;
  return (
    <Sheet title={`Publier sur ${post.platform}`}>
      <p><b>{post.title}</b><br /><span className="muted">{post.format} prévu le {format(post.day)}{post.time && ` à ${post.time}`}</span></p>
      <Field label="Légende"><textarea rows={6} maxLength={5000} value={post.caption} placeholder={post.title} onChange={(e) => commit(patch("posts", id, { caption: e.target.value }))} /></Field>
      <div className="row"><a className="button" href={UPLOAD[post.platform]} target="_blank" rel="noopener" onClick={() => void copy(caption)}>Copier et ouvrir {post.platform}</a><button className="button ghost" onClick={() => copy(caption)}>Copier seulement</button></div>
      <p className="muted">Sur {post.platform}, ajoute ta vidéo ou ta photo, colle la légende, puis publie. Reviens ensuite ici.</p>
      <div><button className="button ghost" onClick={() => { commit(patch("posts", id, { status: 3 }), "Marqué comme posté"); close(); }}>C’est publié</button></div>
    </Sheet>
  );
}
/** Réduit la photo dans le navigateur avant l'envoi. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file), scale = Math.min(1, 720 / image.width), canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Image illisible"))), "image/jpeg", 0.8));
}
const photos = new Map<string, Promise<string>>();
/** Adresse affichable de la photo. Sur le site, l'adresse de l'API (le cookie suffit) ; dans l'app, l'image est
 *  téléchargée avec le jeton puis gardée en mémoire le temps de la session (une adresse par version de photo). */
export function usePhoto(post: Post | undefined): string | undefined {
  const path = post?.photo ? `/api/photos/${post.id}?v=${post.photo}` : undefined, [loaded, setLoaded] = useState<{ path: string; url: string }>();
  useEffect(() => {
    if (!IN_APP || !path) return;
    let live = true, image = photos.get(path);
    if (!image) { image = apiBlob(path).then((blob) => URL.createObjectURL(blob)); photos.set(path, image); image.catch(() => photos.delete(path)); }
    image.then((url) => { if (live) setLoaded({ path, url }); }, () => {});
    return () => { live = false; };
  }, [path]);
  return !IN_APP ? path : loaded && loaded.path === path ? loaded.url : undefined;
}
export function PhotoSheet({ id, onMove }: { id: string; onMove: () => void }) {
  const { ws, commit, open, close, notify } = useStore(), post = ws.posts.find((p) => p.id === id), photo = usePhoto(post);
  const camera = useRef<HTMLInputElement>(null), gallery = useRef<HTMLInputElement>(null);
  if (!post) return <Sheet title="Contenu supprimé"><p>Ce contenu n’existe plus.</p></Sheet>;
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // pour pouvoir reprendre la même image
    if (!file) return;
    let blob: Blob;
    try { blob = await shrink(file); } catch { return notify("Cette image ne peut pas être lue. Essaie en JPEG ou PNG."); }
    try { const { photo } = await api<{ photo: number }>(`/api/photos/${id}`, "PUT", blob); commit(patch("posts", id, { photo }), "Photo ajoutée"); close(); }
    catch (error) { notify(`Photo non enregistrée : ${(error as Error).message}`); }
  }
  return (
    <Sheet title={post.title}>
      <p className="muted">{STATUSES[post.status]} · {format(post.day)} · {post.format}</p>
      {photo && <img className="preview" src={photo} alt="" />}
      {/* Avec capture : l'appareil photo s'ouvre directement ; sans : la galerie. Sur ordinateur, les deux ouvrent les fichiers. */}
      <div className="row">
        <button className="button" onClick={() => camera.current?.click()}>{post.photo ? "Reprendre une photo" : "Prendre une photo"}</button>
        <button className="button ghost" onClick={() => gallery.current?.click()}>Choisir une image</button>
        <input ref={camera} type="file" accept="image/*" capture="environment" onChange={upload} hidden />
        <input ref={gallery} type="file" accept="image/*" onChange={upload} hidden />
      </div>
      <div className="row"><button className="button" onClick={() => { onMove(); close(); }}>Déplacer dans la grille</button><button className="button ghost" onClick={() => open(<PostForm post={post} />)}>Ouvrir la fiche</button>
        {post.photo && <button className="button ghost" onClick={() => { commit(patch("posts", id, { photo: null }), "Photo retirée"); close(); }}>Retirer la photo</button>}</div>
    </Sheet>
  );
}
