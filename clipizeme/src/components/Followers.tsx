"use client";
import type { FormEvent } from "react";
import { between, daysUntil, format, inDays, today } from "@/lib/dates.ts";
import { count } from "@/lib/domain.ts";
import { PLATFORMS, type Platform, type Reading } from "@/lib/types.ts";
import { useStore } from "./store.tsx";
import { Tabs } from "./Tabs.tsx";
import { Dot, Field, reader, Sheet } from "./ui.tsx";

export function Followers() {
  const { ws, commit, notify } = useStore(), log = (p: Platform) => ws.readings.filter((r) => r.platform === p).sort((a, b) => a.day.localeCompare(b.day));
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = reader(event.currentTarget), day = today();
    const list = PLATFORMS.filter((p) => f.text(p) !== "").map((platform): Reading => ({ id: `${platform}:${day}`, platform, day, followers: Math.round(f.number(platform, 2e9)) }));
    if (!list.length) return notify("Remplis au moins une plateforme");
    const ids = new Set(list.map((r) => r.id));
    commit((w) => ({ ...w, readings: [...w.readings.filter((r) => !ids.has(r.id)), ...list] }), "Relevé enregistré");
    event.currentTarget.reset();
  }
  return (
    <><Tabs /><section className="stack"><h2>Abonnés et objectifs</h2><form className="form" onSubmit={save}>{PLATFORMS.map((p) => <Field key={p} label={p}><input name={p} type="number" min={0} max={2000000000} placeholder={String(log(p).at(-1)?.followers ?? 0)} /></Field>)}<button className="button full">Enregistrer le relevé du jour</button></form><p className="muted">Remplis seulement les plateformes à mettre à jour.</p></section>
      <div className="columns" style={{ gap: 16 }}>{PLATFORMS.map((p) => <Stat key={p} platform={p} log={log(p)} />)}</div></>
  );
}
function Stat({ platform, log }: { platform: Platform; log: Reading[] }) {
  const { ws, open } = useStore(), goal = ws.goals.find((g) => g.id === platform), now = log.at(-1)?.followers ?? 0, first = log[0], last = log.at(-1);
  const left = goal ? goal.target - now : 0, days = goal ? daysUntil(goal.byOn) : 0;
  const low = Math.min(...log.map((r) => r.followers)), high = Math.max(...log.map((r) => r.followers)), gain = now - (first?.followers ?? 0);
  return (
    <div className="stat"><div className="row between"><h3><Dot of={platform} />{platform}</h3><button className="button ghost" onClick={() => open(<GoalForm platform={platform} />)}>Objectif</button></div>
      <div className="figure">{count(now)}</div><div className="progress"><i style={{ width: `${goal ? Math.min(100, (now / goal.target) * 100) : 0}%` }} /></div>
      <p>{!goal ? "Fixe un objectif pour suivre ta progression." : left <= 0 ? `Objectif de ${count(goal.target)} atteint.` : days <= 0 ? "La date de ton objectif est passée : choisis-en une nouvelle." : <>Encore <b>{count(left)}</b> pour atteindre {count(goal.target)} le {format(goal.byOn, { day: "numeric", month: "long", year: "numeric" })}, soit <b>{count(Math.ceil(left / Math.max(1, days / 7)))} par semaine</b>.</>}</p>
      {first && last && log.length > 1 ? <><svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`Évolution des abonnés ${platform}`}><polyline fill="none" stroke="var(--rose)" strokeWidth={3} vectorEffect="non-scaling-stroke" points={log.map((r) => `${(between(first.day, r.day) / (between(first.day, last.day) || 1)) * 100},${37 - ((r.followers - low) / (high - low || 1)) * 34}`).join(" ")} /></svg><p className="muted">{gain >= 0 && "+"}{count(gain)} depuis le {format(first.day)}</p></> : <p className="muted">Il faut deux relevés pour voir la courbe.</p>}
      {log.length > 0 && <details><summary>Historique ({log.length})</summary>{log.toReversed().map((r) => <div key={r.id} className="row between"><span className="muted">{format(r.day)}</span><span>{count(r.followers)}</span></div>)}</details>}
    </div>
  );
}
function GoalForm({ platform }: { platform: Platform }) {
  const { ws, commit, close } = useStore(), goal = ws.goals.find((g) => g.id === platform);
  return <Sheet title={`Objectif ${platform}`}><form className="stack" onSubmit={(e) => { e.preventDefault(); const f = reader(e.currentTarget), next = { id: platform, target: Math.round(f.number("target", 2e9)), byOn: f.text("byOn") }; commit((w) => ({ ...w, goals: [...w.goals.filter((g) => g.id !== platform), next] }), "Objectif enregistré"); close(); }}>
    <div className="form"><Field label="Abonnés visés"><input name="target" type="number" min={1} max={2000000000} required defaultValue={goal?.target} /></Field><Field label="Date"><input name="byOn" type="date" required defaultValue={goal?.byOn ?? inDays(90)} /></Field></div><div><button className="button">Enregistrer</button></div></form></Sheet>;
}
