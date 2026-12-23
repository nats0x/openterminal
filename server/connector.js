// Local, same-origin connector. It only listens on this computer.

import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  choose,
  maxOrders,
  maxSize,
  normalise,
  parseInput,
  required,
} from "../src/model/adapter.js";
import { alongside, pair, remember } from "../src/model/arrivals.js";
import { original } from "../src/model/names.js";
import { callFields, callMap, isCalls, readCalls } from "../src/model/schedule.js";
import { locate, quaySite, readEnds } from "../src/model/site.js";
import { follow } from "./ais.js";
import { watch } from "./folder.js";
import { between, kept, note } from "./log.js";
import * as setup from "./setup.js";

const mapping = process.env.QUAY_MAPPING,
  several = mapping && statSync(mapping).isDirectory(),
  profile = mapping && !several ? JSON.parse(readFileSync(mapping, "utf8")) : undefined;
// A folder holds a template per TOS. It is read each time, so a new one needs no restart.
function templates() {
  if (!several) return [...(profile ? [{ map: profile }] : []), ...setup.maps()];
  return readdirSync(mapping)
    .filter((name) => /^[^.].*\.json$/i.test(name))
    .map((name) => {
      let map;
      try {
        map = JSON.parse(readFileSync(join(mapping, name), "utf8"));
      } catch {}
      if (!required.every((f) => map?.[f]) && !isCalls(map))
        throw Error(`La plantilla ${name} no es válida.`);
      return { name, map };
    })
    .concat(setup.maps());
}
function template(headers) {
  const orders = templates().filter((t) => !isCalls(t.map));
  return several || !profile ? choose(headers, orders) : orders[0]?.map;
}
const token = process.env.QUAY_TOKEN || randomBytes(24).toString("hex");
const port = Number(process.env.PORT || 8788);
const jobs = new Map();
let revision = 0,
  at = null, // when the last orders came
  answer = {}; // to the screens, with the list of its revision
// Every change of an order is logged, so past shifts can be consulted.
function store(rows) {
  for (const row of rows) jobs.set(row.id, row);
  note(rows);
}
// Expected ships. Each list replaces the previous one, and the messages of the shipping lines
// add the ships that are not in it.
let listed = null,
  list = [],
  changes = Date.now(); // it goes on growing after a restart
const noted = new Map();
function receiveCalls(calls) {
  list = setup.named.calls(calls);
  listed = Date.now() / 1000;
  return { accepted: list.length, calls: true, revision: ++changes };
}
// A full list also takes away the orders that are not in it.
function receiveOrders(orders, full) {
  const rows = setup.named.jobs(orders, list),
    ids = new Set(rows.map((j) => j.id)),
    kept = full ? [] : [...jobs.values()].filter((j) => !ids.has(j.id)),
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
  at = Date.now() / 1000;
  if (full) for (const id of jobs.keys()) if (!ids.has(id)) jobs.delete(id);
  if (room < 0) for (const j of finished) jobs.delete(j.id);
  revision++;
  return rows.length;
}
function receive(text, full) {
  const input = parseInput(text),
    columns = input.format ? undefined : callMap(input.headers, templates());
  if (columns) return receiveCalls(readCalls(input, columns));
  // EDIFACT already has its fields, so the column mapping does not apply.
  const accepted = receiveOrders(
    normalise(input, input.format ? undefined : template(input.headers)),
    full,
  );
  for (const row of input.calls ?? [])
    try {
      const [call] = readCalls({ rows: [row] }, Object.fromEntries(callFields.map((f) => [f, f])));
      const [named] = setup.named.calls([call]);
      noted.set(call.imo || call.callsign, { ...named, read: Date.now() / 1000 });
      changes++;
    } catch {
      // The orders of a message are good even when the hours of its ship are not.
    }
  return { accepted, skipped: input.skipped, revision };
}
// Where the assistant leaves what it reads from the TOS.
const give = {
  orders: (rows) => receiveOrders(rows, true),
  calls: receiveCalls,
  text: receive,
  // With other names, what had already come is told again from what the TOS wrote.
  renamed() {
    list = setup.named.calls(list.map(original));
    for (const [key, call] of noted) noted.set(key, setup.named.calls([original(call)])[0]);
    changes++;
    if (!jobs.size) return;
    store(setup.named.jobs([...jobs.values()].map(original), list));
    revision++;
  },
};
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
// Ships: the quay on the map, the source of the positions and what the viewer gets of them.
const { QUAY_AIS, QUAY_AIS_KEY, QUAY_ENDS } = process.env;
if (QUAY_AIS && !QUAY_ENDS)
  throw Error("QUAY_AIS necesita también los dos extremos del muelle en QUAY_ENDS.");
