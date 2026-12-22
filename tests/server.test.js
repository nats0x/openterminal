import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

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
async function start() {
  const port = await freePort(),
    child = spawn(
      process.execPath,
      [fileURLToPath(import.meta.resolve("../server/connector.js"))],
      {
        env: {
          ...process.env,
          PORT: String(port),
          QUAY_TOKEN: token,
          QUAY_TOS_DB: "",
          QUAY_MAPPING: "",
          OPENTERMINAL_WEB: `${folder}/`,
          OPENTERMINAL_HISTORY: join(folder, "history.db"),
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
    post: (job, key = token) =>
      fetch(`${base}/api/jobs`, {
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
});
