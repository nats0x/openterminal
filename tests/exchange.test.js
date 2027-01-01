import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { styles } from "../src/model/buildings.js";
import { problems } from "../src/model/drawing.js";
import {
  craneAt,
  driverAt,
  exchange,
  heights,
  loadsAt,
  period,
  shuttleAt,
  stalled,
  truckAt,
} from "../src/model/exchange.js";
import { bayPitch, fences, gateTypes, spots } from "../src/model/gates.js";
import { movements } from "../src/model/history.ts";
import { draw, preset, repair, terminal, validate } from "../src/model/layout.js";
import { roadLamps } from "../src/model/lighting.ts";
import { yardCrane } from "../src/model/sim.js";
import {
  bodyPoints,
  craneTrucks,
  dispatch,
  stationTrucks,
  touching,
} from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";
import { gated } from "./outlines.js";

const withGate = (plan, type, lanes = plan.gate.lanes) => ({
  ...plan,
  gate: { ...plan.gate, lanes, type },
});
const early = (plan) => ({ ...plan, gate: { ...plan.gate, pregate: true } });
// Each one with the trucks that come in ten minutes
const cases = [
  ["la de ejemplo", withGate(preset(), "exchange"), 8],
  ["la de ejemplo con un carril", withGate(preset(), "exchange", 1), 8],
  ["la de ejemplo con dos", withGate(preset(), "exchange", 2), 8],
  // On the other side of the gate
  ["la de ejemplo sin tren y con cuatro", { ...withGate(preset(), "exchange", 4), rail: 0 }, 8],
  ["la automática", withGate(automated(), "exchange"), 8],
  ["la de varios muelles", waterside(), 8],
  ["la de varios muelles con dos carriles", withGate(waterside(), "exchange", 2), 8],
  // Between the trucks of the yard there are no gaps for more.
  ["una recta con dos puertas y un carril", withGate(gated["una recta"](), "exchange", 1), 4],
  // The two lanes of the avenue are full with the trucks of the yard.
  ["la de varios muelles con pre-gate", early(waterside()), 8],
];

test("Un plano dice qué puerta, qué oficinas y qué edificios tiene, y lo que no se conoce se rechaza", () => {
  for (const type of gateTypes)
    for (const plan of [preset(), draw(preset())]) {
      const drawn = draw(validate(withGate(plan, type)));
      assert.equal(drawn.gate.type, type);
      validate(structuredClone(drawn));
    }
  const measured = { ...preset(), offices: "tower" };
  assert.equal(draw(validate(measured)).offices, "tower");
  assert.ok(!("offices" in draw(preset())) && draw(preset()).gate.type === "canopy");
  for (const plan of [preset(), draw(preset())]) {
    assert.throws(() => validate(withGate(plan, "otra")));
    assert.throws(() => validate({ ...plan, offices: "otra" }));
  }
  const styled = (style) => {
    const plan = automated();
    plan.zones[1].style = style;
    return validate(plan);
  };
  for (const style of styles) assert.equal(styled(style).zones[1].style, style);
  assert.throws(() => styled("otro"));
});

test("Sin sitio para el intercambio el plano avisa y no se guarda", () => {
  const plan = { ...withGate(preset(), "exchange"), quay: 220, side: false };
  assert.equal(terminal(repair(structuredClone(plan))).plan.gate.type, undefined);
  const drawn = draw(repair({ ...plan, gate: { x: 0, lanes: 3 } }));
  drawn.gate.type = "exchange";
  assert.equal(terminal(drawn).exchange, null);
  assert.ok(problems(terminal(drawn)).some((p) => p.stop && p.kind === "gate"));
  assert.throws(() => validate(drawn));
  // It takes the side of the gate that is free, and the offices stay on the other one.
  const G = terminal(cases[0][1]);
  assert.equal(G.rail.dir, -G.exchange.d);
  assert.ok(!G.offices.includes(G.exchange.d));
});

// Corners of a box `a` metres ahead of a pose, `b` behind and `w` to each side
const corners = ({ x, z, angle }, a, b, w) =>
  [
    [a, w],
    [a, -w],
    [-b, -w],
    [-b, w],
  ].map(([u, v]) => [
    x - u * Math.cos(angle) + v * Math.sin(angle),
    z + u * Math.sin(angle) + v * Math.cos(angle),
  ]);
