// Setting up from the browser: plan, connection to the TOS, columns and names. The assistant
// works on a draft. «Empezar» makes it live and from then on the TOS is read every turn.
import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { lstat, readdir, readFile } from "node:fs/promises";
import { isAbsolute, join, relative } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  decode,
  fields,
  guess,
  maxOrders,
  maxSize,
  parseInput,
  required,
} from "../src/model/adapter.js";
import { listed, quaysOf } from "../src/model/berthing.js";
import { fault } from "../src/model/fault.js";
import { preset, terminal, validate } from "../src/model/layout.js";
import {
  collect,
  domains,
  findPlace,
  known,
  label,
  placesOf,
  rule,
  settled,
  shipNames,
  slots,
  translator,
} from "../src/model/names.js";
import { callAliases, callFields, callMap, readCalls } from "../src/model/schedule.js";
import { engines, readOnly, readTables } from "../src/model/sql.js";
import { watch } from "./folder.js";
import * as state from "./state.js";
import { canWrite, explain, hasDriver, install, query, refused, usable } from "./tos.js";

const { QUAY_FOLDER, QUAY_PLAN, QUAY_MAPPING } = process.env,
  // Text of a query of server/sql. It is read only once, when the connector starts.
  template = (name) => readFileSync(new URL(`sql/${name}.sql`, import.meta.url), "utf8").trim(),
  // The query without its lines of comments.
  bare = (sql) => sql.replace(/^--.*\n/gm, ""),
  templates = {
    // The assistant already tells which columns the views have.
    views: { orders: bare(template("vista-ordenes")), calls: bare(template("vista-escalas")) },
    n4: { orders: template("n4-ordenes"), calls: template("n4-escalas") },
  };
export const maxBody = 300_000;
const maxCalls = 5000;

// ---- What each step may save
// Text without spaces at the ends, or a fault if it is longer than `max` or does not fit in `form`.
// By default only control characters are refused.
const text = (v, max, form = /^[^\p{Cc}]*$/u) => {
  const own = typeof v === "string" && v.trim();
  if (own === false || own.length > max || !form.test(own)) throw fault("Hay un dato no válido.");
  return own;
};
// Whether v is an integer from `min` to `max`, both included.
const within = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
// An integer from `min` to `max`, both included. With anything else it throws.
const whole = (v, min, max) => {
  if (!within(v, min, max)) throw fault("Hay un dato no válido.");
  return v;
};
// An array of up to `max` elements, which are still to be checked one by one.
const list = (v, max) => {
  if (!Array.isArray(v) || v.length > max) throw fault("Hay un dato no válido.");
  return v;
};
// The column of each field, only for those in `allowed` that have one.
const columns = (map, allowed) =>
  Object.fromEntries(allowed.flatMap((f) => (map?.[f] ? [[f, text(map[f], 120)]] : [])));
