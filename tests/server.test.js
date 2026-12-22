import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer as web } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { maxOrders } from "../src/model/adapter.js";

const folder = mkdtempSync(join(tmpdir(), "openterminal-")),
  token = "prueba",
  order = {
    id: "T-01",
    type: "Descarga",
    container: "MSCU1234566",
    origin: "Barcelona Express",
    destination: "A03",
    status: "Pendiente",
  };
writeFileSync(join(folder, "index.html"), "<!doctype html><title>Prueba</title>");

const freePort = () =>
  new Promise((done) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
// A PostgreSQL in memory, with nothing to install.
const base = new PGLiteSocketServer({
  db: await PGlite.create(),
  host: "127.0.0.1",
  port: await freePort(),
});
await base.start();
const database = {
  PGHOST: "127.0.0.1",
  PGPORT: String(base.port),
  PGDATABASE: "postgres",
  PGUSER: "postgres",
  PGSSLMODE: "disable",
};
test.after(async () => {
  await base.stop();
  rmSync(join(tmpdir(), `openterminal-estado-${process.pid}`), { recursive: true, force: true });
});
async function start(extra = {}) {
  const port = await freePort(),
    child = spawn(
      process.execPath,
      [fileURLToPath(import.meta.resolve("../server/connector.js"))],
      {
        env: {
          ...process.env,
          PORT: String(port),
          QUAY_TOKEN: token,
          QUAY_MAPPING: "",
          QUAY_FOLDER: "",
          OPENTERMINAL_WEB: `${folder}/`,
          QUAY_STATE: join(tmpdir(), `openterminal-estado-${process.pid}`),
          ...database,
          ...extra,
        },
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
  await new Promise((done, fail) => {
    child.stdout.once("data", done);
    child.once("exit", () => fail(Error("El conector no ha arrancado")));
  });
  const base = `http://127.0.0.1:${port}`;
  return {
    post: (job, key = token, query = "") =>
      fetch(`${base}/api/jobs${query}`, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify(job),
      }),
    send: (text) =>
      fetch(`${base}/api/jobs`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/edifact" },
        body: text,
      }),
    jobs: async () =>
      (await (await fetch(`${base}/api/jobs`, { headers: { "x-quay-client": "viewer" } })).json())
        .jobs,
    history: (from, to, headers = { "x-quay-client": "viewer" }) =>
      fetch(`${base}/api/history?from=${from}&to=${to}`, { headers }),
    ships: () => fetch(`${base}/api/ships`, { headers: { "x-quay-client": "viewer" } }),
    get: (path) => fetch(base + path),
    stop: () =>
      new Promise((done) => {
        child.once("exit", done);
        child.kill();
      }),
  };
}
async function log(server) {
  const now = Date.now() / 1000,
    res = await server.history(now - 3600, now + 60);
  assert.equal(res.status, 200);
  return (await res.json()).orders.map((o) => o.text);
}

test("El conector guarda cada cambio de una orden una sola vez, también tras reiniciar", async (t) => {
  let server = await start();
  t.after(async () => {
    await server.stop();
    rmSync(folder, { recursive: true });
  });

  await t.test("Sirve el visor y pide token para escribir", async () => {
    assert.match(await (await server.get("/")).text(), /Prueba/);
    assert.equal((await server.post(order, "otro")).status, 401);
    assert.deepEqual(await log(server), []);
  });

  await t.test("Una orden repetida no se vuelve a anotar", async () => {
    assert.equal((await server.post(order)).status, 200);
    await server.post(order);
    assert.deepEqual(await log(server), ["Descarga · Pendiente"]);
    await server.post({ ...order, status: "Completada" });
    assert.deepEqual(await log(server), ["Descarga · Pendiente", "Descarga · Completada"]);
  });

  await t.test("Tras reiniciar conserva el histórico y no duplica", async () => {
    await server.stop();
    server = await start();
    await server.post({ ...order, status: "Completada" });
    assert.equal((await log(server)).length, 2);
  });

  await t.test("Un parte COARRI completa la orden que abrió el COPRAR", async () => {
    const file = (name) =>
      readFileSync(new URL(`../examples/${name}.edi`, import.meta.url), "utf8");
    assert.deepEqual((await (await server.send(file("coprar-descarga-d95b"))).json()).accepted, 2);
    await server.send(file("coarri-descarga-d95b"));
    const own = (await server.jobs()).filter((j) => j.vessel === "BARCELONA EXPRESS");
    assert.deepEqual(own.map((j) => j.status).sort(), ["Completada", "Pendiente"]);
    const cut = await server.send(file("coarri-descarga-d95b").slice(0, 300));
    assert.equal(cut.status, 400);
    assert.match((await cut.json()).error, /incompleto/);
  });

  await t.test("Rechaza franjas imposibles y peticiones ajenas al visor", async () => {
    for (const [from, to] of [
      [10, 10],
      [20, 10],
      [0, 90001],
      ["x", 10],
    ])
      assert.equal((await server.history(from, to)).status, 400, `${from} a ${to}`);
    assert.equal((await server.history(0, 10, {})).status, 404);
  });

  await t.test("La carpeta vigilada carga cada archivo con su plantilla o lo aparta", async () => {
    await server.stop();
    const [inbox, templates] = ["entrada", "plantillas"].map((name) => join(folder, name));
    mkdirSync(inbox);
    mkdirSync(templates);
    const put = (name, text) => writeFileSync(join(inbox, name), text),
      template = (name, map) => writeFileSync(join(templates, name), JSON.stringify(map));
    template("uno.json", { id: "WI", container: "Caja", origin: "Sale", destination: "Entra" });
    server = await start({ QUAY_FOLDER: inbox, QUAY_MAPPING: templates });
    // Added with the connector running.
    template("dos.json", { id: "Nr", container: "Box", origin: "Von", destination: "Nach" });
    put("uno.csv", "WI;Caja;Sale;Entra\nU-1;MSCU1234566;A01;A02");
    put("dos.csv", "Box,Nr,Nach,Von\nMSCU1234567,D-1,B02,B01");
    put("sin-plantilla.csv", "id;container;origin;destination\nS-1;MSCU1234568;C01;C02");
    put("a-medias.csv", "WI;Caja;Sale;Entra\nM-1;MSCU1234569;A01;A02\nM-2;MAL;A01;A02");
    put(
      "coprar.edi",
      readFileSync(new URL("../examples/coprar-descarga-d95b.edi", import.meta.url), "utf8"),
    );
    const list = (place) =>
      existsSync(join(inbox, place)) ? readdirSync(join(inbox, place)).sort() : [];
    for (let i = 0; i < 300 && (list("leidos").length < 4 || list("errores").length < 2); i++)
      await wait(100);
    const jobs = await server.jobs(),
      route = (id) => {
        const j = jobs.find((job) => job.id === id);
        return j && [j.container, j.origin, j.destination].join(" ");
      };
    assert.equal(route("U-1"), "MSCU1234566 A01 A02");
    assert.equal(route("D-1"), "MSCU1234567 B01 B02");
    assert.equal(route("S-1"), "MSCU1234568 C01 C02");
    assert.equal(jobs.filter((j) => j.vessel === "BARCELONA EXPRESS").length, 2);
    assert.equal(route("M-1"), undefined);
    assert.equal(list("errores").length, 2);
    assert.match(readFileSync(join(inbox, "errores", list("errores")[1]), "utf8"), /Registro 2/);
  });

  await t.test(
    "Al llenarse solo salen las órdenes terminadas, y un lote que no cabe no toca nada",
    async () => {
      await server.stop();
      const inbox = join(folder, "llena");
      mkdirSync(inbox);
      server = await start({ QUAY_FOLDER: inbox });
      const many = (n) =>
        Array.from({ length: n }, (_, i) => ({
          ...order,
          id: `L-${i}`,
          container: `MSCU${String(i).padStart(7, "0")}`,
        }));
      assert.equal((await server.post(many(maxOrders + 1))).status, 400);
      assert.equal((await server.post(many(maxOrders))).status, 200);
      assert.equal((await server.post(order)).status, 409);
      // A known order still gets in, and the log keeps the latest changes.
      const done = { ...order, id: "L-0", status: "Completada" };
      assert.equal((await server.post(done)).status, 200);
      assert.equal((await log(server)).at(-1), "Descarga · Completada");
      const two = await server.post([
        { ...order, id: "L-1", status: "Otra" },
        order,
        { ...order, id: "T-02" },
      ]);
      assert.equal(two.status, 409);
      const before = await server.jobs();
      assert.equal(before.length, maxOrders);
      assert.equal(before.find((j) => j.id === "L-0").status, "Completada");
      assert.equal(before.find((j) => j.id === "L-1").status, "Pendiente");
      writeFileSync(join(inbox, "una.json"), JSON.stringify([order]));
      for (let i = 0; i < 300 && !existsSync(join(inbox, "leidos")); i++) await wait(100);
      await wait(500);
      const after = await server.jobs();
      assert.equal(after.length, maxOrders);
      assert.ok(after.some((j) => j.id === order.id));
      assert.ok(!after.some((j) => j.id === "L-0"));
    },
  );

  await t.test("Sin base de datos las órdenes se ven igual, y el histórico lo dice", async () => {
    await server.stop();
    server = await start({ PGPORT: "1" });
    assert.equal((await server.post(order)).status, 200);
    assert.equal((await server.jobs()).length, 1);
    assert.equal((await server.history(0, 10)).status, 503);
    await server.stop();
    server = await start({ PGDATABASE: "" });
    assert.equal((await server.post(order)).status, 200);
    assert.deepEqual(await log(server), []);
  });

  await t.test("Une el listado de escalas con las posiciones de un AIS-catcher", async () => {
    await server.stop();
    const near = {
        lat: 60.214512,
        lon: 25.188508,
        heading: 139,
        speed: 0,
        status: 5,
        last_signal: 5,
      },
      size = { to_bow: 148, to_stern: 10, to_port: 10, to_starboard: 14 },
      receiver = web((_, res) =>
        res.end(
          JSON.stringify({
            ships: [
              { mmsi: 305978000, imo: 9387592, shipname: "MARBURG", ...near, ...size },
              { mmsi: 230000001, shipname: "DE PASO", ...near, lat: 60.15 },
            ],
          }),
        ),
      ).listen(0, "127.0.0.1");
    await new Promise((done) => receiver.once("listening", done));
    const templates = join(folder, "escalas");
    mkdirSync(templates);
    writeFileSync(
      join(templates, "puerto.json"),
      JSON.stringify({ vessel: "Nave", imo: "Numero", eta: "Entra" }),
    );
    server = await start({
      QUAY_AIS: `http://127.0.0.1:${receiver.address().port}`,
      QUAY_ENDS: "60.2111324, 25.1941971; 60.2159992, 25.1859245",
      QUAY_MAPPING: templates,
      TZ: "Europe/Helsinki",
    });
    const sent = await server.send(
      "Nave;Numero;Entra\nMarburg;9387592;2099-12-22 06:00\nVala;9344722;2099-12-23 10:00",
    );
    assert.deepEqual(await sent.json().then(({ accepted, calls }) => [accepted, calls]), [2, true]);
    let fleet;
    for (let i = 0; i < 50 && !fleet?.ais.updated; i++) {
      await wait(100);
      fleet = await (await server.ships()).json();
    }
    receiver.close();
    assert.equal(fleet.zone, "Europe/Helsinki");
    assert.deepEqual(
      fleet.calls.map((c) => [c.name, c.ship, c.eta]),
      [
        ["Marburg", 305978000, Date.parse("2099-12-22T04:00Z") / 1000],
        ["Vala", null, Date.parse("2099-12-23T08:00Z") / 1000],
      ],
    );
    // The other ships of the area do not leave the connector.
    assert.deepEqual(
      fleet.ships.map((s) => s.name),
      ["MARBURG"],
    );
    assert.deepEqual(fleet.ships[0].stay, { in: null, left: null });
    assert.deepEqual(await server.jobs(), []);
    assert.equal((await server.get("/api/ships")).status, 404);
  });
});

test("Una lista completa sustituye a la anterior, y el plano llega a todos los equipos", async (t) => {
  const plan = join(tmpdir(), `openterminal-plan-${process.pid}.json`),
    server = await start({
      PGDATABASE: "",
      OPENTERMINAL_WEB: new URL("../examples/", import.meta.url).href,
      QUAY_PLAN: plan,
    });
  t.after(async () => {
    await server.stop();
    rmSync(plan, { force: true });
  });
  const ids = async () => (await server.jobs()).map((j) => j.id),
    other = { ...order, id: "T-02" };
  await server.post([order, other]);
  assert.deepEqual(await ids(), ["T-01", "T-02"]);
  assert.equal((await server.post([other], token, "?full")).status, 200);
  assert.deepEqual(await ids(), ["T-02"]);
  assert.equal((await server.post([{ id: "mal" }], token, "?full")).status, 400);
  assert.deepEqual(await ids(), ["T-02"], "una lista con errores no vacía la anterior");

  assert.equal((await server.get("/api/plan")).status, 500);
  writeFileSync(plan, '{"quay":500}');
  assert.deepEqual(await (await server.get("/api/plan")).json(), { quay: 500 });
});
