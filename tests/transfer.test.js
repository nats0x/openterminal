import assert from "node:assert/strict";
import test from "node:test";
import { capacity, problems } from "../src/model/drawing.js";
import { terminal, validate } from "../src/model/layout.js";
import { roadLamps } from "../src/model/lighting.ts";
import { place } from "../src/model/motion.js";
import {
  cargoAt,
  clocks,
  cycleSeconds,
  idleRtg,
  laneRtg,
  splitAt,
  stationRtg,
  turnsOf,
} from "../src/model/sim.js";
import {
  bodies,
  craneTrucks,
  dispatch,
  idleBlocks,
  stationTrucks,
  touching,
  trailerOf,
} from "../src/model/traffic.js";
import { aboard, boxOf, meet } from "./outlines.js";

// A yard of automatic blocks end-on to the quay, with a street behind them and another one further
// inland, so that the road trucks go round without passing by the quay.
const road = (z, from, to) => ({ z, from, to, width: 16 }),
  aisle = (x, from = -410) => ({ x, from, to: -26, width: 16 });
const yard = (changes = {}) => ({
  version: 4,
  quay: 700,
  road: 16,
  side: 0,
  gate: { x: 0, z: -520, lanes: 3 },
  rail: { tracks: 0, z: -420, dir: -1 },
  queue: 2,
  carrier: { type: "shuttle", maker: "kalmar" },
  ships: [
    {
      name: "Buque 1",
      length: 300,
      x: -150,
      line: 1,
      cranes: [0, 1, 2].map((i) => ({ on: true, loading: i % 2 === 1 })),
    },
    { name: "Buque 2", length: 200, x: 190, line: 2, cranes: [{ on: true, loading: false }] },
  ],
  roads: [road(-370, -338, 338), road(-410, -338, 338), aisle(-338), aisle(0), aisle(338)],
  blocks: Array.from({ length: 14 }, (_, i) => ({
    name: `Q${i + 1}`,
    x: (i < 7 ? -304 : 34) + (i % 7) * 45,
    z: -43 - 155,
    w: 310,
    rows: 6,
    tiers: 5,
    dir: i % 2 ? 1 : -1,
    turn: 1,
    mode: "auto",
    maker: "kalmar",
    transfer: { lo: "shuttle", hi: "trucks" },
  })),
  zones: [],
  ...changes,
});
const ready = {},
  machines = { shuttle: "shuttles", agv: "AGV" };
const site = (type = "shuttle") => {
  if (!ready[type]) {
    const G = terminal(validate(yard({ carrier: { type, maker: "kalmar" } })));
    ready[type] = { G, traffic: dispatch(G) };
  }
  return ready[type];
};
// The same test with each of the machines that may come from the quay
const both = (name, body) => {
  for (const [type, machine] of Object.entries(machines))
    test(`${name}: ${machine}`, () => body(site(type), type));
};

test("Un bloque con las dos zonas tiene una grúa para cada una, y no se tocan", () => {
  const { G, traffic } = site(),
    free = idleBlocks(G, traffic);
  assert.equal(G.blocks.length, 28);
  for (const index of G.plan.blocks.keys()) {
    const [quay, land] = G.blocks.filter((b) => b.index === index);
    assert.deepEqual([quay.transfer, land.transfer], ["shuttle", "trucks"]);
    // The place where they give and take is out of the stacks, at the end of the block.
    assert.ok(quay.x < quay.bays[0] - 14 && quay.x > quay.x0);
    assert.ok(land.x > land.bays.at(-1) + 14 && land.x < land.x1);
    assert.ok(land.bays[0] - quay.bays.at(-1) > 12.5);
    // Both cranes at their furthest bays leave room between them. Without vehicles they take turns to go.
    const far = (b) => [0, b.reach, ...b.stops].map((dx) => b.x + dx),
      at = (b, t) => b.x + idleRtg(t + free.get(b), b.stops, b.end > 0, b.keep).dx;
    if (free.has(quay) && free.has(land))
      for (let t = 0; t < 12000; t += 2) assert.ok(at(land, t) - at(quay, t) > 20.9, `${t}`);
    else assert.ok(Math.min(...far(land)) - Math.max(...far(quay)) > 20.9);
    for (const b of [quay, land])
      for (const dx of [b.reach, ...b.stops])
        assert.ok(
          [...quay.bays, ...land.bays].some((u) => Math.abs(u - b.x - dx) < 1e-6),
          "cada parada es una bahía",
        );
  }
});

test("Sin carril de camiones por dentro caben más filas en el mismo sitio", () => {
  const with_ = terminal(yard()).blocks.reduce((s, b) => s + capacity(b), 0),
    without = terminal(
      yard({ blocks: yard().blocks.map(({ transfer, ...b }) => b) }),
    ).blocks.reduce((s, b) => s + capacity(b), 0);
  assert.ok(with_ > without);
});

