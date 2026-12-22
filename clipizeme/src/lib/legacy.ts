import { FORMATS, PLATFORMS, type Platform, type Workspace } from "./types.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Imported { workspace: Workspace; photos: Record<string, string> }
/** Lit un export de ClipizeMe : celui de cette version, ou celui de la première version locale (SQLite). */
export function readExport(file: any): Imported {
  const photos: Record<string, string> = {}, fresh = new Map<string, string>();
  const id = (old: unknown) => { const key = String(old); if (!fresh.has(key)) fresh.set(key, crypto.randomUUID()); return fresh.get(key)!; };
  if (file?.workspace) {
    for (const [post, data] of Object.entries(file.photos ?? {})) photos[post] = String(data);
    // Les vidéos ne sont pas dans l'export (trop lourdes) : les contenus importés n'en ont pas.
    const workspace = file.workspace as Workspace;
    return { workspace: { ...workspace, posts: (workspace.posts ?? []).map((p) => ({ ...p, video: null })) }, photos };
  }
  const s = file?.state;
  if (!Array.isArray(s?.deals) || !Array.isArray(s?.posts)) throw new Error("Ce fichier n’est pas un export de ClipizeMe");
  for (const [post, data] of Object.entries(file.photos ?? {})) photos[id(`p${post}`)] = String(data);
  const stats = Object.entries(s.stats ?? {}) as [Platform, any][];
  return {
    photos,
    workspace: {
      deals: s.deals.map((d: any) => ({ id: id(`d${d.id}`), brand: d.brand, stage: d.stage, cash: d.cash, gift: d.gift, signed: !!d.signed, dueOn: d.due || null, usage: d.use ?? "", label: d.lab ?? "", items: d.items.map((i: any) => ({ kind: i.t, dueOn: i.d, done: !!i.ok })) })),
      rights: (s.rights ?? []).map((r: any) => ({ id: id(`r${r.id}`), title: r.t, brand: r.brand, network: r.net, startsOn: r.start, endsOn: r.end, lastSeenOn: r.last || null, monthly: r.fee, claimed: r.st === "ask" })),
      posts: s.posts.map((p: any) => ({ id: id(`p${p.id}`), title: p.t, platform: p.p, format: p.f || FORMATS[0], pillar: p.pil, status: p.st, day: p.d, time: p.h ?? "", script: p.s ?? "", caption: p.l ?? "", seriesId: p.ser ? id(p.ser) : null, photo: p.img && file.photos?.[p.id] ? 1 : null, video: null })),
      ideas: (s.ideas ?? []).map((i: any) => ({ id: id(`i${i.id}`), title: i.t, pillar: i.pil, platform: i.p })),
      goals: stats.filter(([p, g]) => PLATFORMS.includes(p) && g.goal > 0).map(([p, g]) => ({ id: p, target: g.goal, byOn: g.by })),
      readings: stats.flatMap(([platform, g]) => g.log.map(([day, followers]: [string, number]) => ({ id: `${platform}:${day}`, platform, day, followers }))),
      rates: Object.entries(s.rates ?? {}).map(([name, price], position) => ({ id: id(`t${name}`), name, price: Number(price), position })),
      settings: { conditions: s.cond ?? "", message: s.msg ?? "" },
    },
  };
}
