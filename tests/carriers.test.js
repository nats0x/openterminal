import assert from "node:assert/strict";
import test from "node:test";
import { fleet } from "../src/model/carriers.js";
import { movements } from "../src/model/history.ts";
import { bestColumns, preset, repair, terminal, validate } from "../src/model/layout.js";
import { roadLamps } from "../src/model/lighting.ts";
import { place } from "../src/model/motion.js";
import { compose, shapes } from "../src/model/shapes.js";
import {
  cargoAt,
  clocks,
  cycleSeconds,
  jobAt,
  jobOrder,
  laneRtg,
  splitAt,
  stsAt,
  turnsOf,
} from "../src/model/sim.js";
import { half } from "../src/model/sizes.js";
import {
  carrierNotes,
  craneLoops,
  craneTrucks,
  dispatch,
  kingpin,
  stationTrucks,
  trailerOf,
} from "../src/model/traffic.js";
import { aboard, boxOf, meet } from "./outlines.js";

// Plans that are not alike: side gate, blocks turned round, chains of quays and the narrowest road
const made = (changes) => {
  const p = Object.assign(preset(), changes);
  p.cols = Array(bestColumns(p)).fill(1);
  return repair(p);
};
const block = { rows: 8, tiers: 5, mode: "auto", z: -195, w: 170, turn: 1 },
  road = (z, from, to, width = 16) => ({ z, from, to, width }),
  aisle = (x) => ({ x, from: -300, to: -26, width: 16 }),
  crane = (loading) => ({ on: true, loading });
const plans = {
  "la terminal de ejemplo": preset,
  "puerta lateral": () => made({ bands: 6, road: 14, gate: { x: -250, lanes: 4 } }),
  "bloques girados": () => ({
    version: 4,
    quay: 640,
    road: 16,
    side: 0,
    gate: { x: 0, z: -420, lanes: 2 },
    rail: { tracks: 0, z: -320, dir: -1 },
    queue: 1,
    ships: [
      { name: "Buque 1", length: 300, x: -130, line: 0, cranes: [crane(false), crane(false)] },
      { name: "Buque 2", length: 200, x: 180, line: 4, cranes: [crane(true)] },
    ],
    roads: [road(-300, -308, 308), road(-90, 20, 308, 14), aisle(-308), aisle(20), aisle(308)],
    blocks: [
      { ...block, name: "M1", x: -140, z: -56, w: 280, rows: 5, dir: -1, turn: 0, mode: "manual" },
      { ...block, name: "R1", x: -140, z: -100, w: 280, rows: 7, dir: 1, turn: 0, mode: "remote" },
      { ...block, name: "Q1", x: 70, dir: -1 },
      { ...block, name: "Q2", x: 130, dir: 1 },
    ],
    zones: [],
  }),
  // The widest streets, whose lanes are the closest to the cranes
  "una dársena": () => compose(shapes.docks(), { road: 20 }),
  "muelle en esquina": () => compose(shapes.corner()),
  "calle de 12 m": () => repair({ ...preset(), road: 12 }),
  // Its AGV have almost a whole cycle to spare.
  "muelle de 280 m": () => made({ quay: 280, bands: 3, road: 13, gate: { x: -72, lanes: 3 } }),
};
// Half of the length and of the width of the longest and the widest of each, which carrierdraw.test.js
// measures
const sizes = { agv: [7.53, 1.7], shuttle: [5.25, 2.65] },
  makers = { agv: "konecranes", shuttle: "zpmc" },
  names = { agv: "AGV", shuttle: "Shuttle carrier" };
