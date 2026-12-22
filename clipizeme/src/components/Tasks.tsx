"use client";
import { useState, type ReactNode } from "react";
import { daysUntil, format } from "@/lib/dates.ts";
import { amountToAsk, brandTotal, claimable, euros, isLate, needsContract, overrun, plural, reschedule } from "@/lib/domain.ts";
import { STATUSES } from "@/lib/types.ts";
import { DealSheet } from "./DealSheets.tsx";
import { PostForm } from "./PostSheets.tsx";
import { RightSheet } from "./Rights.tsx";
import { useStore } from "./store.tsx";
import { Chips, Dot, Tag } from "./ui.tsx";

export const KINDS = ["Droits", "Argent", "Contrats", "Contenus", "Demandes"] as const;
type Kind = (typeof KINDS)[number];

export interface Task { key: string; rank: number; kind: Kind; title: ReactNode; text: string; detail: string; tag: string; urgent?: boolean; run: () => void }

/** Tout ce qui attend une action, du plus urgent au moins urgent. */
export function useTasks(): Task[] {
  const { ws, commit, open } = useStore();
  const tasks: Task[] = claimable(ws.rights).map((r) => ({ key: r.id, rank: 0, kind: "Droits", title: `${r.brand} diffuse encore ta vidéo`, text: r.brand, detail: `${plural(overrun(r), "jour")} après la fin de tes droits`, tag: euros(amountToAsk(r)), urgent: true, run: () => open(<RightSheet id={r.id} />) }));
  const late = ws.posts.filter(isLate).length;
  if (late) tasks.push({ key: "late", rank: 3, kind: "Contenus", title: "Contenus en retard", text: "", detail: `${late} à replacer dans le planning`, tag: "Reprogrammer", urgent: true, run: () => commit((w) => ({ ...w, posts: reschedule(w.posts) }), "Contenus reprogrammés") });
  for (const p of ws.posts) {
    const left = daysUntil(p.day);
    if (p.status < 3 && left >= 0 && left <= 2) tasks.push({ key: p.id, rank: 4 + left / 10, kind: "Contenus", title: <><Dot of={p.platform} />{p.title}</>, text: `${p.title} ${p.platform}`, detail: `${p.format}, ${["aujourd’hui", "demain", "après-demain"][left]}`, tag: STATUSES[p.status]!, run: () => open(<PostForm post={p} />) });
  }
  for (const d of ws.deals) {
    const run = () => open(<DealSheet id={d.id} />);
    const push = (rank: number, kind: Kind, detail: string, tag: string, urgent = false) => tasks.push({ key: d.id + tag + detail, rank, kind, title: d.brand, text: d.brand, detail, tag, urgent, run });
    if (d.stage === 5 && d.dueOn && daysUntil(d.dueOn) < 0) push(1, "Argent", `Paiement en retard de ${plural(-daysUntil(d.dueOn), "jour")}`, "Relancer", true);
    if (d.stage > 0 && d.stage < 6 && needsContract(ws.deals, d)) push(2, "Contrats", `Contrat écrit requis : ${euros(brandTotal(ws.deals, d.brand, d.id))} avec cette marque`, "Contrat", true);
    if (d.stage === 4) push(5, "Argent", `${euros(d.cash)} livrés, pas encore facturés`, "Facturer");
    if (d.stage === 2 || d.stage === 3) for (const i of d.items) if (!i.done && daysUntil(i.dueOn) <= 7) push(4, "Contenus", `${i.kind} à livrer le ${format(i.dueOn)}`, daysUntil(i.dueOn) < 0 ? "En retard" : `J-${daysUntil(i.dueOn)}`);
    if (d.stage === 0) push(6, "Demandes", "Demande sans réponse", "Répondre");
  }
  return tasks.sort((a, b) => a.rank - b.rank);
}

export function TaskList({ tasks, empty }: { tasks: Task[]; empty: string }) {
  return (
    <ul className="list">
      {tasks.map((t) => <li key={t.key}><button className="item" onClick={t.run}><span><b>{t.title}</b><span className={t.urgent ? "muted danger" : "muted"}>{t.detail}</span></span><Tag alert={t.urgent}>{t.tag}</Tag></button></li>)}
      {!tasks.length && <li className="muted">{empty}</li>}
    </ul>
  );
}

const FILTERS = ["Tout", "Urgent", ...KINDS] as const;
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Page « À traiter » : toutes les tâches, avec recherche et filtre. */
export function Tasks() {
  const tasks = useTasks(), [filter, setFilter] = useState<(typeof FILTERS)[number]>("Tout"), [query, setQuery] = useState("");
  const words = fold(query).split(/\s+/).filter(Boolean);
  const list = tasks.filter((t) =>
    (filter === "Tout" || (filter === "Urgent" ? t.urgent : t.kind === filter)) &&
    words.every((w) => fold(`${t.text} ${t.detail} ${t.tag}`).includes(w)));
  const count = (f: (typeof FILTERS)[number]) => f === "Tout" ? tasks.length : tasks.filter((t) => f === "Urgent" ? t.urgent : t.kind === f).length;
  return (
    <section>
      <h2>À traiter{tasks.length > 0 && <span className="muted"> · {tasks.length}</span>}</h2>
      <input type="search" className="search" placeholder="Chercher une marque, un contenu…" aria-label="Chercher dans les tâches" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Chips options={FILTERS.filter((f) => f === "Tout" || f === filter || count(f) > 0)} value={filter} onPick={setFilter} />
      <TaskList tasks={list} empty={tasks.length ? "Aucune tâche ne correspond." : "Tout est à jour."} />
    </section>
  );
}
