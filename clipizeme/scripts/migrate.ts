// Applique une seule fois chaque fichier SQL de db/, dans l'ordre.
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const dir = new URL("../db/", import.meta.url);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("SELECT pg_advisory_lock(4321)");
  await client.query("CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await client.query<{ name: string }>("SELECT name FROM migrations")).rows.map((r) => r.name));
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await client.query("BEGIN");
    try {
      await client.query(readFileSync(new URL(name, dir), "utf8"));
      await client.query("INSERT INTO migrations (name) VALUES ($1)", [name]);
      await client.query("COMMIT");
      console.log("Appliqué :", name);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  console.log("Base à jour.");
} finally {
  await client.end();
}
