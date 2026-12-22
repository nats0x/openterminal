// History of the orders, in PostgreSQL. The connection comes from the usual variables of
// PostgreSQL: PGHOST, PGDATABASE, PGUSER and PGPASSWORD. Without PGDATABASE nothing is kept.
import pg from "pg";

const schema = `CREATE TABLE IF NOT EXISTS change (
  n bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  t double precision NOT NULL, id text NOT NULL, job text NOT NULL);
CREATE INDEX IF NOT EXISTS change_t ON change (t);
CREATE INDEX IF NOT EXISTS change_id ON change (id, n)`;
// With a single connection, what is read always includes what was written before.
const pool = process.env.PGDATABASE
  ? new pg.Pool({ max: 1, connectionTimeoutMillis: 5000, query_timeout: 30000 })
  : null;
// A cut of the connection does not stop the connector: the next query opens another.
pool?.on("error", () => {});
let ready;
async function run(sql, values) {
  ready ??= pool.query(schema).catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return (await pool.query(sql, values)).rows;
}
export const kept = Boolean(pool);
// Only what has changed since the last time. The live list does not wait for it.
export function note(jobs) {
  if (!pool || !jobs.length) return;
  run(
    `INSERT INTO change (t, id, job)
     SELECT $1, r.id, r.job FROM unnest($2::text[], $3::text[]) WITH ORDINALITY r (id, job, n)
     WHERE r.job IS DISTINCT FROM
       (SELECT c.job FROM change c WHERE c.id = r.id ORDER BY c.n DESC LIMIT 1)
     ORDER BY r.n`,
    [Date.now() / 1000, jobs.map((j) => j.id), jobs.map((j) => JSON.stringify(j))],
  ).catch((e) => console.error(`Histórico · No se ha guardado un cambio. ${e.message}`));
}
// The most recent ones, if there are too many.
export async function between(from, to) {
  if (!pool) return [];
  const rows = await run(
    "SELECT t, job FROM change WHERE t >= $1 AND t < $2 ORDER BY n DESC LIMIT 20000",
    [from, to],
  );
  return rows.reverse();
}
