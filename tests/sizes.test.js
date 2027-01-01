import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { portCalls } from "../src/model/calls.js";
import { drive, startDrive } from "../src/model/drive.ts";
import { craneAt, exchange } from "../src/model/exchange.js";
import { bestColumns, draw, preset, repair, terminal } from "../src/model/layout.js";
import { yardCrane, yardInset } from "../src/model/railyard.ts";
import {
  brought,
  cycleSeconds,
  jobs,
  laneFeet,
  laneRtg,
  round,
  spanOf,
  splitAt,
  stationRtg,
  stsAt,
  turnsOf,
} from "../src/model/sim.js";
import { bayText, exchangeFeet, feetOf, grip, half, long } from "../src/model/sizes.js";
import { hoistAt, stowPlan } from "../src/model/stow.js";
import { bay, tier } from "../src/model/stowage.js";
import { axles, dispatch, kingpin } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";

const plans = {
  ejemplo: () => {},
  dobles: (p) => Object.assign(p, { double: true, duo: true }),
  shuttle: (p) => Object.assign(p, { carrier: { type: "shuttle" } }),
};
const made = Object.entries(plans).map(([name, change]) => {
  const plan = draw(preset());
  const G = terminal(change(plan) ?? plan),
    traffic = dispatch(G);
  return { name, G, traffic, port: portCalls(G, traffic) };
});
// Whatever moves without a jump: the most metres that a spreader opens in a tenth of a second
const step = 0.25;
// Goes along the states of a crane, a tenth of a second apart, and checks its spreader. `held(t)`
// is the grip of what it carries, and `up` the height from which nothing is below.
function follow(name, from, to, at, up, held) {
  let last = at(from);
  for (let i = 1; i < (to - from) * 10; i++) {
    const t = from + i / 10,
      m = at(t),
      changed = Math.abs(m.open - last.open) + Math.abs(m.twin - last.twin);
    assert.ok(changed < step, `${name}: salta de ${last.open} a ${m.open} en ${t}`);
    if (changed > 1e-9) {
      assert.ok(!m.locked && !last.locked, `${name}: cambia con carga en ${t}`);
      assert.ok((m.height ?? m.hook ?? m.y) > up, `${name}: cambia abajo en ${t}`);
    }
    const g = m.locked && held(t, m);
    if (g) {
      assert.ok(
        Math.abs(m.open - g.open) < 1e-9,
        `${name}: ${m.open} con uno de ${g.open} en ${t}`,
      );
      assert.ok(Math.abs(m.twin - g.twin) < 1e-9, `${name}: pestillos en ${t}`);
    }
    last = m;
  }
}
const liftOf = (lane, cycle, alone = false) => {
  const feet = laneFeet(lane, cycle);
  return grip(feet, feet === 20 && !alone);
};

test("El código ISO da el tamaño, y lo que no es un código no da ninguno", () => {
  assert.deepEqual(
    ["22G1", "42G1", "45R1", "L5G1", "2200", "4532", "9500"].map(feetOf),
    [20, 40, 40, 45, 20, 40, 45],
  );
  assert.deepEqual(
    ["20", "", undefined, "XXXX", "M5G1", "45HC"].map(feetOf),
    Array(6).fill(undefined),
  );
  assert.equal(bayText(6, 40), "06");
  assert.equal(bayText("06", 20), "05/07");
  assert.deepEqual([bayText("06", 20, 0), bayText("06", 20, 1)], ["05", "07"]);
  assert.ok(Math.abs(2 * half + long[20] - long[40]) < 1e-9, "dos de 20 no ocupan lo de uno de 40");
});

test("Hay grúas con contenedores de 20, de 40 y de 45", () => {
  const { traffic } = made[0],
    seen = new Set(traffic.cranes.filter(Boolean).flatMap((l) => l.sizes));
  assert.deepEqual([...seen].sort(), [20, 40, 45]);
  assert.ok(traffic.stations.some((s) => s.places.some((p) => p.feet === 20)));
});

