// Local, same-origin connector. It only listens on this computer.

import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { normalise, parseInput } from "../src/model/adapter.js";

const profile = process.env.QUAY_MAPPING
  ? JSON.parse(readFileSync(process.env.QUAY_MAPPING, "utf8"))
  : undefined;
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
  between = log.prepare("SELECT t, job FROM change WHERE t >= ? AND t < ? ORDER BY t LIMIT 20000");
function store(row) {
  const job = JSON.stringify(row);
  if (latest.get(row.id)?.job !== job) insert.run(Date.now() / 1000, row.id, job);
  jobs.set(row.id, row);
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
  const db = new DatabaseSync(process.env.QUAY_TOS_DB, { readOnly: true });
  const query = db.prepare(readFileSync(new URL("tos.sql", import.meta.url), "utf8"));
  const version = db.prepare("PRAGMA data_version");
  let previous;
  snapshot = () => {
    const current = version.get().data_version;
    if (previous === current) return;
    const found = query.all(),
      records = found.slice(-2000);
    if (found.length > 2000)
      console.warn(
        `TOS · se cargan 2000 de ${found.length} órdenes. Filtra las terminadas en tos.sql.`,
      );
    const rows = records.length ? normalise(parseInput(JSON.stringify(records)), profile) : [];
    const present = new Set(rows.map((row) => row.id));
    for (const id of jobs.keys()) if (!present.has(id)) jobs.delete(id);
    for (const row of rows) store(row);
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
    return send(200, { orders: between.all(from, to).map(movement) });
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
      if (body.length > 2_000_000) return send(413, { error: "Máximo 2 MB" });
    }
    const input = parseInput(body),
      // EDIFACT already has its fields, so the column mapping does not apply.
      rows = normalise(input, input.format ? undefined : profile);
    const full = () => rows.filter((j) => !jobs.has(j.id)).length + jobs.size > 2000;
    // Finished orders make room for new ones. They stay in the history.
    if (full())
      for (const [id, j] of jobs) if (/^(completada|anulada)$/i.test(j.status)) jobs.delete(id);
    if (full()) return send(409, { error: "Capacidad de la demo agotada" });
    for (const row of rows) store(row);
    send(200, { accepted: rows.length, skipped: input.skipped, revision: ++revision });
  } catch (e) {
    send(400, { error: e.message });
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Visor local http://127.0.0.1:${port}`);
  if (snapshot) console.log("TOS · réplica SQLite de solo lectura");
  else if (!process.env.QUAY_TOKEN)
    console.log("Token temporal de escritura (no compartir)", token);
});
