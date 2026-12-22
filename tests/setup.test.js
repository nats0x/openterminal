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
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { explain } from "../server/tos.js";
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
        child.kill();
      }),
    server = {
      stop,
      said: () => said,
      key: "",
      answers: "",
      async get(path, headers = {}) {
        const res = await fetch(url + path, { headers: { "x-quay-client": "viewer", ...headers } }),
          text = await res.text();
        server.answers += text;
        return { status: res.status, data: text && JSON.parse(text) };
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
          body: JSON.stringify(rows),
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
  assert.equal((await server.get("/api/plan")).status, 204);
  assert.deepEqual(await server.jobs(), []);
  assert.match(server.key, /^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/);
  assert.ok(server.said().includes(server.key));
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

test("Con ajustes por variables no se abre solo", async () => {
  const inbox = join(base, "entrada");
  mkdirSync(inbox);
  const server = await start("variables", { QUAY_FOLDER: inbox });
  assert.equal((await server.get("/api/setup")).data.ready, true);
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
    assert.equal((await server.get("/api/plan")).data.quay, 620);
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
    await no("test", { ...source, port: 1, password: secret }, /Nadie responde en 127\.0\.0\.1:1/);
    await no("test", { ...source, host: "a b" }, /no válido/);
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
    await ok("orders", { sql, map });
    await ok("calls", { sql: "SELECT * FROM ot_escalas", map: {} });
    const { names, orders, calls } = await ok("found");
    assert.deepEqual([orders, calls], [3, 1]);
    assert.deepEqual(
      names.equipment.map(([name]) => name),
      ["QC-3", "QC-9", "ITV 7", "QC-1", "QC-2"],
    );
    assert.ok(!names.place.some(([name]) => name === "ROSA"));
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
    await ok("names", { tables: { equipment: { "QC-3": "STS-01" } } });
    assert.equal((await server.jobs())[0].equipment, "STS-03", "sin guardar no cambia nada");
    await ok("start");
    assert.equal((await server.jobs()).find((j) => j.id === "1").equipment, "STS-01");
    assert.equal((await server.jobs()).find((j) => j.id === "1").destination, "A030804");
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
  const { headers, file } = await ok("sample", { kind: "orders" });
  assert.deepEqual([headers.length, file], [5, "ordenes.csv"]);
  assert.deepEqual((await ok("sample", { kind: "orders", file: "../index.html" })).file, file);
  const map = {
    id: "WI",
    container: "Caja",
    origin: "Sale",
    destination: "Entra",
    equipment: "Maq",
  };
  await ok("orders", { file, map });
  await ok("calls", { skip: true });
  await ok("names", {});
  assert.equal((await ok("check")).orders.placed, 1);
  await ok("start");
  for (let i = 0; i < 400 && !(await server.jobs()).length; i++) await wait(50);
  const [job] = await server.jobs();
  assert.deepEqual([job.origin, job.destination, job.equipment], ["A03-01", "Puerta", "STS-02"]);
  assert.equal(readdirSync(join(inbox, "leidos")).length, 1);
  await server.stop();
});

test("Los errores de la base se explican sin la contraseña", () => {
  const at = { engine: "oracle", host: "tos", port: 1521, database: "N4", password: secret };
  for (const [error, text] of [
    [{ code: "ECONNREFUSED", message: "" }, /Nadie responde en tos:1521/],
    [{ message: "ORA-01017: invalid username/password; logon denied" }, /usuario o la contraseña/],
    [{ code: "ELOGIN", message: "Login failed for user 'x'" }, /usuario o la contraseña/],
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