test("Lo que un contenedor deja vacío lo llena otro de su tamaño, en el barco y en el bloque", () => {
  for (const { name, traffic } of made)
    for (const lane of traffic.cranes.filter(Boolean))
      for (const { id, load, reach } of jobs) {
        // The ones aboard wait for a discharge of the same cell, and the ones in the block for a
        // load.
        const next = load ? id + reach : id + 7;
        assert.equal(laneFeet(lane, id - 6), laneFeet(lane, next - 6), `${name}: ${id} y ${next}`);
      }
});

test("Los de 45 pies solo van en barcos y bloques donde caben, y nunca con shuttles", () => {
  const big = terminal(automated()),
    lanes = dispatch(big).cranes;
  for (const [i, c] of big.cranes.entries())
    if (lanes[i]?.sizes.includes(45)) assert.ok(c.ship.length < 345 && !c.block.end);
  assert.ok(!made[2].traffic.cranes.some((l) => l?.sizes.includes(45)));
});

test("En cubierta los de 45 tienen los dos extremos libres, y los de 20 van en el fondo de su pila", () => {
  const big = terminal(automated()),
    ports = [...made.map((m) => m.port), portCalls(big, dispatch(big))],
    seen = new Map();
  for (const { berths } of ports)
    for (const { design } of berths.flatMap((b) => b.ships)) {
      const at = new Map(design.load.map((c) => [`${c.x.toFixed(1)}/${c.z}/${c.y.toFixed(2)}`, c])),
        get = (c, dx, dy) =>
          at.get(`${(c.x + dx * bay).toFixed(1)}/${c.z}/${(c.y + dy * tier).toFixed(2)}`);
      for (const c of design.load) {
        const under = get(c, 0, -1);
        if (c.feet === 20 && under) assert.equal(under.feet, 20, "uno de 20 sobre uno de 40");
        if (c.feet === 45)
          for (const o of [get(c, 1, 0), get(c, -1, 0), get(c, 0, 1)]) assert.equal(o, undefined);
        seen.set(c.feet, (seen.get(c.feet) ?? 0) + 1);
      }
    }
  for (const feet of [20, 40, 45]) assert.ok(seen.get(feet) > 10, `${feet}: ${seen.get(feet)}`);
  assert.ok(seen.get(45) < seen.get(40) / 10);
});

test("El plano de estiba tiene los mismos tamaños que la cubierta, y el spreader va a por ellos", () => {
  const ship = made[0].port.berths[0].ships[0],
    { cells, cranes } = stowPlan(
      ship,
      "V1",
      400,
      ["01", "02"].map((id) => ({ id, from: 0, to: 1 })),
    ),
    deck = new Map(ship.design.load.map((c) => [`${c.x}/${c.z}/${c.y}`, c.feet]));
  for (const c of cells) if (!c.hold) assert.equal(c.feet, deck.get(`${c.x}/${c.z}/${c.y}`));
  assert.ok(cells.some((c) => c.hold && c.feet === 20));
  for (const crane of cranes)
    for (let u = 0, last; u < 1; u += 0.02 / crane.steps.length) {
      const now = hoistAt(crane, u);
      if (now.full) assert.equal(now.goes, now.cell);
      // It leaves one and goes for the next: the one that it had is the one that it says.
      if (last?.full && !now.full) assert.equal(now.was, last.goes);
      if (last && !last.full && now.full) assert.equal(now.goes, last.goes);
      last = now;
    }
});

