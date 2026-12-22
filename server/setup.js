// Setting up from the browser: plan, connection to the TOS, columns and names. The assistant
// works on a draft. «Empezar» makes it live and from then on the TOS is read every turn.
import { accessSync, constants, readFileSync, statSync } from "node:fs";
import { lstat, readdir, readFile } from "node:fs/promises";
import { isAbsolute, join, relative } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import {
  decode,
  fields,
  guess,
  maxOrders,
  maxSize,
  normalise,
  parseInput,
  required,
} from "../src/model/adapter.js";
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
  shipNames,
  slots,
  translator,
} from "../src/model/names.js";
import { callAliases, callFields, callMap, readCalls } from "../src/model/schedule.js";
import { engines, readOnly, readTables } from "../src/model/sql.js";
import { watch } from "./folder.js";
import * as state from "./state.js";
import { canWrite, explain, hasDriver, install, query, usable } from "./tos.js";

const { QUAY_FOLDER, QUAY_PLAN, QUAY_MAPPING } = process.env,
  template = (name) => readFileSync(new URL(`sql/${name}.sql`, import.meta.url), "utf8").trim(),
  bare = (sql) => sql.replace(/^--.*\n/gm, ""),
  templates = {
    // The assistant already tells which columns the views have.
    views: { orders: bare(template("vista-ordenes")), calls: bare(template("vista-escalas")) },
    n4: { orders: template("n4-ordenes"), calls: template("n4-escalas") },
  };
export const maxBody = 300_000;

// ---- What each step may save
const text = (v, max, form = /^[^\p{Cc}]*$/u) => {
  if (typeof v !== "string" || v.length > max || !form.test(v))
    throw fault("Hay un dato no válido.");
  return v.trim();
};
const whole = (v, min, max) => {
  if (!Number.isInteger(v) || v < min || v > max) throw fault("Hay un dato no válido.");
  return v;
};
const list = (v, max) => {
  if (!Array.isArray(v) || v.length > max) throw fault("Hay un dato no válido.");
  return v;
};
const columns = (map, allowed) =>
  Object.fromEntries(allowed.flatMap((f) => (map?.[f] ? [[f, text(map[f], 120)]] : [])));