both(
  "Las grúas de muelle llevan lo suyo a su zona y la puerta a la de camiones",
  ({ G, traffic }, type) => {
    for (const [i, c] of G.cranes.entries()) {
      assert.ok(traffic.cranes[i], `STS ${i + 1}`);
      assert.equal(traffic.cranes[i].carrier, type);
      assert.equal(c.block.transfer, "shuttle");
    }
    assert.equal(new Set(G.cranes.map((c) => c.block)).size, G.cranes.length);
    // They go straight to it, without a turn around the yard.
    for (const l of traffic.cranes) assert.ok(Math.abs(l.length) < 200, String(l.length));
    assert.ok(traffic.stations.length >= 6, String(traffic.stations.length));
    assert.ok(traffic.stations.every((s) => s.block.transfer === "trucks"));
  },
);

both("Nadie se toca, ni pisa una pata de una grúa de patio", ({ G, traffic }) => {
  for (let t = 0; t < 600; t += 0.5) {
    const own = traffic.cranes.flatMap((lane) => craneTrucks(lane, t)),
      road = traffic.stations.flatMap((s) => stationTrucks(s, t).map((v) => v.pose)),
      all = [...own, ...road].map((p) => bodies(p)[0]);
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1)) assert.ok(!touching(a, b), `${t} s: ${a} con ${b}`);
    const legs = [
      ...traffic.cranes.map((lane, i) => {
        const b = G.cranes[i].block;
        return [b, laneRtg(clocks(t, lane).rtg, b.stops, lane, b.reach, b.keep)];
      }),
      ...traffic.stations.map(({ block: b, phase, period }) => [
        b,
        stationRtg(t + phase, period, b.stops, b.reach, [], b.keep),
      ]),
    ].flatMap(([b, { dx }]) =>
      [-7.8, 7.8].flatMap((u) =>
        [-6 * b.dir, b.dir * (6.6 + 3 * b.rows)].map((v) =>
          boxOf(
            { ...b.at(b.x + dx, b.lane + v), angle: b.frame.angle },
            u - 1.5,
            -0.7,
            u + 1.5,
            0.7,
          ),
        ),
      ),
    );
    for (const p of own) {
      const box = boxOf(p, -5.25, -2.65, 5.25, 2.65);
      for (const q of legs)
        if (Math.hypot(q[0][0] - p.x, q[0][1] - p.z) < 20)
          assert.ok(!meet(box, q), `${t} s, shuttle en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
    for (const p of road) {
      const box = boxOf(p, -5, -1.25, 6.3, 1.25);
      for (const q of legs)
        if (Math.hypot(q[0][0] - p.x, q[0][1] - p.z) < 20)
          assert.ok(!meet(box, q), `${t} s, camión en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
  }
});

test("Los camiones entran marcha atrás, quedan rectos bajo la grúa y nada da un salto", () => {
  const { traffic } = site();
  for (const s of traffic.stations) {
    const { block: b } = s,
      spot = b.at(b.x, b.lane),
      rest = s.at(10 - s.start);
    assert.ok(Math.hypot(rest.x - spot.x, rest.z - spot.z) < 0.1, "en su sitio");
    // The cab looks to the street.
    assert.ok(Math.abs(Math.sin(rest.angle - b.frame.angle)) < 0.02);
    assert.ok(Math.abs(rest.hitch) < 0.02);
    let last = s.at(0),
      back = 0;
    for (let t = 0.25; t < s.total; t += 0.25) {
      const p = s.at(t),
        far = Math.hypot(p.x - last.x, p.z - last.z),
        ahead = -(p.x - last.x) * Math.cos(p.angle) + (p.z - last.z) * Math.sin(p.angle);
      assert.ok(far < 3.6, `${t} s: ${far}`);
      const turned = Math.abs(Math.sin((p.angle - last.angle) / 2));
      assert.ok(turned < 0.06, `${t} s: gira ${turned}`);
      assert.ok(Math.abs(p.hitch) < 1.35, `${t} s: articulación ${p.hitch}`);
      if (ahead < -0.01) back += far;
      last = p;
    }
    assert.ok(back > 25 && back < 90, `${back} m marcha atrás`);
  }
});

both(
  "Entran de frente y salen marcha atrás, sin resbalar ni darse la vuelta de golpe",
  ({ traffic }) => {
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    for (const lane of traffic.cranes) {
      let last = craneTrucks(lane, 0);
      for (let t = 0.25; t < 2 * lane.trucks * (lane.every ?? cycleSeconds); t += 0.25) {
        const poses = craneTrucks(lane, t);
        for (const [k, p] of poses.entries()) {
          const q = last[k],
            far = Math.hypot(p.x - q.x, p.z - q.z);
          assert.ok(far < 2.4, `${t} s: ${far}`);
          assert.ok(Math.abs(wrap(p.angle - q.angle)) < 0.4, `${t} s: gira ${p.angle - q.angle}`);
          assert.ok(
            Math.abs(Math.abs(p.run - q.run) - far) < 0.06,
            `${t} s: rueda ${p.run - q.run}`,
          );
        }
        last = poses;
      }
    }
  },
);