test("El spreader de las grúas de muelle se abre solo en vacío y arriba, sin saltos", () => {
  for (const { name, traffic, port } of made)
    for (const [i, lane] of port.traffic.cranes.entries()) {
      if (!lane || i > 4) continue;
      const { calls } = lane,
        // Around the beginning and the end of a call, and in the middle of it
        [first, count] = [...calls.list.keys()].map((k) => spanOf(k, calls)).find(([, n]) => n);
      for (const cycle of [first, first + 24, first + count - 6])
        follow(
          `${name}, STS ${i + 1}`,
          (cycle - 2) * cycleSeconds,
          (cycle + 12) * cycleSeconds,
          (t) => stsAt(t, calls, lane),
          22.9,
          // Of the two halves of a pair of moves, the first one takes ashore the container of its
          // cycle
          (t) => {
            const cycle = 2 * Math.floor(t / 300) + (((t % 300) + 300) % 300 < 150 ? 0 : 1);
            return liftOf(lane, cycle, splitAt(lane, cycle));
          },
        );
      assert.ok(traffic.cranes[i].sizes);
    }
});

test("El spreader de las grúas de patio se abre solo en vacío y arriba, sin saltos", () => {
  for (const { name, G, traffic } of made) {
    for (const [i, lane] of traffic.cranes.entries()) {
      if (!lane || i > 4) continue;
      const { stops, reach, keep } = G.cranes[i].block;
      follow(
        `${name}, RTG de la STS ${i + 1}`,
        -600,
        round * cycleSeconds + 600,
        (t) => laneRtg(t, stops, lane, reach, keep),
        10.4,
        (t, m) => {
          if (m.away) return grip(40);
          const n = Math.floor(t / 300);
          return liftOf(lane, 2 * n + (t - 300 * n < 180 ? 0 : 1 + turnsOf(lane)));
        },
      );
    }
    for (const s of traffic.stations.slice(0, 5)) {
      const { stops, reach, keep } = s.block;
      follow(
        `${name}, RTG de ${s.block.name}`,
        0,
        12 * s.period,
        (e) => stationRtg(e, s.period, stops, reach, s.places, keep),
        10.9,
        (e, m) => {
          if (m.away) return grip(40);
          const now = Math.floor(e / s.period),
            late = e - now * s.period >= s.period - 52;
          const { feet, twin } = s.places[brought(now + (late ? 1 : 0)) % 10];
          return grip(feet, twin);
        },
      );
    }
  }
});

test("El spreader de las grúas de un intercambio también, y lleva los de 20 de dos en dos", () => {
  const p = preset();
  p.gate = { ...p.gate, type: "exchange" };
  const G = terminal(p),
    yard = exchange(G, dispatch(G)),
    seen = new Set();
  for (const [i, { block }] of yard.cranes.entries())
    follow(
      `Intercambio, ${block.name}`,
      0,
      12 * yard.lap,
      (t) => craneAt(yard, i, t),
      10.4,
      (_, m) => {
        if (m.away) return grip(40);
        const feet = exchangeFeet(block, m.lap);
        seen.add(feet);
        return grip(feet, feet === 20);
      },
    );
  assert.deepEqual([...seen].sort(), [20, 40]);
});

test("A mano, el spreader del patio de trenes tarda en abrirse y no baja hasta que acaba", () => {
  const base = Object.assign(preset(), { quay: 1300, side: false, rail: 0, bands: 4 });
  base.cols = Array(bestColumns(base)).fill(1);
  const p = draw(repair(base)),
    rear = Math.min(...p.roads.flatMap((r) => (r.z === undefined ? [] : [r.z])));
  p.rail = { tracks: 6, z: rear - 8 - yardInset, dir: 1 };
  const { rail } = terminal(p),
    s = startDrive(rail),
    small = s.piles.find((o) => o.feet === 20 && o.items.length);
  Object.assign(s, { x: small.x, z: small.z });
  let before = s.open,
    steps = 0;
  for (; s.open !== long[20]; steps++) {
    drive(s, rail, { x: 0, z: 0, y: -1 }, 0.05);
    assert.ok(Math.abs(s.open - before) < 0.1 && steps < 400);
    if (s.open !== long[20]) assert.ok(s.y > 10.9, `baja a ${s.y} abierto a ${s.open}`);
    before = s.open;
  }
  assert.ok(steps > 40);
});