// Metres between two of those boxes, negative when they share ground
const between = (p, q) =>
  Math.max(
    ...[p, q].flatMap((r) =>
      [0, 1].map((i) => {
        const [ex, ez] = [r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]],
          l = Math.hypot(ex, ez),
          [a, b] = [p, q].map((s) => s.map(([x, z]) => (x * ez - z * ex) / l));
        return Math.max(Math.min(...a) - Math.max(...b), Math.min(...b) - Math.max(...a));
      }),
    ),
  );
// Boxes of a truck: its trailer, and its tractor in the frame of the kingpin
const truckBoxes = (p) => {
  const k = {
    x: p.x - 5 * Math.cos(p.angle),
    z: p.z + 5 * Math.sin(p.angle),
    angle: p.angle + p.hitch,
  };
  return [corners(p, 6.1, 6.3, 1.28), corners(k, 4.4, 1.1, 1.28)];
};
// The legs of a shuttle, one box on each side: the truck and the containers pass between them
const legs = (p) =>
  [-1, 1].map((s) =>
    corners(
      {
        x: p.x + s * 2.2 * Math.sin(p.angle),
        z: p.z + s * 2.2 * Math.cos(p.angle),
        angle: p.angle,
      },
      5.05,
      5.05,
      0.5,
    ),
  );
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Metres between the closest of some boxes and the closest of others
const least = (p, q) => Math.min(...p.flatMap((a) => q.map((b) => between(a, b))));
const near = (p, q, m) => Math.abs(p.x - q.x) + Math.abs(p.z - q.z) < m;

