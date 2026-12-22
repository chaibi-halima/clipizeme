"use client";
import Link from "next/link";
import { parseMessage } from "@/lib/parse.ts";
import { Intake } from "./DealSheets.tsx";
import { useStore } from "./store.tsx";
import { TaskList, useTasks } from "./Tasks.tsx";

const SHOWN = 5;

export function Home() {
  const { ws, commit, open } = useStore(), tasks = useTasks();
  return (
    <div className="columns">
      <section>
        <h2>À traiter{tasks.length > 0 && <span className="muted"> · {tasks.length}</span>}</h2>
        <TaskList tasks={tasks.slice(0, SHOWN)} empty="Tout est à jour." />
        {tasks.length > SHOWN && <Link className="button ghost more" href="/a-traiter">Voir les {tasks.length} tâches</Link>}
      </section>
      <section className="inbox"><h2>Une marque t’a écrit ?</h2><p>Colle son message. ClipizeMe en tire la collab et prépare ta réponse.</p>
        <textarea maxLength={20000} aria-label="Message de la marque" value={ws.settings.message} onChange={(e) => { const message = e.target.value; commit((w) => ({ ...w, settings: { ...w.settings, message } })); }} />
        <button className="button" onClick={() => open(<Intake title="Ce que dit le message" offer={parseMessage(ws.settings.message)} />)}>Lire le message</button>
      </section>
    </div>
  );
}
