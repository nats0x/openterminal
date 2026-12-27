// The way of the trucks inside the terminal: streets of one way, gates whose trucks leave by another one
// and the streets that the editor lays on its own.
import assert from "node:assert/strict";
import test from "node:test";
import { dropGate, tourOf } from "../src/model/circuit.js";
import { network, problems } from "../src/model/drawing.js";
import { exchange, period, stalled, truckAt } from "../src/model/exchange.js";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import { chained, compose, mirror, shapes } from "../src/model/shapes.js";
import { mended, moveStreet, seatStreet } from "../src/model/streets.js";
import { craneTrucks, dispatch, stationTrucks, stranded, yardTour } from "../src/model/traffic.js";
import { angled, gated } from "./outlines.js";

const sample = () => draw(preset());
const stops = (plan) => problems(terminal(plan)).filter((f) => f.stop);
// Poses of all the trucks every two seconds, for some minutes
function* poses({ cranes, stations }, long = 900) {
  for (let t = 0; t < long; t += 2) {
    for (const s of stations) for (const { pose } of stationTrucks(s, t)) yield [pose, s];
    for (const c of cranes) if (c) for (const pose of craneTrucks(c, t)) if (pose) yield [pose, c];
  }
}
// The streets of the plan along X, from the quay inland
const rows = (plan) => plan.roads.filter((r) => r.x === undefined).sort((a, b) => b.z - a.z);

