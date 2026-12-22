"use client";
import { useState } from "react";
import { daysUntil, format } from "@/lib/dates.ts";
import type { Post } from "@/lib/types.ts";
import { PhotoSheet, usePhoto } from "./PostSheets.tsx";
import { useStore } from "./store.tsx";
import { Tabs } from "./Tabs.tsx";
import { Chips } from "./ui.tsx";

export function Feed() {
  const { ws, commit, open } = useStore(), [view, setView] = useState<string>("Tout le feed"), [moving, setMoving] = useState<string | null>(null);
  const list = ws.posts.filter((p) => p.platform === "Instagram" && p.format !== "Story" && (view === "Tout le feed" || daysUntil(p.day) >= 0)).sort((a, b) => b.day.localeCompare(a.day));
  function tap(post: Post) {
    if (!moving) return open(<PhotoSheet id={post.id} onMove={() => setMoving(post.id)} />);
    const other = ws.posts.find((p) => p.id === moving);
    setMoving(null);
    if (other && other.id !== post.id) commit((w) => ({ ...w, posts: w.posts.map((p) => (p.id === post.id ? { ...p, day: other.day } : p.id === other.id ? { ...p, day: post.day } : p)) }), "Places échangées");
  }
  return (
    <><Tabs /><section className="stack"><h2>Simulateur de feed</h2><Chips options={["Tout le feed", "À venir"]} value={view} onPick={setView} />
      {moving ? <div className="note row between"><span>Touche le contenu avec lequel échanger la place. Leurs dates seront échangées.</span><button className="button" onClick={() => setMoving(null)}>Annuler</button></div> : <p className="muted">Le plus récent est en haut à gauche. Touche une case pour ajouter une photo ou la déplacer.</p>}
      <div className="feed" style={{ width: "100%" }}>{list.map((p) => <Tile key={p.id} post={p} moving={moving === p.id} onTap={() => tap(p)} />)}</div>
      {!list.length && <p className="muted">Aucun contenu Instagram à afficher.</p>}
    </section></>
  );
}
function Tile({ post, moving, onTap }: { post: Post; moving: boolean; onTap: () => void }) {
  const photo = usePhoto(post);
  return <button className={moving ? "moving" : undefined} aria-label={`${post.title}, ${format(post.day)}`} style={photo ? { backgroundImage: `url(${photo})` } : undefined} onClick={onTap}>{!post.photo && post.title}{post.video && <b className="play" aria-label="Vidéo prête">▶</b>}<em>{format(post.day, { day: "numeric", month: "short" })}</em></button>;
}