const types = Object.keys(sizes);
// Each plan with each machine is worked out once.
const sites = new Map();
function site(name, type) {
  const key = `${name}, ${type}`;
  if (!sites.has(key)) {
    const plan = { ...plans[name](), carrier: { type, maker: makers[type] } },
      G = terminal(validate(plan));
    sites.set(key, { G, traffic: dispatch(G) });
  }
  return sites.get(key);
}
// Runs fn once for each plan and machine
const all = (fn) => {
  for (const type of types) for (const name of Object.keys(plans)) fn(site(name, type), type, name);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Point u metres ahead of a pose
const ahead = (p, u, a = p.angle) => ({ x: p.x - u * Math.cos(a), z: p.z + u * Math.sin(a) });
// Outlines of a road truck: trailer and tractor
const truck = (p) => [
  boxOf(p, -5, -1.25, 6.3, 1.25),
  boxOf({ ...ahead(p, kingpin), angle: p.angle + p.hitch }, -4.4, -1.25, 0.8, 1.25),
];
// Where the container of a crane cycle is in the world, and who has it. On a machine it is where
// the machine says.
function boxAt(t, lane, c, cycle, poses) {
  const p = cargoAt(t, lane, c, cycle);
  if (p.where === "truck") return aboard(p, trailerOf(lane, poses, cycle));
  if (["ship", "sts", "quay"].includes(p.where)) return { ...p, ...place(c.ship.frame, p.x, p.z) };
  return p;
}
// The containers of a cycle: two of 20 ft that the quay crane takes one by one are apart.
const keysOf = (lane, cycle) => (splitAt(lane, cycle) ? [cycle, cycle + 0.5] : [cycle]);
// Outline of one of them
const loadOf = (p, lane, cycle) => {
  const long = splitAt(lane, cycle) ? 3.05 : 6.1;
  return boxOf(p, -long, -1.22, long, 1.22);
};
// Those that are on their way at t, from a ship to a block or the other way
function* underWay(t, lane, c, poses) {
  const { sts, rtg } = clocks(t, lane),
    last = Math.floor(sts / cycleSeconds) + turnsOf(lane) + 1;
  for (let cycle = Math.floor(rtg / cycleSeconds) - 1; cycle <= last; cycle++)
    for (const key of keysOf(lane, cycle)) {
      const p = boxAt(t, lane, c, key, poses);
      if (p.where !== "ship" && p.where !== "block") yield [key, p];
    }
}

test("Todas las STS trabajan a su ritmo, con dos a cuatro máquinas cada una", () => {
  all(({ G, traffic }, type, name) => {
    for (const [i, c] of G.cranes.entries()) {
      const lane = traffic.cranes[i];
      assert.equal(Boolean(lane), Boolean(c.on), `${name}: STS ${i + 1}`);
      if (!lane) continue;
      assert.equal(lane.carrier, type);
      assert.ok(lane.trucks >= 2 && lane.trucks <= 4, `${name}: ${lane.trucks}`);
      assert.ok(turnsOf(lane) <= 6);
    }
    assert.ok(traffic.stations.length > 0, name);
    assert.deepEqual(carrierNotes(G, traffic), [
      `${names[type]} en ${G.cranes.filter((c) => c.on).length} de ${G.cranes.filter((c) => c.on).length} STS.`,
    ]);
  });
});

test("Las que se quedan sin hueco no trabajan, y el editor lo dice", () => {
  const { G, traffic } = site("la terminal de ejemplo", "agv"),
    cranes = traffic.cranes.map((l, i) => (i < 2 ? null : l));
  assert.deepEqual(carrierNotes(G, { cranes }), [
    "AGV en 6 de 8 STS.",
    "Paradas, 2: no queda hueco en las calles.",
  ]);
  assert.deepEqual(carrierNotes(terminal(preset()), { cranes }), []);
});

test("Las ruedas de los dos extremos ruedan sin resbalar y giran sin saltos", () => {
  all(({ traffic }, type, name) => {
    const { axle } = fleet[type];
    for (const lane of traffic.cranes.filter(Boolean)) {
      let last = lane.at(0);
      for (let t = 0.1; t < lane.trucks * (lane.every ?? cycleSeconds); t += 0.1) {
        const p = lane.at(t),
          when = `${name}, ${t.toFixed(1)} s`;
        for (const side of [1, -1]) {
          const [a, b] = [last, p].map((q) => ahead(q, side * axle)),
            h = last.angle + side * last.steer,
            m = h + wrap(p.angle + side * p.steer - h) / 2;
          const slip = (b.x - a.x) * Math.sin(m) + (b.z - a.z) * Math.cos(m);
          assert.ok(Math.abs(slip) < 0.02, `${when}: ${slip}`);
        }
        assert.ok(Math.abs(p.steer - last.steer) < 0.06, when);
        assert.ok(Math.abs(p.steer) < 0.7, when);
        // `run` is what they have rolled.
        const far = Math.hypot(p.x - last.x, p.z - last.z);
        assert.ok(Math.abs(Math.abs(p.run - last.run) - far) < 0.01, `${when}: ${far}`);
        last = p;
      }
    }
  });
});

test("Las ruedas no dan un salto entre una vuelta y la siguiente", () => {
  all(({ traffic }, _, name) => {
    for (const lane of traffic.cranes.filter(Boolean).slice(0, 2)) {
      let last = craneTrucks(lane, 0);
      for (let t = 0.5; t < 2 * lane.trucks * cycleSeconds; t += 0.5) {
        const poses = craneTrucks(lane, t);
        for (const [k, p] of poses.entries())
          assert.ok(Math.abs(p.run - last[k].run) < 5, `${name}, ${t} s: ${last[k].run}, ${p.run}`);
        last = poses;
      }
    }
  });
});

test("Dos vehículos no se tocan, ni pisan una farola, una pata o la escalera de una grúa", () => {
  // Outlines with a point of theirs nearby, to look only at those around
  const near = (p, far) => (q) => Math.hypot(q[0][0] - p.x, q[0][1] - p.z) < far;
  all(({ G, traffic }, type, name) => {
    const [l, w] = sizes[type],
      still = [
        ...roadLamps(G).map((p) => boxOf({ ...p, angle: 0 }, -0.11, -0.11, 0.11, 0.11)),
        ...G.cranes.flatMap((c) => {
          const at = { ...place(c.ship.frame, c.x, 0), angle: c.ship.frame.angle };
          return [
            ...[-10.8, 10.8].flatMap((u) =>
              // The legs of some makers come 19 m inland.
              [
                [-2.8, -1.2],
                [-19.05, -16.2],
              ].map(([v, w]) => boxOf(at, u - 3.5, v, u + 3.5, w)),
            ),
            boxOf(at, 10.8, -17.4, 14.2, -11.8),
          ];
        }),
      ];
    for (let t = 0; t < 300; t += 0.5) {
      const own = traffic.cranes.flatMap((lane) => (lane ? craneTrucks(lane, t) : [])),
        road = traffic.stations.flatMap((s) => stationTrucks(s, t).map((v) => v.pose)),
        bodies = [
          // A container is longer than the shuttle that carries it.
          ...own.map((p) => ({
            p,
            outlines: [boxOf(p, -l, -w, l, w), boxOf(p, -6.1, -1.22, 6.1, 1.22)],
          })),
          ...road.map((p) => ({ p, outlines: truck(p) })),
        ];
      // Legs of the yard cranes, which may be on their way to another bay
      const legs = traffic.cranes.flatMap((lane, i) => {
        if (!lane) return [];
        const b = G.cranes[i].block,
          { dx } = laneRtg(clocks(t, lane).rtg, b.stops, lane, b.reach, b.keep),
          at = b.at(b.x + dx, b.lane - 6 * b.dir);
        return [-7.8, 7.8].map((u) => boxOf(at, u - 1.5, -0.7, u + 1.5, 0.7));
      });
      for (const [i, a] of bodies.entries()) {
        for (const b of bodies.slice(i + 1)) {
          if (Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) > 24) continue;
          const hit = a.outlines.some((q) => b.outlines.some((r) => meet(q, r)));
          assert.ok(!hit, `${name}, ${t} s: ${a.p.x.toFixed(1)}, ${a.p.z.toFixed(1)}`);
        }
        if (i >= own.length) continue;
        for (const q of [...still, ...legs].filter(near(a.p, 20)))
          assert.ok(
            !a.outlines.some((o) => meet(o, q)),
            `${name}, ${t} s: ${a.p.x.toFixed(1)}, ${a.p.z.toFixed(1)}`,
          );
      }
    }
  });
});

