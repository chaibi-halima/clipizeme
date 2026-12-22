"use client";
import { useState } from "react";
import { daysUntil, format } from "@/lib/dates.ts";
import { isLate, plural, reschedule } from "@/lib/domain.ts";
import { PLATFORMS, STATUSES } from "@/lib/types.ts";
import { PostForm, PublishSheet } from "./PostSheets.tsx";
import { patch, useStore } from "./store.tsx";
import { Tabs } from "./Tabs.tsx";
import { Chips, Dot } from "./ui.tsx";
import { dragItem } from "./drag.ts";

export function Production() {
  const { ws, commit, open } = useStore(), [platform, setPlatform] = useState<string>("Toutes"), [range, setRange] = useState<string>("14 prochains jours");
  const late = ws.posts.filter(isLate).length;
  const move = (id: string, zone: HTMLElement) => { const p = ws.posts.find((q) => q.id === id), status = Number(zone.dataset.column); if (p && p.status !== status) commit(patch("posts", id, { status }), `${p.title} : ${STATUSES[status]!.toLowerCase()}`); };
  const list = ws.posts.filter((p) => (platform === "Toutes" || p.platform === platform) && (range === "Tout voir" || (p.status < 3 ? daysUntil(p.day) <= 14 : daysUntil(p.day) >= -14))).sort((a, b) => a.day.localeCompare(b.day));
  return (
    <><Tabs /><section>
      <div className="row between"><h2>Production</h2><button className="button" onClick={() => open(<PostForm />)}>Nouveau contenu</button></div>
      {late > 0 && <div className="note row between" style={{ marginTop: 14 }}><span><b>{plural(late, "contenu")} en retard.</b> Replace-les sur les prochains jours libres.</span><button className="button" onClick={() => commit((w) => ({ ...w, posts: reschedule(w.posts) }), "Contenus reprogrammés")}>Reprogrammer</button></div>}
      <Chips options={["Toutes", ...PLATFORMS]} value={platform} onPick={setPlatform} dots /><Chips options={["14 prochains jours", "Tout voir"]} value={range} onPick={setRange} />
      <div className="board" tabIndex={0} aria-label="Étapes de production (glisse une carte pour changer d’étape)">{STATUSES.map((name, status) => { const cards = list.filter((p) => p.status === status); return (
        <div key={name} data-column={status}><div className="row between"><h3>{name}</h3><b>{cards.length}</b></div>
          {cards.map((p) => <div key={p.id} className="card draggable" data-id={p.id} onPointerDown={(e) => dragItem(e, { zones: ":scope > [data-column]", columns: e.currentTarget.closest<HTMLElement>(".board"), onDrop: move })}><button className="open" onClick={() => open(<PostForm post={p} />)}><b><Dot of={p.platform} />{p.title}</b><br /><span className={isLate(p) ? "muted danger" : "muted"}>{format(p.day)} · {p.format} · {p.pillar}</span></button>
            {status < 2 && <button className="button ghost" onClick={() => commit(patch("posts", p.id, { status: status + 1 }), `${p.title} : ${STATUSES[status + 1]!.toLowerCase()}`)}>{STATUSES[status + 1]}</button>}
            {status === 2 && <button className="button" onClick={() => open(<PublishSheet id={p.id} />)}>Préparer la publication</button>}</div>)}
          {!cards.length && <p className="muted" style={{ marginTop: 10 }}>Vide</p>}</div>); })}</div>
    </section></>
  );
}