test("Por una calle de un solo sentido todos los camiones van hacia ese lado", () => {
  for (const flow of [1, -1]) {
    const plan = sample(),
      street = rows(plan).at(-1);
    street.flow = flow;
    validate(plan);
    const G = terminal(plan);
    let seen = 0;
    for (const [{ x, z, angle }] of poses(dispatch(G))) {
      if (Math.abs(z - street.z) > 5 || x < street.from + 30 || x > street.to - 30) continue;
      // The scene turns a truck by the angle from -X. Those that cross the street do not count.
      const along = -Math.cos(angle);
      if (Math.abs(along) < 0.95) continue;
      seen++;
      assert.equal(Math.sign(along), flow, `en ${Math.round(x)}, ${Math.round(z)}`);
    }
    assert.ok(seen > 100, `pasan ${seen}`);
  }
});
test("El sentido de una calle se comprueba al abrir el plano", () => {
  for (const [flow, good] of [
    [1, true],
    [-1, true],
    [0, false],
    ["1", false],
  ]) {
    const plan = sample();
    plan.roads[0].flow = flow;
    if (good) assert.ok(validate(plan));
    else assert.throws(() => validate(plan), /calle no válida/);
  }
});
test("Al dar la vuelta al plano, las calles de un solo sentido también se dan la vuelta", () => {
  const plan = chained(sample()),
    [first] = rows(plan),
    aisle = plan.roads.find((r) => r.x !== undefined);
  first.flow = 1;
  aisle.flow = -1;
  mirror(plan);
  assert.equal(first.flow, -1);
  assert.equal(aisle.flow, -1, "las que van hacia el muelle siguen igual");
});
test("Avisa de lo que se queda sin camiones por el sentido de las calles", () => {
  const plan = sample();
  assert.deepEqual(stranded(terminal(plan)), []);
  // All the streets towards the right: nobody could come back.
  for (const r of plan.roads) if (r.x === undefined) r.flow = 1;
  const found = stranded(terminal(plan));
  assert.ok(found.length);
  assert.ok(found.every((f) => !f.stop && ["blocks", "ships", "front"].includes(f.kind)));
  // And with one each way, they do.
  for (const [i, r] of rows(plan).entries()) r.flow = i % 2 ? 1 : -1;
  assert.deepEqual(stranded(terminal(plan)), []);
});
test("Los camiones que entran por una puerta salen por la que se diga", () => {
  const plan = gated["la de ejemplo"]();
  plan.gate.exit = 1;
  validate(plan);
  const G = terminal(plan),
    [first, second] = G.gates,
    { stations } = dispatch(G),
    own = stations.filter((s) => s.gate === 0);
  assert.ok(own.length > 2, "entran por la primera");
  for (const s of own) assert.deepEqual([s.exit, s.out < second.lanes], [1, true]);
  for (const s of stations.filter((o) => o.gate === 1)) assert.equal(s.exit, 1);
  const near = ({ x, z }, g) => Math.abs(z - g.portal) < 8 && Math.abs(x - g.x) < g.width / 2;
  let out = 0;
  for (const [pose, s] of poses({ cranes: [], stations })) {
    // Towards the city, along -Z
    const leaves = Math.sin(pose.angle) < -0.9;
    if (!leaves) continue;
    assert.ok(!near(pose, first), "sale por la primera");
    if (s.gate === 0 && near(pose, second)) out++;
  }
  assert.ok(out, "salen por la segunda");
});
test("Los camiones de una puerta con intercambio salen por ella, aunque el plano diga otra", () => {
  const plan = gated["una con intercambio"]();
  plan.gate.exit = 1;
  const G = terminal(validate(plan)),
    traffic = dispatch(G),
    { trucks } = exchange(G, traffic),
    // Whether a place is in front of the lanes of a gate
    before = (x, g) => Math.abs(x - g.x) < g.width / 2;
  assert.ok(trucks.length > 0 && traffic.stations.some((s) => s.gate === 0));
  for (const s of traffic.stations) assert.equal(s.exit, s.gate);
  // The way that the plan draws is the one of the trucks of the exchange.
  assert.ok(before(tourOf(G, 0).leave[0][0], G.gate));
  // They come in and go out in front of its lanes, where the fence is.
  let seen = 0;
  for (const v of trucks)
    for (let t = 0; t < period; t++) {
      const p = truckAt(v, t);
      if (!p || Math.abs(p.z - G.gate.fence) > 6) continue;
      assert.ok(before(p.x, G.gate));
      seen++;
    }
  assert.ok(seen >= 2 * trucks.length);
});
test("La puerta de salida tiene que ser otra del plano, y al quitar una puerta se ajusta", () => {
  for (const [exit, good] of [
    [1, true],
    [0, false],
    [2, false],
    [0.5, false],
  ]) {
    const plan = gated["la de ejemplo"]();
    plan.gate.exit = exit;
    if (good) assert.ok(validate(plan));
    else assert.throws(() => validate(plan));
  }
  const plan = {
    gate: { x: 0, z: -400, lanes: 3, exit: 2 },
    gates: [
      { x: 100, lanes: 2, exit: 0 },
      { x: 200, lanes: 2, exit: 1 },
    ],
  };
  const one = structuredClone(plan);
  dropGate(one, 1);
  assert.deepEqual(one, {
    gate: { x: 0, z: -400, lanes: 3, exit: 1 },
    gates: [{ x: 200, lanes: 2 }],
  });
  // Without the first one, the next takes its place and its fence.
  const two = structuredClone(plan);
  dropGate(two, 0);
  assert.deepEqual(two, {
    gate: { x: 100, z: -400, lanes: 2 },
    gates: [{ x: 200, lanes: 2, exit: 0 }],
  });
  dropGate(two, 1);
  assert.deepEqual(two, { gate: { x: 100, z: -400, lanes: 2 } });
});
test("El aviso de un buque del muelle lateral lleva a su muelle, que no tiene ficha propia", () => {
  const plan = sample();
  for (const r of plan.roads) if (r.x !== undefined) r.flow = -1;
  const G = terminal(plan),
    names = plan.ships.map((s) => s.name),
    found = stranded(G).filter((f) => f.kind !== "blocks");
  assert.ok(G.berths.some((b) => !names.includes(b.name)));
  for (const { kind, index, text } of found) {
    assert.ok(index >= 0, `${kind} ${index}: ${text}`);
    if (kind === "ships") assert.ok(text.includes(names[index]), text);
  }
});
test("Avisa de las STS que se quedan paradas porque sus camiones no encuentran hueco", () => {
  const plan = sample();
  plan.roads.find((r) => Math.round(r.x) === -99).flow = -1;
  const G = terminal(validate(plan)),
    traffic = dispatch(G),
    idle = G.cranes.filter((c, i) => c.on && !traffic.cranes[i]);
  assert.equal(idle.length, 1);
  assert.deepEqual(stranded(G), [], "tienen camino");
  const [{ kind, index, stop, text }, ...more] = stalled(G, traffic);
  assert.deepEqual([kind, stop, more], ["ships", false, []]);
  assert.equal(plan.ships[index].name, idle[0].ship.name);
  assert.match(text, new RegExp(`^1 STS de ${idle[0].ship.name}`));
  // One warning for each ship, and for the one of the side quay its quay
  const none = { cranes: G.cranes.map(() => null), stations: [] },
    all = stalled(G, none);
  assert.equal(all.length, new Set(G.cranes.filter((c) => c.on).map((c) => c.ship)).size);
  assert.ok(all.some((f) => f.kind === "front" && f.index === 1));
  for (const f of all)
    if (f.kind === "ships") assert.ok(f.text.includes(plan.ships[f.index].name), f.text);
  // What stranded() says is not said twice.
  const other = sample();
  other.roads.find((r) => Math.round(r.x) === 298).flow = 1;
  const site = terminal(validate(other));
  assert.ok(stranded(site).length);
  assert.deepEqual(stalled(site, dispatch(site)), []);
});
test("El camino que se dibuja para un bloque es el que siguen sus camiones, vayan por la puerta que vayan", () => {
  // Metres from a place to a line of points
  const off = (line, { x, z }) =>
    Math.min(
      ...line.slice(1).map(([c, d], i) => {
        const [a, b] = line[i],
          long = (c - a) ** 2 + (d - b) ** 2 || 1,
          u = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / long));
        return Math.hypot(x - a - u * (c - a), z - b - u * (d - b));
      }),
    );
  let further = 0;
  for (const [name, make] of Object.entries(gated)) {
    const G = terminal(make());
    for (const s of dispatch(G).stations) {
      const { come, leave } = yardTour(G, s.block, s),
        [near] = yardTour(G, s.block).come;
      if (Math.abs(near[0] - come[0][0]) > 40) further++;
      for (let t = 0; t < s.total; t += 4) {
        const d = off([...come, ...leave], s.at(t));
        assert.ok(d < 12, `${name}, ${s.block.name}: a ${d.toFixed()} m del camino`);
      }
    }
  }
  assert.ok(further > 0, "alguno va por otra puerta que no es la más cercana");
});
test("Las calles sin sentido marcado siguen siendo de dos", () => {
  const plan = sample();
  assert.ok(network(plan, []).h.every((r) => !("flow" in r)));
  assert.deepEqual(stops(plan), []);
});
// The streets of a plan as text, without order
const texts = (list) =>
  list.map((r) => JSON.stringify([r.x ?? null, r.z ?? null, r.from, r.to, r.width])).sort();