// Fails if some of the machines is under a container that hangs from one of the cranes of a lane at t.
// Only the AGV that takes it or gives it may be.
function clear(t, lane, c, machines, type, when) {
  const [l, w] = sizes[type],
    poses = craneTrucks(lane, t);
  for (const [cycle, p] of underWay(t, lane, c, poses)) {
    if (p.where !== "sts" && p.where !== "rtg") continue;
    const load = loadOf(p, lane, cycle),
      { x, z } = type === "agv" ? trailerOf(lane, poses, cycle) : {};
    for (const q of machines ?? poses)
      assert.ok(
        (q.x === x && q.z === z) || !meet(load, boxOf(q, -l, -w, l, w)),
        `${when}, ${t} s: bajo el contenedor de la ${p.where}`,
      );
  }
}
test("Debajo de una carga que cuelga solo está el AGV que la recibe o la da, y nunca un shuttle", () => {
  all(({ G, traffic }, type, name) => {
    for (let t = 0; t < 300; t += 0.5) {
      const machines = traffic.cranes.flatMap((lane) => (lane ? craneTrucks(lane, t) : []));
      for (const [i, lane] of traffic.cranes.entries())
        if (lane) clear(t, lane, G.cranes[i], machines, type, `${name}, STS ${i + 1}`);
    }
  });
});

