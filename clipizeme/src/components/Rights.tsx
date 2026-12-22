"use client";
import type { FormEvent } from "react";
import { between, daysUntil, format, inDays, shift, today } from "@/lib/dates.ts";
import { amountToAsk, euros, overrun, overrunMonths, plural, rightStatus } from "@/lib/domain.ts";
import { claimText } from "@/lib/texts.ts";
import { NETWORKS, type Deal, type Network, type Right } from "@/lib/types.ts";
import { add, drop, patch, useStore } from "./store.tsx";
import { CopyText, Field, Options, reader, Sheet, Tag } from "./ui.tsx";

function Timeline({ right: r }: { right: Right }) {
  const last = [r.endsOn, today(), r.lastSeenOn ?? ""].sort().at(-1)!, all = between(r.startsOn, last) || 1, allowed = (between(r.startsOn, r.endsOn) / all) * 100;
  return <div className="timeline"><i style={{ width: `${allowed}%` }} />{overrun(r) > 0 && <i className="over" style={{ width: `${(overrun(r) / all) * 100}%` }} />}</div>;
}
export function Rights() {
  const { ws, open } = useStore(), open_ = (r: Right) => (!r.claimed && overrun(r) > 0 ? 0 : 1);
  const list = [...ws.rights].sort((a, b) => open_(a) - open_(b) || a.endsOn.localeCompare(b.endsOn));
  return (
    <section>
      <div className="row between"><h2>Vidéos surveillées</h2><button className="button" onClick={() => open(<RightForm right={{ title: "", brand: "", network: "Meta", startsOn: inDays(-90), endsOn: today(), monthly: 0 }} />)}>Ajouter une vidéo</button></div>
      <p className="muted" style={{ marginTop: 8 }}>Vert : période autorisée. Rouge : pub vue après la fin des droits. Ouvre une vidéo pour vérifier les pubs de la marque.</p>
      <ul className="list">
        {list.map((r) => { const s = rightStatus(r); return (
          <li key={r.id}><button className="item block" onClick={() => open(<RightSheet id={r.id} />)}>
            <span className="row between"><b>{r.title}</b><Tag alert={s.alert}>{s.text}</Tag></span><span className="muted">{r.brand} · {r.network} · jusqu’au {format(r.endsOn)}</span><Timeline right={r} />
            {overrun(r) > 0 && <span className="row between"><span className="danger">{plural(overrun(r), "jour")} de dépassement</span><b>{euros(amountToAsk(r))}</b></span>}
          </button></li>); })}
        {!list.length && <li className="muted">Aucune vidéo surveillée. Ajoute la première.</li>}
      </ul>
    </section>
  );
}
const libraryUrl = (network: Network, brand: string) => network === "Meta" ? `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=FR&q=${encodeURIComponent(brand)}` : "https://library.tiktok.com/";

