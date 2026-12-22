"use client";
import type { FormEvent } from "react";
import { CONTRACT_LIMIT, euros } from "@/lib/domain.ts";
import { add, drop, patch, useStore } from "./store.tsx";
import { Field, reader } from "./ui.tsx";

export function Money() {
  const { ws, commit, notify } = useStore();
  const brands = [...Map.groupBy(ws.deals.filter((d) => d.stage > 0), (d) => d.brand.trim().toLowerCase()).values()]
    .map((l) => ({ name: l[0]!.brand, cash: l.reduce((n, d) => n + d.cash, 0), gift: l.reduce((n, d) => n + d.gift, 0), missing: l.some((d) => !d.signed), signed: l.some((d) => d.signed) }))
    .sort((a, b) => b.cash + b.gift - a.cash - a.gift);
  function gift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = reader(event.currentTarget), brand = f.text("brand"), value = f.number("value");
    if (!brand || !value) return;
    commit(add("deals", { id: crypto.randomUUID(), brand, stage: 6, cash: 0, gift: value, signed: false, dueOn: null, usage: "", label: "Cadeau reçu", items: [] }), "Cadeau ajouté");
    event.currentTarget.reset();
  }
  function rate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = reader(event.currentTarget), name = f.text("name");
    if (!name) return;
    if (ws.rates.some((r) => r.name.toLowerCase() === name.toLowerCase())) return notify("Ce tarif existe déjà");
    commit(add("rates", { id: crypto.randomUUID(), name, price: f.number("price"), position: Math.max(-1, ...ws.rates.map((r) => r.position)) + 1 }), "Tarif ajouté");
    event.currentTarget.reset();
  }
  return (
    <div className="columns">
      <section><h2>Seuil de contrat par marque</h2><p className="muted" style={{ marginTop: 8 }}>À partir de 1 000 € HT sur l’année, argent et cadeaux réunis, un contrat écrit est obligatoire. Le trait marque ce seuil.</p>
        {brands.map((b) => { const total = b.cash + b.gift, scale = 100 / Math.max(2 * CONTRACT_LIMIT, total); return (
          <div key={b.name} className="limit"><div className="row between"><b>{b.name}</b><span>{euros(total)}</span></div><div><i style={{ width: `${b.cash * scale}%` }} /><i style={{ width: `${b.gift * scale}%` }} /><u style={{ left: `${CONTRACT_LIMIT * scale}%` }} /></div>
            <span className={total >= CONTRACT_LIMIT && !b.signed ? "muted danger" : "muted"}>{b.gift ? `dont ${euros(b.gift)} de cadeaux · ` : ""}{total < CONTRACT_LIMIT ? `encore ${euros(CONTRACT_LIMIT - total)} avant le seuil` : !b.signed ? "contrat manquant" : b.missing ? "contrat signé pour une partie des collabs" : "contrat signé"}</span></div>); })}
        {!brands.length && <p className="muted" style={{ marginTop: 14 }}>Tes marques apparaîtront ici dès ta première collab.</p>}
      </section>
      <div>
        <section className="stack"><h2>Ajouter un cadeau reçu</h2><form className="form" onSubmit={gift}><Field label="Marque"><input name="brand" required maxLength={300} /></Field><Field label="Valeur en €"><input name="value" type="number" min={1} step="0.01" required /></Field><button className="button full">Ajouter</button></form></section>
        <section className="stack"><h2>Mes tarifs</h2><p className="muted">Ils servent à vérifier chaque offre reçue.</p>
          <div className="form">{ws.rates.map((r) => <Field key={r.id} label={r.name}><span className="row nowrap" style={{ gap: 4 }}><input type="number" min={0} step="0.01" key={r.price} defaultValue={r.price} onBlur={(e) => { const price = Math.max(0, Number(e.target.value) || 0); if (price !== r.price) commit(patch("rates", r.id, { price }), "Tarif enregistré"); }} />
            {r.position > 4 && <button className="round" aria-label={`Supprimer ${r.name}`} onClick={() => commit(drop("rates", r.id), "Tarif supprimé")}>×</button>}</span></Field>)}</div>
          <form className="form" onSubmit={rate}><Field label="Autre prestation"><input name="name" required maxLength={100} placeholder="Pack 3 vidéos" /></Field><Field label="Tarif en €"><input name="price" type="number" min={0} step="0.01" required /></Field><button className="button ghost full">Ajouter une ligne</button></form></section>
        <section className="stack"><h2>Mes conditions</h2><Field label="Reprises dans chaque réponse"><textarea rows={5} maxLength={20000} value={ws.settings.conditions} onChange={(e) => { const conditions = e.target.value; commit((w) => ({ ...w, settings: { ...w.settings, conditions } })); }} /></Field></section>
      </div>
    </div>
  );
}
