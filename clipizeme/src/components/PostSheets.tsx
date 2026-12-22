"use client";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { format, inDays, weekday } from "@/lib/dates.ts";
import { seriesDays } from "@/lib/domain.ts";
import { FORMATS, PILLARS, PLATFORMS, STATUSES, type Platform, type Post, type Video } from "@/lib/types.ts";
import { api, apiBlob, IN_APP } from "./api.ts";
import { recordAndSend, shareVideo } from "./native.ts";
import { cancelUpload, fileSource, MAX_VIDEO, megabytes, uploadVideo, useUpload, useVideoLink, videoLink } from "./videos.ts";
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
    const created = platforms.flatMap((platform) => { const seriesId = weekly ? crypto.randomUUID() : null; return days.map((day): Post => ({ ...v, id: crypto.randomUUID(), platform, day, status: 0, seriesId, photo: null, video: null })); });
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
    </div>{post && <VideoField id={post.id} />}<div className="actions">
      <button className="button">{post ? "Enregistrer" : "Ajouter au planning"}</button>
      {post && post.status < 3 && <button type="button" className="button ghost" onClick={publish}>Préparer la publication</button>}
      {post && <div className="links">
        <button type="button" className="link danger" onClick={() => { close(); commit(drop("posts", post.id), "Contenu supprimé"); }}>Supprimer ce contenu</button>
        {post.seriesId && <button type="button" className="link danger" onClick={() => { close(); commit((ws) => ({ ...ws, posts: ws.posts.filter((x) => x.seriesId !== post.seriesId || x.day < post.day) }), "Suite de la série supprimée"); }}>Supprimer aussi la suite de la série</button>}
      </div>}
    </div></form></Sheet>
  );
}
/** La vidéo à publier : filmer ou choisir, suivre l'envoi, revoir, remplacer, retirer. */
function VideoField({ id }: { id: string }) {
  const { ws, commit, notify } = useStore(), post = ws.posts.find((p) => p.id === id), upload = useUpload(id), link = useVideoLink(post);
  const camera = useRef<HTMLInputElement>(null), gallery = useRef<HTMLInputElement>(null);
  if (!post) return null;
  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    await send(() => uploadVideo(id, fileSource(file)));
  }
  async function send(work: () => Promise<Video | null>) {
    try { const video = await work(); if (video) commit(patch("posts", id, { video }), "Vidéo enregistrée"); }
    catch (error) { notify(`Vidéo non enregistrée : ${(error as Error).message}`); }
  }
  // App : la caméra écrit dans un fichier qui survit si Android arrête l'app pendant le tournage.
  const film = () => (IN_APP ? void send(() => recordAndSend(id)) : camera.current?.click());
  async function remove() {
    try { await api(`/api/videos/${id}`, "DELETE"); commit(patch("posts", id, { video: null }), "Vidéo retirée"); }
    catch { notify("La vidéo n’a pas pu être retirée"); }
  }
  const percent = upload ? Math.floor((100 * upload.sent) / upload.size) : 0;
  return (
    <section className="stack">
      <h3>Vidéo à publier</h3>
      {upload ? <div>
        <div className="progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Envoi de la vidéo"><i style={{ width: `${percent}%` }} /></div>
        <p className="muted" role="status">{upload.error ?? `Envoi : ${percent} % (${megabytes(upload.sent)} sur ${megabytes(upload.size)}). Tu peux fermer cette fiche, l’envoi continue.`}</p>
        <button type="button" className="button ghost" onClick={() => cancelUpload(id)}>Annuler l’envoi</button>
      </div> : post.video ? <>
        {/* La vidéo à gauche, ses actions en colonne à droite. */}
        <div className="video-row">
          {link ? <video className="preview" src={`${link}#t=0.1`} controls playsInline preload="metadata" /> : <p className="muted">Chargement de la vidéo…</p>}
          <div className="video-actions">
            <button type="button" className="tool" onClick={film}><svg viewBox="0 0 24 24" aria-hidden><path d="M3 7h12v10H3zM15 10l6-3v10l-6-3" /></svg>Refilmer</button>
            <button type="button" className="tool" onClick={() => gallery.current?.click()}><svg viewBox="0 0 24 24" aria-hidden><path d="M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4" /><circle cx="15.5" cy="8.5" r="1.3" /></svg>Remplacer</button>
            <button type="button" className="tool danger" onClick={remove}><svg viewBox="0 0 24 24" aria-hidden><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></svg>Retirer</button>
          </div>
        </div>
        <p className="muted">{post.video.name} · {megabytes(post.video.size)}</p>
      </> : <>
        <p className="muted">Le fichier final, prêt à poster ({megabytes(MAX_VIDEO)} au plus).</p>
        <div className="row">
          <button type="button" className="button" onClick={film}>Filmer</button>
          <button type="button" className="button ghost" onClick={() => gallery.current?.click()}>Choisir une vidéo</button>
        </div>
      </>}
      {/* Avec capture : la caméra s'ouvre directement ; sans : la galerie. */}
      <input ref={camera} type="file" accept="video/*" capture="environment" onChange={pick} hidden />
      <input ref={gallery} type="file" accept="video/*" onChange={pick} hidden />
    </section>
  );
}
export function PublishSheet({ id }: { id: string }) {
  const { ws, commit, close, notify } = useStore(), copy = useCopy(), post = ws.posts.find((p) => p.id === id), [sharing, setSharing] = useState(false);
  if (!post) return <Sheet title="Contenu supprimé"><p>Ce contenu n’existe plus.</p></Sheet>;
  const caption = post.caption || post.title;
  // App : la vidéo part vers TikTok, Instagram… par le menu de partage, légende copiée pour la coller.
  async function share() {
    if (!post?.video) return;
    setSharing(true);
    try { await copy(caption); await shareVideo(await videoLink(post), post.id, post.video.name, caption); }
    catch { notify("La vidéo n’a pas pu être partagée"); }
    finally { setSharing(false); }
  }
  return (
    <Sheet title={`Publier sur ${post.platform}`}>
      <p><b>{post.title}</b><br /><span className="muted">{post.format} prévu le {format(post.day)}{post.time && ` à ${post.time}`}</span></p>
      <Field label="Légende"><textarea rows={6} maxLength={5000} value={post.caption} placeholder={post.title} onChange={(e) => commit(patch("posts", id, { caption: e.target.value }))} /></Field>
      {post.video && (IN_APP
        ? <div><button className="button" disabled={sharing} onClick={share}>{sharing ? "Préparation de la vidéo…" : `Partager la vidéo vers ${post.platform}`}</button></div>
        : <div><a className="button" href={`/api/videos/${post.id}?v=${post.video.version}&download=1`} download={post.video.name}>Télécharger la vidéo ({megabytes(post.video.size)})</a></div>)}
      <div className="row"><a className={post.video ? "button ghost" : "button"} href={UPLOAD[post.platform]} target="_blank" rel="noopener" onClick={() => void copy(caption)}>Copier et ouvrir {post.platform}</a><button className="button ghost" onClick={() => copy(caption)}>Copier seulement</button></div>
      <p className="muted">{post.video && IN_APP ? `Choisis ${post.platform} dans le menu de partage, colle la légende (déjà copiée), puis publie.` : `Sur ${post.platform}, ajoute ta vidéo ou ta photo, colle la légende, puis publie.`} Reviens ensuite ici.</p>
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