for (const [name, plan, trips] of cases) {
  const G = terminal(validate(plan)),
    traffic = dispatch(G),
    yard = exchange(G, traffic),
    { d, at, doors, road } = yard;

  test(`Intercambio, ${name}: los contenedores van del camión a un bloque y de un bloque al camión`, () => {
    assert.equal(yard.trucks.length, trips);
    assert.equal(yard.trucks.filter((v) => v.brings).length, trips / 2);
    assert.equal(yard.shuttles.length, 2);
    // Its blocks are only for it, and the crane of each one works.
    assert.equal(new Set(doors.map((o) => o.b)).size, 2);
    for (const { b } of doors) {
      assert.ok(!traffic.stations.some((s) => s.block === b), b.name);
      assert.ok(!G.cranes.some((c) => c.block === b), b.name);
      assert.ok(b.transfer !== "trucks", "los shuttles no caben entre los bordillos");
    }
    assert.ok(!problems(G).some((p) => p.text.includes(doors[0].b.name)));
    for (const load of yard.loads) {
      const seen = [];
      for (let t = load.start + 0.1; t < load.end; t += 0.5) {
        const { on } = loadsAt(yard, load, t).find((p) => p.turn === 0);
        if (seen.at(-1) !== on) seen.push(on);
      }
      assert.deepEqual(seen, [
        ...["truck", "shuttle", "ground", "crane", "stack"],
        ...["crane", "ground", "shuttle", "truck"],
      ]);
    }
  });

  test(`Intercambio, ${name}: un camión tiene sitio para entrar marcha atrás en su bahía`, () => {
    // The islands between the bays, from their ends, and the planter by the lanes of the gate
    const { tip } = spots,
      flat = (u0, v0, u1, v1) =>
        [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ].map((p) => Object.values(at(...p))),
      sides = yard.bays.flatMap((v) => [v - bayPitch / 2, v + bayPitch / 2]),
      isles = sides.map((v) => flat(tip, v - 0.6, tip + 7.8, v + 0.6)),
      green = [flat(0.5, -49, 3, 19)];
    for (const v of yard.trucks) {
      const where = `bahía ${v.bay + 1}`;
      let backing = 0;
      for (let s = 0; s < v.leaves + v.exit; s += 0.25) {
        const p = truckAt(v, v.start + s);
        if (p.z < G.gate.portal - 55 || Math.abs(p.x - at(0, 0).x) > 100) continue;
        const own = truckBoxes(p);
        assert.ok(least(own, isles) > 0.8, `${where}: a ${least(own, isles)} m de una isleta`);
        assert.ok(least(own, green) > 1, `${where}: a ${least(own, green)} m del seto`);
        const next = truckAt(v, v.start + s + 0.25);
        if (s > v.parked || next?.run >= p.run) continue;
        backing++;
        // It never folds up on its own trailer.
        assert.ok(Math.abs(p.hitch) < 0.8, `${where}: se dobla ${p.hitch}`);
      }
      assert.ok(backing > 40, `${where}: ${backing / 4} s marcha atrás`);
    }
  });

  test(`Intercambio, ${name}: nadie se toca, nada salta y los shuttles guardan las distancias`, () => {
    const cabins = yard.bays.map((v) => {
        const p = at(spots.cabin, v + d * (bayPitch / 2));
        return corners({ ...p, angle: 0 }, 1.1, 1.1, 0.7);
      }),
      worst = { truck: 99, legs: 99, cabin: 99, pair: 99, ground: 99, street: 99, wait: 99 },
      lanes = traffic.cranes.filter(Boolean),
      reach = Math.max(...yard.shuttles.map((s) => s.net));
    assert.ok(Number.isFinite(reach));
    let last = null,
      moving = 0,
      streets = 0;
    for (let t = 0; t < 2 * period; t += 0.25) {
      const trucks = yard.trucks.map((k) => truckAt(k, t)),
        shuttles = yard.shuttles.map((_, i) => shuttleAt(yard, i, t)),
        cranes = yard.cranes.map((_, i) => craneAt(yard, i, t)),
        loads = yard.loads.flatMap((l, i) =>
          loadsAt(yard, l, t).map((p) => ({ ...p, id: `${i} ${p.turn}` })),
        ),
        others = [
          ...traffic.stations.flatMap((st) => stationTrucks(st, t).map((v) => v.pose)),
          ...lanes.flatMap((l) => craneTrucks(l, t)),
        ].flatMap((p) => (p ? [p, ...(p.rear ? [p.rear] : [])] : []));
      const solid = trucks.map((p) => p && truckBoxes(p)),
        both = shuttles.map(legs);
      for (const [i, p] of trucks.entries()) {
        if (!p) continue;
        const own = bodyPoints(p);
        for (const q of others)
          if (near(p, q, 30))
            assert.ok(!touching(own, bodyPoints(q)), `con un camión de calle en ${t}`);
        for (const c of cabins)
          if (near(p, { x: c[0][0], z: c[0][1] }, 30))
            worst.cabin = Math.min(worst.cabin, least(solid[i], [c]));
        for (const [j, q] of trucks.entries())
          if (q && j > i && near(p, q, 40))
            worst.truck = Math.min(worst.truck, least(solid[i], solid[j]));
        for (const l of both) worst.legs = Math.min(worst.legs, least(solid[i], l));
      }
      worst.pair = Math.min(worst.pair, least(...both));
      for (const [i, s] of shuttles.entries()) {
        if (s.z > road.edge) streets++;
        for (const q of others) {
          if (!near(s, q, 40)) continue;
          const body = q.type ? [corners(q, 6.2, 6.2, 2.7)] : truckBoxes(q);
          worst.street = Math.min(worst.street, least([corners(s, 5.05, 5.05, 2.7)], body));
        }
        for (const c of cabins) worst.legs = Math.min(worst.legs, least([c], both[i]));
        // While it stands still, what is in front of it or behind it is 8 m away, but for what it
        // straddles.
        const was = last?.shuttles[i],
          stands = was && Math.hypot(s.x - was.x, s.z - was.z) < 1e-6;
        for (const p of loads) {
          const box = corners(p, 6.1, 6.1, 1.22);
          if (p.on === "ground") worst.ground = Math.min(worst.ground, least(both[i], [box]));
          const far = Math.hypot(p.x - s.x, p.z - s.z),
            ahead = Math.abs((p.x - s.x) * Math.sin(s.angle) + (p.z - s.z) * Math.cos(s.angle));
          if (stands && far > 0.01 && ahead < 3.9 && p.on !== "stack" && p.on !== "crane")
            worst.wait = Math.min(worst.wait, far - 6.1 - 5.05);
        }
      }
      // The hook is up whenever a shuttle is under the crane.
      for (const [i, c] of cranes.entries()) {
        const { b } = doors[i],
          p = b.at(b.x + c.dx, b.lane);
        if (Math.abs(c.trolley) < 6 && shuttles.some((s) => near(s, p, 8)))
          assert.ok(c.height > 10.4, `el gancho está a ${c.height} m sobre un shuttle en ${t}`);
      }
      for (const [i, v] of yard.trucks.entries()) {
        const p = at(spots.bay, yard.bays[v.bay]),
          s = shuttles.find((q) => Math.abs(q.x - p.x) < 9 && Math.abs(q.z - p.z) < 2);
        if (!s) continue;
        assert.ok(trucks[i], `no hay camión bajo el shuttle en ${t}`);
        assert.ok(Math.hypot(trucks[i].x - p.x, trucks[i].z - p.z) < 0.6, `se mueve en ${t}`);
        assert.equal(driverAt(v, t), 1, `el conductor no está en su cabina en ${t}`);
      }
      // By container, and not by its place in the list
      const own = Object.fromEntries(loads.map((p) => [p.id, p]));
      assert.equal(Object.keys(own).length, loads.length);
      if (last) {
        for (const [now, was, far, turn] of [
          [trucks, last.trucks, 3.4, 0.2],
          [shuttles, last.shuttles, 2.1, 0.13],
          [own, last.own, 3.4, 0.2],
        ])
          for (const i of new Set([...Object.keys(now), ...Object.keys(was)])) {
            const [p, q] = [now[i], was[i]];
            if (!p !== !q) assert.ok((p ?? q).z < G.gate.portal - 300, `aparece o se va en ${t}`);
            if (!p || !q) continue;
            const step = Math.hypot(p.x - q.x, (p.y ?? 0) - (q.y ?? 0), p.z - q.z);
            assert.ok(step < far, `${step} m en ${t}, ${q.on} ${p.on}`);
            assert.ok(Math.abs(wrap(p.angle - q.angle)) < turn, `gira de golpe en ${t}`);
            if (p.run === undefined) continue;
            assert.ok(Math.abs(p.steer) < 0.85 && Math.abs(p.steer - q.steer) < 0.2, `en ${t}`);
            assert.ok(Math.abs(Math.abs(p.run - q.run) - step) < 0.4, `ruedas en ${t}`);
          }
        for (const [i, c] of cranes.entries()) {
          const q = last.cranes[i];
          for (const [key, most] of [
            ["dx", 1.7],
            ["trolley", 0.7],
            ["height", 0.6],
          ])
            assert.ok(Math.abs(c[key] - q[key]) < most, `la grúa salta en ${t}: ${key}`);
          for (const [k, m] of c.moved.entries())
            assert.ok(Math.hypot(m.row - q.moved[k].row, m.y - q.moved[k].y) < 0.8, `en ${t}`);
        }
        if (shuttles.some((p, i) => p.x !== last.shuttles[i].x || p.z !== last.shuttles[i].z))
          moving++;
      }
      last = { trucks, shuttles, own, cranes };
    }
    if (process.env.VER) console.log(name, yard.lap, worst, moving / 4, streets / 4);
    assert.ok(moving > 0.4 * 8 * period, `${moving / 4} s con un shuttle en marcha`);
    assert.ok(streets > 0.15 * 16 * period, `${streets / 4} s en las calles`);
    for (const k of ["truck", "legs", "cabin", "ground", "street"])
      assert.ok(worst[k] > 0.3, `${k}: ${worst[k]} m`);
    assert.ok(worst.pair >= 2.99, `dos shuttles a ${worst.pair} m`);
    assert.ok(worst.wait >= 8, `espera a ${worst.wait} m`);
  });

  test(`Intercambio, ${name}: los shuttles salen a las calles y ninguna valla corta un paso`, () => {
    // From the mouth of the exchange to the last street there is nothing of the plan.
    assert.ok(road && road.edge < road.z);
    assert.ok(Math.abs(at(spots.bay, 0).x - road.x) < 40);
    const lines = fences(G).flatMap((l) => l.slice(1).map((b, k) => [l[k], b]));
    assert.ok(lines.length > 4);
    const flat = lines.map(([[ax, az], [bx, bz]]) => {
        const long = Math.hypot(bx - ax, bz - az);
        return corners(
          { x: (ax + bx) / 2, z: (az + bz) / 2, angle: Math.atan2(bz - az, ax - bx) },
          long / 2,
          long / 2,
          0.05,
        );
      }),
      worst = { truck: 99, shuttle: 99 };
    for (let t = 0; t < period; t += 0.5) {
      for (const v of yard.trucks) {
        const p = truckAt(v, t);
        if (p && p.z > G.gate.portal - 60)
          worst.truck = Math.min(worst.truck, least(truckBoxes(p), flat));
      }
      for (const st of traffic.stations)
        for (const { pose } of stationTrucks(st, t))
          if (near(pose, { x: road.x, z: road.edge }, 60))
            worst.truck = Math.min(worst.truck, least(truckBoxes(pose), flat));
      for (const i of [0, 1]) {
        const s = shuttleAt(yard, i, t);
        worst.shuttle = Math.min(worst.shuttle, least([corners(s, 5.05, 5.05, 2.7)], flat));
      }
    }
    if (process.env.VER) console.log(name, "vallas", worst);
    assert.ok(worst.truck > 0.8 && worst.shuttle > 0.8, JSON.stringify(worst));
  });

  test(`Intercambio, ${name}: ninguna farola está en el camino de los shuttles ni de los camiones`, () => {
    const poles = roadLamps(G).map(({ x, z }) => corners({ x, z, angle: 0 }, 0.11, 0.11, 0.11));
    assert.ok(poles.length > 20);
    let nearest = 99;
    for (let t = 0; t < period; t += 0.5)
      for (const p of [0, 1].map((i) => shuttleAt(yard, i, t)))
        nearest = Math.min(nearest, least([corners(p, 5.05, 5.05, 2.7)], poles));
    assert.ok(nearest > 0.5 && nearest < 30, `a ${nearest} m`);
  });

  test(`Intercambio, ${name}: el histórico va con los camiones y con las grúas`, () => {
    const from = 1_790_000_000,
      add = { ...traffic, exchange: yard },
      log = movements(G, add, from, from + 3600),
      names = doors.map((o) => o.b.name.trim()),
      gate = log.filter((e) => [e.from, e.to].includes("Intercambio")),
      cranes = doors.map((o) => yardCrane(o.b)),
      stack = log.filter((e) => cranes.includes(e.equipment));
    assert.deepEqual([gate.length, stack.length], [6 * trips, 6 * trips]);
    for (const e of gate) {
      const dir = e.to === "Intercambio" ? 1 : -1,
        there = yard.trucks.some((v) => {
          const p = truckAt(v, e.t - 0.5);
          return (
            v.brings === dir > 0 &&
            p &&
            Math.abs(p.x - G.gate.lane(dir, v.lane)) < 0.05 &&
            Math.abs(p.z - G.gate.portal) < 7
          );
        });
      assert.ok(there, `${e.text} en ${e.t}: no hay camión`);
    }
    for (const e of stack) {
      const c = cranes.indexOf(e.equipment),
        [before, after] = [-1.1, 0.1].map((d) => craneAt(yard, c, e.t + d).locked);
      assert.deepEqual([before, after], e.to === "Shuttle" ? [false, true] : [true, false]);
    }
    // Each container goes in and out once, with the same number.
    for (const { unit } of gate.filter((e) => e.t < from + 600 && e.to === "Intercambio"))
      assert.equal(log.filter((e) => e.unit === unit && !names.includes(e.equipment)).length, 4);
  });

  test(`Intercambio, ${name}: sus camiones paran en la cabina de su carril`, () => {
    for (const k of yard.trucks)
      for (const [dir, s] of [
        [1, k.passIn],
        [-1, k.leaves + k.passOut],
      ]) {
        const [there, before, after] = [-2.5, -0.5, 3].map((e) => truckAt(k, k.start + s + e));
        assert.deepEqual([there.x, there.z], [before.x, before.z]);
        assert.ok(Math.abs(before.x - G.gate.lane(dir, k.lane)) < 0.05);
        assert.ok(Math.abs(before.z - G.gate.portal) < 7);
        assert.ok((after.z - before.z) * dir > 0.5);
      }
    assert.equal(heights.ground, 1.38);
  });
}

