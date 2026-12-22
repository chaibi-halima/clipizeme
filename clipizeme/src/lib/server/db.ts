import pg from "pg";

pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v); // garde AAAA-MM-JJ, sans fuseau horaire
const store = globalThis as typeof globalThis & { ClipizeMePool?: pg.Pool };
export const pool = (store.ClipizeMePool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 }));
if (!pool.listenerCount("error")) pool.on("error", (e) => console.error("PostgreSQL :", e.message));

export async function transaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
