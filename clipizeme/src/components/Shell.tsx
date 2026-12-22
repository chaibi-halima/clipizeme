"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Logo from "./Logo.tsx";
import { amountToAsk, cashIn, claimable, euros, plural } from "@/lib/domain.ts";
import { useStore } from "./store.tsx";
import { useTasks } from "./Tasks.tsx";
import { firstName, Toast } from "./ui.tsx";

const LINKS = [
  ["/", "Accueil", "M4 11l8-7 8 7v9h-5v-6H9v6H4z"], ["/droits", "Droits", "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4"],
  ["/contenus/calendrier", "Contenus", "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"], ["/collabs", "Collabs", "M4 8h16v11H4zM9 8V5h6v3M4 13h16"],
  ["/a-traiter", "À traiter", "M10 6h10M10 12h10M10 18h10M4 6l1.500 1.500L8 5M4 12l1.500 1.500L8 11M4 18l1.500 1.500L8 17"],
  ["/argent", "Argent", "M18 7a7 7 0 100 10M4 10.5h9M4 13.5h9"],
] as const;

function MoneyHero() {
  const { ws: { deals }, name } = useStore();
  const parts = [["Encaissé", cashIn(deals, 6), "#ffc9da"], ["À facturer ou facturé", cashIn(deals, 4, 5), "#ffb87a"], ["Signé", cashIn(deals, 2, 3), "#ff6f9f"], ["En discussion", cashIn(deals, 0, 1), "#6b7aa6"]] as const;
  return (
    <>
      <h1>{firstName(name)}, il te reste à encaisser</h1><div className="figure">{euros(cashIn(deals, 2, 3, 4, 5))}</div>
      <div className="flow">{parts.map(([name, value, background]) => <i key={name} style={{ flex: `${value} 0 0`, background }} />)}</div>
      <div className="legend">{parts.map(([name, value, background]) => <span key={name}><i style={{ background }} />{name}<b>{euros(value)}</b></span>)}</div>
    </>
  );
}
function RightsHero() {
  const { ws: { rights }, name } = useStore(), open = claimable(rights), asked = rights.filter((r) => r.claimed);
  const sum = (list: typeof rights) => euros(list.reduce((n, r) => n + amountToAsk(r), 0));
  return <><h1>{open.length ? `${firstName(name)}, tu peux réclamer` : `Rien à réclamer aujourd’hui, ${firstName(name)}`}</h1><div className="figure">{sum(open)}</div><p>{plural(open.length, "vidéo")} en pub après la fin des droits{asked.length ? `, et ${sum(asked)} déjà réclamés` : ""}.</p></>;
}
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(), { sync, sheet, name } = useStore(), saved = sync === "Enregistré", urgent = useTasks().filter((t) => t.urgent).length;
  return (
    <>
      <header className="top"><div className="wrap">
        <div className="row between nowrap"><Logo /><Link className="me" href="/compte" aria-label={`Mon compte, ${firstName(name)}`}><span className="avatar" aria-hidden="true">{firstName(name).charAt(0) || "?"}</span>{firstName(name)}</Link></div>
        {path === "/" ? <MoneyHero /> : path === "/droits" ? <RightsHero /> : null}
        <p className="muted" role="status" style={saved ? undefined : { marginTop: 12 }}>{saved ? "" : sync}</p>
      </div></header>
      <main className="wrap">{children}</main>
      <nav className="nav" aria-label="Navigation"><div>{LINKS.map(([href, name, d]) => (
        <Link key={href} href={href} aria-current={path === href || (href.startsWith("/contenus") && path.startsWith("/contenus")) ? "page" : undefined}><svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>{href === "/a-traiter" && urgent > 0 && <b className="badge" aria-label={`${urgent} urgentes`}>{urgent}</b>}{name}</Link>
      ))}</div></nav>
      {sheet ?? <Toast />}
    </>
  );
}