// The same path, or a fault that says why it cannot be watched. The folder of the settings is
// refused: the connector would take them for exports and move them.
function checkFolder(path) {
  if (!isAbsolute(path)) throw fault("Escribe la ruta entera de la carpeta, desde la raíz.");
  let info;
  try {
    info = statSync(path);
  } catch {}
  if (!info?.isDirectory()) throw fault("No existe la carpeta {path} en el servidor.", { path });
  // By their real paths: a link may lead there under another name.
  const inside = relative(realpathSync.native(state.folder), realpathSync.native(path));
  if (!inside || !(inside.startsWith("..") || isAbsolute(inside)))
    throw fault("Esa carpeta guarda los ajustes. Elige otra.");
  try {
    accessSync(path, constants.R_OK | constants.W_OK | constants.X_OK);
  } catch {
    throw fault("El conector no puede leer y mover ficheros en {path}. Revisa sus permisos.", {
      path,
    });
  }
  return path;
}
const shape = {
  // `zone` is a name such as Europe/Madrid, for the hours of the TOS that come without one.
  terminal({ name, zone }) {
    try {
      new Intl.DateTimeFormat("es", { timeZone: zone });
    } catch {
      throw fault("No existe esa zona horaria.");
    }
    return { name: text(name, 60), zone: text(zone, 60) };
  },
  // Where the data come from: nothing, a folder or a database, which is read every `every` seconds.
  // The password is not among them: it goes apart.
  source(v) {
    if (v.kind === "none") return { kind: "none" };
    if (v.kind === "folder") return { kind: "folder", folder: checkFolder(text(v.folder, 400)) };
    if (v.kind !== "db" || !Object.hasOwn(engines, v.engine)) throw fault("Hay un dato no válido.");
    const host = text(v.host, 200),
      port = Number(v.port) || engines[v.engine].port,
      every = Number(v.every) || 60;
    if (!/^[\w.:-]*$/.test(host)) throw fault("Escribe el servidor sin espacios ni barras.");
    if (!within(port, 1, 65535)) throw fault("El puerto es un número entre 1 y 65535.");
    if (!within(every, 15, 3600)) throw fault("El TOS se puede leer cada 15 a 3600 segundos.");
    const at = {
      kind: "db",
      engine: v.engine,
      host,
      port,
      database: text(v.database, 120, /^[\w.$# -]*$/),
      schema: text(v.schema ?? "", 120, /^[\w$#]*$/),
      user: text(v.user, 120),
      tls: Boolean(v.tls),
      trust: Boolean(v.tls && v.trust),
      reads: ["views", "n4", "own"].includes(v.reads) ? v.reads : "views",
      tables: readTables(text(v.tables ?? "", 4000)).join(", "),
      every,
    };
    if (!at.host || !at.database || !at.user)
      throw fault("Rellena el servidor, la base y el usuario.");
    return at;
  },
  // With a folder there is no query, and `file` is the sample that the columns were chosen on.
  orders: (v, draft) => ({
    sql: draft.source?.kind === "db" ? readOnly(v.sql, draft.source.engine) : "",
    file: text(v.file ?? "", 300),
    map: columns(v.map, fields),
  }),
  // The same, or just `skip` for a terminal that has no list of calls.
  calls: (v, draft) =>
    v.skip
      ? { skip: true }
      : {
          sql: draft.source?.kind === "db" ? readOnly(v.sql, draft.source.engine) : "",
          file: text(v.file ?? "", 300),
          map: columns(v.map, callFields),
        },
  // By domain, a table of names and up to 20 rules. `position` tells how to split one, or is null
  // when they are not split. `rule` is called only because it throws if one is not valid.
  names(v) {
    const tables = {},
      rules = {};
    for (const d of domains) {
      const entries = Object.entries(v.tables?.[d] ?? {});
      tables[d] = Object.fromEntries(
        list(entries, 5000).map(([k, to]) => [label(text(k, 120)), text(to, 60)]),
      );
      rules[d] = list(v.rules?.[d] ?? [], 20).map((r) => {
        const one = { from: text(r.from, 60), to: text(r.to, 60) };
        rule(one);
        return one;
      });
    }
    const how = v.position;
    if (!["chars", "parts"].includes(how?.mode)) return { tables, rules, position: null };
    const position = { mode: how.mode };
    for (const k of slots) position[k] = whole(how[k], k === "block" ? 1 : 0, 20);
    return { tables, rules, position };
  },
};

// ---- Password. It goes with one connection: with other data it has to be written again, so
// nobody can send it to another server.
const lock = (at) =>
  JSON.stringify([at.engine, at.host, at.port, at.database, at.user, at.tls, at.trust]);
// What is saved for this same connection, { password, lock }, or undefined. If the draft and what is
// live have one each, the one of `first` wins.
function secretOf(at, first = "draft") {
  const { draft, live } = state.secrets(),
    both = first === "draft" ? [draft, live] : [live, draft];
  return both.find((s) => s?.lock === lock(at));
}
// The password just typed or the saved one for this same connection. Without either it throws.
function passwordFor(at, typed) {
  if (typeof typed === "string" && typed) {
    text(typed, 200);
    return typed; // its spaces are part of it
  }
  const saved = secretOf(at);
  if (!saved) throw fault("Escribe la contraseña del usuario.");
  return saved.password;
}

// ---- Reading, from the database or from the files of the folder
const readable = /^[^.~].*\.(csv|tsv|txt|json)$/i;
// The 40 newest files that may do as a sample. Those of `leidos` are there too, because a folder
// that is already being watched has no others.
async function filesIn(folder) {
  const found = [];
  for (const place of ["", "leidos"])
    for (const name of (await readdir(join(folder, place)).catch(() => [])).sort()) {
      if (!readable.test(name)) continue;
      const info = await lstat(join(folder, place, name)).catch(() => null);
      if (info?.isFile() && info.size && info.size <= maxSize)
        found.push({ name: join(place, name), t: info.mtimeMs });
    }
  return found
    .sort((a, b) => b.t - a.t)
    .slice(0, 40)
    .map((f) => f.name);
}
// The file that was chosen or, among the 12 newest, the first with a list of `kind`. `files` are
// the ones to choose from. The browser sends `file`, so one that is not among them does not count.
async function readSample(kind, { source, orders, calls }, file) {
  const names = await filesIn(source.folder),
    saved = chosen({ orders, calls });
  for (const name of names.includes(file) ? [file] : names.slice(0, 12))
    try {
      const flag = constants.O_RDONLY | constants.O_NOFOLLOW,
        input = parseInput(decode(await readFile(join(source.folder, name), { flag })));
      if (input.format) continue;
      const own = callMap(input.headers, saved) ? "calls" : "orders";
      if (name === file || own === kind) return { ...input, file: name, files: names };
    } catch (e) {
      if (name === file) throw e;
    }
  return { rows: [], headers: [], file: "", files: names };
}
// Rows and columns of the orders or the calls, from wherever `config` says. `rows` only limits the
// database, whose faults come out ready to show.
async function read(kind, config, password, rows, file) {
  if (config.source.kind === "folder") return readSample(kind, config, file ?? config[kind]?.file);
  if (!password) throw fault("Escribe la contraseña del usuario.");
  const at = { ...config.source, password };
  try {
    const found = await query(at, readOnly(config[kind].sql, at.engine), rows);
    return { rows: found, headers: Object.keys(found[0] ?? {}) };
  } catch (e) {
    throw explain(e, at);
  }
}
// The columns that were chosen, or the usual names when there was no row to choose from. One that
// no longer comes is a fault.
function mapping(map, headers, aliases) {
  if (!Object.keys(map ?? {}).length) return guess(headers, aliases);
  for (const name of Object.values(map))
    if (!headers.includes(name)) throw fault("Ya no llega la columna {name}.", { name });
  return map;
}
// How many rows came, the ones that are good as orders and why the others are not. It asks for one
// more than the limit, so too many are told and not cut in silence.
async function readOrders(config, password) {
  const { rows, headers } = await read("orders", config, password, maxOrders + 1);
  if (rows.length > maxOrders)
    throw fault("Llegan más de {n} órdenes. Pide solo las pendientes y las recién hechas.", {
      n: maxOrders,
    });
  if (!rows.length) return { total: 0, jobs: [], skipped: {} };
  const map = mapping(config.orders.map, headers);
  if (required.some((f) => !map[f]))
    throw fault("Faltan columnas: hacen falta la orden, el contenedor, el origen y el destino.");
  const { jobs, skipped } = usable(rows, map, headers);
  return { total: rows.length, jobs, skipped };
}
// The same for the calls, with `skipped` as a single number. If a ship comes twice with the same
// arrival, the last row stays. Too many from a database are a fault, but if `warn` takes it, the
// first ones are given.
async function listCalls(
  config,
  password,
  warn = (e) => {
    throw e;
  },
) {
  if (config.calls?.skip || !config.calls) return { total: 0, calls: [], skipped: 0 };
  const { rows, headers } = await read("calls", config, password, maxCalls + 1);
  if (config.source.kind === "db" && rows.length > maxCalls) {
    warn(
      fault("Llegan más de {n} escalas. Pide solo las recientes y las que están por venir.", {
        n: maxCalls,
      }),
    );
    rows.length = maxCalls;
  }
  if (!rows.length) return { total: 0, calls: [], skipped: 0 };
  const map = mapping(config.calls.map, headers, callAliases),
    calls = new Map();
  let skipped = 0;
  for (const r of rows)
    try {
      for (const c of readCalls({ rows: [r] }, map)) calls.set(c.id, c);
    } catch {
      skipped++;
    }
  return { total: rows.length, calls: [...calls.values()], skipped };
}

// ---- What is live. In the settings, `live` is what was in `draft` the last time that somebody
// pressed «Empezar», or null.
let settings = state.settings(),
  turning = null, // stops the reading that is under way
  nudge = () => {}, // ends its wait for the next turn
  names = null,
  left; // what settled() says of the same names
const feed = { at: null, error: null, orders: null, calls: null };
// Whether the TOS cannot be read and the last orders, of the hour `at`, have missed two turns. If
// none has come, `at` is null and the first fault is enough.
export const overdue = (at) =>
  Boolean(feed.error) && Date.now() / 1000 - at > 2 * settings.live.source.every;
// The plan that «Empezar» gave, or else the one of QUAY_PLAN, or null. It is read from the disk
// each time. It throws with a broken file or if the one of QUAY_PLAN is not there.
export function plan() {
  const own = state.plan();
  if (own) return own;
  return QUAY_PLAN ? JSON.parse(readFileSync(QUAY_PLAN, "utf8")) : null;
}
// The plan that the assistant works on
const chosenPlan = () => state.draftPlan() ?? plan();
// The terminal of a plan, for its quays, cranes and blocks. One that is not valid does not stop the
// connector: the example takes its place and the log says so.
function ground(get = plan) {
  let own;
  try {
    own = validate(get() ?? preset());
  } catch (e) {
    console.error(
      `El plano no vale, y los nombres se comparan con los del de ejemplo. ${e.message}`,
    );
    own = preset();
  }
  return terminal(own);
}
// chosenPlan() for the browser. It is null without one, and also when it cannot be read or is not
// valid, so that the assistant opens all the same and another plan can be saved.
function soundPlan() {
  try {
    const own = chosenPlan();
    return own && validate(own);
  } catch {
    return null;
  }
}
// To call when the plan or what is live changes: `names` and `left` are made from both.
function dress() {
  const given = settings.live?.names ?? {},
    own = settings.live && known(ground());
  names = own ? translator(given, own) : null;
  left = own ? settled(given, own) : undefined;
}
// The names of the plan for what comes in. Without setting up, everything stays as it came.
export const named = {
  // `calls` only give names of ships, which an order may have as its origin or destination.
  jobs(rows, calls = []) {
    if (!names) return rows;
    const ships = shipNames([...rows.map((j) => j.vessel), ...calls.map((c) => c.name)]);
    return rows.map((j) => names.job(j, ships));
  },
  // It changes the quay, the bollards and the cranes, but never the name of the ship.
  calls: (rows) => (names ? rows.map((c) => names.call(c)) : rows),
  // The names that somebody left by hand, for the screens not to warn of them
  settled: () => left,
};
// The columns chosen in the assistant, as templates for what comes from a folder or by HTTP.
export const maps = () => chosen(settings.live ?? {});
// An empty one is of a step without files to choose from, and would fit any.
const chosen = ({ orders, calls }) =>
  [orders, calls]
    .filter((o) => Object.keys(o?.map ?? {}).length)
    .map(({ map }) => ({ name: "asistente", map }));
// Reads the database, turn after turn, until `signal` stops it. While the login fails the wait
// doubles, up to 6 hours, so as not to get the account locked.
// `give` hands over what is read, with its functions `calls` and `orders`.
async function follow(config, password, give, signal) {
  const at = { ...config.source, password };
  let told = "",
    tries = 0; // logins in a row that the database has not accepted
  while (!signal.aborted) {
    try {
      // Only a refused login stops the orders too. Any other fault of the calls is told at the end.
      let failed;
      const warn = (e) => (failed = explain(e, at)), // keeps the reason, and returns it
        { calls, skipped: lost } = await listCalls(config, password, warn).catch((e) => {
          if (refused(warn(e))) throw failed;
          return { calls: [], skipped: 0 };
        });
      if (signal.aborted) return;
      // Nothing at all is more likely a fault than an empty terminal: the last list stays.
      if (calls.length) give.calls(calls);
      const { jobs, skipped } = await readOrders(config, password);
      if (signal.aborted) return;
      if (jobs.length) give.orders(jobs);
      if (failed) throw failed;
      Object.assign(feed, {
        at: Date.now() / 1000,
        error: null,
        orders: jobs.length,
        calls: calls.length,
        skipped: Object.values(skipped).reduce((a, b) => a + b, lost),
      });
      if (told) console.log("TOS: vuelve a leerse.");
      told = "";
      tries = 0;
    } catch (e) {
      if (signal.aborted) return;
      const error = explain(e, at),
        { message, text: said, values } = error;
      tries = refused(error) ? tries + 1 : 0;
      feed.error = { text: said, values };
      if (told !== message) console.error(`TOS: no se ha podido leer. ${message}`);
      told = message;
    }
    const pause = Math.min(6 * 3600, config.source.every * 2 ** tries);
    await new Promise((done) => {
      nudge = done;
      setTimeout(done, pause * 1000).unref();
    });
  }
}
// Starts what is live, and stops first what was running. The time zone changes for the whole
// process, even when nothing is read from here.
function run(give) {
  turning?.abort();
  nudge();
  Object.assign(feed, { at: null, error: null, orders: null, calls: null });
  const { live: config } = settings;
  if (config?.terminal?.zone) process.env.TZ = config.terminal.zone;
  dress();
  turning = new AbortController();
  const { signal } = turning,
    { kind, folder } = config?.source ?? {};
  if (kind === "db") follow(config, secretOf(config.source, "live")?.password, give, signal);
  if (kind === "folder" && folder !== QUAY_FOLDER) {
    console.log(`Carpeta vigilada ${folder}`);
    watch(folder, give.text, { signal });
  }
}

// ---- Requests of the assistant
// What the browser gets of each datum: its first 120 characters.
const cell = (v) => String(v ?? "").slice(0, 120),
  // Rows as arrays, in the order of the headers.
  asRows = (rows, headers) => rows.map((r) => headers.map((h) => cell(r[h])));
// The draft as it is on the disk, in a copy that can be changed.
const current = () => state.settings().draft;
// Saves steps of the draft. One that is undefined has to be done again. If the disk fails, none
// changes.
function keep(steps) {
  const next = { ...settings, draft: { ...settings.draft, ...steps } };
  state.saveSettings(next);
  settings = next;
}
const actions = {
  // Only the draft: the screens get this plan with «Empezar». { discard: true } goes back to theirs.
  plan: (body) => (body.discard ? state.dropDraftPlan() : state.saveDraftPlan(validate(body))),
  // The connector goes on with its time zone until «Empezar».
  terminal: (body) => keep({ terminal: shape.terminal(body) }),
  // The password goes to a file of its own. It may come empty while the connection is the saved
  // one.
  source(body) {
    const at = shape.source(body),
      draft = at.kind === "db" && { password: passwordFor(at, body.password), lock: lock(at) },
      before = current().source,
      // Other data have other columns.
      other = before && (before.kind !== at.kind || before.engine !== at.engine);
    keep({ source: at, ...(other && { orders: undefined, calls: undefined }) });
    if (draft) state.saveSecrets({ ...state.secrets(), draft });
  },
  // Tries the connection of the screen without saving it, and says whether its user could write.
  async test(body) {
    const at = shape.source(body);
    if (at.kind !== "db") return {};
    at.password = passwordFor(at, body.password);
    try {
      return { writes: await canWrite({ ...at, wait: 10000 }) };
    } catch (e) {
      throw explain(e, at);
    }
  },
  // It goes after `source`, which says whether there is a query and of which database.
  orders: (body) => keep({ orders: shape.orders(body, current()) }),
  // After `source` too.
  calls: (body) => keep({ calls: shape.calls(body, current()) }),
  // What has already come keeps its names until «Empezar».
  names: (body) => keep({ names: shape.names(body) }),
  // Up to 20 rows to choose the columns on, with the query of the screen even if it is not saved.
  async sample({ kind, sql, file }) {
    if (!["orders", "calls"].includes(kind)) throw fault("Hay un dato no válido.");
    const draft = current(),
      config = { ...draft, [kind]: { ...draft[kind], sql } },
      found = await read(kind, config, secretOf(draft.source)?.password, 20, file ?? ""),
      rows = found.rows.slice(0, 20);
    // Twenty thousand like these would not fit in the memory of the connector. A file has its limit.
    if (draft.source.kind === "db" && JSON.stringify(rows).length > 5000 * (rows.length + 1))
      throw fault("Cada fila trae demasiado texto. Pide solo las columnas que se van a usar.");
    return {
      headers: found.headers,
      rows: asRows(rows, found.headers),
      file: found.file,
      files: found.files,
    };
  },
  // The names in the data of the draft, up to `maxNames` of each kind, with how many times each one
  // comes. From a folder it only reads the sample file.
  async found() {
    const draft = current(),
      password = secretOf(draft.source)?.password,
      { calls } = await listCalls(draft, password),
      { jobs } = await readOrders(draft, password);
    return { names: collect(jobs, calls), orders: jobs.length, calls: calls.length };
  },
  // What would be seen with the draft, without making it live. An order is `placed` with one of its
  // ends on the plan, and `lost` are the 12 places that the plan lacks and come the most.
  async check() {
    const draft = current();
    if (!draft.source || draft.source.kind === "none") return { none: true };
    const secrets = state.secrets(),
      password = secretOf(draft.source)?.password,
      G = ground(chosenPlan),
      plan = known(G),
      own = translator(draft.names ?? {}, plan),
      spots = placesOf(plan);
    const read = await listCalls(draft, password),
      { total, jobs, skipped } = await readOrders(draft, password),
      ships = shipNames([...jobs.map((j) => j.vessel), ...read.calls.map((c) => c.name)]),
      lost = new Map();
    // The same login works for what is live, which may be waiting for hours after a refusal.
    if (feed.error && isDeepStrictEqual(secrets.draft, secrets.live)) nudge();
    let placed = 0;
    for (const j of jobs) {
      const ends = [j.origin, j.destination].map((v) => own.place(v, j.vessel, ships));
      if (ends.some((e) => findPlace(e.to, spots))) placed++;
      for (const e of ends) if (!e.ok) lost.set(e.to, (lost.get(e.to) ?? 0) + 1);
    }
    const calls = read.calls.map((c) => own.call(c)),
      // The ones that the berth plan would draw
      atQuay = listed(calls, quaysOf(G)).filter((c) => !c.loose);
    return {
      orders: { total, good: jobs.length, placed, skipped },
      calls: {
        total: read.total,
        good: calls.length,
        placed: atQuay.length,
        skipped: read.skipped,
      },
      lost: [...lost].sort((a, b) => b[1] - a[1]).slice(0, 12),
    };
  },
};
// Whether two sources are the same place. What is read there and how often do not count.
const same = (a, b) => a.kind === b.kind && a.folder === b.folder && lock(a) === lock(b);
// «Empezar»: the draft becomes what is live, with its password, and its plan the one of every
// screen. From now on that source is read. If it is another one, the orders and calls of the last
// one go away first. If the disk fails, what was live goes on, to try again.
function start(give) {
  const { draft, live: before } = settings;
  if (!draft.source) throw fault("Falta elegir de dónde se leen los datos.");
  if (draft.source.kind !== "none" && !(draft.orders && draft.calls))
    throw fault("Falta el paso de las órdenes o el de los atraques.");
  // Without a database there is none: its password is no longer needed.
  const secret = secretOf(draft.source),
    next = { draft, live: structuredClone(draft) };
  // Until the settings are saved, what was live needs its password and its plan.
  state.keepPlan();
  state.saveSettings(next);
  state.saveSecrets({ draft: secret, live: secret });
  state.publishPlan();
  settings = next;
  if (before && !same(before.source, draft.source)) give.forget();
  else if (before && draft.calls?.skip && !before.calls?.skip) give.unlisted();
  run(give);
  give.renamed();
}
// Whether it is set up, here or with variables. If not, the page opens the assistant by itself on
// each computer, until it is closed there.
const ready = () => Boolean(settings.live || QUAY_FOLDER || QUAY_PLAN || QUAY_MAPPING);

// Answers a request to /api/setup. `give` is where the data go once it is live. Without the key it
// only says whether it is set up and the name of the terminal.
export async function answer(req, path, body, give) {
  const action = path.slice("/api/setup/".length),
    typed = req.headers["x-quay-setup"];
  if (req.method === "GET" && path === "/api/setup" && typed === undefined)
    return { ready: ready(), name: settings.live?.terminal?.name ?? "" };
  if (!state.isKey(typed)) throw fault("Esa no es la clave de instalación.", undefined, 401);
  if (req.method === "GET" && path === "/api/setup")
    return {
      ready: ready(),
      live: Boolean(settings.live),
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      draft: settings.draft,
      password: Boolean(secretOf(settings.draft.source ?? {})),
      plan: soundPlan(),
      waiting: Boolean(settings.live) && state.hasDraftPlan(),
      folder: QUAY_FOLDER || "/srv/openterminal/tos",
      templates,
      drivers: Object.fromEntries(
        Object.keys(engines).map((e) => [e, hasDriver(e) ? "" : install(e)]),
      ),
      feed,
    };
  if (req.method !== "POST") throw fault("Ruta no encontrada", undefined, 404);
  let sent;
  try {
    sent = JSON.parse((await body()) || "{}");
  } catch (e) {
    if (e.status) throw e;
  }
  if (!sent || typeof sent !== "object" || Array.isArray(sent))
    throw fault("Hay un dato no válido.");
  if (action === "start") {
    start(give);
    return {};
  }
  if (!Object.hasOwn(actions, action)) throw fault("Ruta no encontrada", undefined, 404);
  return (await actions[action](sent)) ?? {};
}
// To call once, when the connector starts. It goes on with what was live and says in the log where
// the key is. A fault in either of them does not stop the connector.
export function begin(give) {
  // What an earlier version saved may no longer be valid. That is put right in the browser.
  try {
    if (settings.live) run(give);
  } catch (e) {
    console.error(`No se ha podido poner en marcha. ${e.message}`);
  }
  try {
    const key = state.openKey();
    // Once it is running the key is only in its file. The same without a terminal: the log of a
    // service is kept for long and more people read it.
    console.log(
      settings.live || !process.stdout.isTTY
        ? `Clave de instalación en ${state.keyFile}`
        : `Clave de instalación ${key}, guardada en ${state.keyFile}`,
    );
  } catch (e) {
    console.error(`Sin «Poner en marcha»: no se puede escribir en ${state.folder}. ${e.message}`);
  }
}
