"use client";
import { useState } from "react";
import { format, toDay, today } from "@/lib/dates.ts";
import { isLate } from "@/lib/domain.ts";
import { PLATFORMS, STATUSES, type Day } from "@/lib/types.ts";
import { DealSheet } from "./DealSheets.tsx";
import { PostForm } from "./PostSheets.tsx";
import { useStore } from "./store.tsx";
import { Tabs } from "./Tabs.tsx";
import { Chips, color, Dot, Tag } from "./ui.tsx";

const NETWORK_OF: Record<string, string> = { Reel: "Instagram", Story: "Instagram", TikTok: "TikTok", YouTube: "YouTube" };
interface Entry { key: string; day: Day; platform: string; title: string; detail: string; tag: string; alert: boolean; run: () => void }

export function Calendar() {
  const { ws, open } = useStore(), [offset, setOffset] = useState(0), [picked, setPicked] = useState<Day | null>(null), [platform, setPlatform] = useState<string>("Toutes");
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + offset, 1), year = first.getFullYear(), month = first.getMonth();
  const days = Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => toDay(new Date(year, month, i + 1)));
  const entries: Entry[] = [
    ...ws.posts.map((p): Entry => ({ key: p.id, day: p.day, platform: p.platform, title: p.title, detail: `${p.format}${p.time && ` à ${p.time}`}${p.seriesId ? " · série" : ""}`, tag: isLate(p) ? "En retard" : STATUSES[p.status]!, alert: isLate(p), run: () => open(<PostForm post={p} />) })),
    ...ws.deals.filter((d) => d.stage > 0).flatMap((d) => d.items.map((x, i): Entry => ({ key: `${d.id}${i}`, day: x.dueOn, platform: NETWORK_OF[x.kind] ?? "Collab", title: `${x.kind} pour ${d.brand}`, detail: "collab", tag: x.done ? "Livré" : d.stage < 2 ? "À confirmer" : "À livrer", alert: true, run: () => open(<DealSheet id={d.id} />) }))),
  ].filter((e) => platform === "Toutes" || e.platform === platform).sort((a, b) => a.day.localeCompare(b.day));
  const byDay = Map.groupBy(entries, (e) => e.day), shown = picked ? (byDay.get(picked) ?? []) : entries.filter((e) => e.day >= days[0]! && e.day <= days.at(-1)!);
  const go = (n: number) => { setOffset(offset + n); setPicked(null); };
  return (
    <><Tabs /><section>
      <div className="row between"><h2>{first.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</h2><span className="row"><button className="button ghost" onClick={() => go(-1)} aria-label="Mois précédent">←</button><button className="button ghost" onClick={() => go(1)} aria-label="Mois suivant">→</button></span></div>
      <Chips options={["Toutes", ...PLATFORMS]} value={platform} onPick={setPlatform} dots />
      <div className="month">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => <span key={i} className="muted">{d}</span>)}
        {days.map((day, i) => { const list = byDay.get(day) ?? []; return (
          <button key={day} style={i ? undefined : { gridColumnStart: ((first.getDay() + 6) % 7) + 1 }} className={day === today() ? "today" : undefined} aria-pressed={picked === day} aria-label={`${format(day)}, ${list.length} contenu${list.length > 1 ? "s" : ""}`} onClick={() => setPicked(picked === day ? null : day)}>
            {i + 1}<span className="dots">{list.slice(0, 4).map((e) => <i key={e.key} style={{ background: color(e.platform) }} />)}</span></button>); })}
      </div>
      <div className="row between" style={{ marginTop: 20 }}><h3>{picked ? format(picked, { weekday: "long", day: "numeric", month: "long" }) : "Tout le mois"}</h3><button className="button" onClick={() => open(<PostForm preset={picked ? { day: picked } : {}} />)}>Nouveau contenu</button></div>
      <ul className="list">{shown.map((e) => <li key={e.key}><button className="item" onClick={e.run}><span><b><Dot of={e.platform} />{e.title}</b><span className="muted">{picked ? "" : `${format(e.day)} · `}{e.detail}</span></span><Tag alert={e.alert}>{e.tag}</Tag></button></li>)}
        {!shown.length && <li className="muted">Rien de prévu.</li>}</ul>
    </section></>
  );
}
