"use client";
import { useState, type FormEvent } from "react";
import { PILLARS, PLATFORMS, type Idea, type Platform } from "@/lib/types.ts";
import { PostForm } from "./PostSheets.tsx";
import { drop, patch, useStore } from "./store.tsx";
import { Tabs } from "./Tabs.tsx";
import { Chips, Dot, Field, Options, reader, Sheet } from "./ui.tsx";

const read = (form: HTMLFormElement) => { const f = reader(form); return { title: f.text("title"), pillar: f.text("pillar"), platform: f.text("platform") as Platform }; };
const Fields = ({ idea }: { idea?: Idea }) => <>
  <Field label="Idée" full><input name="title" required maxLength={300} placeholder="Un sujet, une phrase, un titre" defaultValue={idea?.title} /></Field>
  <Field label="Pilier"><select name="pillar" defaultValue={idea?.pillar}><Options of={PILLARS} /></select></Field><Field label="Plateforme"><select name="platform" defaultValue={idea?.platform}><Options of={PLATFORMS} /></select></Field>
</>;
export function Ideas() {
  const { ws, commit, open } = useStore(), [pillar, setPillar] = useState<string>("Tous"), list = ws.ideas.filter((i) => pillar === "Tous" || i.pillar === pillar);
  function keep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const idea = { ...read(event.currentTarget), id: crypto.randomUUID() };
    if (!idea.title) return;
    commit((w) => ({ ...w, ideas: [idea, ...w.ideas] }), "Idée gardée");
    setPillar("Tous"); event.currentTarget.reset();
  }
  return (
    <><Tabs /><section className="stack"><h2>Idées</h2><form className="form" onSubmit={keep}><Fields /><button className="button full">Garder l’idée</button></form>
      <Chips options={["Tous", ...PILLARS]} value={pillar} onPick={setPillar} />
      <ul className="list" style={{ marginTop: 0 }}>{list.map((i) => <li key={i.id} className="item wraps"><span><b>{i.title}</b><span className="muted"><Dot of={i.platform} />{i.platform} · {i.pillar}</span></span><span className="row"><button className="button" onClick={() => open(<PostForm preset={{ title: i.title, platform: i.platform, pillar: i.pillar }} ideaId={i.id} />)}>Planifier</button><button className="button ghost" onClick={() => open(<IdeaForm idea={i} />)}>Modifier</button></span></li>)}
        {!list.length && <li className="muted">Aucune idée ici pour l’instant.</li>}</ul>
    </section></>
  );
}
function IdeaForm({ idea }: { idea: Idea }) {
  const { commit, close } = useStore();
  return <Sheet title="Modifier l’idée"><form className="stack" onSubmit={(e) => { e.preventDefault(); const v = read(e.currentTarget); if (v.title) { commit(patch("ideas", idea.id, v), "Idée enregistrée"); close(); } }}><div className="form"><Fields idea={idea} /></div>
    <div className="row"><button className="button">Enregistrer</button><button type="button" className="button ghost danger" onClick={() => { close(); commit(drop("ideas", idea.id), "Idée supprimée"); }}>Supprimer</button></div></form></Sheet>;
}
