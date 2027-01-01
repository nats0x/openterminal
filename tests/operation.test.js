import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  decode,
  example,
  guess,
  maxOrders,
  maxSize,
  normalise,
  parseInput,
} from "../src/model/adapter.js";
import { baltic } from "../src/model/baltic.js";
import { portCalls } from "../src/model/calls.js";
import { startDrive } from "../src/model/drive.ts";
import {
  density,
  exchangeUnit,
  gateUnit,
  kinds,
  laneUnit,
  movements,
  search,
  toCsv,
} from "../src/model/history.ts";
import { preset, terminal } from "../src/model/layout.js";
import { place } from "../src/model/motion.js";
import { railCargo, railUnit } from "../src/model/rail.ts";
import {
  cargoAt,
  clocks,
  code,
  cycleSeconds,
  firsts,
  jobAt,
  jobOrder,
  jobs,
  laneRtg,
  lines,
  planBay,
  round,
  slots,
  splitAt,
  stsAt,
  turnsOf,
  yardAt,
} from "../src/model/sim.js";
import { craneTrucks, dispatch, maxStations } from "../src/model/traffic.js";

const G = terminal(preset()),
  traffic = dispatch(G),
  // The containers of a cycle: two of 20 ft that the quay crane takes one by one are apart.
  keysOf = (lane, cycle) => (splitAt(lane, cycle) ? [cycle, cycle + 0.5] : [cycle]);

test("Los números de los contenedores llevan dígito de control", () => {
  const alphabet = "0123456789A BCDEFGHIJK LMNOPQRSTU VWXYZ";
  for (let i = 0; i < 200; i++) {
    const value = code(i);
    assert.match(value, /^[A-Z]{3}U[0-9]{7}$/);
    const sum = [...value.slice(0, 10)].reduce((a, c, k) => a + alphabet.indexOf(c) * 2 ** k, 0);
    assert.equal((sum % 11) % 10, Number(value[10]));
  }
});

test("Cada naviera tiene su matrícula", () => {
  const own = "MSKU MSCU HLXU ONEU EGHU CMAU CSLU OOLU".split(" "),
    names = ["MAERSK", "MSC", "Hapag-Lloyd", "ONE", "EVERGREEN", "CMA CGM", "COSCO", "OOCL"];
  for (let n = 0; n < 40; n++) assert.equal(code(n).slice(0, 4), own[names.indexOf(lines[n % 8])]);
});

test("Ningún contenedor lleva el número de otro", () => {
  const ends = [...Object.values(firsts).slice(1), 8_000_000],
    seen = new Set();
  let i = 0;
  const all = (name, turns, places, unit) => {
    const [from, to] = [firsts[name], ends[i++]];
    for (let turn = 0; turn < turns; turn += 7)
      for (let k = 0; k < places; k++) {
        const n = unit(turn, k);
        assert.ok(n >= from && n < to, `${name}: ${n} fuera de su sitio`);
        assert.ok(!seen.has(code(n)), `${name}: ${code(n)} repetido`);
        seen.add(code(n));
      }
  };
  all("lane", 4200, 56, laneUnit);
  // The ones that road trucks bring: five turns of every ten
  all("gate", 3250, maxStations, (turn, k) => gateUnit(turn + 5 * Math.floor(turn / 5), k));
  all("exchange", 2000, 2, exchangeUnit);
  all("rail", 10000, 16, (turn, k) => railUnit(2 * turn, k));
  // The stack next to the tracks, and the ones that somebody moves by hand
  const own = [
    ...railCargo(G.rail, 0).filter((u) => u.place === "Pila del tren"),
    ...startDrive(G.rail).piles.flatMap((p) => p.items.map((n) => ({ n }))),
  ].map((u) => u.n);
  assert.ok(own.every((n) => n >= firsts.rail && n < firsts.yard && !seen.has(code(n))));
  assert.equal(new Set(own).size, own.length);
});

