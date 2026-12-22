// Local, same-origin connector. It only listens on this computer.

import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
  choose,
  maxOrders,
  maxSize,
  normalise,
  parseInput,
  required,
} from "../src/model/adapter.js";
import { watch } from "./folder.js";

const mapping = process.env.QUAY_MAPPING,
  several = mapping && statSync(mapping).isDirectory(),
  profile = mapping && !several ? JSON.parse(readFileSync(mapping, "utf8")) : undefined;
// A folder holds a template per TOS. It is read each time, so a new one needs no restart.
function template(headers) {
  if (!several) return profile;
  const templates = readdirSync(mapping)
    .filter((name) => /^[^.].*\.json$/i.test(name))
    .map((name) => {
      let map;
      try {
        map = JSON.parse(readFileSync(join(mapping, name), "utf8"));
      } catch {}
      if (!required.every((f) => map?.[f])) throw Error(`La plantilla ${name} no es válida.`);
      return { name, map };
    });
  return choose(headers, templates);
}
const token = process.env.QUAY_TOKEN || randomBytes(24).toString("hex");
const port = Number(process.env.PORT || 8788);
const jobs = new Map();
let revision = 0;
// Every change of an order is logged, so past shifts can be consulted.
const log = new DatabaseSync(process.env.OPENTERMINAL_HISTORY || "history.db");
log.exec(`PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS change (t REAL NOT NULL, id TEXT NOT NULL, job TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS change_t ON change (t);
CREATE INDEX IF NOT EXISTS change_id ON change (id, t);`);
const insert = log.prepare("INSERT INTO change VALUES (?, ?, ?)"),
  latest = log.prepare("SELECT job FROM change WHERE id = ? ORDER BY t DESC LIMIT 1"),
  // The most recent ones, if there are too many.
  between = log.prepare(
    "SELECT t, job FROM change WHERE t >= ? AND t < ? ORDER BY t DESC, rowid DESC LIMIT 20000",
  );
// All the orders or none.
function store(rows) {
  log.exec("BEGIN");
  try {
    for (const row of rows) {
      const job = JSON.stringify(row);
      if (latest.get(row.id)?.job !== job) insert.run(Date.now() / 1000, row.id, job);
    }
    log.exec("COMMIT");
  } catch (e) {
    if (log.isTransaction) log.exec("ROLLBACK");
    throw e;
  }
  for (const row of rows) jobs.set(row.id, row);
}
function receive(text) {
  const input = parseInput(text),
    // EDIFACT already has its fields, so the column mapping does not apply.
    rows = normalise(input, input.format ? undefined : template(input.headers));
  const ids = new Set(rows.map((j) => j.id)),
    kept = [...jobs.values()].filter((j) => !ids.has(j.id)),
    // Finished orders make room for new ones. They stay in the history.
    finished = kept.filter((j) => /^(completada|anulada)$/i.test(j.status)),
    room = maxOrders - rows.length - kept.length;
  if (room + finished.length < 0)
    throw Object.assign(
      Error(
        `No caben más de ${maxOrders} órdenes sin terminar. Reinicia el conector para vaciar la lista.`,
      ),
      { status: 409 },
    );
  store(rows);
  if (room < 0) for (const j of finished) jobs.delete(j.id);
  return { accepted: rows.length, skipped: input.skipped, revision: ++revision };
}
const movement = ({ t, job }) => {
  const j = JSON.parse(job);
  return {
    t,
    kind: "TOS",
    text: [j.type, j.stage || j.status].filter(Boolean).join(" · ") || "Orden",
    unit: j.container || "",
    operator: j.operator || "",
    equipment: j.equipment || "",
    from: j.origin || "",
    to: j.destination || "",
  };
};
// An optional local SQLite replica is read only and replaces the push feed.
let snapshot;
if (process.env.QUAY_TOS_DB) {
  if (process.env.QUAY_FOLDER) throw Error("Usa QUAY_TOS_DB o QUAY_FOLDER, no las dos.");
  const db = new DatabaseSync(process.env.QUAY_TOS_DB, { readOnly: true });
  const query = db.prepare(readFileSync(new URL("tos.sql", import.meta.url), "utf8"));
  const version = db.prepare("PRAGMA data_version");
  let previous;
  snapshot = () => {
    const current = version.get().data_version;
    if (previous === current) return;
    const found = query.all(),
      rows = found.slice(-maxOrders),
      headers = Object.keys(rows[0] ?? {});
    if (found.length > maxOrders)
      console.warn(
        `TOS · se cargan ${maxOrders} de ${found.length} órdenes. Filtra las terminadas en tos.sql.`,
      );
    const orders = rows.length ? normalise({ rows, headers }, template(headers)) : [];
    const present = new Set(orders.map((order) => order.id));
    store(orders);
    for (const id of jobs.keys()) if (!present.has(id)) jobs.delete(id);
    revision++;
    previous = current;
  };
  snapshot();
}
const root = new URL(process.env.OPENTERMINAL_WEB || "../dist/", import.meta.url);
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".txt": "text/plain",
};
const assets = new Map(
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && types[extname(f.name)])
    .map((f) => {
      const file = join(f.parentPath, f.name),
        path = `/${relative(fileURLToPath(root), file)}`;
      return [path === "/index.html" ? "/" : path, [types[extname(f.name)], readFileSync(file)]];
    }),
);
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
  function send(status, data) {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify(data));
  }
  if (!["127.0.0.1", "localhost"].some((h) => req.headers.host === `${h}:${port}`))
    return send(403, { error: "Host no permitido" });
  const path = req.url.split("?")[0];
  if (req.method === "GET" && assets.has(path)) {
    const [type, body] = assets.get(path);
    res.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
    return res.end(body);
  }
  if (
    path === "/api/history" &&
    req.method === "GET" &&
    req.headers["x-quay-client"] === "viewer"
  ) {
    const query = new URL(req.url, "http://localhost").searchParams,
      [from, to] = ["from", "to"].map((k) => Number(query.get(k)));
    if (!(to > from) || to - from > 90000) return send(400, { error: "Franja no válida" });
    return send(200, { orders: between.all(from, to).reverse().map(movement) });
  }
  if (path !== "/api/jobs") return send(404, { error: "Ruta no encontrada" });
  if (req.method === "GET" && req.headers["x-quay-client"] === "viewer") {
    try {
      snapshot?.();
    } catch {
      return send(503, { error: "No se pudo leer la réplica TOS" });
    }
    if (req.url.endsWith(`?revision=${revision}`)) return send(204);
    return send(200, { revision, jobs: [...jobs.values()] });
  }
  if (snapshot) return send(405, { error: "Réplica de solo lectura" });
  if (req.method !== "POST" || req.headers.authorization !== `Bearer ${token}`)
    return send(401, { error: "Se requiere token" });
  try {
    let body = "";
    req.setEncoding("utf8");
    for await (const part of req) {
      body += part;
      if (body.length > maxSize) return send(413, { error: `Máximo ${maxSize / 1e6} MB` });
    }
    send(200, receive(body));
  } catch (e) {
    send(e.status || 400, { error: e.message });
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Visor local http://127.0.0.1:${port}`);
  if (snapshot) console.log("TOS · réplica SQLite de solo lectura");
  else if (!process.env.QUAY_TOKEN)
    console.log("Token temporal de escritura (no compartir)", token);
  if (process.env.QUAY_FOLDER) {
    console.log(`Carpeta vigilada ${process.env.QUAY_FOLDER}`);
    watch(process.env.QUAY_FOLDER, receive);
  }
});
