import type { PoolClient, QueryResultRow } from "pg";
import { COLLECTIONS, type Changes, type Collections, type Deliverable, type Workspace } from "../types.ts";
import { pool, transaction } from "./db.ts";

const cents = (v: number) => Math.round(v * 100);
/** Correspondance entre chaque objet de l'interface et sa table : [colonne, valeur]. Aucun nom ne vient du client. */
const COLUMNS: { [K in keyof Collections]: (x: Collections[K][number]) => [string, unknown][] } = {
  deals: (d) => [["brand", d.brand], ["stage", d.stage], ["cash_cents", cents(d.cash)], ["gift_cents", cents(d.gift)], ["signed", d.signed], ["due_on", d.dueOn], ["usage_terms", d.usage], ["label", d.label]],
  rights: (r) => [["title", r.title], ["brand", r.brand], ["network", r.network], ["starts_on", r.startsOn], ["ends_on", r.endsOn], ["last_seen_on", r.lastSeenOn], ["monthly_cents", cents(r.monthly)], ["claimed", r.claimed]],
  posts: (p) => [["title", p.title], ["platform", p.platform], ["format", p.format], ["pillar", p.pillar], ["status", p.status], ["post_on", p.day], ["post_time", p.time], ["script", p.script], ["caption", p.caption], ["series_id", p.seriesId], ["photo", p.photo]],
  ideas: (i) => [["title", i.title], ["pillar", i.pillar], ["platform", i.platform]],
  goals: (g) => [["target", g.target], ["by_on", g.byOn]],
  readings: (r) => [["platform", r.platform], ["read_on", r.day], ["followers", r.followers]],
  rates: (r) => [["name", r.name], ["price_cents", cents(r.price)], ["position", r.position]],
};

export async function loadWorkspace(userId: string): Promise<Workspace> {
  const rows = async <T extends QueryResultRow>(sql: string) => (await pool.query<T>(sql, [userId])).rows;
  const [deals, items, rights, posts, ideas, goals, readings, rates, settings] = await Promise.all([
    rows<Workspace["deals"][number]>(`SELECT id, brand, stage, cash_cents/100.0::float8 AS cash, gift_cents/100.0::float8 AS gift, signed, due_on AS "dueOn", usage_terms AS usage, label FROM deals WHERE user_id=$1 ORDER BY created_at, id`),
    rows<Deliverable & { dealId: string }>(`SELECT deal_id AS "dealId", kind, due_on AS "dueOn", done FROM deliverables WHERE user_id=$1 ORDER BY position`),
    rows<Workspace["rights"][number]>(`SELECT id, title, brand, network, starts_on AS "startsOn", ends_on AS "endsOn", last_seen_on AS "lastSeenOn", monthly_cents/100.0::float8 AS monthly, claimed FROM rights WHERE user_id=$1 ORDER BY created_at, id`),
    rows<Workspace["posts"][number]>(`SELECT p.id, title, platform, format, pillar, status, post_on AS day, post_time AS time, script, caption, series_id AS "seriesId", photo,
      CASE WHEN v.post_id IS NULL THEN NULL ELSE json_build_object('name', v.name, 'type', v.type, 'size', v.size, 'version', v.version) END AS video
      FROM posts p LEFT JOIN videos v ON v.user_id=p.user_id AND v.post_id=p.id WHERE p.user_id=$1 ORDER BY post_on, p.created_at, p.id`),
    rows<Workspace["ideas"][number]>(`SELECT id, title, pillar, platform FROM ideas WHERE user_id=$1 ORDER BY created_at DESC, id`),
    rows<Workspace["goals"][number]>(`SELECT id, target, by_on AS "byOn" FROM goals WHERE user_id=$1`),
    rows<Workspace["readings"][number]>(`SELECT id, platform, read_on AS day, followers FROM readings WHERE user_id=$1 ORDER BY read_on`),
    rows<Workspace["rates"][number]>(`SELECT id, name, price_cents/100.0::float8 AS price, position FROM rates WHERE user_id=$1 ORDER BY position, name`),
    rows<Workspace["settings"]>(`SELECT conditions, message FROM users WHERE id=$1`),
  ]);
  const byDeal = Map.groupBy(items, (i) => i.dealId);
  return {
    deals: deals.map((d) => ({ ...d, items: (byDeal.get(d.id) ?? []).map(({ kind, dueOn, done }) => ({ kind, dueOn, done })) })),
    rights, posts, ideas, goals, readings, rates, settings: settings[0]!,
  };
}

async function upsertAll<K extends keyof Collections>(db: PoolClient, userId: string, key: K, list: Collections[K]) {
  for (const item of list as Collections[K][number][]) {
    const columns = COLUMNS[key](item), names = columns.map(([name]) => name);
    await db.query(
      `INSERT INTO ${key} (user_id, id, ${names.join(", ")}) VALUES ($1, $2, ${names.map((_, i) => `$${i + 3}`).join(", ")})
       ON CONFLICT (user_id, id) DO UPDATE SET ${names.map((n) => `${n}=excluded.${n}`).join(", ")}`,
      [userId, item.id, ...columns.map(([, value]) => value)]);
  }
}

/** Applique les changements d'un compte en une seule transaction : tout passe, ou rien. */
export function applyChanges(userId: string, changes: Changes): Promise<void> {
  return transaction(async (db) => {
    for (const key of COLLECTIONS) {
      const gone = changes.remove[key], list = changes.upsert[key];
      if (gone?.length) await db.query(`DELETE FROM ${key} WHERE user_id=$1 AND id = ANY($2::${key === "goals" || key === "readings" ? "text" : "uuid"}[])`, [userId, gone]);
      if (list?.length) await upsertAll(db, userId, key, list as never);
    }
    for (const deal of changes.upsert.deals ?? []) {
      await db.query("DELETE FROM deliverables WHERE user_id=$1 AND deal_id=$2", [userId, deal.id]);
      for (const [i, item] of deal.items.entries())
        await db.query("INSERT INTO deliverables (user_id, deal_id, position, kind, due_on, done) VALUES ($1,$2,$3,$4,$5,$6)", [userId, deal.id, i, item.kind, item.dueOn, item.done]);
    }
    if (changes.settings) await db.query("UPDATE users SET conditions=$2, message=$3 WHERE id=$1", [userId, changes.settings.conditions, changes.settings.message]);
  });
}