test("Tampoco en los demás horarios que el reparto puede dar a una grúa", () => {
  all(({ G }, type, name) => {
    for (const [i, c] of G.cranes.entries())
      for (const [k, loop] of c.on ? [...craneLoops(G, c, false)].entries() : [])
        for (let t = 0; t < 300; t += 1)
          clear(t, { ...loop, phase: 0 }, c, null, type, `${name}, STS ${i + 1}, horario ${k}`);
  });
});

test("Un contenedor en el suelo está quieto y solo lo pisa por encima el shuttle que va a por él", () => {
  const { low, laneZ } = fleet.shuttle;
  for (const name of Object.keys(plans)) {
    const { G, traffic } = site(name, "shuttle");
    let seen = 0;
    for (let t = 0; t < 300; t += 0.5) {
      const lanes = traffic.cranes.map((lane) => (lane ? craneTrucks(lane, t) : [])),
        machines = lanes.flat();
      for (const [i, lane] of traffic.cranes.entries()) {
        if (!lane) continue;
        const c = G.cranes[i],
          held = new Set(),
          down = [];
        for (const [cycle, p] of underWay(t, lane, c, lanes[i])) {
          if (p.where === "truck") held.add(trailerOf(lane, lanes[i], cycle));
          if (p.where === "quay" || p.where === "lane") down.push([cycle, p]);
        }
        // At each end there is room for one, or for two of 20 ft.
        assert.equal(
          new Set(down.map(([, p]) => p.where)).size,
          new Set(down.map(([cycle]) => Math.floor(cycle))).size,
          `${name}, ${t} s`,
        );
        for (const [cycle, p] of down) {
          seen++;
          const when = `${name}, STS ${i + 1}, ${t} s, ${p.where}`,
            at =
              p.where === "quay"
                ? place(c.ship.frame, c.x, laneZ)
                : c.block.at(c.block.x, c.block.lane);
          const off = Math.hypot(p.x - at.x, p.z - at.z) - (splitAt(lane, cycle) ? half : 0);
          assert.ok(Math.abs(off) < 1e-6 && p.y === low, when);
          const load = loadOf(p, lane, cycle);
          for (const q of machines) {
            if (!meet(load, boxOf(q, -5.25, -2.55, 5.25, 2.55))) continue;
            assert.equal(q, trailerOf(lane, lanes[i], cycle), when);
            assert.ok(!held.has(q), `${when}: lleva otro`);
            // Its wheels and its legs, on both sides of the container
            for (const v of [-2.1, 2.1])
              assert.ok(!meet(load, boxOf(q, -5.25, v - 0.45, 5.25, v + 0.45)), when);
          }
        }
      }
    }
    assert.ok(seen > 0, name);
  }
});

test("Un shuttle solo pasa bajo un gancho que está por encima de él", () => {
  // The tallest of them with a bit to spare, and half the height of a container
  const tall = 10.67 + 0.3,
    tier = 1.31;
  // `at` is the place of a hook whose spreader has its bottom at `y`.
  const under = (poses, at, y, when) => {
    if (y > tall) return;
    const spreader = boxOf(at, -6.1, -1.22, 6.1, 1.22);
    for (const p of poses)
      assert.ok(!meet(spreader, boxOf(p, -5.25, -2.55, 5.25, 2.55)), `${when} a ${y.toFixed(1)} m`);
  };
  for (const name of Object.keys(plans)) {
    const { G, traffic } = site(name, "shuttle");
    for (const [i, c] of G.cranes.entries()) {
      if (!c.on) continue;
      const { block } = c;
      for (const [k, loop] of [traffic.cranes[i], ...craneLoops(G, c, false)].entries()) {
        const lane = { phase: 0, ...loop };
        for (let t = 0; t < 300; t += k ? 1 : 0.25) {
          const { sts, rtg } = clocks(t, lane),
            poses = craneTrucks(lane, t),
            { crane, hook, dx: along } = stsAt(sts, undefined, lane),
            { dx, trolley, height } = laneRtg(rtg, block.stops, lane, block.reach, block.keep),
            over = block.at(block.x + dx, block.lane + block.dir * trolley),
            when = `${name}, STS ${i + 1}, horario ${k}, ${t} s`;
          under(poses, place(c.ship.frame, c.x + along, crane), hook + tier, `${when}, STS`);
          under(poses, over, height + tier, `${when}, RTG`);
        }
      }
    }
  }
});

