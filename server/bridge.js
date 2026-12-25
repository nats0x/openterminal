// Bridge from the database of a TOS to the connector. Each turn it runs one or two read-only
// queries and hands over the full lists. It never writes to the TOS. The guide is docs/LINUX.md.
// The connector does the same on its own when it is set up from the browser.
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { guess, maxOrders, required } from "../src/model/adapter.js";
import { engines } from "../src/model/sql.js";
import { explain, limit, query, refused, usable } from "./tos.js";

const env = process.env,
  every = Number(env.TOS_EVERY || 60);
if (!(every >= 1 && every <= 86400))
  throw Error("TOS_EVERY tiene que ser un número de segundos, entre 1 y 86400.");
if (!engines[env.TOS_DB]) throw Error("TOS_DB tiene que ser postgres, oracle, sqlserver o mysql.");
if (!env.QUAY_TOKEN) throw Error("Falta QUAY_TOKEN, el mismo que usa el conector.");
const at = {
  engine: env.TOS_DB,
  host: env.TOS_HOST,
  port: env.TOS_PORT,
  database: env.TOS_NAME,
  user: env.TOS_USER,
  password: env.TOS_PASSWORD,
  trust: env.TOS_TRUST === "1",
  // Only PostgreSQL has ever read this variable.
  tls: env.TOS_DB === "postgres" ? env.TOS_TLS === "1" : undefined,
};

// Hands rows over to the connector of this computer. If it refuses them, its reason is thrown.
async function send(rows, path) {
  const res = await fetch(`http://127.0.0.1:${env.PORT || 8788}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.QUAY_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(limit),
  });
  if (!res.ok) throw Error(`El conector responde ${res.status}. ${(await res.json()).error}`);
}
// The rows that are good as orders, with the columns of the query: the connector finds out again
// what each one is. It throws if a required one is missing.
function orders(rows) {
  const map = guess(Object.keys(rows[0] ?? {}));
  if (rows.length && required.some((f) => !map[f]))
    throw Error("La consulta de órdenes tiene que dar id, container, origin y destination.");
  return usable(rows, map).rows;
}
// One query, from its file to the connector. The file is read each time, so a change in it needs no
// restart. `own` tells the orders from the calls.
async function read(file, own) {
  const start = performance.now(),
    found = await query(at, readFileSync(file, "utf8"), maxOrders + 1).catch((e) => {
      throw explain(e, at);
    });
  if (found.length > maxOrders) throw Error(`La consulta ${file} da más de ${maxOrders} filas.`);
  const rows = own ? orders(found) : found;
  // Nothing at all is more likely a fault than an empty terminal: the last list stays.
  if (rows.length) await send(rows, own ? "/api/jobs?full" : "/api/jobs");
  console.log(
    `${own ? "Órdenes" : "Escalas"}: ${rows.length}, sin datos suficientes: ${found.length - rows.length}, ${Math.round(performance.now() - start)} ms`,
  );
}
// One of the two queries may fail without stopping the other, unless the database does not accept
// the login: another try would bring the lock of the account closer. Returns the last fault, or null.
async function turn() {
  let failed = null;
  for (const [file, own] of [
    [env.TOS_ORDERS, true],
    [env.TOS_CALLS, false],
  ])
    if (file)
      try {
        await read(file, own);
      } catch (e) {
        console.error(`No se ha podido leer el TOS. ${e.message}`);
        failed = e;
        if (refused(e)) break;
      }
  return failed;
}

if (process.argv.includes("--once")) process.exitCode = (await turn()) ? 1 : 0;
else {
  let tries = 0; // logins in a row that the database has not accepted
  for (;;) {
    const failed = await turn();
    tries = failed && refused(failed) ? tries + 1 : 0;
    // The wait doubles with each of them, up to 6 hours.
    await wait(1000 * Math.max(every, Math.min(6 * 3600, every * 2 ** tries)));
  }
}
