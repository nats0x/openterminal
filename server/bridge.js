// Bridge from the database of a TOS to the connector. Each turn it runs one or two read-only
// queries and hands over the full lists. It never writes to the TOS. The guide is docs/LINUX.md.
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { guess, required } from "../src/model/adapter.js";

const env = process.env,
  every = Number(env.TOS_EVERY || 60) * 1000,
  limit = 30000, // ms for a query
  login = { user: env.TOS_USER, password: env.TOS_PASSWORD };
// Each driver is installed apart, and runs one query with a connection of its own.
const drivers = {
  async postgres() {
    const { default: db } = await import("pg");
    return async (sql) => {
      const link = new db.Client({
        ...login,
        host: env.TOS_HOST,
        port: Number(env.TOS_PORT || 5432),
        database: env.TOS_NAME,
        connectionTimeoutMillis: limit,
        statement_timeout: limit,
        ssl: env.TOS_TLS === "1" ? { rejectUnauthorized: env.TOS_TRUST !== "1" } : false,
      });
      await link.connect();
      try {
        await link.query("SET default_transaction_read_only = on");
        return (await link.query(sql)).rows;
      } finally {
        await link.end();
      }
    };
  },
  async oracle() {
    const { default: db } = await import("oracledb");
    return async (sql) => {
      const link = await db.getConnection({
        ...login,
        connectString: `${env.TOS_HOST}:${env.TOS_PORT || 1521}/${env.TOS_NAME}`,
      });
      try {
        link.callTimeout = limit;
        await link.execute("SET TRANSACTION READ ONLY");
        return (await link.execute(sql, [], { outFormat: db.OUT_FORMAT_OBJECT })).rows;
      } finally {
        await link.close();
      }
    };
  },
  async sqlserver() {
    const { default: db } = await import("mssql");
    return async (sql) => {
      const pool = await new db.ConnectionPool({
        ...login,
        server: env.TOS_HOST,
        port: Number(env.TOS_PORT || 1433),
        database: env.TOS_NAME,
        requestTimeout: limit,
        options: {
          readOnlyIntent: true,
          useUTC: false,
          trustServerCertificate: env.TOS_TRUST === "1",
        },
      }).connect();
      try {
        return (await pool.request().query(sql)).recordset;
      } finally {
        await pool.close();
      }
    };
  },
  async mysql() {
    const { default: db } = await import("mysql2/promise");
    return async (sql) => {
      const link = await db.createConnection({
        ...login,
        host: env.TOS_HOST,
        port: Number(env.TOS_PORT || 3306),
        database: env.TOS_NAME,
        connectTimeout: limit,
      });
      try {
        await link.query("SET SESSION TRANSACTION READ ONLY");
        return (await link.query({ sql, timeout: limit }))[0];
      } finally {
        link.destroy();
      }
    };
  },
};
// Hours go without a zone, as they are in the database: local time of the terminal.
const clean = (v) =>
  v instanceof Date ? v.toLocaleString("sv").slice(0, 16) : typeof v === "bigint" ? String(v) : v;
// `:since` in a query is half an hour ago.
function read(file) {
  const since = new Date(Date.now() - 1800000).toLocaleString("sv");
  return readFileSync(file, "utf8")
    .replaceAll(":since", `${env.TOS_DB === "oracle" ? "TIMESTAMP " : ""}'${since}'`)
    .replace(/;\s*$/, "");
}
async function send(rows, path) {
  const res = await fetch(`http://127.0.0.1:${env.PORT || 8788}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.QUAY_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(limit),
  });
  if (!res.ok) throw Error(`El conector responde ${res.status}. ${(await res.json()).error}`);
}
// An order that cannot be drawn does not stop the others.
function usable(rows) {
  const map = guess(Object.keys(rows[0] ?? {}));
  if (rows.length && required.some((f) => !map[f]))
    throw Error("La consulta de órdenes tiene que dar id, container, origin y destination.");
  return rows.filter(
    (r) =>
      required.every((f) => String(r[map[f]] ?? "").trim()) &&
      /^[A-Z]{4}\d{7}$/i.test(String(r[map.container]).replace(/[ -]/g, "")),
  );
}
async function turn(run) {
  for (const [file, orders] of [
    [env.TOS_ORDERS, true],
    [env.TOS_CALLS, false],
  ]) {
    if (!file) continue;
    const start = performance.now(),
      found = (await run(read(file))).map((r) =>
        Object.fromEntries(Object.entries(r).map(([k, v]) => [k, clean(v)])),
      ),
      rows = orders ? usable(found) : found;
    // Nothing at all is more likely a fault than an empty terminal: the last list stays.
    if (rows.length) await send(rows, orders ? "/api/jobs?full" : "/api/jobs");
    console.log(
      `${orders ? "Órdenes" : "Escalas"}: ${rows.length}, sin datos suficientes: ${found.length - rows.length}, ${Math.round(performance.now() - start)} ms`,
    );
  }
}

if (!drivers[env.TOS_DB]) throw Error("TOS_DB tiene que ser postgres, oracle, sqlserver o mysql.");
if (!env.QUAY_TOKEN) throw Error("Falta QUAY_TOKEN, el mismo que usa el conector.");
const run = await drivers[env.TOS_DB]();
if (process.argv.includes("--once")) await turn(run);
else
  for (;;) {
    await turn(run).catch((e) => console.error(`No se ha podido leer el TOS. ${e.message}`));
    await wait(every);
  }