test("El spreader del patio de trenes no salta y va a la medida de lo que coge", () => {
  // The plan of tests/railyard.test.ts
  const base = Object.assign(preset(), { quay: 1300, side: false, rail: 0, bands: 4 });
  base.cols = Array(bestColumns(base)).fill(1);
  const p = draw(repair(base)),
    rear = Math.min(...p.roads.flatMap((r) => (r.z === undefined ? [] : [r.z])));
  p.rail = { tracks: 6, z: rear - 8 - yardInset, dir: 1 };
  const { rail } = terminal(p);
  assert.ok(rail.yard);
  for (let j = 0; j < 2; j++)
    follow(
      `Pórtico ${j + 1}`,
      0,
      7200,
      (t) => ({ twin: 0, ...yardCrane(rail, j, t) }),
      12.5,
      (t) => grip(yardCrane(rail, j, t).feet),
    );
});

test("Los camiones de calle traen dos de 20 que se cogen juntos o de uno en uno, y esperan al segundo", () => {
  let [pairs, loose, backed, lifted] = [0, 0, 0, 0];
  // In the last one some trucks back into the end of a block with a crane on rails.
  const docks = { name: "muelles", traffic: dispatch(terminal(waterside())) };
  for (const { name, traffic } of [...made, docks])
    for (const s of traffic.stations) {
      const { period, places, block } = s;
      pairs += places.filter((p) => p.twin).length;
      if (!s.loose) {
        // One on its own is behind on a trailer of 40 ft, and on one of 20 in front.
        assert.ok(places.every((p) => p.feet === 40 || p.twin || p.half === (p.short ? 1 : -1)));
        continue;
      }
      loose++;
      if (block.transfer) backed++;
      assert.equal(s.boxes, 2);
      // The two of a truck come and go at the two ends of its trailer.
      for (const turn of [0, 2, 6, 8]) {
        const [a, b] = [turn, turn + 1].map((k) => places[brought(k) % 10]);
        assert.ok(a.feet === 20 && !a.twin && a.half === -b.half, `${name}, vuelta ${turn}`);
      }
      // From when the crane takes hold of the first one until it lets go of the second one
      const still = s.at(0 - s.start);
      for (let e = -10; e <= period + 30; e++) {
        const p = s.at(e - s.start);
        assert.ok(Math.hypot(p.x - still.x, p.z - still.z) < 0.01, `${name}: se mueve en ${e}`);
        // The one that the crane has is over its own half of the trailer.
        const turn = e < period ? 0 : 1,
          m = stationRtg(e, period, block.stops, block.reach, places, block.keep);
        if (!m.locked || m.height > 6 || Math.abs(m.trolley) > 0.1) continue;
        const { half: end } = places[brought(turn)],
          hook = block.at(block.x + m.dx, block.lane),
          own = [p.x - end * half * Math.cos(p.angle), p.z + end * half * Math.sin(p.angle)];
        assert.ok(Math.hypot(hook.x - own[0], hook.z - own[1]) < 0.05, `${name}, segundo ${e}`);
        lifted++;
      }
    }
  assert.ok(
    pairs > 3 && loose > 1 && backed && lifted > 10,
    `${pairs} juntos, ${loose} bloques de uno en uno`,
  );
});

