"use client";
import { useState } from "react";
import { describe, euros } from "@/lib/domain.ts";
import { STAGES } from "@/lib/types.ts";
import { DealSheet, emptyOffer, Intake } from "./DealSheets.tsx";
import { useStore } from "./store.tsx";
import { Chips, Tag } from "./ui.tsx";

export function Deals() {
  const { ws, open } = useStore(), [stage, setStage] = useState<string>("Toutes");
  const list = ws.deals.filter((d) => stage === "Toutes" || STAGES[d.stage] === stage).sort((a, b) => a.stage - b.stage);
  return (
    <section>
      <div className="row between"><h2>Collabs</h2><button className="button" onClick={() => open(<Intake title="Nouvelle collab" offer={emptyOffer()} />)}>Nouvelle collab</button></div>
      <Chips options={["Toutes", ...STAGES]} value={stage} onPick={setStage} />
      <ul className="list">
        {list.map((d) => <li key={d.id}><button className="item" onClick={() => open(<DealSheet id={d.id} />)}><span><b>{d.brand}</b><span className="muted">{describe(d.items, d.label)}{d.gift ? ` · cadeau ${euros(d.gift)}` : ""}</span></span><span className="end">{euros(d.cash)}<br /><Tag>{STAGES[d.stage]}</Tag></span></button></li>)}
        {!list.length && <li className="muted">Aucune collab à cette étape.</li>}
      </ul>
    </section>
  );
}
