// Bridge from the database of a TOS to the connector. Each turn it runs one or two read-only
// queries and hands over the full lists. It never writes to the TOS. The guide is docs/LINUX.md.
// The connector does the same on its own when it is set up from the browser.
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { guess, required } from "../src/model/adapter.js";
import { engines } from "../src/model/sql.js";
import { limit, query, usable } from "./tos.js";

const env = process.env,
  every = Number(env.TOS_EVERY || 60) * 1000;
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

async function send(rows, path) {
  const res = await fetch(`http://127.0.0.1:${env.PORT || 8788}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.QUAY_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(limit),
  });
  if (!res.ok) throw Error(`El conector responde ${res.status}. ${(await res.json()).error}`);
}
function orders(rows) {
  const map = guess(Object.keys(rows[0] ?? {}));
  if (rows.length && required.some((f) => !map[f]))
    throw Error("La consulta de órdenes tiene que dar id, container, origin y destination.");
  return usable(rows, map).rows;
}
async function turn() {
  for (const [file, own] of [
    [env.TOS_ORDERS, true],
    [env.TOS_CALLS, false],
  ]) {
    if (!file) continue;
    const start = performance.now(),
      found = await query(at, readFileSync(file, "utf8")),
      rows = own ? orders(found) : found;
    // Nothing at all is more likely a fault than an empty terminal: the last list stays.
    if (rows.length) await send(rows, own ? "/api/jobs?full" : "/api/jobs");
    console.log(
      `${own ? "Órdenes" : "Escalas"}: ${rows.length}, sin datos suficientes: ${found.length - rows.length}, ${Math.round(performance.now() - start)} ms`,
    );
  }
}

if (process.argv.includes("--once")) await turn();
else
  for (;;) {
    await turn().catch((e) => console.error(`No se ha podido leer el TOS. ${e.message}`));
    await wait(every);
  }