test("Hay camiones de calle con un remolque de 20 pies, que sigue al tractor sin patinar", () => {
  const docks = { name: "muelles", traffic: dispatch(terminal(waterside())) },
    // Point m metres behind the kingpin of a trailer
    behind = ({ x, z, angle }, m) => [
      x + (m - kingpin) * Math.cos(angle),
      z - (m - kingpin) * Math.sin(angle),
    ];
  let [trailers, tight] = [0, 0];
  for (const { name, traffic } of [...made, docks])
    for (const s of traffic.stations) {
      const { places, period, block } = s,
        turn = places.findIndex((p) => p.short);
      for (const p of places) if (p.short) assert.ok(p.feet === 20 && !p.twin && !s.loose);
      if (turn < 0) continue;
      trailers++;
      let was = null;
      for (let t = 0; t <= s.total; t += 0.25) {
        const [p, short] = [s.at(t), s.at(t, true)];
        // Both trailers hang from the same tractor.
        const [k, own] = [behind(p, 0), behind(short, 0)];
        assert.ok(Math.hypot(k[0] - own[0], k[1] - own[1]) < 1e-6, `${name}: suelto en ${t}`);
        assert.ok(Math.abs(p.angle + p.hitch - short.angle - short.hitch) % 6.2831 < 0.001);
        assert.ok(Math.abs(short.hitch) < 1.2, `${name}: gira ${short.hitch} en ${t}`);
        const axle = behind(short, axles.short);
        if (was) {
          // Its wheels go forwards or backwards, never sideways.
          const d = [axle[0] - was.axle[0], axle[1] - was.axle[1]],
            a =
              was.angle +
              Math.atan2(...[Math.sin, Math.cos].map((f) => f(short.angle - was.angle))) / 2;
          const aside = Math.abs(d[0] * Math.sin(a) + d[1] * Math.cos(a));
          assert.ok(aside < 0.03, `${name}, ${block.name}: patina ${aside} en ${t}`);
          tight = Math.max(tight, Math.abs(short.angle - p.angle) % 6.28);
        }
        was = { axle, angle: short.angle };
      }
      // With the crane over it, its container is under the hook.
      const p = s.at(20 - s.start, true),
        m = stationRtg(turn * period + 12, period, block.stops, block.reach, places, block.keep),
        hook = block.at(block.x + m.dx, block.lane),
        at = behind(p, kingpin - half);
      assert.ok(Math.hypot(hook.x - at[0], hook.z - at[1]) < 0.05, `${name}, ${block.name}`);
    }
  // In a turn it goes tighter than the long one.
  assert.ok(trailers > 3 && tight > 0.1, `${trailers} bloques, ${tight}`);
});

// Metres between two containers seen from above, or less than nothing if they touch
function apart(a, b) {
  const [p, q] = [a, b].map(([{ x, z, angle }, feet]) => ({
    x,
    z,
    long: [Math.cos(angle), -Math.sin(angle)],
    side: [Math.sin(angle), Math.cos(angle)],
    half: long[feet] / 2,
  }));
  return Math.max(
    ...[p.long, p.side, q.long, q.side].map(([u, v]) => {
      const reach = (o) =>
        o.half * Math.abs(o.long[0] * u + o.long[1] * v) +
        1.22 * Math.abs(o.side[0] * u + o.side[1] * v);
      return Math.abs((p.x - q.x) * u + (p.z - q.z) * v) - reach(p) - reach(q);
    }),
  );
}
test("En un doble remolque caben los tres largos sin tocarse, también en las curvas", () => {
  const { traffic } = made.find((m) => m.name === "dobles"),
    lanes = traffic.cranes.filter((l) => l?.boxes === 2),
    duos = traffic.stations.filter((s) => s.boxes === 2 && !s.loose);
  assert.ok(lanes.some((l) => l.sizes.includes(45)) && duos.length);
  for (const l of lanes)
    for (let s = 0; s < l.trucks * 300; s += 0.5) {
      const p = l.at(s);
      assert.ok(apart([p, 45], [p.rear, 45]) > 0.25, `dos de 45 en ${s}`);
    }
  for (const d of duos)
    for (let s = 0; s < d.total; s += 0.5) {
      const p = d.at(s);
      assert.ok(apart([p, 40], [p.rear, 40]) > 1, `dos de 40 en ${s}`);
    }
});