test("Cada contenedor pasa de mano en mano sin saltos ni giros y llega a su sitio", () => {
  all(({ G, traffic }, type, name) => {
    G.cranes.forEach((c, i) => {
      const lane = traffic.cranes[i];
      if (!lane) return;
      for (const key of [0, 1, 6, 7].flatMap((cycle) => keysOf(lane, cycle))) {
        const cycle = Math.floor(key),
          hands = [],
          { load } = jobAt(cycle),
          from = (cycle - (load ? turnsOf(lane) : 0)) * cycleSeconds - lane.phase,
          to = (cycle + 1) * cycleSeconds - lane.phase;
        let last = null;
        for (
          let t = load ? from + lane.delay : from;
          t < (load ? to : to + lane.delay);
          t += 0.05
        ) {
          const p = boxAt(t, lane, c, key, craneTrucks(lane, t)),
            when = `${name}, STS ${i + 1}, ciclo ${key}, ${p.where}`;
          if (last) {
            const far = Math.hypot(p.x - last.x, p.z - last.z);
            assert.ok(far < 0.5, `${when}: ${far.toFixed(2)} m`);
            assert.ok(Math.abs(p.y - last.y) < 0.1, `${when}: de ${last.y} a ${p.y} m de alto`);
            // Either end of a container may go first.
            assert.ok(Math.abs(Math.sin(p.angle - last.angle)) < 0.05, `${when}: ${p.angle}`);
          }
          if (p.where !== hands.at(-1)) hands.push(p.where);
          last = p;
        }
        // A shuttle takes it from the ground and leaves it there.
        const way =
          type === "shuttle"
            ? ["ship", "sts", "quay", "truck", "lane", "rtg", "block"]
            : ["ship", "sts", "truck", "rtg", "block"];
        assert.deepEqual(hands, load ? way.reverse() : way, `${name}, STS ${i + 1}`);
      }
    });
  });
});

test("Las órdenes y el histórico llaman a cada máquina por lo suyo", () => {
  for (const [type, name, landed, ...steps] of [
    ["agv", "AGV-01", "Descargado al AGV", "Carro a AGV", "Descenso al AGV", "Salida del AGV"],
    [
      "shuttle",
      "SHC-01",
      "Descargado al muelle",
      "Carro a carril",
      "Descenso al suelo",
      "Recogida del shuttle",
    ],
  ]) {
    const { G, traffic } = site("la terminal de ejemplo", type),
      order = (phase, loading) =>
        jobOrder({ n: 1, phase, loading }, "01", { ...G.cranes[0], carrier: type });
    assert.deepEqual(
      [4, 6, 7].map((phase) => [order(phase, false).equipment, order(phase, false).stage]),
      [
        ["STS-01", steps[1]],
        [name, steps[2]],
        [name, "Transporte a patio"],
      ],
    );
    assert.deepEqual(
      [3, 4, 6, 7].map((phase) => order(phase, true).stage),
      [...steps, "Transporte a muelle"],
    );
    const log = movements(G, traffic, 0, 3600).filter((e) => /STS|RTG/.test(e.equipment)),
      ends = new Set(log.flatMap((e) => [e.from, e.to]));
    assert.ok(ends.has(name) && ![...ends].some((e) => e.startsWith("CAM-")));
    assert.ok(log.some((e) => e.text === landed));
    // A container every 150 s, ashore or aboard
    const moves = log.filter((e) => e.equipment === "STS-01");
    assert.ok(moves.length >= 23 && moves.length <= 25, `${moves.length}`);
  }
});