test("Un AGV espera su contenedor debajo de cada grúa, y el siguiente encuentra el sitio libre", () => {
  const { G, traffic } = site("agv");
  for (const [i, lane] of traffic.cranes.entries()) {
    const { block: b, ship, x } = G.cranes[i],
      ends = [place(ship.frame, x, lane.laneZ), b.at(b.x, b.lane)];
    for (const spot of ends) {
      const here = Array(lane.trucks).fill(0);
      for (let t = 0; t < lane.trucks * cycleSeconds; t += 0.5) {
        const near = craneTrucks(lane, t).map((p) => Math.hypot(p.x - spot.x, p.z - spot.z) < 0.1);
        assert.ok(near.filter(Boolean).length < 2);
        for (const [k, there] of near.entries()) if (there) here[k] += 0.5;
      }
      for (const seconds of here)
        assert.ok(seconds >= 15 && seconds < 130, `STS ${i + 1}: ${seconds} s`);
    }
  }
});

test("Mientras la grúa cambia el contenedor, el shuttle espera a más de 8 m de él", () => {
  const { G, traffic } = site();
  for (const [i, lane] of traffic.cranes.entries()) {
    const { block: b, ship, x } = G.cranes[i],
      ends = [place(ship.frame, x, lane.laneZ), b.at(b.x, b.lane)],
      waits = [0, 0];
    let last = craneTrucks(lane, 0);
    for (let t = 0.5; t < lane.trucks * lane.every; t += 0.5) {
      const poses = craneTrucks(lane, t);
      for (const [k, p] of poses.entries()) {
        if (Math.hypot(p.x - last[k].x, p.z - last[k].z) > 1e-6) continue;
        // Half of a container and half of the machine are 11.35 m
        const [far, e] = ends
          .map((q, e) => [Math.hypot(p.x - q.x, p.z - q.z), e])
          .sort((m, n) => m[0] - n[0])[0];
        if (far < 0.1) continue;
        assert.ok(far - 11.35 > 8, `STS ${i + 1}, ${t} s: a ${(far - 11.35).toFixed(1)} m`);
        waits[e]++;
      }
      last = poses;
    }
    assert.ok(
      waits.every((n) => n > 20),
      "espera en los dos extremos",
    );
  }
});

both("Cada contenedor está en un sitio y pasa de uno a otro sin saltos", ({ G, traffic }) => {
  for (const [i, c] of G.cranes.entries()) {
    const lane = traffic.cranes[i];
    // Where the container of a cycle is in the world
    const at = (t, cycle) => {
      const p = cargoAt(t, lane, c, cycle);
      if (p.where === "truck") {
        return aboard(p, trailerOf(lane, craneTrucks(lane, t), cycle));
      }
      if (["ship", "sts", "quay"].includes(p.where))
        return { ...p, ...place(c.ship.frame, p.x, p.z), angle: p.angle + c.ship.frame.angle };
      return p;
    };
    for (const cycle of [4, 5, 6, 7, 7.5]) {
      if (cycle % 1 && !splitAt(lane, cycle)) continue;
      const from = (Math.floor(cycle) - turnsOf(lane) - 2) * cycleSeconds - lane.phase;
      let last = at(from, cycle);
      for (let t = from; t < from + 14 * cycleSeconds; t += 0.2) {
        const p = at(t, cycle),
          far = Math.hypot(p.x - last.x, p.z - last.z, p.y - last.y);
        assert.ok(far < 2, `STS ${i + 1}, ciclo ${cycle}, ${last.where} a ${p.where}: ${far}`);
        // Nor does it turn round when it goes from one machine to another.
        const turned = Math.abs(Math.sin((p.angle - last.angle) / 2));
        assert.ok(turned < 0.2, `STS ${i + 1}, ${last.where} a ${p.where}: gira ${turned}`);
        last = p;
      }
    }
  }
});

test("Un plano con transferencias que no caben o no sirven lo dice", () => {
  const short = yard();
  for (const b of short.blocks) Object.assign(b, { w: 100, z: -93 });
  assert.ok(problems(terminal(short)).some((p) => p.stop && /zonas de transferencia/.test(p.text)));
  const trucks = yard({ carrier: undefined });
  assert.ok(problems(terminal(trucks)).some((p) => /shuttle/i.test(p.text)));
  for (const transfer of [{ lo: "tren" }, "trucks", { medio: "trucks" }])
    assert.throws(() => validate(yard({ blocks: [{ ...yard().blocks[0], transfer }] })));
  // Only for cranes on rails: those on tyres work over their truck lane.
  assert.throws(() =>
    validate(yard({ blocks: [{ ...yard().blocks[0], mode: "manual", maker: undefined }] })),
  );
});

test("Las farolas no quedan delante de las plazas de una zona de transferencia", () => {
  const { G } = site();
  for (const p of roadLamps(G))
    for (const b of G.blocks) {
      const [u, v] = [-p.z, p.x],
        out = b.end < 0 ? b.lo.u : b.hi.u;
      // Those on the other side of the street are far from them.
      if (Math.abs(u - out) < 12 && (u - out) * b.end < 0)
        assert.ok(v < b.top + 1 || v > b.bottom - 1, `${b.name}: ${p.x}, ${p.z}`);
    }
});