test("Los conductores van andando a la caseta y vuelven al camión antes de que salga", () => {
  const G = terminal(withGate(preset(), "exchange")),
    { trucks } = exchange(G, dispatch(G)),
    step = 0.25;
  for (const v of trucks) {
    for (let t = v.start; t < v.start + period; t += step) {
      const gone = Math.abs(driverAt(v, t + step) - driverAt(v, t));
      assert.ok(gone < 0.1, `el de la bahía ${v.bay + 1} salta a los ${t - v.start} s`);
    }
    assert.equal(driverAt(v, v.start + v.leaves), 0);
  }
});
test("Un intercambio sin salida para los shuttles se abre, quieto y con un aviso", () => {
  const plan = withGate(draw(preset()), "exchange"),
    { road } = terminal(validate(plan)).exchange;
  plan.zones.push({
    name: "En medio",
    use: "parking",
    x: road.x,
    z: road.edge - 8,
    w: 12,
    d: 8,
    h: 5,
  });
  const G = terminal(validate(plan)),
    traffic = dispatch(G),
    stations = [...traffic.stations],
    yard = exchange(G, traffic);
  assert.equal(G.exchange.road, null);
  assert.deepEqual([yard.trucks, yard.shuttles, yard.cranes, yard.loads], [[], [], [], []]);
  assert.deepEqual(traffic.stations, stations, "ningún bloque se queda sin sus camiones para nada");
  assert.deepEqual(fences(G), []);
  const [notice] = problems(G).filter((p) => p.text.includes("intercambio"));
  assert.equal(notice?.stop, false);
});