const without = (plan, street) => {
  const q = structuredClone(plan);
  q.roads = q.roads.filter((r) => JSON.stringify(r) !== JSON.stringify(street));
  return q;
};
test("En el hueco que deja una calle cabe la misma, de cruce a cruce", () => {
  const plan = sample();
  for (const street of plan.roads) {
    const left = without(plan, street),
      G = terminal(left),
      middle = (street.from + street.to) / 2 + 7,
      made = seatStreet(
        G,
        street.x === undefined ? [middle, street.z + 2] : [street.x - 2, middle],
        16,
      );
    assert.deepEqual(texts([made]), texts([street]));
    assert.deepEqual(stops({ ...left, roads: [...left.roads, made] }), []);
  }
});
test("Encima de otra pieza no cabe ninguna calle, y en un patio vacío va de lado a lado", () => {
  const plan = sample(),
    [block] = plan.blocks;
  assert.equal(seatStreet(terminal(plan), [block.x, block.z], 16), null);
  const empty = { ...plan, roads: [], blocks: [], zones: [], rail: { ...plan.rail, tracks: 0 } },
    G = terminal(empty),
    street = seatStreet(G, [20, -180], 16);
  // Across the road of the gate as well, which then ends in it
  assert.deepEqual([street.z, street.width], [-180, 16]);
  assert.ok(street.to - street.from > 1.9 * G.half);
  assert.deepEqual(stops({ ...empty, roads: [street] }), []);
  // Too near the gate it does not fit.
  assert.equal(seatStreet(G, [0, G.gate.portal + 60], 16), null);
});
test("Una calle nueva sigue la línea de otra que está cerca", () => {
  const plan = sample(),
    empty = {
      ...plan,
      blocks: [],
      zones: [],
      roads: [{ z: -150, from: -300, to: -100, width: 16 }],
    },
    street = seatStreet(terminal(empty), [60, -147], 16, 9);
  assert.equal(street.z, -150);
});
test("Una calle que pasa junto al extremo de un bloque de otra fila le deja sitio para girar", () => {
  const plan = sample(),
    [block] = plan.blocks.filter((b) => !b.turn).sort((a, b) => a.z - b.z),
    empty = {
      ...plan,
      zones: [],
      rail: { ...plan.rail, tracks: 0 },
      roads: [-100, -260].map((z) => ({ z, from: -300, to: 300, width: 16 })),
      // Between two blocks, and beside a third one that ends some centimetres nearer than the trucks
      // need to turn
      blocks: [
        { ...block, name: "A01", x: 100, w: 82, z: -150 },
        { ...block, name: "A02", x: 220, w: 90, z: -150 },
        { ...block, name: "A03", x: 100, w: 84.4, z: -200 },
      ],
    },
    street = seatStreet(terminal(empty), [158, -150], 16);
  assert.equal(street.x, 158);
  assert.deepEqual(stops({ ...empty, roads: [...empty.roads, street] }), []);
});
test("En cualquier muelle, la calle que se propone en cada punto cabe", () => {
  for (const [name, outline] of Object.entries(angled)) {
    const plan = compose(outline()),
      G = terminal(plan),
      before = stops(plan).length;
    let made = 0;
    for (let i = 1; i < 12; i++)
      for (let j = 1; j < 8; j++) {
        const at = [G.half * (i / 6 - 1), (G.gate.fence * j) / 8],
          street = seatStreet(G, at, 16);
        if (!street) continue;
        made++;
        const next = { ...plan, roads: [...plan.roads, street] };
        assert.equal(stops(next).length, before, `${name}: ${at.map(Math.round)}`);
      }
    if (G.half < 900) assert.ok(made, name);
  }
});
test("Las calles que faltan junto a un bloque se ponen solas, y quedan unidas a las demás", () => {
  const plan = sample(),
    fault = (q) => problems(terminal(q)).find((f) => f.kind === "blocks" && f.mend);
  assert.equal(fault(plan), undefined);
  const aisles = plan.roads.filter((r) => r.x !== undefined).sort((a, b) => a.x - b.x),
    left = without(without(plan, aisles[1]), aisles[2]),
    asked = fault(left);
  assert.ok(asked, "avisa");
  let next = left;
  for (let k = 0; k < 20 && fault(next); k++) {
    const made = mended(next, fault(next));
    assert.ok(made, fault(next).text);
    next = made;
  }
  assert.deepEqual(stops(next), []);
  assert.ok(next.roads.length <= plan.roads.length, `${next.roads.length} calles`);
});
test("Las calles que faltan a los lados de las grúas de un buque se ponen solas donde caben", () => {
  const plan = sample(),
    aisles = plan.roads.filter((r) => r.x !== undefined).sort((a, b) => a.x - b.x),
    left = without(plan, aisles[0]),
    asked = problems(terminal(left)).filter((f) => f.kind === "ships" && f.mend);
  assert.ok(asked.length, "avisa");
  const next = mended(left, asked[0]);
  assert.ok(next);
  assert.deepEqual(stops(next), []);
  assert.ok(!problems(terminal(next)).some((f) => f.text === asked[0].text));
  // With a zone in its place there is no room, and the plan stays as it was.
  const [{ x, from, to }] = aisles,
    taken = { name: "Z9", use: "apron", x, z: (from + to) / 2, w: 40, d: to - from - 40, h: 3 },
    full = { ...left, zones: [...left.zones, taken] };
  assert.equal(mended(full, asked[0]), null);
});
test("La calle que le quitan a un buque se vuelve a poner sola, mire hacia donde mire su muelle", () => {
  const plans = {
    ejemplo: sample(),
    ...Object.fromEntries(
      Object.entries({
        "en ele": shapes.corner,
        "con una dársena": shapes.dock,
        "que se abre": angled["que se abre"],
        "con los lados abiertos": angled["con los lados abiertos"],
      }).map(([k, outline]) => [k, compose(outline())]),
    ),
  };
  for (const [name, plan] of Object.entries(plans)) {
    const faults = (q) => problems(terminal(q)).filter((f) => f.kind === "ships" && f.mend),
      before = faults(plan).map((f) => f.text);
    let asked = 0;
    for (const street of plan.roads) {
      const left = without(plan, street);
      for (const fault of faults(left).filter((f) => !before.includes(f.text))) {
        const next = mended(left, fault),
          where = `${name}, sin ${JSON.stringify(street)}: ${fault.text}`;
        asked++;
        assert.ok(next, where);
        assert.ok(!faults(next).some((f) => f.text === fault.text), where);
        assert.equal(stops(next).length, stops(left).length, where);
      }
    }
    assert.ok(asked, `en «${name}» ningún buque se queda sin calle`);
  }
});
test("Al mover una calle la siguen las que acaban en ella, y entre dos cruces solo va de lado", () => {
  const plan = sample(),
    index = plan.roads.findIndex((r) => r.z === Math.min(...plan.roads.map((o) => o.z ?? 0))),
    { z, from, to } = plan.roads[index],
    aisles = plan.roads.filter((r) => r.x !== undefined);
  assert.ok(aisles.length > 2 && aisles.every((r) => r.from === z));
  // With more room behind it, for the gate
  const next = structuredClone(plan);
  next.gate.z -= 30;
  next.rail.tracks = 0;
  moveStreet(next, index, 7, -5);
  const moved = next.roads[index];
  assert.deepEqual([moved.z, moved.from, moved.to], [Math.round(z - 5), from, to]);
  assert.ok(
    next.roads
      .filter((r) => r.x !== undefined)
      .every((r) => r.from === moved.z && r.to === aisles[0].to),
  );
  assert.deepEqual(stops(next), []);
  // A loose one goes wherever it is taken, and does not take the ones that it only crosses.
  const loose = {
    ...sample(),
    roads: [
      { z: -100, from: -90, to: 80, width: 16 },
      { x: 0, from: -200, to: -50, width: 16 },
    ],
  };
  moveStreet(loose, 0, 30, -10);
  assert.deepEqual(loose.roads, [
    { z: -110, from: -60, to: 110, width: 16 },
    { x: 0, from: -200, to: -50, width: 16 },
  ]);
  // Nor leaves another one too short.
  const near = {
    ...sample(),
    roads: [
      { z: -100, from: -90, to: 80, width: 16 },
      { x: 0, from: -100, to: -70, width: 16 },
    ],
  };
  moveStreet(near, 0, 0, 25);
  assert.deepEqual([near.roads[0].z, near.roads[1].from], [-75, -100]);
});