function checkFolder(path) {
  if (!isAbsolute(path)) throw fault("Escribe la ruta entera de la carpeta, desde la raíz.");
  let info;
  try {
    info = statSync(path);
  } catch {}
  if (!info?.isDirectory()) throw fault("No existe la carpeta {path} en el servidor.", { path });
  const inside = relative(state.folder, path);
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
  terminal({ name, zone }) {
    try {
      new Intl.DateTimeFormat("es", { timeZone: zone });
    } catch {
      throw fault("No existe esa zona horaria.");
    }
    return { name: text(name, 60), zone: text(zone, 60) };
  },
  source(v) {
    if (v.kind === "none") return { kind: "none" };
    if (v.kind === "folder") return { kind: "folder", folder: checkFolder(text(v.folder, 400)) };
    if (v.kind !== "db" || !Object.hasOwn(engines, v.engine)) throw fault("Hay un dato no válido.");
    const at = {
      kind: "db",
      engine: v.engine,
      host: text(v.host, 200, /^[\w.:-]*$/),
      port: whole(Number(v.port) || engines[v.engine].port, 1, 65535),
      database: text(v.database, 120, /^[\w.$# -]*$/),
      schema: text(v.schema ?? "", 120, /^[\w$#]*$/),
      user: text(v.user, 120),
      tls: Boolean(v.tls),
      trust: Boolean(v.tls && v.trust),
      reads: ["views", "n4", "own"].includes(v.reads) ? v.reads : "views",
      tables: readTables(text(v.tables ?? "", 4000)).join(", "),
      every: whole(Number(v.every) || 60, 15, 3600),
    };
    if (!at.host || !at.database || !at.user)
      throw fault("Rellena el servidor, la base y el usuario.");
    return at;
  },
  orders: (v, draft) => ({
    sql: draft.source?.kind === "db" ? readOnly(v.sql, draft.source.engine) : "",
    file: text(v.file ?? "", 300),
    map: columns(v.map, fields),
  }),
  calls: (v, draft) =>
    v.skip
      ? { skip: true }
      : {
          sql: draft.source?.kind === "db" ? readOnly(v.sql, draft.source.engine) : "",
          file: text(v.file ?? "", 300),
          map: columns(v.map, callFields),
        },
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
function passwordFor(at, typed) {
  if (typeof typed === "string" && typed) return text(typed, 200);
  const { draft } = state.secrets();
  if (draft?.lock === lock(at)) return draft.password;
  throw fault("Escribe la contraseña del usuario.");
}

// ---- Reading, from the database or from the files of the folder
const readable = /^[^.~].*\.(csv|tsv|txt|json)$/i;
async function filesIn(folder) {
  const found = [];
  for (const place of ["", "leidos"])
    for (const name of await readdir(join(folder, place)).catch(() => [])) {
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
async function readSample(kind, { source, calls }, file) {
  const names = await filesIn(source.folder),
    saved = calls?.map ? [{ name: "asistente", map: calls.map }] : [];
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
// The columns that were chosen, or the usual names when there was no row to choose from.
function mapping(map, headers, aliases) {
  if (!Object.keys(map ?? {}).length) return guess(headers, aliases);
  for (const name of Object.values(map))
    if (!headers.includes(name)) throw fault("Ya no llega la columna {name}.", { name });
  return map;
}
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
  const { rows: good, skipped } = usable(rows, map);
  const jobs = good.flatMap((r) => {
    try {
      return normalise({ rows: [r], headers }, map);
    } catch {
      skipped.other++;
      return [];
    }
  });
  return { total: rows.length, jobs, skipped };
}
async function listCalls(config, password) {
  if (config.calls?.skip || !config.calls) return { total: 0, calls: [], skipped: 0 };
  const { rows, headers } = await read("calls", config, password, 5000);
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

// ---- What is live
let settings = state.settings(),
  turning = null, // stops the reading that is under way
  names = null;
const feed = { at: null, error: null, orders: null, calls: null };
export const live = () => settings.live;
export function plan() {
  const own = state.plan();
  if (own) return own;
  return QUAY_PLAN ? JSON.parse(readFileSync(QUAY_PLAN, "utf8")) : null;
}
function places() {
  let own;
  try {
    own = validate(plan() ?? preset());
  } catch {
    own = preset();
  }
  return known(terminal(own));
}
function dress() {
  names = settings.live ? translator(settings.live.names ?? {}, places()) : null;
}
// The names of the plan for what comes in. Without setting up, everything stays as it came.
export const named = {
  jobs(rows, calls = []) {
    if (!names) return rows;
    const ships = shipNames([...rows.map((j) => j.vessel), ...calls.map((c) => c.name)]);
    return rows.map((j) => names.job(j, ships));
  },
  calls: (rows) => (names ? rows.map((c) => names.call(c)) : rows),
};
export function maps() {
  const { orders, calls } = settings.live ?? {};
  return [orders, calls]
    .filter((o) => Object.keys(o?.map ?? {}).length)
    .map(({ map }) => ({ name: "asistente", map }));
}
// `give` hands over what is read: { orders, calls, text }.
async function follow(config, password, give, signal) {
  let told = "";
  while (!signal.aborted) {
    try {
      const { calls, skipped: lost } = await listCalls(config, password),
        { jobs, skipped } = await readOrders(config, password);
      if (signal.aborted) return;
      // Nothing at all is more likely a fault than an empty terminal: the last list stays.
      if (calls.length) give.calls(calls);
      if (jobs.length) give.orders(jobs);
      Object.assign(feed, {
        at: Date.now() / 1000,
        error: null,
        orders: jobs.length,
        calls: calls.length,
        skipped: Object.values(skipped).reduce((a, b) => a + b, lost),
      });
      if (told) console.log("TOS · Vuelve a leerse.");
      told = "";
    } catch (e) {
      if (signal.aborted) return;
      const { message, text: said, values } = explain(e, { ...config.source, password });
      feed.error = { text: said, values };
      if (told !== message) console.error(`TOS · No se ha podido leer. ${message}`);
      told = message;
    }
    await wait(config.source.every * 1000, undefined, { signal, ref: false }).catch(() => {});
  }
}
function run(give) {
  turning?.abort();
  Object.assign(feed, { at: null, error: null, orders: null, calls: null });
  const { live: config } = settings;
  if (config?.terminal?.zone) process.env.TZ = config.terminal.zone;
  dress();
  turning = new AbortController();
  const { signal } = turning,
    { kind, folder } = config?.source ?? {};
  if (kind === "db") follow(config, state.secrets().live?.password, give, signal);
  if (kind === "folder" && folder !== QUAY_FOLDER) {
    console.log(`Carpeta vigilada ${folder}`);
    watch(folder, give.text, { signal });
  }
}

// ---- Requests of the assistant
const cell = (v) => String(v ?? "").slice(0, 120),
  asRows = (rows, headers) => rows.map((r) => headers.map((h) => cell(r[h])));
const current = () => state.settings().draft;
function keep(section, value) {
  settings = { ...settings, draft: { ...settings.draft, [section]: value } };
  state.saveSettings(settings);
}
const actions = {
  plan(body) {
    state.savePlan(validate(body));
    dress();
  },
  terminal: (body) => keep("terminal", shape.terminal(body)),
  source(body) {
    const at = shape.source(body);
    if (at.kind === "db") {
      const password = passwordFor(at, body.password);
      state.saveSecrets({ ...state.secrets(), draft: { password, lock: lock(at) } });
    }
    const before = current().source;
    keep("source", at);
    // Other data have other columns.
    if (before && (before.kind !== at.kind || before.engine !== at.engine))
      for (const k of ["orders", "calls"]) keep(k, undefined);
  },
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
  orders: (body) => keep("orders", shape.orders(body, current())),
  calls: (body) => keep("calls", shape.calls(body, current())),
  names: (body) => keep("names", shape.names(body)),
  async sample({ kind, sql, file }) {
    if (!["orders", "calls"].includes(kind)) throw fault("Hay un dato no válido.");
    const draft = current(),
      config = { ...draft, [kind]: { ...draft[kind], sql } },
      found = await read(kind, config, state.secrets().draft?.password, 20, file ?? "");
    return {
      headers: found.headers,
      rows: asRows(found.rows.slice(0, 20), found.headers),
      file: found.file,
      files: found.files,
    };
  },
  async found() {
    const draft = current(),
      password = state.secrets().draft?.password,
      { calls } = await listCalls(draft, password),
      { jobs } = await readOrders(draft, password);
    return { names: collect(jobs, calls), orders: jobs.length, calls: calls.length };
  },
  async check() {
    const draft = current();
    if (!draft.source || draft.source.kind === "none") return { none: true };
    const password = state.secrets().draft?.password,
      plan = places(),
      own = translator(draft.names ?? {}, plan),
      spots = placesOf(plan);
    const read = await listCalls(draft, password),
      { total, jobs, skipped } = await readOrders(draft, password),
      ships = shipNames([...jobs.map((j) => j.vessel), ...read.calls.map((c) => c.name)]),
      lost = new Map();
    let placed = 0;
    for (const j of jobs) {
      const ends = [j.origin, j.destination].map((v) => own.place(v, j.vessel, ships));
      if (ends.some((e) => findPlace(e.to, spots))) placed++;
      for (const e of ends) if (!e.ok) lost.set(e.to, (lost.get(e.to) ?? 0) + 1);
    }
    const calls = read.calls.map((c) => own.call(c)),
      atQuay = calls.filter((c) => {
        const quay = plan.quays.find((q) => q.name === c.quay) ?? plan.quays[0];
        return (
          (c.etb ?? c.ata ?? c.eta) &&
          (c.atd ?? c.etd) &&
          [c.bollardFrom, c.bollardTo].every((id) => quay?.bollards.includes(id))
        );
      });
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
function start(give) {
  const { draft } = settings;
  if (!draft.source) throw fault("Falta elegir de dónde se leen los datos.");
  if (draft.source.kind !== "none" && !(draft.orders && draft.calls))
    throw fault("Falta el paso de las órdenes o el de los atraques.");
  const { draft: secret } = state.secrets();
  state.saveSecrets({ draft: secret, live: secret });
  settings = { draft, live: structuredClone(draft) };
  state.saveSettings(settings);
  run(give);
  give.renamed();
}
const ready = () => Boolean(settings.live || QUAY_FOLDER || QUAY_PLAN || QUAY_MAPPING);

// Answers a request to /api/setup. `give` is where the data go once it is live.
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
      password: Boolean(state.secrets().draft),
      plan: Boolean(plan()),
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
export function begin(give) {
  if (settings.live) run(give);
  try {
    const key = state.openKey();
    // Once it is running the key is only in its file.
    console.log(
      settings.live
        ? `Clave de instalación en ${state.keyFile}`
        : `Clave de instalación ${key} · guardada en ${state.keyFile}`,
    );
  } catch (e) {
    console.error(`Sin «Poner en marcha»: no se puede escribir en ${state.folder}. ${e.message}`);
  }
}