test("Con las calles llenas, los últimos bloques dejan sitio a los camiones del intercambio", () => {
  const G = terminal(validate(early(waterside()))),
    traffic = dispatch(G),
    before = [...traffic.stations],
    { trucks } = exchange(G, traffic),
    left = traffic.stations.length;
  assert.equal(trucks.length, 8);
  assert.ok(left < before.length && left > before.length - 7, `${left} de ${before.length}`);
  assert.deepEqual(traffic.stations, before.slice(0, left));
});

test("Avisa cuando el intercambio se queda sin camiones, y dice si es por las calles o por falta de hueco", () => {
  const told = (change = {}, street, flow, times = 1) => {
    const plan = { ...gated["una con intercambio"](), ...change };
    if (street) plan.roads.find((r) => Math.round(r.x ?? r.z) === street).flow = flow;
    const G = terminal(validate(plan)),
      traffic = dispatch(G);
    // With so many times the road trucks, one after the other
    traffic.stations = traffic.stations.flatMap((s) =>
      Array.from({ length: times }, (_, k) => ({
        ...s,
        at: (time) => s.at(time + (k * s.total) / times),
      })),
    );
    const yard = exchange(G, traffic),
      list = stalled(G, traffic, yard);
    assert.equal(list.length, yard.trucks.length ? 0 : 1);
    return list;
  };
  assert.deepEqual(told(), []);
  // One way that only makes the shuttles go round
  assert.deepEqual(told({}, -738, 1), []);
  for (const [street, flow] of [
    [-195, 1],
    [-316, -1],
  ]) {
    const [{ kind, stop, text }] = told({}, street, flow);
    assert.deepEqual([kind, stop], ["gate", false]);
    assert.match(text, /sentido de las calles/);
  }
  const { gate } = gated["una con intercambio"](),
    pregates = [
      { x: -53, out: 138, turn: -1 },
      { x: -432, out: 319, turn: 0 },
    ],
    change = { gate: { ...gate, via: [1, 0] }, pregates };
  assert.deepEqual(told(change), []);
  const [{ kind, stop, text }] = told(change, undefined, undefined, 8);
  assert.deepEqual([kind, stop], ["gate", false]);
  assert.match(text, /hueco/);
});
