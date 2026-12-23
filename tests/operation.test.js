import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { example, guess, normalise, parseInput } from "../src/model/adapter.js";
import { portCalls } from "../src/model/calls.js";
import { kinds, laneUnit, movements, search, toCsv } from "../src/model/history.ts";
import { preset, terminal } from "../src/model/layout.js";
import { place } from "../src/model/motion.js";
import { cargoAt, code, cycleSeconds, jobs, planBay, slots } from "../src/model/sim.js";
import { craneTrucks, dispatch } from "../src/model/traffic.js";

const G = terminal(preset()),
  traffic = dispatch(G);

test("Los números de los contenedores llevan dígito de control", () => {
  const alphabet = "0123456789A BCDEFGHIJK LMNOPQRSTU VWXYZ";
  for (let i = 0; i < 200; i++) {
    const value = code(i);
    assert.match(value, /^[A-Z]{3}U[0-9]{7}$/);
    const sum = [...value.slice(0, 10)].reduce((a, c, k) => a + alphabet.indexOf(c) * 2 ** k, 0);
    assert.equal((sum % 11) % 10, Number(value[10]));
  }
});

test("El contenedor pasa de la grúa al camión y al bloque sin saltos", () => {
  G.cranes.forEach((c, i) => {
    const lane = traffic.cranes[i];
    let before = null;
    for (let t = 0; t < lane.delay + 2 * cycleSeconds; t += 0.05) {
      const m = cargoAt(t - lane.phase, lane, c, 0);
      if (m.where === "truck") {
        const n = ((m.truck % lane.trucks) + lane.trucks) % lane.trucks;
        Object.assign(m, craneTrucks(lane, t - lane.phase)[n]);
      }
      // The crane works in the frame of its quay.
      if (m.where === "ship" || m.where === "sts") Object.assign(m, place(c.ship.frame, m.x, m.z));
      if (before) {
        const far = Math.hypot(m.x - before.x, m.z - before.z);
        assert.ok(far < 1, `STS ${i + 1}: ${far.toFixed(1)} m en ${t.toFixed(1)}, ${m.where}`);
      }
      before = m;
    }
  });
});

// The view keeps its own fields in the lane of each crane. One with the name of a field of the
// plan moves the clock of that crane, and its trucks jump.
test("La vista no pisa lo que el reparto decide para cada grúa", () => {
  const plan = Object.keys(portCalls(G, traffic).traffic.cranes[0]),
    written = ["main.js", "scene/operations.js"].flatMap((f) => {
      const source = readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
      return [...source.matchAll(/\bl\.(\w+) = /g)].map(([, field]) => field);
    });
  assert.ok(written.length > 5);
  assert.deepEqual(
    written.filter((field) => plan.includes(field)),
    [],
  );
});

test("Se rechazan descargas enterradas y cargas sin apoyo, autorización o VGM", () => {
  const top = { ...slots[0], verified: true, released: true, id: "A" },
    load = { ...top, load: true };
  assert.throws(() => planBay([load], [3, 3, 3]), /apoyo/);
  assert.throws(() => planBay([load], [5, 3, 3]), /apoyo/);
  assert.throws(() => planBay([{ ...top, tier: 4 }], [5, 3, 3]), /accesible/);
  assert.throws(() => planBay([{ ...load, verified: false }], [4, 3, 3]), /VGM/);
  assert.throws(() => planBay([{ ...load, released: false }], [4, 3, 3]), /autorización/);
  // A round of the crane leaves the bay as it was.
  const heights = [5, 4, 3];
  assert.equal(planBay(jobs, heights).length, 12);
  assert.deepEqual(heights, [5, 4, 3]);
});

test("Las órdenes del TOS se leen de CSV y JSON, y los duplicados se rechazan", () => {
  const rows = normalise(parseInput(example));
  assert.deepEqual(normalise(parseInput(JSON.stringify({ orders: rows }))), rows);
  const d = parseInput('referencia,Contenedor,Origen,Destino\n1,mscu1234566,"Buque, A",A01');
  assert.equal(normalise(d, { ...guess(d.headers), id: "referencia" })[0].origin, "Buque, A");
  assert.throws(() => normalise(parseInput(JSON.stringify([rows[0], rows[0]]))), /duplicada/);
});

test("Las órdenes de ejemplo citan bloques, buques y bolardos que existen en la plantilla", () => {
  const blocks = new Set(G.blocks.map((b) => b.name)),
    ships = new Map(G.berths.map((b) => [b.vessel, b]));
  for (const j of normalise(parseInput(example))) {
    const ship = ships.get(j.vessel);
    assert.ok(ship, j.vessel);
    assert.equal(j.bollardFrom, ship.bollardFrom);
    assert.equal(j.bollardTo, ship.bollardTo);
    const yard = (j.type === "Carga" ? j.origin : j.destination).split("-")[0];
    assert.ok(blocks.has(yard), yard);
  }
});

const from = 1_790_000_000,
  hour = movements(G, traffic, from, from + 3600);

test("El histórico coincide con lo que se ve en la grúa en ese instante", () => {
  const landed = hour.filter((e) => e.kind === "Descarga");
  assert.ok(landed.length > 20);
  for (const e of landed) {
    const i = Number(e.equipment.slice(4)) - 1,
      lane = traffic.cranes[i],
      cycle = Math.floor((e.t + lane.phase) / cycleSeconds);
    assert.equal(code(laneUnit(cycle, i)), e.unit);
    assert.equal(cargoAt(e.t - 1, lane, G.cranes[i], cycle).where, "sts");
    assert.equal(cargoAt(e.t + 1, lane, G.cranes[i], cycle).where, "truck");
  }
});

test("Dos medias horas seguidas suman la misma hora, sin repetir ni perder movimientos", () => {
  const port = portCalls(G, traffic),
    log = (a, b) => movements(G, port.traffic, from + a, from + b, port),
    hour = log(0, 3600);
  assert.deepEqual([...log(0, 1800), ...log(1800, 3600)], hour);
  for (const kind of kinds)
    assert.ok(
      hour.some((e) => e.kind === kind),
      kind,
    );
});

test("La búsqueda combina palabras y el CSV no ejecuta fórmulas", () => {
  const [first] = hour;
  assert.ok(search(hour, `${first.unit} ${first.equipment}`, first.kind).includes(first));
  assert.equal(search(hour, "no existe", "").length, 0);
  const csv = toCsv([{ ...first, to: '=1+1;"x"' }]);
  assert.match(csv, /"'=1\+1;""x"""/);
});
