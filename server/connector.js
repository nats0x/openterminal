// Local, same-origin connector. It only listens on this computer.

import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, isAbsolute, join, relative, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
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
import { trainDesk, turn } from "./trains.js";

const mapping = process.env.QUAY_MAPPING,
  several = mapping && statSync(mapping).isDirectory(),
  profile = mapping && !several ? JSON.parse(readFileSync(mapping, "utf8")) : undefined;
// A folder holds a template per TOS. It is read each time, so a new one needs no restart.
function templates() {
  if (!several) return [...(profile ? [{ map: profile }] : []), ...setup.maps()];
  // One that is not valid keeps every CSV and JSON out, and the reason says which one it is.
  return readdirSync(mapping)
    .filter((name) => /^[^.].*\.json$/i.test(name))
    .sort()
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
// Columns of a list of orders, or undefined to go by the usual names. With a single QUAY_MAPPING
// file, its map is given without looking at the headers, and so is the one of the assistant if that
// file is for calls: `normalise` refuses what does not fit.
function template(headers) {
  const orders = templates().filter((t) => !isCalls(t.map));
  return several || !profile ? choose(headers, orders) : orders[0]?.map;
}
const token = process.env.QUAY_TOKEN || randomBytes(24).toString("hex");
const port = Number(process.env.PORT || 8788);
const jobs = new Map();
let revision = Date.now(), // it goes on growing after a restart
  at = null, // when the last orders came
  answer = {}, // to the screens, with the list of its revision
  seen = {}, // the same for the ships
  coming = {}; // and for the trains
// Every change of an order is logged, so past shifts can be consulted. Tells how many there are.
function store(rows) {
  const news = rows.filter((j) => JSON.stringify(j) !== JSON.stringify(jobs.get(j.id)));
  for (const row of rows) jobs.set(row.id, row);
  note(news);
  return news.length;
}
// Expected ships. Each list replaces the previous one, and the messages of the shipping lines
// add the ships that are not in it.
let listed = null,
  list = [],
  changes = Date.now();
const noted = new Map(),
  day = 86400;
// Without hours, a listed ship stays while it is in the list and one of a message for 15 days.
const recent = (c, now) => (c.etd ?? c.eta ?? (c.read ?? now) + 13 * day) > now - 2 * day;
// Takes a whole list. `calls` in the answer tells the sender that it was not one of orders. The
// revision of the ships goes up even with the same list, so every screen downloads it again.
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
    // Finished orders make room for new ones, and then the oldest containers on board, that
    // nobody finishes. All of them stay in the history.
    over = (j) => /^(completada|anulada)$/i.test(j.status),
    finished = kept.filter(over),
    aboard = kept.filter((j) => j.type === "A bordo" && !over(j)),
    room = maxOrders - rows.length - kept.length,
    lack = -room - finished.length;
  if (lack > aboard.length)
    throw Object.assign(
      Error(
        `No caben más de ${maxOrders} órdenes sin terminar. Reinicia el conector para vaciar la lista.`,
      ),
      { status: 409 },
    );
  const before = jobs.size,
    news = store(rows);
  at = Date.now() / 1000;
  if (full) for (const id of jobs.keys()) if (!ids.has(id)) jobs.delete(id);
  if (room < 0)
    for (const j of [...finished, ...aboard.slice(0, Math.max(0, lack))]) jobs.delete(j.id);
  // The same list again does not travel to every screen.
  if (news || jobs.size !== before) revision++;
  return rows.length;
}
// Each text with memory of its own: a piece of a CSV keeps the whole file alive.
const loose = (rows) => JSON.parse(JSON.stringify(rows));
// What comes as text, by HTTP or from a folder. The columns tell a list of calls from one of
// orders, the only one where `full` counts. If a row is not valid it throws and nothing changes.
function receive(text, full) {
  const input = parseInput(text),
    columns = input.format ? undefined : callMap(input.headers, templates());
  if (columns) return receiveCalls(loose(readCalls(input, columns)));
  // EDIFACT already has its fields, so the column mapping does not apply.
  const rows = loose(normalise(input, input.format ? undefined : template(input.headers)));
  // A COPRAR that comes again does not know what is already done. Without the voyage, which is the
  // third part of the id, it may be another call of the same container.
  if (input.format)
    for (const row of rows)
      if (
        row.status === "Pendiente" &&
        row.id.split("-").length > 2 &&
        /^completada$/i.test(jobs.get(row.id)?.status)
      )
        row.status = "Completada";
  const accepted = receiveOrders(rows, full);
  const now = Date.now() / 1000;
  for (const [key, call] of noted) if (!recent(call, now)) noted.delete(key);
  for (const row of input.calls ?? [])
    try {
      const [call] = readCalls({ rows: [row] }, Object.fromEntries(callFields.map((f) => [f, f])));
      const [named] = setup.named.calls([call]);
      noted.set(call.imo || call.callsign || call.name, { ...named, read: now });
      changes++;
    } catch {
      // The orders of a message are good even when the hours of its ship are not.
    }
  return { accepted, skipped: input.skipped, revision };
}
// Where the assistant leaves what it reads from the TOS.
const give = {
  // A reading brings them all, so the ones that are missing go.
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
  // There is no list of calls any more. The ships of the messages stay.
  unlisted() {
    list = [];
    listed = null;
    changes++;
  },
  // From another source, what the previous one gave is no longer true.
  forget() {
    give.unlisted();
    jobs.clear();
    noted.clear();
    at = null;
    revision++;
  },
};
// A change of the log as an entry of the history panel, with `t` in seconds. The page translates
// `text` piece by piece, between the commas.
const movement = ({ t, job }) => {
  const j = JSON.parse(job);
  return {
    t,
    kind: "TOS",
    text: [j.type, j.stage || j.status].filter(Boolean).join(", ") || "Orden",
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
  // Read each time: the assistant may change it while this runs.
  zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
// One round of positions, with who has berthed and who has left since the last one. The next one is
// booked `ais.turn` seconds after this one ends, so two never overlap.
async function look() {
  try {
    const started = ais.state.updated !== null;
    await ais.update();
    for (const ship of ais.ships.values())
      if (ship.t) remember(stays, locate(ship, site), site.length / 2, started);
    changes++;
  } catch (e) {
    console.error(`AIS: no se ha podido situar. ${e.message}`);
  } finally {
    setTimeout(look, ais.turn * 1000);
  }
}
const { QUAY_TRAINS, QUAY_TRAINS_KEY, QUAY_RAIL } = process.env,
  trains = trainDesk({ rail: QUAY_RAIL, address: QUAY_TRAINS, key: QUAY_TRAINS_KEY });
// Asks for the trains, and again a minute after it ends
async function askTrains() {
  await trains.update();
  setTimeout(askTrains, turn * 1000);
}
// The body of /api/ships: the calls with their ship, and the positions that the viewer draws. It
// goes through all the calls and ships, so `seen` keeps it for every screen.
function fleet() {
  const now = Date.now() / 1000,
    // The same ship, by one of its numbers or by its name.
    same = (a, b) => ["imo", "callsign", "name"].some((k) => a[k] && a[k] === b[k]),
    extra = [...noted.values()].filter((c) => !list.some((o) => same(c, o))),
    ships = [...(ais?.ships.values() ?? [])].filter((s) => s.t),
    calls = pair(
      [...list, ...extra].filter((c) => recent(c, now)),
      ships,
      now,
    ),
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
// The body as text. With more than `most` characters it throws a 413.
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
// The folder of the page, as a path or as an address
const web = process.env.OPENTERMINAL_WEB || "../dist/",
  root = isAbsolute(web) ? pathToFileURL(web) : new URL(web, import.meta.url);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
};
const assets = new Map(
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && types[extname(f.name)])
    .map((f) => {
      const file = join(f.parentPath, f.name),
        path = `/${relative(fileURLToPath(root), file).replaceAll(sep, "/")}`;
      return [path === "/index.html" ? "/" : path, [types[extname(f.name)], readFileSync(file)]];
    }),
);
// What the page may load: only its own files. index.html has style attributes, the font and the icon
// are inside other files, and openterminal.eu tells whether there is a newer version.
const policy = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://openterminal.eu",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");
// Ends an answer. A long one goes in pieces, each when the one before has left: Bun copies all that is
// still to be sent, and a list of 6 MB for each of 200 screens would fill the memory.
const piece = 65536;
async function finish(res, body) {
  if (body.length <= piece) return res.end(body);
  const pieces = function* () {
    for (let i = 0; i < body.length; i += piece) yield body.subarray(i, i + piece);
  };
  // A screen that closes halfway is not a fault.
  await pipeline(pieces, res).catch((e) => {
    if (e.code !== "ERR_STREAM_PREMATURE_CLOSE") throw e;
  });
}
// All the routes. A page of another website cannot send X-Quay-Client, so it gets nothing from
// those that ask for it. What is thrown here ends as a 500 in `createServer`.
async function reply(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", policy);
  // `data` can be ready to go: the same bytes for every screen, that with many of them a copy
  // for each one fills the memory.
  function send(status, data) {
    const body = Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data) ?? "");
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    return finish(res, body);
  }
  if (!["127.0.0.1", "localhost"].some((h) => req.headers.host === `${h}:${port}`))
    return send(403, { error: "Host no permitido" });
  const path = req.url.split("?")[0];
  if (req.method === "GET" && assets.has(path)) {
    const [type, body] = assets.get(path);
    res.writeHead(200, { "Content-Type": type });
    return finish(res, body);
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
      console.error(`Histórico: no se puede leer. ${e.message}`);
      return send(503, { error: "No se puede leer el histórico" });
    }
  }
  if (path === "/api/ships" && req.method === "GET" && req.headers["x-quay-client"] === "viewer") {
    if (req.url.endsWith(`?revision=${changes}`)) return send(204);
    // Which calls are recent depends on the hour as well.
    if (seen.revision !== changes || Date.now() - seen.t > 60000)
      seen = { revision: changes, t: Date.now(), body: Buffer.from(JSON.stringify(fleet())) };
    return send(200, seen.body);
  }
  if (path === "/api/trains" && req.method === "GET" && req.headers["x-quay-client"] === "viewer") {
    const now = trains.revision();
    if (req.url.endsWith(`?revision=${now}`)) return send(204);
    if (coming.revision !== now || Date.now() - coming.t > 60000)
      coming = { revision: now, t: Date.now(), body: Buffer.from(JSON.stringify(trains.body())) };
    return send(200, coming.body);
  }
  // The plan that «Empezar» gave or, without it, the file of QUAY_PLAN. It is read each time, so a
  // new one needs no restart.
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
      console.error(`Poner en marcha: ${e.message}`);
      return send(e.status || 400, { error: e.message });
    }
  if (path !== "/api/jobs" && path !== "/api/trains")
    return send(404, { error: "Ruta no encontrada" });
  if (req.method === "GET" && req.headers["x-quay-client"] === "viewer") {
    if (at) res.setHeader("X-Quay-At", at);
    if (setup.overdue(at)) res.setHeader("X-Quay-Overdue", "1");
    if (req.url.endsWith(`?revision=${revision}`)) return send(204);
    if (answer.revision !== revision || answer.at !== at)
      answer = {
        revision,
        at,
        body: Buffer.from(
          JSON.stringify({
            revision,
            at,
            jobs: [...jobs.values()],
            settled: setup.named.settled(),
          }),
        ),
      };
    return send(200, answer.body);
  }
  if (req.method !== "POST" || req.headers.authorization !== `Bearer ${token}`)
    return send(401, { error: "Se requiere token" });
  try {
    const body = await bodyOf(req, maxSize);
    await send(
      200,
      path === "/api/trains" ? trains.receive(body) : receive(body, req.url.endsWith("?full")),
    );
  } catch (e) {
    send(e.status || 400, { error: e.message });
  }
}
// A fault with one request is told and does not stop the connector for everybody.
createServer((req, res) =>
  reply(req, res).catch((e) => {
    console.error(`${req.method} ${req.url.split("?")[0]}: ${e.stack}`);
    if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" });
    res.end('{"error":"Fallo del conector"}');
  }),
).listen(port, "127.0.0.1", () => {
  // From here on it reads. The assistant goes first and sets the time zone for all the rest.
  console.log(`Visor local http://127.0.0.1:${port}`);
  setup.begin(give);
  console.log(`Hora de la terminal: ${zone()}`);
  if (!kept) console.log("Sin histórico: falta PGDATABASE, la base de PostgreSQL.");
  if (!process.env.QUAY_TOKEN) console.log("Token temporal de escritura (no compartir)", token);
  if (ais) look();
  if (QUAY_TRAINS) askTrains();
  if (process.env.QUAY_FOLDER) {
    console.log(`Carpeta vigilada ${process.env.QUAY_FOLDER}`);
    watch(process.env.QUAY_FOLDER, receive);
  }
});
