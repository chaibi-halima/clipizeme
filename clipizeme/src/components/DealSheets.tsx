"use client";
import { useState, type FormEvent } from "react";
import { daysUntil, format, inDays, shiftMonths, today } from "@/lib/dates.ts";
import { brandTotal, CONTRACT_LIMIT, euros, needsContract, plural, referencePrice } from "@/lib/domain.ts";
import type { Offer } from "@/lib/parse.ts";
import { contractText, reminderText, replyText } from "@/lib/texts.ts";
import { STAGES, type Deal } from "@/lib/types.ts";
import { RightForm } from "./Rights.tsx";
import { add, drop, patch, useStore } from "./store.tsx";
import { CopyText, Field, Sheet, useCopy } from "./ui.tsx";

const positive = (value: string) => Math.min(10_000_000, Math.max(0, Number(value) || 0));
export const emptyOffer = (): Offer => ({ brand: "", cash: 0, gift: 0, kinds: [], day: inDays(21), usage: "" });

/** Nouvelle collab, remplie à la main ou à partir d'un message. */
export function Intake({ title, offer }: { title: string; offer: Offer }) {
  const { ws, commit, open } = useStore(), copy = useCopy();
  const [f, setF] = useState({ ...offer, cash: String(offer.cash || ""), gift: String(offer.gift || "") });
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(ws.rates.map((r) => [r.name, offer.kinds.filter((k) => k === r.name).length])));
  const [edited, setEdited] = useState<string | null>(null);
  const change = (values: Partial<typeof f>) => { setF({ ...f, ...values }); setEdited(null); };
  const draft = {
    brand: f.brand.trim(), cash: positive(f.cash), gift: positive(f.gift), usage: f.usage.trim(),
    items: Object.entries(counts).flatMap(([kind, n]) => Array.from({ length: n }, () => ({ kind, dueOn: f.day || inDays(21), done: false }))),
  };
  const price = referencePrice(ws.rates, draft.items), before = brandTotal(ws.deals, draft.brand), total = before + draft.cash + draft.gift;
  const reply = edited ?? replyText(ws, draft);
  function submit(event: FormEvent) {
    event.preventDefault();
    const deal: Deal = { ...draft, id: crypto.randomUUID(), stage: 1, signed: false, dueOn: null, label: "" };
    commit(add("deals", deal), "Collab enregistrée");
    open(<DealSheet id={deal.id} />);
  }
  return (
    <Sheet title={title}><form className="stack" onSubmit={submit}>
      <p className="note">
        {!draft.cash ? <b>Aucun budget annoncé.</b> : !price ? <><b>Tarifs à compléter.</b> Remplis-les dans Argent pour comparer les offres.</> : price > draft.cash ? <><b>Offre sous tes tarifs.</b> {euros(draft.cash)} proposés, {euros(price)} selon ta grille.</> : <b>Offre conforme à tes tarifs.</b>}<br />
        {total >= CONTRACT_LIMIT ? <><b>Contrat écrit requis.</b> {before ? `Avec les ${euros(before)} déjà comptés pour cette marque, tu` : "Tu"} atteins {euros(total)}.</> : `Encore ${euros(CONTRACT_LIMIT - total)} avant le seuil de contrat.`}
      </p>
      <div className="form">
        <Field label="Marque" full><input name="brand" required maxLength={300} value={f.brand} onChange={(e) => change({ brand: e.target.value })} /></Field>
        <Field label="Rémunération en €"><input name="cash" type="number" min={0} step="0.01" value={f.cash} onChange={(e) => change({ cash: e.target.value })} /></Field>
        <Field label="Valeur du cadeau en €"><input name="gift" type="number" min={0} step="0.01" value={f.gift} onChange={(e) => change({ gift: e.target.value })} /></Field>
        {ws.rates.map((r) => <Field key={r.id} label={r.name}><input type="number" min={0} max={12} value={counts[r.name] ?? 0} onChange={(e) => { setCounts({ ...counts, [r.name]: Math.min(12, Math.max(0, Math.floor(Number(e.target.value)) || 0)) }); setEdited(null); }} /></Field>)}
        <Field label="Publication"><input name="day" type="date" required value={f.day} onChange={(e) => change({ day: e.target.value })} /></Field>
        <Field label="Droits d’utilisation" full><input name="usage" maxLength={300} placeholder="Non précisés" value={f.usage} onChange={(e) => change({ usage: e.target.value })} /></Field>
        <Field label="Réponse proposée" full><textarea name="reply" rows={11} value={reply} onChange={(e) => setEdited(e.target.value)} /></Field>
      </div>
      <div className="row"><button className="button">Enregistrer la collab</button><button type="button" className="button ghost" onClick={() => copy(reply)}>Copier la réponse</button></div>
    </form></Sheet>
  );
}

