// The assistant that sets up the terminal, against a PostgreSQL in memory that plays the TOS.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { explain, install, usable } from "../server/tos.js";
import { guess } from "../src/model/adapter.js";
import { preset } from "../src/model/layout.js";

const base = mkdtempSync(join(tmpdir(), "openterminal-marcha-")),
  secret = "Secreta-inventada_7",
  token = "prueba";
writeFileSync(join(base, "index.html"), "<!doctype html><title>Prueba</title>");
test.after(() => rmSync(base, { recursive: true }));

const freePort = () =>
  new Promise((done) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
const running = new Set();
test.after(() => Promise.all([...running].map((stop) => stop())));
async function start(state, extra = {}) {
  const port = await freePort(),
    child = spawn(
      process.execPath,
      [fileURLToPath(import.meta.resolve("../server/connector.js"))],
      {
        env: {
          PATH: process.env.PATH,
          HOME: base,
          PORT: String(port),
          QUAY_TOKEN: token,
          QUAY_STATE: join(base, state),
          OPENTERMINAL_WEB: `${base}/`,
          TZ: "UTC",
          ...extra,
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
  let said = "";
  for (const out of [child.stdout, child.stderr]) out.on("data", (d) => (said += d));
  for (let i = 0; i < 600 && !said.includes("Hora de la terminal"); i++) await wait(50);
  const url = `http://127.0.0.1:${port}`,
    stop = () =>
      new Promise((done) => {
        running.delete(stop);
        child.once("exit", done);
        if (!child.kill()) done(); // it had already died
      }),
    server = {
      stop,
      port: String(port),
      said: () => said,
      key: "",
      answers: "",
      async get(path, headers = {}) {
        const res = await fetch(url + path, { headers: { "x-quay-client": "viewer", ...headers } }),
          text = await res.text();
        server.answers += text;
        return { status: res.status, headers: res.headers, data: text && JSON.parse(text) };
      },
      async ask(action, body, key = server.key) {
        const res = await fetch(`${url}/api/setup${action ? `/${action}` : ""}`, {
            method: action ? "POST" : "GET",
            headers: { "x-quay-client": "viewer", "x-quay-setup": key },
            ...(action && { body: JSON.stringify(body ?? {}) }),
          }),
          text = await res.text();
        server.answers += text;
        return { status: res.status, data: JSON.parse(text) };
      },
      post: (rows) =>
        fetch(`${url}/api/jobs`, {
          method: "POST",
          headers: { authorization: `Bearer ${token}` },
          body: typeof rows === "string" ? rows : JSON.stringify(rows),
        }),
      async jobs() {
        return (await server.get("/api/jobs")).data.jobs;
      },
    };
  running.add(stop);
  const file = join(base, state, "clave-instalacion");
  if (existsSync(file)) server.key = readFileSync(file, "utf8").trim();
  return server;
}
const mode = (...path) => (statSync(join(base, ...path)).mode & 0o777).toString(8);

const tos = await PGlite.create();
await tos.exec(`
  CREATE TABLE jobs (id text, type text, container text, origin text, destination text, equipment text, status text, vessel text);
  INSERT INTO jobs VALUES
    ('1', 'DSCH', 'MSCU1234566', 'ROSA', 'A030804', 'QC-3', 'PLANNED', 'ROSA'),
    ('2', 'LOAD', 'MSCU1234567', 'A021101', 'ROSA', 'QC-9', 'COMPLETE', 'ROSA'),
    ('3', 'RECV', 'MSCU1234568', 'GATE 1', 'Z990101', 'ITV 7', 'HOLD', NULL),
    ('4', 'YARD', 'MAL', 'A021101', 'A021102', 'YC A02', 'PLANNED', NULL);
  CREATE VIEW ot_ordenes AS SELECT * FROM jobs;
  CREATE TABLE ot_escalas (vessel text, eta timestamp, etd timestamp, ata timestamp, quay text,
    "bollardFrom" text, "bollardTo" text, cranes text, service text);
  INSERT INTO ot_escalas VALUES
    ('ROSA', '2099-12-22 06:00', '2099-12-22 20:00', NULL, 'BERTH 1', '2', '12', 'QC-1; QC-2', 'MEDEX');`);
const dock = new PGLiteSocketServer({ db: tos, host: "127.0.0.1", port: await freePort() });
await dock.start();
test.after(() => dock.stop());
const source = {
  kind: "db",
  engine: "postgres",
  host: "127.0.0.1",
  port: dock.port,
  database: "postgres",
  user: "openterminal_lectura",
  tls: false,
  every: 15,
};

test("Sin configurar arranca igual, y solo se entra con la clave de instalación", async () => {
  const server = await start("vacio");
  assert.deepEqual((await server.get("/api/setup")).data, { ready: false, name: "" });
  assert.equal((await server.get("/api/setup", { "x-quay-client": "otra web" })).status, 404);
  assert.equal((await server.get("/api/plan")).status, 204);
  assert.deepEqual(await server.jobs(), []);
  assert.match(server.key, /^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/);
  // The log of a service is kept for long and more people read it.
  assert.ok(server.said().includes(join(base, "vacio", "clave-instalacion")));
  assert.ok(!server.said().includes(server.key), "la clave no sale en el registro");
  assert.equal(mode("vacio", "clave-instalacion"), "600");
  assert.equal(mode("vacio"), "700");
  for (const key of ["", token, "AAAA-AAAA-AAAA-AAAA-AAAA"])
    for (const action of ["", "test", "start", "plan"])
      assert.equal((await server.ask(action, {}, key)).status, 401, `${key} ${action}`);
  assert.equal((await server.ask("", null, server.key.toLowerCase())).status, 200);
  assert.equal((await server.ask("nada")).status, 404);
  assert.equal((await server.ask("constructor")).status, 404);
  assert.equal((await server.ask("plan", { relleno: "x".repeat(400000) })).status, 413);
  // What comes in without names set up stays as it was.
  const row = { id: "1", container: "MSCU1234566", origin: "a3", destination: "GATE1" };
  await server.post([row]);
  assert.equal((await server.jobs())[0].origin, "a3");
  await server.stop();
});

test("Una clave escrita a mano se cierra a los demás usuarios, y una corta no abre", async () => {
  for (const [name, key, status] of [
    ["a-mano", "clave-escrita-a-mano-1", 200],
    ["corta", "ABCD", 401],
  ]) {
    mkdirSync(join(base, name));
    writeFileSync(join(base, name, "clave-instalacion"), `${key}\n`, { mode: 0o644 });
    const server = await start(name);
    assert.equal((await server.ask("", null, key)).status, status, key);
    assert.equal(mode(name, "clave-instalacion"), "600");
    await server.stop();
  }
});

test("La carpeta de los ajustes no vale como carpeta del TOS, ni con otro nombre", async () => {
  const server = await start("propia"),
    own = join(base, "propia"),
    other = join(base, "enlace");
  symlinkSync(own, other);
  for (const folder of [own, other, `/proc/self/root${own}`]) {
    const { status, data } = await server.ask("source", { kind: "folder", folder });
    assert.equal(status, 400, folder);
    assert.match(data.error, /guarda los ajustes|No existe la carpeta/, folder);
  }
  await server.stop();
});

test("Con ajustes por variables no se abre solo", async () => {
  const inbox = join(base, "entrada");
  mkdirSync(inbox);
  const server = await start("variables", { QUAY_FOLDER: inbox });
  assert.equal((await server.get("/api/setup")).data.ready, true);
  await server.stop();
});

test("Con los ajustes dañados arranca y los aparta", async () => {
  mkdirSync(join(base, "roto"), { mode: 0o700 });
  writeFileSync(join(base, "roto", "ajustes.json"), '{"draft":{},"li');
  const server = await start("roto");
  assert.equal((await server.get("/api/setup")).data.ready, false);
  assert.match(server.said(), /ajustes\.json está dañado/);
  assert.ok(existsSync(join(base, "roto", "ajustes.json.roto")));
  writeFileSync(join(base, "roto", "tos-clave.json"), '{"draft":{"password":Secreta-7Kx9}}');
  assert.equal((await server.ask("", null)).status, 200);
  assert.match(server.said(), /tos-clave\.json está dañado/);
  assert.doesNotMatch(server.said(), /Secreta/);
  await server.stop();
});

test("Una fila que no vale no deja fuera a las demás", () => {
  const row = { id: "1", container: "MSCU1234566", origin: "A", destination: "B", bollardFrom: "" },
    rows = [row, { ...row, id: "2", bollardFrom: "3" }, { ...row, id: "3" }, row],
    { jobs, rows: good, skipped } = usable(rows, guess(Object.keys(row)));
  assert.deepEqual(
    [jobs.map((j) => j.id), good.map((r) => r.id)],
    [
      ["1", "3"],
      ["1", "3"],
    ],
  );
  assert.deepEqual([skipped.other, skipped.repeated], [1, 1]);
  // One that only says an end is good, and one that says none is not.
  const half = usable(
    [row, { ...row, id: "2", destination: null }, { ...row, id: "3", origin: "", destination: "" }],
    guess(Object.keys(row)),
  );
  assert.deepEqual(
    half.jobs.map((j) => j.destination),
    ["B", "Sin indicar"],
  );
  assert.equal(half.skipped.incomplete, 1);
  // A base may say with yes or no, or with a long text, whether a container is dangerous.
  const told = [true, false, "UN1993, ".repeat(40), null].map((hazardous, i) => ({
      ...row,
      id: `${i}`,
      hazardous,
    })),
    all = usable(told, guess(Object.keys(told[0])));
  assert.deepEqual([all.jobs.length, all.skipped.other], [4, 0]);
});

// The bridge, which reads the database in memory unless `extra` says another
function bridge(extra, ...args) {
  const file = (name, sql) => {
    writeFileSync(join(base, name), sql);
    return join(base, name);
  };
  return spawn(
    process.execPath,
    [fileURLToPath(import.meta.resolve("../server/bridge.js")), ...args],
    {
      env: {
        PATH: process.env.PATH,
        QUAY_TOKEN: token,
        TOS_DB: "postgres",
        TOS_HOST: "127.0.0.1",
        TOS_PORT: String(dock.port),
        TOS_NAME: "postgres",
        TOS_USER: "openterminal_lectura",
        TOS_PASSWORD: secret,
        TOS_ORDERS: file("ordenes.sql", "SELECT * FROM ot_ordenes"),
        TOS_CALLS: file("escalas.sql", "SELECT * FROM ot_escalas"),
        ...extra,
      },
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
}

test("El puente lee lo que puede y no acepta cualquier espera", async () => {
  const server = await start("puente"),
    bad = join(base, "mal.sql"),
    run = (extra) =>
      new Promise((done) => {
        const child = bridge({ PORT: server.port, ...extra }, "--once");
        let said = "";
        child.stderr.on("data", (d) => (said += d));
        child.once("exit", (code) => done([code, said]));
      });
  // Without the orders, the calls still come in.
  writeFileSync(bad, "SELECT * FROM no_existe");
  const [failed, why] = await run({ TOS_ORDERS: bad });
  await tos.exec("ROLLBACK");
  assert.deepEqual([failed, /no_existe/.test(why)], [1, true]);
  assert.equal((await server.get("/api/ships")).data.calls.length, 1);
  for (const TOS_EVERY of ["", "1", "86400"]) assert.deepEqual(await run({ TOS_EVERY }), [0, ""]);
  assert.equal((await server.jobs()).length, 3);
  for (const TOS_EVERY of ["60s", "0", "1,5", "86401"])
    assert.match((await run({ TOS_EVERY }))[1], /TOS_EVERY tiene que ser/);
  // An empty answer leaves the screens as they were, and one that is too long is told.
  writeFileSync(bad, "SELECT * FROM ot_ordenes WHERE false");
  assert.deepEqual(await run({ TOS_ORDERS: bad }), [0, ""]);
  assert.equal((await server.jobs()).length, 3);
  writeFileSync(bad, "SELECT o.* FROM ot_ordenes o, generate_series(1, 5001)");
  assert.match((await run({ TOS_ORDERS: bad }))[1], /más de 20000 filas/);
  await server.stop();
});

// A database that turns everybody away and, once it is `open`, is the one in memory
async function guarded() {
  const why = Buffer.from("SFATAL\0C28P01\0Mno\0\0"),
    size = Buffer.alloc(4),
    own = { tries: [], open: false };
  size.writeInt32BE(why.length + 4);
  const door = createServer((s) => {
    s.on("error", () => {});
    if (own.open) return s.pipe(connect(dock.port, "127.0.0.1").on("error", () => {})).pipe(s);
    s.once("data", () => {
      own.tries.push(performance.now());
      s.end(Buffer.concat([Buffer.from("E"), size, why]));
    });
  });
  await new Promise((done) => door.listen(0, "127.0.0.1", done));
  test.after(() => door.close());
  return Object.assign(own, { port: door.address().port });
}

test("Con la contraseña rechazada, el puente entra una vez por turno y cada vez espera más", async () => {
  const { port, tries } = await guarded(),
    child = bridge({ TOS_PORT: String(port), TOS_EVERY: "1" });
  for (let i = 0; i < 200 && tries.length < 3 && child.exitCode === null; i++) await wait(50);
  child.kill();
  const [a, b, c] = tries;
  assert.ok(b - a > 1900 && c - b > 3900, `a los ${tries.map((t) => Math.round(t - a))} ms`);
});

test("Con la contraseña rechazada, el conector espera cada vez más y avisa de que las órdenes son viejas", async () => {
  const { port, tries } = await guarded(),
    live = {
      // The assistant does not let it be so often.
      source: { ...source, port, every: 1 },
      orders: { sql: "SELECT * FROM ot_ordenes", map: {} },
      calls: { skip: true },
    },
    { engine, host, database, user, tls, trust } = live.source,
    // The connector only uses a password with the connection that it was saved for.
    lock = JSON.stringify([engine, host, port, database, user, tls, trust]);
  mkdirSync(join(base, "caducada"));
  for (const [name, value] of [
    ["ajustes", { draft: live, live }],
    ["tos-clave", { live: { password: secret, lock } }],
  ])
    writeFileSync(join(base, "caducada", `${name}.json`), JSON.stringify(value));
  const server = await start("caducada"),
    late = async () => (await server.get("/api/jobs")).headers.get("x-quay-overdue");
  await server.post([{ id: "9", container: "MSCU1234569", origin: "A02", destination: "GATE" }]);
  assert.equal(await late(), null);
  for (let i = 0; i < 200 && tries.length < 3; i++) await wait(50);
  const [a, b, c] = tries;
  assert.ok(b - a > 1900 && c - b > 3900, `a los ${tries.map((t) => Math.round(t - a))} ms`);
  assert.equal(await late(), "1");
  await server.stop();
});

test("Si falla la consulta de órdenes, las escalas se ven igual", async () => {
  const live = {
      source,
      orders: { sql: "SELECT * FROM no_existe", map: {} },
      calls: { sql: "SELECT * FROM ot_escalas", map: {} },
    },
    { engine, host, port, database, user, tls, trust } = source,
    lock = JSON.stringify([engine, host, port, database, user, tls, trust]);
  mkdirSync(join(base, "solo-escalas"));
  for (const [name, value] of [
    ["ajustes", { draft: live, live }],
    ["tos-clave", { live: { password: secret, lock } }],
  ])
    writeFileSync(join(base, "solo-escalas", `${name}.json`), JSON.stringify(value));
  const server = await start("solo-escalas"),
    calls = async () => (await server.get("/api/ships")).data.calls ?? [];
  for (let i = 0; i < 100 && !(await calls()).length; i++) await wait(50);
  assert.equal((await calls()).length, 1);
  await server.stop();
});

test("Una contraseña se guarda con sus espacios", async () => {
  const server = await start("espacios"),
    { status } = await server.ask("source", { ...source, password: " con espacios " });
  assert.equal(status, 200);
  const { draft } = JSON.parse(readFileSync(join(base, "espacios", "tos-clave.json"), "utf8"));
  assert.equal(draft.password, " con espacios ");
  await server.stop();
});

test("Si la base vuelve a dejar entrar, basta con comprobar para que se lea al momento", async () => {
  const at = await guarded(),
    server = await start("cuenta"),
    ok = async (action, body) => {
      const { status, data } = await server.ask(action, body);
      assert.equal(status, 200, `${action}: ${data.error}`);
      return data;
    };
  await ok("source", { ...source, port: at.port, password: secret });
  await ok("orders", { sql: "SELECT * FROM ot_ordenes", map: {} });
  await ok("calls", { skip: true });
  await ok("start");
  for (let i = 0; i < 200 && !(await ok("")).feed.error; i++) await wait(50);
  at.open = true;
  assert.equal((await ok("check")).orders.good, 3);
  // On its own it would try again half a minute after the refusal.
  for (let i = 0; i < 60 && !(await server.jobs()).length; i++) await wait(50);
  assert.equal((await server.jobs()).length, 3);
  assert.equal((await ok("")).feed.error, null);
  await server.stop();
});

test("De la base a la pantalla con los nombres del plano", async (t) => {
  let server = await start("base");
  const ok = async (action, body) => {
    const { status, data } = await server.ask(action, body);
    assert.equal(status, 200, `${action}: ${data.error}`);
    return data;
  };
  const no = async (action, body, text) => {
    const { status, data } = await server.ask(action, body);
    assert.equal(status, 400, action);
    assert.match(data.error, text);
  };

  await t.test("El plano y la hora son los mismos para todos", async () => {
    await no("terminal", { name: "Prueba", zone: "Europa/Ninguna" }, /zona horaria/);
    await ok("terminal", { name: "Prueba", zone: "Europe/Helsinki" });
    await no("plan", { quay: 5 }, /plano/);
    await ok("plan", preset());
    assert.equal((await ok("")).plan.quay, 620);
    assert.equal((await server.get("/api/plan")).status, 204, "sin empezar no lo ve nadie");
  });

  await t.test("La contraseña va en su fichero y con su conexión", async () => {
    await no("source", source, /contraseña/);
    const { writes } = await ok("test", { ...source, password: secret });
    assert.equal(writes, true, "el usuario de la base de prueba lo puede todo");
    await ok("source", { ...source, password: secret });
    assert.equal((await ok("")).password, true);
    assert.equal(mode("base", "tos-clave.json"), "600");
    assert.equal(mode("base", "ajustes.json"), "600");
    assert.ok(!readFileSync(join(base, "base", "ajustes.json"), "utf8").includes(secret));
    await ok("test", source);
    // Nobody can have it sent to another server or without encryption.
    await no("test", { ...source, host: "localhost" }, /Escribe la contraseña/);
    await no("test", { ...source, user: "otro" }, /Escribe la contraseña/);
    await no("test", { ...source, tls: true }, /Escribe la contraseña/);
    await no("test", { ...source, port: 1, password: secret }, /Nadie responde en 127\.0\.0\.1:1/);
    // What is wrong is said by its name, and the spaces around it do not count.
    await no("test", { ...source, host: "a b" }, /servidor sin espacios/);
    await no("test", { ...source, port: 70000 }, /puerto/);
    await no("test", { ...source, every: 10 }, /15 a 3600/);
    await ok("test", { ...source, host: "127.0.0.1 " });
  });

  await t.test("Solo se admiten consultas de lectura", async () => {
    for (const sql of [
      "DELETE FROM jobs",
      "SELECT 1; DELETE FROM jobs",
      "",
      "SELECT * INTO b FROM jobs",
    ]) {
      await no("sample", { kind: "orders", sql }, /./);
      await no("orders", { sql, map: {} }, /./);
    }
    // And what a function would write is stopped by the transaction.
    await tos.exec(
      `CREATE FUNCTION borra() RETURNS int LANGUAGE sql AS 'DELETE FROM jobs; SELECT 1'`,
    );
    await no("sample", { kind: "orders", sql: "SELECT borra() AS id" }, /escribir/);
    await tos.exec("ROLLBACK"); // PGlite has one session for all, and its connection may close late
    assert.equal((await tos.query("SELECT count(*)::int AS n FROM jobs")).rows[0].n, 4);
  });

  await t.test("Se ven unas filas y los nombres que traen", async () => {
    const sql = "SELECT * FROM ot_ordenes";
    const { headers, rows } = await ok("sample", { kind: "orders", sql });
    assert.deepEqual([headers[2], rows[0][2], rows.length], ["container", "MSCU1234566", 4]);
    const map = Object.fromEntries(headers.map((h) => [h, h]));
    await no("sample", { kind: "orders", sql: "SELECT * FROM no_existe" }, /Falta una tabla/);
    await tos.exec("ROLLBACK");
    const wide = "SELECT id, repeat('x', 30000) AS notes FROM jobs";
    await no("sample", { kind: "orders", sql: wide }, /demasiado texto/);
    await ok("calls", { sql: "SELECT * FROM ot_escalas", map: {} });
    const less = "SELECT id, container, origin, destination FROM ot_ordenes",
      many = "SELECT o.* FROM ot_ordenes o, generate_series(1, 5001)";
    for (const [query, text] of [
      [less, /Ya no llega la columna/],
      [many, /más de 20000 órdenes/],
    ]) {
      await ok("orders", { sql: query, map });
      await no("found", {}, text);
    }
    await ok("orders", { sql, map });
    const { names, orders, calls } = await ok("found");
    assert.deepEqual([orders, calls], [3, 1]);
    assert.deepEqual(
      names.equipment.map(([name]) => name),
      ["QC-3", "QC-9", "ITV 7", "QC-1", "QC-2"],
    );
    assert.ok(!names.place.some(([name]) => name === "ROSA"));
  });

  await t.test("Un listado de escalas sin límite de fechas se rechaza con su motivo", async () => {
    const many = (n) =>
      `SELECT 'B' || n AS vessel, now()::timestamp AS eta FROM generate_series(1, ${n}) n`;
    const calls = async (sql) => ok("calls", { sql, map: {} });
    await calls(many(5001));
    await no("check", {}, /más de 5000 escalas/);
    await calls(many(5000));
    assert.equal((await ok("check")).calls.good, 5000);
    await calls("SELECT * FROM ot_escalas");
  });

  await t.test("La comprobación cuenta lo que se sitúa y lo que falta", async () => {
    await no("names", { rules: { equipment: [{ from: "QC{z}", to: "a" }] } }, /Usa/);
    await ok("names", {
      tables: { equipment: { "QC-9": "STS-05" } },
      rules: { equipment: [{ from: "ITV{n}", to: "TT-{n:2}" }] },
      position: { mode: "chars", skip: 0, block: 3, bay: 2, row: 1, tier: 1 },
    });
    const seen = await ok("check");
    assert.deepEqual(
      [seen.orders.total, seen.orders.good, seen.orders.placed, seen.orders.skipped.container],
      [4, 3, 3, 1],
    );
    assert.deepEqual([seen.calls.good, seen.calls.placed], [1, 1]);
    assert.deepEqual(await server.jobs(), [], "todavía no se ha empezado");
  });

  await t.test("Al empezar, la lista y los atraques llevan los nombres del plano", async () => {
    await ok("start");
    assert.equal((await server.get("/api/plan")).data.quay, 620);
    for (let i = 0; i < 600 && !(await server.jobs()).length; i++) await wait(50);
    const [one, two, three] = await server.jobs();
    assert.deepEqual(
      [one.type, one.origin, one.destination, one.equipment, one.status],
      ["Descarga", "ROSA", "A03-08-0-4", "STS-03", "Pendiente"],
    );
    assert.equal(one.tos.destination, "A030804");
    assert.deepEqual([two.equipment, two.status], ["STS-05", "Completada"]);
    assert.deepEqual([three.origin, three.equipment, three.status], ["Puerta", "TT-07", "HOLD"]);
    const fleet = (await server.get("/api/ships")).data,
      [call] = fleet.calls;
    assert.equal(fleet.zone, "Europe/Helsinki");
    assert.equal(call.eta, Date.parse("2099-12-22T04:00Z") / 1000);
    assert.deepEqual(
      [call.quay, call.bollardFrom, call.bollardTo, call.cranes, call.service],
      ["Muelle 1", "B02", "B12", ["STS-01", "STS-02"], "MEDEX"],
    );
    // The orders that come by HTTP take the same names.
    await server.post([{ id: "9", container: "MSCU1234569", origin: "A2", destination: "GATE" }]);
    assert.equal((await server.jobs()).find((j) => j.id === "9").origin, "A02");
  });

  await t.test("Otros nombres valen también para lo que ya había llegado", async () => {
    const left = async () => (await server.get("/api/jobs")).data.settled;
    await ok("names", { tables: { equipment: { "QC-3": "STS-01", "QC-9": "" } } });
    assert.equal((await server.jobs())[0].equipment, "STS-03", "sin guardar no cambia nada");
    assert.deepEqual(await left(), {});
    await ok("start");
    assert.equal((await server.jobs()).find((j) => j.id === "1").equipment, "STS-01");
    assert.equal((await server.jobs()).find((j) => j.id === "1").destination, "A030804");
    // The screens do not warn of what somebody has left as it comes.
    assert.deepEqual(await left(), { equipment: ["QC-9"] });
  });

  await t.test("Otro plano no llega a las pantallas hasta guardar los cambios", async () => {
    const other = preset(),
      [ship] = other.ships,
      before = ship.name,
      shown = async () => (await server.get("/api/plan")).data.ships[0].name;
    ship.name = "ROSA";
    await ok("plan", other);
    await ok("terminal", { name: "Prueba", zone: "Europe/Helsinki" });
    const draft = async () => {
      const { plan, waiting } = await ok("");
      return [plan.ships[0].name, waiting];
    };
    assert.deepEqual([await draft(), await shown()], [["ROSA", true], before]);
    await ok("plan", { discard: true });
    assert.deepEqual([await draft(), await shown()], [[before, false], before]);
    await ok("plan", other);
    await ok("start");
    assert.deepEqual([await draft(), await shown()], [["ROSA", false], "ROSA"]);
    const kept = JSON.parse(readFileSync(join(base, "base", "plano-anterior.json"), "utf8"));
    assert.equal(kept.ships[0].name, before);
  });

  await t.test("Tras reiniciar sigue leyendo sin que nadie entre", async () => {
    const before = server;
    await server.stop();
    server = await start("base");
    assert.equal(server.key, before.key);
    assert.ok(!server.said().includes(server.key), "la clave ya no sale en el registro");
    for (let i = 0; i < 600 && !(await server.jobs()).length; i++) await wait(50);
    assert.equal((await server.jobs()).length, 3);
    assert.deepEqual((await server.get("/api/setup")).data, { ready: true, name: "Prueba" });
    server.answers += before.answers;
    const said = before.said() + server.said();
    assert.ok(!said.includes(secret), "la contraseña no sale en el registro");
    assert.ok(!server.answers.includes(secret), "la contraseña no vuelve al navegador");
  });

  await t.test("Si fallan las escalas, las órdenes siguen y se dice el motivo", async () => {
    await tos.exec("UPDATE jobs SET status = 'COMPLETE' WHERE id = '1'");
    await ok("calls", { sql: "SELECT * FROM no_existe", map: {} });
    await ok("start");
    const status = async () => (await server.jobs()).find((j) => j.id === "1").status;
    for (let i = 0; i < 200 && (await status()) !== "Completada"; i++) await wait(50);
    assert.equal(await status(), "Completada");
    let error;
    for (let i = 0; i < 100 && !error; i++) {
      await wait(50);
      ({ error } = (await ok("")).feed);
    }
    assert.match(error.text, /Falta una tabla/);
    await tos.exec("ROLLBACK");
  });

  const ships = async () => (await server.get("/api/ships")).data;
  await t.test("Una lectura vacía deja en las pantallas lo que había", async () => {
    await ok("orders", { sql: "SELECT * FROM ot_ordenes WHERE false", map: {} });
    await ok("calls", { sql: "SELECT * FROM ot_escalas WHERE false", map: {} });
    await ok("start");
    let feed = {};
    for (let i = 0; i < 200 && !feed.at; i++) {
      await wait(50);
      ({ feed } = await ok(""));
    }
    assert.deepEqual([feed.orders, feed.calls], [0, 0]);
    assert.deepEqual([(await server.jobs()).length, (await ships()).calls.length], [3, 1]);
    await ok("orders", { sql: "SELECT * FROM ot_ordenes", map: {} });
  });

  await t.test("Con demasiadas escalas se leen las primeras y se dice el motivo", async () => {
    const sql = `SELECT 'B' || n AS vessel, now()::timestamp AS eta FROM generate_series(1, 5001) n`;
    await ok("calls", { sql, map: {} });
    await ok("start");
    for (let i = 0; i < 200 && (await ships()).calls.length < 5; i++) await wait(50);
    assert.equal((await ships()).calls.length, 5000);
    // The orders are read after them, and then the reason is told.
    for (let i = 0; i < 200 && !(await ok("")).feed.error; i++) await wait(50);
    assert.match((await ok("")).feed.error.text, /más de \{n\} escalas/);
  });

  await t.test(
    "Al marcar que no hay escalas se van las que había, y las órdenes siguen",
    async () => {
      await ok("calls", { skip: true });
      await ok("start");
      const { calls, listed } = await ships();
      assert.deepEqual([calls, listed, (await server.jobs()).length], [[], null, 3]);
    },
  );

  await t.test(
    "Si falla el disco al guardar, todo sigue como estaba y cada contraseña con su conexión",
    async () => {
      const part = join(base, "base", "ajustes.json.nuevo"),
        other = { ...source, host: "localhost", password: "Otra-inventada_8" },
        all = async () => [
          (await ok("")).draft,
          ...["ajustes.json", "tos-clave.json", "plano.json"].map((name) =>
            readFileSync(join(base, "base", name), "utf8"),
          ),
        ];
      // A folder in the place of the new file, so that the settings cannot be written
      const broken = async (action, body) => {
        const before = await all();
        mkdirSync(part);
        await no(action, body, /ajustes\.json/);
        rmSync(part, { recursive: true });
        assert.deepEqual(await all(), before);
      };
      await broken("source", other);
      await broken("source", { kind: "none" });
      await ok("source", other);
      await ok("plan", preset());
      await broken("start");
      // What is live has kept its password, so going back to it does not ask for it again.
      await ok("source", source);
      await ok("plan", { discard: true });
    },
  );

  await t.test(
    "Al elegir otro origen no quedan los datos del anterior, ni si falla el disco a la mitad",
    async () => {
      await ok("source", { kind: "none" });
      const { draft } = await ok("");
      assert.deepEqual([draft.orders, draft.calls], [undefined, undefined]);
      await ok("plan", preset());
      // The copy of the plan before cannot be written.
      const copy = join(base, "base", "plano-anterior.json");
      rmSync(copy);
      mkdirSync(copy);
      await no("start", {}, /plano-anterior/);
      assert.equal((await server.jobs()).length, 3);
      rmSync(copy, { recursive: true });
      const file = new URL("../examples/coprar-descarga-d95b.edi", import.meta.url);
      await server.post(readFileSync(file, "utf8"));
      assert.equal((await ships()).calls.length, 1);
      await ok("start");
      assert.deepEqual([await server.jobs(), (await ships()).calls], [[], []]);
      await wait(1000);
      assert.deepEqual(await server.jobs(), [], "la base de antes se sigue leyendo");
      const kept = readFileSync(join(base, "base", "tos-clave.json"), "utf8");
      assert.ok(!kept.includes(secret), "sin base no se guarda su contraseña");
    },
  );
  await server.stop();
});

test("De una carpeta se leen los ficheros con las columnas elegidas", async () => {
  const inbox = join(base, "tos"),
    server = await start("carpeta"),
    ok = async (action, body) => {
      const { status, data } = await server.ask(action, body);
      assert.equal(status, 200, `${action}: ${data.error}`);
      return data;
    };
  mkdirSync(inbox);
  const lines = "WI;Caja;Sale;Entra;Maq\nU-1;MSCU1234566;A3-01;GATE;QC2";
  writeFileSync(join(inbox, "ordenes.csv"), lines);
  assert.equal((await server.ask("source", { kind: "folder", folder: "tos" })).status, 400);
  assert.equal(
    (await server.ask("source", { kind: "folder", folder: join(base, "carpeta") })).status,
    400,
    "la carpeta de los ajustes no se vigila",
  );
  await ok("source", { kind: "folder", folder: inbox });
  // A list of calls is still one when the step of the orders had no file to choose columns from.
  const hours = "2026-12-23 08:00,2026-12-23 20:00";
  writeFileSync(
    join(inbox, "escalas.csv"),
    `vessel,quay,bollardFrom,bollardTo,eta,etd\nUNO,Muelle 1,B02,B12,${hours}\nDOS,Muelle Adosado,B02,B12,${hours}`,
  );
  await ok("orders", { map: {} });
  const calls = await ok("sample", { kind: "calls" });
  assert.equal(calls.file, "escalas.csv");
  const { headers, file } = await ok("sample", { kind: "orders" });
  assert.deepEqual([headers.length, file], [5, "ordenes.csv"]);
  assert.deepEqual((await ok("sample", { kind: "orders", file: "../index.html" })).file, file);
  symlinkSync(join(base, "fuera.csv"), join(inbox, "enlace.csv"));
  writeFileSync(join(base, "fuera.csv"), "WI;Caja;Sale;Entra\nU-2;MSCU1234567;A3-02;GATE");
  assert.deepEqual((await ok("sample", { kind: "orders", file: "enlace.csv" })).file, file);
  const map = {
    id: "WI",
    container: "Caja",
    origin: "Sale",
    destination: "Entra",
    equipment: "Maq",
  };
  await ok("orders", { file, map });
  await ok("calls", {
    file: calls.file,
    map: Object.fromEntries(calls.headers.map((h) => [h, h])),
  });
  await ok("names", {});
  // The plan has no «Muelle Adosado», so that ship will not be on the berth plan either.
  const { orders, calls: berths } = await ok("check");
  assert.deepEqual([orders.placed, berths.good, berths.placed], [1, 2, 1]);
  rmSync(join(inbox, "escalas.csv"));
  await ok("calls", { skip: true });
  // With the plan of the settings broken, the assistant still opens to save another.
  const saved = join(base, "carpeta", "plano.json");
  writeFileSync(saved, '{"version": 3, "quay": 6');
  assert.equal((await ok("")).plan, null);
  await ok("plan", preset());
  assert.equal((await ok("")).plan.quay, 620);
  await ok("start");
  for (let i = 0; i < 400 && !(await server.jobs()).length; i++) await wait(50);
  const [job] = await server.jobs();
  assert.deepEqual([job.origin, job.destination, job.equipment], ["A03-01", "Puerta", "STS-02"]);
  assert.equal(readdirSync(join(inbox, "leidos")).length, 1);
  await server.stop();
});

test("De una carpeta se admiten listados largos y filas con mucho texto", async () => {
  const inbox = join(base, "largos"),
    server = await start("larga"),
    ok = async (action, body) => {
      const { status, data } = await server.ask(action, body);
      assert.equal(status, 200, `${action}: ${data.error}`);
      return data;
    };
  mkdirSync(inbox);
  const order = { container: "MSCU1234566", origin: "A3-01", destination: "GATE" },
    history = "x".repeat(12000);
  writeFileSync(join(inbox, "ordenes.json"), JSON.stringify([{ id: "1", ...order, history }]));
  writeFileSync(
    join(inbox, "escalas.csv"),
    `vessel,eta\n${Array.from({ length: 5001 }, (_, i) => `B${i},2099-12-23 08:00`).join("\n")}`,
  );
  await ok("source", { kind: "folder", folder: inbox });
  const { rows } = await ok("sample", { kind: "orders", file: "ordenes.json" });
  assert.equal(rows[0].at(-1), "x".repeat(120));
  await ok("orders", { file: "ordenes.json", map: {} });
  await ok("calls", { file: "escalas.csv", map: {} });
  assert.equal((await ok("check")).calls.good, 5001);
  await server.stop();
});

test("La orden que instala un controlador vale para todos los motores", () => {
  assert.equal(install("mysql"), "bun install --omit=dev --no-save mysql2");
  // The one of PostgreSQL comes with the rest of the packages.
  assert.equal(install("postgres"), "bun install --omit=dev");
});

test("Los errores de la base se explican sin la contraseña", () => {
  const at = { engine: "oracle", host: "tos", port: 1521, database: "N4", password: secret };
  for (const [error, text] of [
    [{ code: "ECONNREFUSED", message: "" }, /Nadie responde en tos:1521/],
    [{ message: "ORA-01017: invalid username/password; logon denied" }, /usuario o la contraseña/],
    [{ code: "ELOGIN", message: "Login failed for user 'x'" }, /usuario o la contraseña/],
    [{ message: "ORA-28000: The account is locked." }, /bloqueado la cuenta/],
    [
      { code: "ELOGIN", message: "Login failed for user 'x' because the account is locked out." },
      /bloqueado la cuenta/,
    ],
    [{ code: "ER_ACCOUNT_HAS_BEEN_LOCKED", message: "Account is locked." }, /bloqueado la cuenta/],
    [{ message: "ORA-00942: table or view does not exist" }, /Falta una tabla/],
    [{ code: "ETIMEOUT", message: "Timeout: Request failed to complete in 30000ms" }, /tarda más/],
    [{ code: "ETIMEOUT", message: "Failed to connect to tos:1433 in 10000ms" }, /no contesta/],
    [{ message: `algo raro con ${secret} dentro` }, /algo raro con \*\*\* dentro/],
  ]) {
    const { message } = explain(Object.assign(Error(error.message), error), at);
    assert.match(message, text);
    assert.ok(!message.includes(secret));
  }
});