test("Con muchas grúas tampoco se repite el número de una en los ciclos siguientes de otra", () => {
  const units = [];
  for (let cycle = 0; cycle < 4200; cycle++)
    for (let crane = 0; crane < 56; crane++) units.push(laneUnit(cycle, crane));
  assert.equal(new Set(units).size, units.length);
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

// Runs over the way of the container of a cycle, from its place in the ship or in the block until it
// is in the other one, every tenth of a second.
function* way(i, key) {
  const lane = traffic.cranes[i],
    cycle = Math.floor(key),
    start = (cycle - turnsOf(lane)) * cycleSeconds - lane.phase,
    end = (cycle + 2) * cycleSeconds - lane.phase + lane.delay;
  for (let t = start; t < end; t += 0.1) yield [t, cargoAt(t, lane, G.cranes[i], key)];
}

test("El contenedor cambia de manos a su altura y la grúa lo tiene cogido mientras lo lleva", () => {
  // Height of its centre on a trailer, and in the block on top of the two that never move
  const trailer = 2.76,
    stack = 6.66;
  G.cranes.forEach((c, i) => {
    const lane = traffic.cranes[i],
      cycles = Array.from({ length: round }, (_, k) => k);
    for (const cycle of cycles.flatMap((k) => keysOf(lane, k))) {
      const seen = [];
      let before = null;
      for (const [t, m] of way(i, cycle)) {
        const { sts, rtg } = clocks(t, lane),
          y = m.where === "truck" ? trailer : m.y,
          when = `STS ${i + 1}, ciclo ${cycle}, ${m.where}`;
        if (before !== null) assert.ok(Math.abs(y - before) < 0.2, `${when}: ${before} → ${y}`);
        if (m.where === "block") assert.equal(y, stack, when);
        if (m.where === "sts") assert.ok(stsAt(sts, undefined, lane).locked, when);
        if (m.where === "rtg") assert.ok(laneRtg(rtg, c.block.stops, lane).locked, when);
        if (m.where !== seen.at(-1)) seen.push(m.where);
        before = y;
      }
      const hands = ["ship", "sts", "truck", "rtg", "block"];
      assert.deepEqual(seen, jobAt(cycle).load ? hands.reverse() : hands);
    }
  });
});

test("La ficha sigue los quince pasos en orden y dice quién lo lleva, de dónde viene y adónde va", () => {
  const [c] = G.cranes,
    { vessel } = c.ship,
    area = c.block.name.trim();
  for (const cycle of [6, 7]) {
    const loading = jobAt(cycle).load,
      steps = [];
    for (const [, m] of way(0, cycle)) {
      if (m.phase === steps.at(-1)?.phase) continue;
      const o = jobOrder({ n: laneUnit(cycle, 0), phase: m.phase, loading }, "01", c);
      assert.deepEqual(
        [o.type, o.origin, o.destination],
        loading ? ["Carga", area, vessel] : ["Descarga", vessel, area],
      );
      assert.equal(o.status, m.phase === 14 ? "Completada" : "En curso");
      steps.push({ phase: m.phase, by: o.equipment, where: m.where });
    }
    assert.deepEqual(
      steps.map((s) => s.phase),
      Array.from({ length: 15 }, (_, k) => k),
    );
    const [from, to] = loading ? [`RTG-${area}`, "STS-01"] : ["STS-01", `RTG-${area}`];
    for (const { phase, by } of steps)
      assert.equal(by, phase < 6 ? from : phase < 8 ? "CAM-01" : to, `paso ${phase}`);
    // The first and the last step are at rest.
    assert.deepEqual(
      [steps[0].where, steps[14].where],
      loading ? ["block", "ship"] : ["ship", "block"],
    );
  }
});

// The view keeps its own fields in the lane of each crane. One with the name of a field of the
// plan moves the clock of that crane, and its trucks jump.
test("La vista no pisa lo que el reparto decide para cada grúa", () => {
  const machines = ["agv", "shuttle"].map((type) => {
    const g = terminal({ ...preset(), carrier: { type, maker: "kalmar" } });
    return [g, dispatch(g)];
  });
  const plan = [[G, traffic], ...machines].flatMap((of) =>
      Object.keys(portCalls(...of).traffic.cranes[0]),
    ),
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

test("Una temperatura o una clase de peligrosa escritas de otra manera no rechazan la lista", () => {
  const good = { id: "1", container: "MSCU1234566", origin: "A01", destination: "B01" },
    one = (more) => normalise(parseInput(JSON.stringify([{ ...good, ...more }])))[0];
  for (const [more, hazard] of [
    [{ hazardous: true }, "true"],
    [{ dangerousGoods: false }, "false"],
    [{ imdg: ["3", 8] }, "3, 8"],
    [{ dg: { un: 1993 } }, ""],
    [{ dg: "x".repeat(300) }, "x".repeat(120)],
  ])
    assert.equal(one(more).hazard, hazard);
  assert.equal(one({ temperature: -18 }).temperature, "-18");
  assert.equal(one({ temperature: { value: -18, unit: "C" } }).temperature, "");
  assert.throws(() => one({ equipment: true }), /Dato no válido/);
});

test("Una lista de órdenes con un fallo se rechaza y se dice cuál es", () => {
  const good = { id: "1", container: "MSCU1234566", origin: "A01", destination: "B01" },
    one = (more) => normalise(parseInput(JSON.stringify([{ ...good, ...more }])))[0],
    csv = (...lines) => parseInput(lines.join("\n")),
    head = Object.keys(good).join(";"),
    d = csv(head, Object.values(good).join(";"));
  assert.throws(() => one({ container: "MSCU12345" }), /cuatro letras y siete cifras/);
  assert.throws(() => one({ destination: " " }), /incompleto/);
  assert.throws(() => one({ bollardFrom: "B02" }), /los dos bolardos/);
  assert.throws(() => one({ vesselLengthM: "0" }), /longitud positiva/);
  assert.throws(() => one({ origin: "A".repeat(121) }), /Dato no válido/);
  assert.throws(() => csv(head, "1;MSCU1234566;A01"), /columnas de más o de menos/);
  assert.throws(() => csv(`${head};origin`, "1;MSCU1234566;A01;B01;A02"), /vacías o repetidas/);
  assert.throws(() => normalise(d, { ...guess(d.headers), equipment: "origin" }), /una vez/);
  const many = JSON.stringify(Array(maxOrders + 1).fill(good));
  assert.throws(() => parseInput(many), /Se esperan entre 1 y/);
  assert.throws(() => parseInput("x".repeat(maxSize + 1)), /Máximo 10 MB/);
  // What can be read is put right.
  const job = one({ container: "mscu 123456-6", vesselLengthM: "228,5", origin: "A\0" + "01" });
  assert.deepEqual([job.container, job.vesselLengthM, job.origin], ["MSCU1234566", "228.5", "A01"]);
});

test("Una orden que solo dice un extremo se lee, y el otro sale como «Sin indicar»", () => {
  const good = { container: "MSCU1234566", origin: "A01", destination: "B01" },
    read = (...list) =>
      normalise(parseInput(JSON.stringify(list.map((o, i) => ({ id: `${i}`, ...good, ...o })))));
  assert.deepEqual(
    read({}, { destination: " " }, { origin: "" }).map((j) => [j.origin, j.destination]),
    [
      ["A01", "B01"],
      ["A01", "Sin indicar"],
      ["Sin indicar", "B01"],
    ],
  );
  // Without both there is nothing to show, and a column that is always empty is not the right one.
  assert.throws(() => read({}, { origin: "", destination: "" }), /Registro 2 incompleto/);
  assert.throws(() => read({ destination: "" }, { destination: "" }), /Registro 1 incompleto/);
});

test("La temperatura y la clase IMDG se reconocen con los nombres de columna de siempre", () => {
  for (const [field, ...names] of [
    ["temperature", "Temp", "Temperatura", "Temperature (C)", "Set point"],
    ["hazard", "IMDG", "IMO Class", "Clase IMO", "Mercancía peligrosa"],
  ])
    for (const name of names)
      assert.equal(guess(["Orden", "Contenedor", "Origen", "Destino", name])[field], name);
  // The IMO number of a ship is not a class.
  assert.equal(guess(["Orden", "Contenedor", "IMO"]).hazard, "");
});

test("Un archivo guardado en Windows conserva los acentos y uno de Excel se rechaza", () => {
  assert.equal(decode(Uint8Array.of(0x4c, 0xf3, 0x70)), "Lóp");
  assert.throws(() => decode(Uint8Array.of(0x50, 0x4b, 3, 4, 0, 0)), /No es un archivo de texto/);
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
      cycle = keysOf(lane, Math.floor((e.t + lane.phase) / cycleSeconds)).find(
        (k) => code(laneUnit(k, i)) === e.unit.split(" + ")[0],
      );
    assert.notEqual(cycle, undefined, e.unit);
    // Two of 20 ft, each one with its number
    assert.equal(e.unit.includes(" + "), e.size === "2 × 20");
    assert.equal(cargoAt(e.t - 1, lane, G.cranes[i], cycle).where, "sts");
    assert.equal(cargoAt(e.t + 1, lane, G.cranes[i], cycle).where, "truck");
  }
});

test("La grúa de un bloque automático sale como ASC en las órdenes, en sus pasos y en el histórico", () => {
  const G = terminal(baltic()),
    from = 1_790_000_000,
    kinds = new Map(G.plan.blocks.map((b) => [b.name, b.mode === "auto" ? "ASC" : "RTG"])),
    seen = new Set();
  for (const { equipment } of movements(G, dispatch(G), from, from + 3600)) {
    const [, kind, block] = /^(RTG|ASC)-(.+)$/.exec(equipment) ?? [];
    if (!kind) continue;
    assert.equal(kind, kinds.get(block), equipment);
    seen.add(kind);
  }
  assert.equal(seen.size, 2);
  for (const c of G.cranes)
    for (const loading of [true, false])
      for (let phase = 0; phase < 15; phase++) {
        const { equipment, stage } = jobOrder({ n: 1, phase, loading }, "01", c),
          kind = kinds.get(c.block.name);
        for (const text of [equipment, stage])
          assert.ok(!/RTG|ASC/.test(text) || text.includes(kind), `${c.block.name}: ${text}`);
      }
});

test("El histórico apunta cada movimiento en el instante en que el contenedor cambia de manos", () => {
  // Who has it a second before and a second after
  const changes = {
      "Descargado al camión": ["sts", "truck"],
      "Estibado a bordo": ["sts", "ship"],
      "Sale del bloque": ["rtg", "truck"],
      "Apilado en bloque": ["rtg", "block"],
    },
    seen = new Set();
  for (const e of hour) {
    const i = G.cranes.findIndex(
      (c, k) =>
        e.equipment === `STS-${String(k + 1).padStart(2, "0")}` ||
        e.equipment === `RTG-${c.block.name.trim()}`,
    );
    if (i < 0) continue;
    const lane = traffic.cranes[i],
      near = Math.floor((e.t + lane.phase) / cycleSeconds) - 12,
      cycle = Array.from({ length: 48 }, (_, k) => near + k / 2).find(
        (k) => code(laneUnit(k, i)) === e.unit.split(" + ")[0],
      ),
      at = (t) => cargoAt(t, lane, G.cranes[i], cycle).where;
    assert.deepEqual([at(e.t - 1), at(e.t + 1)], changes[e.text], `${e.equipment}: ${e.text}`);
    seen.add(e.text);
  }
  assert.equal(seen.size, 4);
  // The same for the ones that come by road
  let road = 0;
  for (const e of hour) {
    const i = traffic.stations.findIndex((s) => e.equipment === `RTG-${s.block.name.trim()}`);
    if (i < 0) continue;
    const { phase, period } = traffic.stations[i],
      [a, b] = [-1, 1].map((d) => yardAt(e.t + d + phase, period));
    assert.equal(e.text, a.take ? "Sale del bloque" : "Apilado en bloque");
    assert.ok(a.locked !== a.take && b.locked === a.take, `${e.equipment} en ${e.t}`);
    assert.equal(code(gateUnit(a.cycle, i)), e.unit.split(" + ")[0]);
    road++;
  }
  assert.ok(road > 20);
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
  // It needs all the words.
  assert.equal(search(hour, `${first.unit} noexiste`, "").length, 0);
  const csv = toCsv([{ ...first, to: '=1+1;"x"' }]);
  assert.match(csv, /"'=1\+1;""x"""/);
});

test("Cada dato del histórico va en su columna del CSV y en su tramo de la gráfica", () => {
  const e = {
    t: 1_790_000_000,
    kind: "Carga",
    text: "Estibado a bordo",
    unit: "MSKU6053120",
    size: "45",
    operator: "MAERSK",
    equipment: "STS-01",
    from: "CAM-01",
    to: "Buque",
  };
  assert.equal(
    toCsv([e]),
    [
      "\ufeffFecha;Tipo;Movimiento;Contenedor;Pies;Naviera;Equipo;Origen;Destino",
      "2026-09-21T14:13:20.000Z;Carga;Estibado a bordo;MSKU6053120;45;MAERSK;STS-01;CAM-01;Buque",
      "",
    ].join("\r\n"),
  );
  const rows = density(
    [
      { ...e, t: 0 },
      { ...e, t: 19 },
      { ...e, t: 59, kind: "Tren" },
    ],
    0,
    60,
    6,
  );
  assert.deepEqual([...rows.keys()], [...kinds]);
  assert.deepEqual(rows.get("Carga"), [1, 1, 0, 0, 0, 0]);
  assert.deepEqual(rows.get("Tren"), [0, 0, 0, 0, 0, 1]);
});