export function DealSheet({ id }: { id: string }) {
  const { ws, commit, open, close } = useStore(), deal = ws.deals.find((d) => d.id === id);
  if (!deal) return <Sheet title="Collab supprimée"><p>Cette collab n’existe plus.</p></Sheet>;
  const contract = needsContract(ws.deals, deal), late = deal.stage === 5 && deal.dueOn ? -daysUntil(deal.dueOn) : 0;
  const go = (stage: number, more: Partial<Deal> = {}) => commit(patch("deals", id, { stage, ...more }), `${deal.brand} : ${STAGES[stage]!.toLowerCase()}`);
  const editable = deal.stage >= 2 && deal.stage <= 4;
  const toggle = (index: number) => {
    const items = deal.items.map((x, i) => (i === index ? { ...x, done: !x.done } : x));
    commit(patch("deals", id, { items, stage: items.every((x) => x.done) ? 4 : 3 }), "Livrable mis à jour");
  };
  const writeContract = <button className="button" onClick={() => open(<ContractSheet deal={deal} />)}>Préparer le contrat</button>;
  const watch = () => {
    const start = deal.items.map((i) => i.dueOn).sort()[0] ?? today();
    open(<RightForm right={{ title: `${deal.items[0]?.kind ?? "Vidéo"} ${deal.brand}`, brand: deal.brand, network: "Meta", startsOn: start, endsOn: shiftMonths(start, parseInt(deal.usage) || 3), monthly: Math.max(50, Math.round(deal.cash * 0.03) * 10) }} />);
  };
  return (
    <Sheet title={deal.brand}>
      <div className="steps">{STAGES.map((s, i) => <i key={s} className={i <= deal.stage ? "on" : undefined} />)}</div>
      <p><b>{STAGES[deal.stage]}</b> {late > 0 && <span className="danger">Retard de {plural(late, "jour")}</span>}</p>
      {contract && <p className="note"><b>Contrat écrit requis.</b> Tu atteins {euros(brandTotal(ws.deals, deal.brand, id))} avec cette marque cette année, cadeaux compris.</p>}
      <dl>
        <dt>Rémunération</dt><dd>{euros(deal.cash)} HT</dd><dt>Cadeau</dt><dd>{deal.gift ? euros(deal.gift) : "Aucun"}</dd>
        <dt>Droits d’utilisation</dt><dd>{deal.usage || "À préciser"}</dd><dt>Contrat</dt><dd>{deal.signed ? "Signé" : contract ? "Manquant" : "Sous le seuil"}</dd>
        {deal.stage === 5 && deal.dueOn && <><dt>Échéance</dt><dd>{format(deal.dueOn)}</dd></>}
      </dl>
      <div><h3>Livrables</h3>{deal.items.map((item, i) => <label key={i} className="check"><input type="checkbox" checked={item.done} disabled={!editable} onChange={() => toggle(i)} />{item.kind} · {format(item.dueOn)}</label>)}
        {!deal.items.length && <p className="muted">{deal.label || "À préciser avec la marque."}</p>}
        {deal.items.length > 0 && deal.stage < 2 && <p className="muted">Tu pourras cocher les livrables une fois la collab signée.</p>}</div>
      <div className="row">
        {deal.stage === 0 && <><button className="button" onClick={() => open(<Sheet title={`Réponse à ${deal.brand}`}><CopyText label="Message" text={replyText(ws, deal)} /></Sheet>)}>Préparer la réponse</button><button className="button ghost" onClick={() => go(1)}>Passer en négociation</button></>}
        {deal.stage === 1 && (contract ? writeContract : <button className="button" onClick={() => go(2)}>Marquer comme signée</button>)}
        {deal.stage === 2 && <button className="button" onClick={() => go(3)}>Démarrer la production</button>}
        {deal.stage === 3 && (deal.items.length ? <span className="muted">Coche les livrables. Quand tout est livré, la collab passe à facturer.</span> : <button className="button" onClick={() => go(4)}>Tout est livré</button>)}
        {deal.stage === 4 && <button className="button" onClick={() => go(5, { dueOn: inDays(30) })}>Marquer comme facturée</button>}
        {deal.stage === 5 && <><button className="button" onClick={() => go(6)}>Marquer comme payée</button><button className="button ghost" onClick={() => open(<Sheet title={`Relance ${deal.brand}`}><CopyText label="Message" text={reminderText(deal)} /></Sheet>)}>Préparer une relance</button></>}
        {deal.stage === 6 && <span className="muted">Collab terminée.</span>}
      </div>
      {contract && deal.stage > 1 && <div>{writeContract}</div>}
      <div className="row">
        {deal.stage > 2 && !deal.label && deal.cash > 0 && <button className="button ghost" onClick={watch}>Surveiller les droits de cette vidéo</button>}
        <button className="button ghost danger" onClick={() => { close(); commit(drop("deals", id), "Collab supprimée"); }}>Supprimer</button>
      </div>
    </Sheet>
  );
}

function ContractSheet({ deal }: { deal: Deal }) {
  const { commit, open } = useStore();
  const checks: [string, boolean][] = [["Identité, coordonnées et pays de résidence fiscale", false], ["Nature des missions confiées", deal.items.length > 0 || !!deal.label], ["Rémunération et avantages en nature", deal.cash + deal.gift > 0], ["Droits, obligations et propriété intellectuelle", !!deal.usage], ["Droit français applicable", true]];
  return (
    <Sheet title={`Contrat ${deal.brand}`}>
      <p className="muted">Trame de travail, à ne pas signer telle quelle. Fais-la valider par un avocat.</p>
      <ul className="list">{checks.map(([name, ok]) => <li key={name} className="row between nowrap"><span>{name}</span><b className={ok ? undefined : "danger"}>{ok ? "Rempli" : "À compléter"}</b></li>)}</ul>
      <CopyText label="Projet" text={contractText(deal)}><button className="button ghost" onClick={() => { commit(patch("deals", deal.id, { signed: true, stage: Math.max(2, deal.stage) }), `Contrat signé avec ${deal.brand}`); open(<DealSheet id={deal.id} />); }}>Marquer comme signé</button></CopyText>
    </Sheet>
  );
}