const ends = QUAY_AIS ? readEnds(QUAY_ENDS) : null,
  site = ends && quaySite(ends),
  ais = site && follow({ kind: QUAY_AIS, key: QUAY_AIS_KEY, center: site.center }),
  stays = new Map(),
  zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
async function look() {
  const started = ais.state.updated !== null;
  await ais.update();
  for (const ship of ais.ships.values())
    if (ship.t) remember(stays, locate(ship, site), site.length / 2, started);
  changes++;
  setTimeout(look, ais.turn * 1000);
}
function fleet() {
  const now = Date.now() / 1000,
    recent = (c) => (c.etd ?? c.eta ?? now) > now - 2 * 86400,
    same = (a, b) => ["imo", "callsign", "name"].some((k) => a[k] && a[k] === b[k]),
    extra = [...noted.values()].filter((c) => !list.some((o) => same(c, o))),
    ships = [...(ais?.ships.values() ?? [])].filter((s) => s.t),
    calls = pair([...list, ...extra].filter(recent), ships, now),
    used = new Set(calls.map((c) => c.ship));
  return {
    revision: changes,
    zone: zone(),
    listed,
    ais: ais && { ...ais.state, ends },
    calls,
    // The other ships of the area stay here.
    ships: ships
      .filter((s) => used.has(s.mmsi) || alongside(locate(s, site), site.length / 2))
      .map((s) => ({ ...s, stay: stays.get(s.mmsi) })),
  };
}
async function bodyOf(req, most) {
  let body = "";
  req.setEncoding("utf8");
  for await (const part of req) {
    // The rest is read and dropped: leaving halfway would cut the connection before the answer.
    if (body.length <= most) body += part;
  }
  if (body.length > most) throw Object.assign(Error(`Máximo ${most / 1e6} MB`), { status: 413 });
  return body;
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
    try {
      return send(200, { orders: (await between(from, to)).map(movement) });
    } catch (e) {
      console.error(`Histórico · No se puede leer. ${e.message}`);
      return send(503, { error: "No se puede leer el histórico" });
    }
  }
  if (path === "/api/ships" && req.method === "GET" && req.headers["x-quay-client"] === "viewer") {
    if (req.url.endsWith(`?revision=${changes}`)) return send(204);
    return send(200, fleet());
  }
  // The plan exported from the editor. It is read each time, so a new one needs no restart.
  if (path === "/api/plan" && req.method === "GET")
    try {
      const plan = setup.plan();
      return plan ? send(200, plan) : send(204);
    } catch {
      return send(500, { error: "No se pudo leer el plano" });
    }
  if (path === "/api/setup" || path.startsWith("/api/setup/"))
    try {
      if (req.headers["x-quay-client"] !== "viewer")
        return send(404, { error: "Ruta no encontrada" });
      return send(200, await setup.answer(req, path, () => bodyOf(req, setup.maxBody), give));
    } catch (e) {
      if (e.text) return send(e.status, { error: e.message, text: e.text, values: e.values });
      console.error(`Poner en marcha · ${e.message}`);
      return send(e.status || 400, { error: e.message });
    }
  if (path !== "/api/jobs") return send(404, { error: "Ruta no encontrada" });
  if (req.method === "GET" && req.headers["x-quay-client"] === "viewer") {
    if (req.url.endsWith(`?revision=${revision}`)) return send(204);
    // The same bytes for every screen: with many of them, a copy for each one fills the memory.
    if (answer.revision !== revision)
      answer = {
        revision,
        body: Buffer.from(JSON.stringify({ revision, at, jobs: [...jobs.values()] })),
      };
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(answer.body);
  }
  if (req.method !== "POST" || req.headers.authorization !== `Bearer ${token}`)
    return send(401, { error: "Se requiere token" });
  try {
    send(200, receive(await bodyOf(req, maxSize), req.url.endsWith("?full")));
  } catch (e) {
    send(e.status || 400, { error: e.message });
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Visor local http://127.0.0.1:${port}`);
  setup.begin(give);
  console.log(`Hora de la terminal: ${zone()}`);
  if (!kept) console.log("Sin histórico: falta PGDATABASE, la base de PostgreSQL.");
  if (!process.env.QUAY_TOKEN) console.log("Token temporal de escritura (no compartir)", token);
  if (ais) look();
  if (process.env.QUAY_FOLDER) {
    console.log(`Carpeta vigilada ${process.env.QUAY_FOLDER}`);
    watch(process.env.QUAY_FOLDER, receive);
  }
});
