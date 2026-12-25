// History of the orders, in PostgreSQL. The connection comes from the usual variables of
// PostgreSQL: PGHOST, PGDATABASE, PGUSER and PGPASSWORD. Without PGDATABASE nothing is kept.
import { setTimeout as wait } from "node:timers/promises";
import pg from "pg";

const schema = `CREATE TABLE IF NOT EXISTS change (
  n bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  t double precision NOT NULL, id text NOT NULL, job text NOT NULL);
CREATE INDEX IF NOT EXISTS change_t ON change (t);
CREATE INDEX IF NOT EXISTS change_id ON change (id, n)`;
// With a single connection, what is read always includes what was written before. The time to
// connect counts also the wait for the query ahead, so it is longer than that of a query.
const pool = process.env.PGDATABASE
  ? new pg.Pool({ max: 1, connectionTimeoutMillis: 35000, query_timeout: 30000 })
  : null;
// A cut of the connection does not stop the connector: the next query opens another.
pool?.on("error", () => {});
let ready;
// Rows of a query. The first one creates the table and, if that fails, the next one tries again.
async function run(sql, values) {
  ready ??= pool.query(schema).catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return (await pool.query(sql, values)).rows;
}
export const kept = Boolean(pool);
// The changes wait here for a database that is slow or stopped. The live list does not.
const most = 100000;
let queue = [],
  saving = null;
// Queues orders that are new or have changed, with the hour in seconds, and returns without waiting
// for the database. With more than `most` in the queue, the oldest are lost.
export function note(jobs) {
  if (!pool || !jobs.length) return;
  const t = Date.now() / 1000;
  for (const j of jobs) queue.push([t, j.id, JSON.stringify(j)]);
  if (queue.length > most) queue = queue.slice(-most);
  saving ??= save();
}
// Writes the queue in batches until it is empty, and never throws. If the database fails it tries
// again 5 seconds later. `saving` keeps the only one that runs at a time.
async function save() {
  let told = "";
  while (queue.length) {
    const rows = queue.splice(0, 5000);
    try {
      // After a restart everything looks new: what is the same as the last time is left out.
      await run(
        `INSERT INTO change (t, id, job)
         SELECT t, id, job FROM (SELECT r.*, COALESCE(
             lag(r.job) OVER (PARTITION BY r.id ORDER BY r.n),
             (SELECT c.job FROM change c WHERE c.id = r.id ORDER BY c.n DESC LIMIT 1)) AS before
           FROM unnest($1::float8[], $2::text[], $3::text[]) WITH ORDINALITY r (t, id, job, n)) s
         WHERE job IS DISTINCT FROM before ORDER BY n`,
        [0, 1, 2].map((k) => rows.map((r) => r[k])),
      );
      if (told) console.log("Histórico: vuelve a guardarse.");
      told = "";
    } catch (e) {
      if (told !== e.message) console.error(`Histórico: no se guardan los cambios. ${e.message}`);
      told = e.message;
      // Data that the database refuses would stop the others for ever.
      if (!/^2[23]/.test(e.code)) queue = [...rows, ...queue];
      await wait(5000, undefined, { ref: false });
    }
  }
  saving = null;
}
// The most recent ones, if there are too many.
export async function between(from, to) {
  if (!pool) return [];
  // What has just come in is read as well, unless the database does not answer.
  await Promise.race([saving, wait(3000, undefined, { ref: false })]);
  const rows = await run(
    "SELECT t, job FROM change WHERE t >= $1 AND t < $2 ORDER BY n DESC LIMIT 20000",
    [from, to],
  );
  return rows.reverse();
}
