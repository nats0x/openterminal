import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { trainDesk } from "../server/trains.js";

const now = Date.parse("2026-12-29T12:00:00Z") / 1000,
  address = "http://trenes.invalid/lista?clave=secreto",
  key = "otro_secreto",
  rail = "41, 0; 40, 0",
  train = { train: "81234", eta: "2026-12-29T13:00:00Z", operator: "Medway" },
  place = { train: "81234", lat: 40.5, lon: 0, speed: 60 };
function desk(answer, more) {
  const logs = [],
    asked = [],
    get = async (url, options) => {
      asked.push([url, options.headers]);
      return answer(asked.length);
    };
  return {
    ...{ logs, asked },
    ...trainDesk({ rail, address, key, get, log: (s) => logs.push(s), ...more }),
  };
}
// The hour is that of the computer, because update() takes it from there.
const recent = () =>
  JSON.stringify({ trains: [train], positions: [{ ...place, time: Date.now() }] });

test("Pregunta con la clave en la cabecera y junta el listado con las posiciones", async () => {
  const d = desk(() => new Response(recent())),
    before = d.revision();
  await d.update();
  assert.deepEqual(d.asked, [[address, { Authorization: `Bearer ${key}` }]]);
  assert.ok(d.revision() > before);
  const [{ seen, ...row }] = d.body(now).trains;
  assert.deepEqual([row.name, row.operator, row.eta], ["81234", "Medway", now + 3600]);
  assert.ok(Math.abs(seen.left - 55600) < 100);
  // The place of the train does not leave the connector.
  assert.doesNotMatch(JSON.stringify(d.body(now)), /"lat"|40\.5/);
  assert.deepEqual(d.logs, ["Trenes. Se leen cada minuto."]);
});
test("Ni la dirección ni su clave salen en el registro o hacia las pantallas", async () => {
  const faults = [
      () => {
        throw new TypeError(`fetch failed ${address} ${key}`);
      },
      () => new Response("no", { status: 403 }),
      () => new Response(`<html>${address}</html>`),
      () => new Response(`{"${key}`),
    ],
    d = desk((n) => faults[Math.min(n, faults.length) - 1]());
  const said = [];
  for (const _ of [...faults, 1]) {
    await d.update();
    said.push(d.body(now).feed.error);
  }
  assert.deepEqual(said.slice(0, 2), ["No responde.", "Responde con el error 403."]);
  assert.ok(said.every(Boolean));
  // The last fault came twice and is told once.
  assert.equal(d.logs.length, 4);
  assert.doesNotMatch(JSON.stringify([d.logs, said, d.body(now)]), /secreto|trenes\.invalid/);
});
test("Si el operador se cae quedan los últimos trenes, y al volver se quita el aviso", async () => {
  const d = desk((n) => (n === 2 ? new Response("", { status: 500 }) : new Response(recent())));
  await d.update();
  await d.update();
  assert.equal(d.body(now).trains.length, 1);
  assert.equal(d.body(now).feed.error, "Responde con el error 500.");
  await d.update();
  assert.equal(d.body(now).feed.error, "");
});
test("Una respuesta de más de 20 MB se corta", async () => {
  const part = new Uint8Array(1e6),
    d = desk(
      () =>
        new Response(
          new ReadableStream({
            pull: (stream) => stream.enqueue(part),
          }),
        ),
    );
  await d.update();
  assert.equal(d.body(now).feed.error, "No se entiende su respuesta.");
});
test("Una configuración que no vale para el arranque y no repite la dirección", () => {
  const start = (more) => () => trainDesk({ rail, ...more });
  for (const bad of ["ftp://x/secreto", "secreto", "http://ana:secreto@x/"])
    assert.throws(
      start({ address: bad }),
      (e) => /QUAY_TRAINS/.test(e.message) && !/secreto/.test(e.message),
    );
  assert.throws(start({ rail: "95, 0" }), /QUAY_RAIL/);
  assert.doesNotThrow(start({ rail: undefined }));
});
test("El trazado puede venir de un fichero", () => {
  const file = join(tmpdir(), `openterminal-via-${process.pid}.json`);
  writeFileSync(
    file,
    JSON.stringify({
      type: "LineString",
      coordinates: [
        [0.5, 41],
        [0.5, 40.5],
        [0, 40],
      ],
    }),
  );
  try {
    const d = trainDesk({ rail: file });
    d.receive(JSON.stringify([{ ...place, lat: 40.9, lon: 0.5, time: now }]), now);
    const [{ seen }] = d.body(now).trains;
    assert.equal(seen.straight, false);
    assert.ok(seen.left > 113000);
  } finally {
    rmSync(file);
  }
});
test("Un listado nuevo sustituye al anterior, uno vacío no, y sin entrada las posiciones no valen", () => {
  const d = trainDesk({ rail }),
    names = () => d.body(now).trains.map((r) => r.name);
  d.receive(JSON.stringify([train]), now);
  d.receive(
    JSON.stringify([
      { ...train, train: "2" },
      { ...train, train: "3" },
    ]),
    now,
  );
  assert.deepEqual(names(), ["2", "3"]);
  d.receive("[]", now);
  assert.deepEqual(names(), ["2", "3"]);
  assert.throws(() => d.receive(JSON.stringify([{ ...train, eta: "nunca" }]), now));
  assert.deepEqual(names(), ["2", "3"]);
  // Neither the same position twice nor a train from yesterday
  const seen = JSON.stringify([{ ...place, time: now }]);
  assert.deepEqual([d.receive(seen, now).positions, d.receive(seen, now).skipped], [1, 1]);
  assert.deepEqual(d.body(now + 2 * 86400).trains.length, 1);
  assert.throws(() => trainDesk({}).receive(seen, now), /Falta QUAY_RAIL/);
});
test("Mil trenes con posición como mucho, los últimos", () => {
  const d = trainDesk({ rail });
  d.receive(
    JSON.stringify(
      Array.from({ length: 1500 }, (_, i) => ({ ...place, train: `T${i}`, time: now - 1500 + i })),
    ),
    now,
  );
  const { trains } = d.body(now);
  assert.equal(trains.length, 1000);
  assert.ok(trains.some((r) => r.name === "T1499") && !trains.some((r) => r.name === "T1"));
});
