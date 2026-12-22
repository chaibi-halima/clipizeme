"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [["calendrier", "Calendrier"], ["production", "Production"], ["idees", "Idées"], ["feed", "Feed Instagram"], ["abonnes", "Abonnés"]] as const;
export function Tabs() {
  const path = usePathname();
  return <div className="chips tabs" role="navigation" aria-label="Contenus">{TABS.map(([slug, name]) => <Link key={slug} href={`/contenus/${slug}`} aria-current={path.endsWith(slug) ? "page" : undefined}>{name}</Link>)}</div>;
}