export function RightSheet({ id }: { id: string }) {
  const { ws, commit, open, close } = useStore(), r = ws.rights.find((x) => x.id === id);
  if (!r) return <Sheet title="Vidéo retirée"><p>Cette vidéo n’est plus surveillée.</p></Sheet>;
  const days = overrun(r), left = daysUntil(r.endsOn), status = rightStatus(r);
  function accept() {
    if (!r) return;
    const months = overrunMonths(r);
    const deal: Deal = { id: crypto.randomUUID(), brand: r.brand, stage: 4, cash: amountToAsk(r), gift: 0, signed: false, dueOn: null, usage: `${months} mois`, label: "Prolongation de droits", items: [] };
    commit((w) => patch("rights", id, { endsOn: shift(r.endsOn, 30 * months), claimed: false })(add("deals", deal)(w)), "Prolongation à facturer dans Collabs");
    close();
  }
  return (
    <Sheet title={r.title}>
      <p><Tag alert={status.alert}>{status.text}</Tag> <span className="muted">{r.brand}</span></p><Timeline right={r} />
      <dl><dt>Droits</dt><dd>du {format(r.startsOn)} au {format(r.endsOn)}</dd><dt>Réseau</dt><dd>{r.network}</dd><dt>Dernière pub vue</dt><dd>{r.lastSeenOn ? format(r.lastSeenOn) : "Aucune"}</dd><dt>Prolongation</dt><dd>{euros(r.monthly)} par mois</dd>
        {days > 0 && <><dt>Dépassement</dt><dd className="danger">{plural(days, "jour")}, soit {overrunMonths(r)} mois</dd><dt>À demander</dt><dd>{euros(amountToAsk(r))} HT</dd></>}</dl>
      {days > 0 ? <>
        <div><h3>Preuves à joindre</h3><p className="muted">Joins une capture datée et le lien de la pub dans la bibliothèque publicitaire.</p></div>
        <CopyText key={days} label="Message" text={claimText(r)} action="Copier le message">{r.claimed ? <button className="button ghost" onClick={accept}>La marque accepte</button> : <button className="button ghost" onClick={() => { commit(patch("rights", id, { claimed: true }), "Réclamation notée"); close(); }}>Marquer comme réclamé</button>}</CopyText>
        <p className="muted">Vérifie d’abord ton contrat : il peut prévoir une durée ou un renouvellement différents.</p>
      </> : left >= 0 && left <= 14 && <p className="note"><b>Fin {left ? `dans ${plural(left, "jour")}` : "aujourd’hui"}.</b> C’est le bon moment pour proposer une prolongation à {euros(r.monthly)} par mois.</p>}
      <div><h3>Vérifier aujourd’hui</h3><p className="muted" style={{ margin: "6px 0 10px" }}>Cherche {r.brand} dans la bibliothèque publicitaire. Si ta vidéo y tourne encore, note-la.</p>
        <div className="row"><a className="button ghost" target="_blank" rel="noopener" href={libraryUrl(r.network, r.brand)}>Ouvrir la bibliothèque {r.network}</a><button className="button ghost" onClick={() => commit(patch("rights", id, { lastSeenOn: today() }), "Pub notée comme vue aujourd’hui")}>Pub vue aujourd’hui</button></div></div>
      <div className="row"><button className="button ghost" onClick={() => open(<RightForm right={r} />)}>Modifier</button><button className="button ghost danger" onClick={() => { close(); commit(drop("rights", id), "Vidéo retirée"); }}>Ne plus surveiller</button></div>
    </Sheet>
  );
}
type RightDraft = Pick<Right, "title" | "brand" | "network" | "startsOn" | "endsOn" | "monthly"> & { id?: string };
export function RightForm({ right }: { right: RightDraft }) {
  const { commit, close, notify } = useStore();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = reader(event.currentTarget);
    const values = { title: f.text("title"), brand: f.text("brand"), network: f.text("network") as Network, startsOn: f.text("startsOn"), endsOn: f.text("endsOn"), monthly: f.number("monthly") };
    if (!values.title || !values.brand) return;
    if (values.endsOn < values.startsOn) return notify("La fin des droits doit suivre le début");
    if (right.id) commit(patch("rights", right.id, values), "Vidéo enregistrée");
    else commit(add("rights", { ...values, id: crypto.randomUUID(), lastSeenOn: null, claimed: false }), "Vidéo surveillée");
    close();
  }
  return (
    <Sheet title={right.id ? "Modifier la vidéo" : "Surveiller une vidéo"}><form className="stack" onSubmit={submit}><div className="form">
      <Field label="Vidéo" full><input name="title" required maxLength={300} defaultValue={right.title} /></Field><Field label="Marque"><input name="brand" required maxLength={300} defaultValue={right.brand} /></Field>
      <Field label="Réseau surveillé"><select name="network" defaultValue={right.network}><Options of={NETWORKS} /></select></Field>
      <Field label="Début des droits"><input name="startsOn" type="date" required defaultValue={right.startsOn} /></Field><Field label="Fin des droits"><input name="endsOn" type="date" required defaultValue={right.endsOn} /></Field>
      <Field label="Prix d’un mois de prolongation en €" full><input name="monthly" type="number" min={1} step="0.01" required defaultValue={right.monthly || ""} /></Field>
    </div><div><button className="button">{right.id ? "Enregistrer" : "Surveiller"}</button></div></form></Sheet>
  );
}
