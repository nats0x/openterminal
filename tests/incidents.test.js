// The simulated incidents: where they can happen, that they are a function of the hour, that nothing
// touches anything and that their figures are the ones that come out by counting.
import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { portCalls } from "../src/model/calls.js";
import { exchange, loadsAt } from "../src/model/exchange.js";
import { rammed } from "../src/model/incidents/bays.js";
import { workOf } from "../src/model/incidents/block.js";
import { quayOf } from "../src/model/incidents/common.js";
import { discs, kinds } from "../src/model/incidents/crew.js";
import { dropped } from "../src/model/incidents/drop.js";
import { gale } from "../src/model/incidents/gale.js";
import { scenarios } from "../src/model/incidents/index.js";
import { roadAt } from "../src/model/incidents/jam.js";
import { toppled } from "../src/model/incidents/pile.js";
import { breakdown } from "../src/model/incidents/quay.js";
import { overboard } from "../src/model/incidents/sea.js";
import { runaway } from "../src/model/incidents/train.js";
import { axesOf, contacts, upright } from "../src/model/incidents/tumble.js";
import { readLayout, terminal } from "../src/model/layout.js";
import { place, within } from "../src/model/motion.js";
import { inside } from "../src/model/polygon.js";
import { inSight, railCrane, trains, wagonPose } from "../src/model/rail.ts";
import {
  bodyPose,
  consist,
  wagonKinds,
  yardCrane,
  yardEngine,
  yardTrains,
} from "../src/model/railyard.ts";
import { rotterdam } from "../src/model/rotterdam.js";
import { compose, shapes } from "../src/model/shapes.js";
import { stsAt } from "../src/model/sim.js";
import { longOf } from "../src/model/sizes.js";
import { craneTrucks, dispatch, touching } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";

const now = Date.parse("2026-12-26T21:00:00Z") / 1000,
  plans = {
    demo: () => readLayout(rotterdam()),
    muelles: () => readLayout(waterside()),
    ejemplo: () => readLayout(undefined),
    automática: () => readLayout(automated()),
    dársena: () => readLayout(compose(shapes.docks())),
    esquina: () => readLayout(compose(shapes.corner())),
  },
  worlds = new Map(),
  made = new Map();
// The terminal of a plan with its ships and its traffic, as the viewer has them
function worldOf(name) {
  if (!worlds.has(name)) {
    const G = terminal(plans[name]()),
      port = portCalls(G, dispatch(G));
    port.traffic.exchange = exchange(G, port.traffic);
    worlds.set(name, { G, port, traffic: port.traffic });
  }
  return worlds.get(name);
}
// The first place of an incident in a plan that can have it, and the incident. Kept for all the tests
function sample(name, scenario) {
  const key = `${name} ${scenario.key}`;
  if (!made.has(key)) {
    const world = worldOf(name);
    let found = null;
    for (const id of scenario.first(world, now)) {
      const incident = scenario.make(world, id, now);
      if (!incident) continue;
      found = { world, id, incident };
      break;
    }
    made.set(key, found);
  }
  return made.get(key);
}
// Runs a test for each incident that a plan has
const each = (title, run) => {
  for (const name of Object.keys(plans))
    for (const scenario of scenarios)
      if (scenario.places(worldOf(name)).list.length)
        test(`${title}: ${scenario.title()}, ${name}`, () =>
          run({ ...sample(name, scenario), scenario, name }));
};
// Everything that an incident says of an hour, but the lanes, which are the same object every time
const stateOf = ({ vehicles, people, props, lamps, boxes = [], effect, rate }, t) => [
  ...[...vehicles, ...people, ...lamps, ...boxes].map((o) => o.at(t)),
  ...props.map((p) => t >= (p.from ?? -Infinity) && t < (p.to ?? Infinity) && (p.at?.(t) ?? true)),
  effect(t),
  rate(t),
];
// Where the crane and the vehicles of the lanes of an incident are, as flat lists of metres, or null for
// those that have nothing to do without a ship
const lanesOf = ({ world: { traffic }, incident }, t) =>
  traffic.cranes.flatMap((_, i) => {
    const lane = incident.lane(i, t);
    if (!lane) return [];
    const { crane, hook, dx } = stsAt(t + lane.phase, lane.calls, lane);
    return [[crane, hook, dx], ...craneTrucks(lane, t).map((p) => p && [p.x, p.z, 0])];
  });
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("Cada incidente tiene dónde pasar o dice qué le falta a la terminal", () => {
  for (const name of Object.keys(plans))
    for (const scenario of scenarios) {
      const { list, why } = scenario.places(worldOf(name));
      assert.ok(list.length ? !why : why, `${scenario.title()}, ${name}`);
      assert.equal(new Set(list.map((p) => p.id)).size, list.length);
      assert.ok(list.every((p) => p.name));
      if (list.length) assert.ok(sample(name, scenario), `${scenario.title()} no sale en ${name}`);
    }
});
each("La línea de tiempo va en orden y cabe entera", ({ incident }) => {
  const { at, window, phases, marks, views } = incident,
    [a, b] = window;
  assert.ok(a < at && at < b);
  assert.equal(phases[0][1], a);
  for (const list of [phases.map((p) => p[1]), marks.map((m) => m[0])]) {
    assert.ok(
      list.every((h, i) => h >= a && h < b && (!i || h > list[i - 1])),
      list.join(),
    );
  }
  assert.deepEqual(
    phases.map((p) => p[0]),
    ["before", "incident", "response", "clearing", "normal"],
  );
  for (const v of views)
    for (const p of Object.values(v.at(at))) assert.ok(p.every(Number.isFinite));
});
each(
  "Un instante es siempre el mismo, se llegue por donde se llegue",
  ({ world, id, scenario, incident }) => {
    const again = scenario.make(world, id, now),
      [a, b] = incident.window,
      hours = Array.from({ length: 24 }, (_, k) => a + ((b - a) * ((k * 7) % 24)) / 24 + 0.37);
    const [forth, back] = [hours, [...hours].reverse()].map((list, k) =>
      list.map((t) => [
        t,
        stateOf(k ? again : incident, t),
        lanesOf({ world, incident: k ? again : incident }, t),
      ]),
    );
    assert.deepEqual(forth, back.reverse());
  },
);
each("Ninguna cámara salta de un instante al siguiente", ({ incident }) => {
  const { views, window, at } = incident,
    step = 0.25;
  for (const { key, at: pose } of views)
    for (let t = window[0]; t < window[1]; t += step) {
      const gone = far(pose(t).eye, pose(t + step).eye);
      assert.ok(gone < 20 * step, `${key} salta ${gone} m a los ${t - at} s`);
    }
});
each("Nada salta de un instante al siguiente", ({ world, incident }) => {
  const { window, stops, delay, at } = incident,
    step = 0.2,
    // Around the hours at which something stops or goes on, and all along the window with less detail
    hours = new Set([at]);
  for (const { cut } of stops.values()) if (cut < window[1]) hours.add(cut).add(cut + delay);
  const spans = [...hours].map((h) => [h - 3, h + 3]);
  for (let t = window[0]; t < window[1]; t += 37) spans.push([t, t + 0.4]);
  for (const [from, to] of spans)
    for (let t = from; t < to; t += step) {
      const [p, q] = [t, t + step].map((u) => lanesOf({ world, incident }, u));
      // A truck that comes back from the yard to the quay is another one only out of sight.
      for (const [k, v] of p.entries()) {
        const gone = v && q[k] ? far(v, q[k]) : 0;
        assert.ok(gone < 14 * step + 0.05, `carril ${k}: ${gone} m a los ${t - at} s`);
      }
      for (const o of [
        ...[...incident.vehicles, ...incident.people, ...incident.props.filter((p) => p.at)],
        ...(incident.engines ?? []).map((at) => ({ at })),
      ]) {
        const [u, w] = [o.at(t), o.at(t + step)];
        if (u && w) assert.ok(Math.hypot(u.x - w.x, u.z - w.z) < 17 * step);
      }
    }
});
// That no vehicle of an incident touches another one, nor those that wait the ones that go by
function apart({ world, incident }) {
  const { window, stops, delay, at, vehicles } = incident;
  for (let t = window[0]; t < window[1]; t += 1) {
    const road = roadAt(world, stops, delay, t, incident.rail);
    for (const v of vehicles) {
      const p = v.at(t);
      if (!p || v.afloat) continue;
      const own = discs(v.kind, p),
        hit = road.find(([, list]) => list.some((b) => touching(b, own)));
      assert.ok(!hit, `${v.kind} toca ${hit?.[0]} a los ${t - at} s`);
    }
    // Those that wait and those that go by them
    const list = road.filter(([id]) => stops.has(id));
    for (const [i, [a, p]] of list.entries())
      for (const [b, q] of road) {
        if (a === b || list.slice(0, i).some(([o]) => o === b)) continue;
        // A shuttle goes over the truck of the exchange that it serves.
        if ([a, b].every((o) => /^(visit|shuttle)/.test(o)) && a[0] !== b[0]) continue;
        assert.ok(
          !p.some((u) => q.some((v) => touching(u, v))),
          `${a} toca ${b} a los ${t - at} s`,
        );
      }
  }
}
each("Ningún vehículo toca a otro en todo el incidente", apart);
test("Quien espera tampoco toca al arrancar a los que pasan a su lado", () => {
  const world = worldOf("muelles");
  apart({ world, incident: breakdown.make(world, 14, now) });
});
// That the wheels of the vehicles of an incident are always on the ground: that of the terminal or, beyond
// its fence, that of the city
function onLand({ G }, { window, at, vehicles }) {
  for (const { kind, at: pose, afloat } of vehicles) {
    if (afloat || !kinds[kind]) continue;
    const { base, wide } = kinds[kind];
    for (let t = window[0]; t < window[1]; t++) {
      const p = pose(t);
      if (!p) continue;
      for (const u of [-base / 2, base / 2])
        for (const v of [-wide / 2, wide / 2]) {
          const { x, z } = place(p, u, v);
          assert.ok(
            z < G.gate.fence + 2 || inside(G.land, x, z),
            `${kind} está sobre el agua a los ${t - at} s`,
          );
        }
    }
  }
}
each("Los vehículos no se salen del muelle", ({ world, incident }) => onLand(world, incident));
each("Los vehículos no pasan por debajo de la viga baja de una grúa", ({ world, incident }) => {
  const { window, at, vehicles } = incident;
  for (const { kind, at: pose, afloat } of vehicles) {
    if (afloat || !kinds[kind]) continue;
    const { long, ahead = 0 } = kinds[kind];
    for (let t = window[0]; t < window[1]; t++) {
      const p = pose(t);
      if (!p) continue;
      for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const spot = place(p, -ahead - k * long, 0);
        for (const { x, ship } of world.G.cranes) {
          const q = within(ship.frame, spot);
          assert.ok(
            Math.abs(q.x - x) > 12 || [-17, -2].every((v) => Math.abs(q.z - v) > 0.7),
            `${kind} está debajo de la viga a los ${t - at} s`,
          );
        }
      }
    }
  }
});
test("La reach stacker no se sale del muelle con el contenedor junto a una esquina", () => {
  let seen = 0;
  for (const [name, id] of [
    ["muelles", 6],
    ["automática", 25],
    ["dársena", 0],
    ["dársena", 6],
  ]) {
    const incident = dropped.make(worldOf(name), id, now);
    if (!incident) continue;
    seen++;
    onLand(worldOf(name), incident);
  }
  assert.ok(seen > 1);
});
each(
  "Lo que está en el suelo o en brazos de una máquina no lo toca nadie",
  ({ world, incident }) => {
    const { window, stops, delay, at, vehicles, people, boxes = [] } = incident,
      // Four discs for touching(), along something or all of them at a point
      discsOf = ({ x, z }, [a, , c], reach, r) => [
        ...[-1, -1 / 3, 1 / 3, 1].flatMap((k) => [x + k * reach * a, z + k * reach * c]),
        r,
      ];
    for (let t = at; t < window[1]; t += 1) {
      const road = roadAt(world, stops, delay, t, incident.rail),
        crew = vehicles.flatMap((v) => {
          const p = !v.afloat && v.at(t);
          return p ? [[v.kind, [discs(v.kind, p)]]] : [];
        });
      for (const { at: pose, feet } of boxes) {
        const p = pose(t);
        if (!p || p.y > 6 || p.y < 0) continue;
        const own = discsOf(p, axesOf(p.q)[0], longOf(feet) / 2 - 1.2, 1.3);
        for (const [name, list] of [...road, ...crew])
          if (name !== "stacker")
            assert.ok(
              !list.some((b) => touching(b, own)),
              `${name} toca un contenedor a los ${t - at} s`,
            );
      }
      // Who gets into a vehicle or out of it touches it. The discs of the traffic have some air of their own.
      for (const [i, o] of people.entries()) {
        const p = o.at(t);
        if (!p || t < o.from + 6 || t > o.to - 6) continue;
        for (const [all, r] of [
          [road, -0.8],
          [crew, -0.15],
        ])
          for (const [name, list] of all)
            assert.ok(
              !list.some((b) => touching(b, discsOf(p, [0, 0, 0], 0, r))),
              `${name} toca a la persona ${i} a los ${t - at} s`,
            );
      }
    }
  },
);
each("Nadie se queda de pie encima de un cono", ({ incident: { window, people, props, at } }) => {
  const cones = props.filter((p) => p.kind === "cone");
  for (const [i, o] of people.entries())
    for (let t = window[0], stands = 0; t < window[1]; t++) {
      const p = o.at(t),
        on = cones.some(
          ({ x, z, from, to = Infinity }) =>
            p && t >= from && t < to && Math.hypot(p.x - x, p.z - z) < 0.4,
        );
      stands = on ? stands + 1 : 0;
      assert.ok(stands < 8, `la persona ${i} está encima de un cono a los ${t - at} s`);
    }
});
each("Las embarcaciones no tocan nada de lo que hay en el agua", ({ incident }) => {
  const sizes = { tug: [24.5, 9.2], launch: [14, 4.4], barge: [40, 17], buoy: [1.4, 1.4] },
    { window, vehicles, boxes = [], props, at } = incident,
    // Corners of something that is so long and so wide
    outline = ({ x, z, angle }, [long, wide]) =>
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([a, b]) => {
        const [u, v] = [(a * long) / 2, (b * wide) / 2];
        return [
          x + u * Math.cos(angle) + v * Math.sin(angle),
          z - u * Math.sin(angle) + v * Math.cos(angle),
        ];
      }),
    // Whether two convex outlines share some water
    cross = (p, q) =>
      [p, q].every((shape) =>
        shape.every(([a, b], i) => {
          const [c, d] = shape[(i + 1) % shape.length],
            side = ([x, z]) => (c - a) * (z - b) - (d - b) * (x - a),
            other = shape === p ? q : p,
            own = Math.sign(side(shape[(i + 2) % shape.length]));
          return other.some((o) => side(o) * own > 1e-6);
        }),
      );
  if (!vehicles.some((v) => v.afloat)) return;
  for (let t = window[0]; t < window[1]; t += 2) {
    const things = [
      ...vehicles.filter((v) => v.afloat).map((v) => [v.kind, outline(v.at(t), sizes[v.kind])]),
      ...props
        .filter((p) => p.kind === "buoy" && p.from <= t)
        .map((p) => ["buoy", outline({ ...p, angle: 0 }, sizes.buoy)]),
      ...boxes.flatMap(({ at, feet }, i) => {
        const { x, y, z, q } = at(t),
          [ahead] = axesOf(q);
        return y > 0 || t < incident.at + 20
          ? []
          : [
              [
                `caja ${i}`,
                outline({ x, z, angle: Math.atan2(-ahead[2], ahead[0]) }, [longOf(feet), 2.6]),
              ],
            ];
      }),
    ];
    for (const [i, [a, p]] of things.entries())
      for (const [b, q] of things.slice(i + 1)) {
        // A container on the deck of the barge
        if (a === "barge" && b.startsWith("caja")) continue;
        assert.ok(!cross(p, q), `${a} toca ${b} a los ${t - at} s`);
      }
  }
});
each("Lo que cae no se atraviesa, no se hunde y se queda quieto donde está", ({ incident }) => {
  const { boxes = [], at, window } = incident,
    hours = [];
  for (let t = at - 2; t < at + 40; t += 0.1) hours.push(t);
  for (let t = at + 40; t < window[1]; t += 5) hours.push(t);
  let last = null;
  for (const t of hours) {
    const all = boxes.map(({ at, feet }) => {
      const p = at(t);
      return p && { p: [p.x, p.y, p.z], half: [longOf(feet) / 2, 1.31, 1.22], axes: axesOf(p.q) };
    });
    for (const [i, a] of all.entries()) {
      // The scene draws it until it comes off.
      if (!a) {
        assert.ok(t < at);
        continue;
      }
      assert.ok(a.p.every(Number.isFinite));
      const low = a.p[1] - a.half.reduce((sum, h, n) => sum + h * Math.abs(a.axes[n][1]), 0);
      assert.ok(incident.splashes || low > 0.02, `la caja ${i} está a ${low} m a los ${t - at} s`);
      for (const [k, b] of all.slice(i + 1).entries()) {
        if (!b) continue;
        const deep = Math.max(0, ...contacts(a, b).map(([, , d]) => d));
        assert.ok(deep < 0.2, `${i} y ${i + k + 1} se atraviesan ${deep} m a los ${t - at} s`);
      }
      if (last?.[i] && t < at + 40)
        assert.ok(far(a.p, last[i].p) < 2.3, `la caja ${i} salta a los ${t - at} s`);
    }
    last = all;
  }
});
// Runs a test of one incident in each plan that has it. Those of the trains, and the trains of a terminal
// at t
const only = (scenario, title, run) => {
    for (const name of Object.keys(plans))
      if (scenario.places(worldOf(name)).list.length)
        test(`${title}, ${name}`, () => run(sample(name, scenario)));
  },
  railed = (title, run) => only(runaway, title, run),
  trainsAt = (r, t) => (r.yard ? yardTrains(r, t) : trains(r, t));
railed("Lo que se sale de la vía no toca a los demás trenes ni a las máquinas", ({ incident }) => {
  const { rail: r, at, window, props, engines, boxes } = incident,
    // A box of so many metres that stands on the ground
    solid = ({ x, z, angle }, long, high, wide) => ({
      p: [x, high / 2, z],
      half: [long / 2, high / 2, wide / 2],
      axes: axesOf(upright(angle)),
    }),
    // The wagons and engines of a train
    outline = (n) =>
      r.yard
        ? [
            ...consist(r, n.turn).bodies.map((b) => {
              const { long, bodies } = wagonKinds[b.kind],
                p = bodyPose(r, n, b);
              if (!p || bodies.length < 2) return p && solid(p, long, 3.8, 2.9);
              // Half of the wagon, which goes further out from its pivots than towards the other half
              const d = r.dir * b.look * (b.pivot - long / 4);
              return solid(
                { x: p.x + d * Math.cos(p.angle), z: p.z - d * Math.sin(p.angle), angle: p.angle },
                ...[long / 2, 3.8, 2.9],
              );
            }),
            ...[yardEngine(r, n)].map((p) => p && solid(p, 22, 4.2, 2.9)),
          ]
        : Array.from({ length: r.wagons }, (_, i) => wagonPose(r, n, i)).map(
            (p) => inSight(r, p.z) && solid(p, 14, 3.8, 2.6),
          );
  for (let t = window[0]; t < window[1]; t += 3) {
    const others = trainsAt(r, t)
        .filter((n) => n.off === undefined)
        .flatMap(outline)
        .filter(Boolean),
      own = [
        ...props
          .filter(({ kind }) => /^(wagon|flat)/.test(kind))
          .map((p) => p.at(t))
          .map((p) => p && solid(p, 12, 1.1, 2.6)),
        ...engines.map((pose) => pose(t)).map((p) => p && solid(p, 22, 4.2, 2.9)),
        ...boxes.map(({ at: pose, feet }) => {
          const p = pose(t);
          return (
            p && { p: [p.x, p.y, p.z], half: [longOf(feet) / 2, 1.31, 1.22], axes: axesOf(p.q) }
          );
        }),
      ].filter(Boolean);
    for (const a of own)
      for (const b of others)
        if (far(a.p, b.p) < 40)
          assert.ok(
            contacts(a, b).every(([, , deep]) => deep < 0.05),
            `se tocan en ${a.p.map(Math.round)} a los ${t - at} s`,
          );
  }
});
railed("Los trenes arrancan y paran como un tren", ({ incident }) => {
  const { rail: r, at, window } = incident;
  for (let t = window[0]; t < window[1]; t += 0.5) {
    const [a, b, c] = [t - 0.5, t, t + 0.5].map((u) => trainsAt(r, u));
    for (const n of b) {
      const [p, q] = [a, c].map((list) => list.find((m) => m.turn === n.turn));
      // But for that of the accident against the buffers
      if (!p || !q || (n.off !== undefined && Math.abs(t - at) < 8)) continue;
      const harder = Math.abs(p.shift - 2 * n.shift + q.shift) / 0.25;
      assert.ok(harder < 0.8, `${harder} m/s² en la vía ${n.track + 1} a los ${t - at} s`);
    }
  }
});
railed("La topera que se lleva el tren es la de su vía", ({ world, incident }) => {
  const { rail: r, at, props } = incident,
    { torn } = r.held,
    { x, z } = props.find((p) => p.kind === "buffer").at(at),
    site = world.G.rail;
  assert.equal(torn.from, at);
  assert.ok(Math.abs(z - site.trackZ[torn.track]) < 0.01);
  // Where the scene has it until then
  assert.ok(Math.abs(x - site.end - site.dir * (site.yard ? 1 : -0.72)) < 0.01);
});
railed("Las cifras del tren son las que salen al contar a mano", ({ world, incident }) => {
  const { rail, at, window, effect } = incident,
    site = world.G.rail,
    cranes = site.yard?.cranes ?? 1,
    crane = (r, j, t) => (r.yard ? yardCrane(r, j, t) : railCrane(r, t)),
    // Containers that the cranes let go of until t, as they go and as always
    lifts = (r, t) => {
      let n = 0;
      for (let j = 0; j < cranes; j++) {
        let was = false;
        for (let u = window[0]; u <= t; u += 0.5) {
          const { locked } = crane(r, j, u);
          if (was && !locked) n++;
          was = locked;
        }
      }
      return n;
    },
    // Those that do not move for five seconds
    halted = (t) => {
      const still = Array.from({ length: cranes }, (_, j) =>
        [0, 2.5, 5].map((s) => JSON.stringify(crane(rail, j, t + s))),
      );
      return still.filter(([a, b, c]) => a === b && b === c).length;
    };
  // Without other tracks that go on, nobody knows when the next train leaves.
  assert.equal(effect(at).length, rail.yard ? 4 : 3);
  for (const s of [100, 200, window[1] - at - 10]) {
    const [[stopped], [off], [moves]] = effect(at + s);
    // What goes first: the others stop behind it, on the rails.
    assert.equal(off, 1);
    assert.ok(Math.abs(moves - lifts(site, at + s) + lifts(rail, at + s)) <= 1);
    assert.ok(stopped <= halted(at + s), `${stopped} grúas paradas a los ${s} s`);
  }
});
each("Las cifras son las que salen al contar a mano", ({ world, incident, scenario }) => {
  const { traffic } = world,
    { stops, at, delay, effect, window } = incident,
    // The yard crane that has the accident or the breakdown counts too.
    own = ["pile", "asc"].includes(scenario.key) ? 1 : 0;
  // Times that the spreader lets go of a container until t, with the crane as it goes and as always
  const lifts = (i, t, usual) => {
    let n = 0,
      was = false;
    for (let u = window[0]; u <= t; u += 0.5) {
      const lane = usual ? traffic.cranes[i] : (incident.lane(i, u) ?? traffic.cranes[i]),
        { locked } = stsAt(u + lane.phase, lane.calls, lane);
      if (was && !locked) n++;
      was = locked;
    }
    return n;
  };
  // Those that have a ship
  const cranes = [...stops.keys()]
    .filter((id) => id.startsWith("sts"))
    .map((id) => Number(id.slice(4)))
    .filter((i) => lifts(i, window[1], true));
  if (!cranes.length) return;
  // The figure whose words have one in them, or null when the incident does not give it
  const figure = (t, word) => effect(t).find(([, words]) => words.includes(word))?.[0] ?? null;
  const begins = Math.min(at, ...cranes.map((i) => stops.get(`sts ${i}`).cut));
  for (const share of [0.5, 0.95]) {
    const t = Math.round(begins + share * delay),
      lost = cranes.reduce((sum, i) => sum + lifts(i, t, true) - lifts(i, t, false), 0),
      halted = figure(t, "grúa"),
      moves = figure(t, "movimiento");
    assert.ok(
      [null, own + cranes.filter((i) => stops.get(`sts ${i}`).cut < t).length].includes(halted),
    );
    assert.ok(Math.abs(moves - lost) <= cranes.length, `${moves} movimientos y salen ${lost}`);
  }
  // Vehicles that do not move for a round of the traffic in the middle of the stop
  const middle = Math.max(...[...stops.values()].map((s) => s.cut)) + 5;
  if (middle + 300 > at + delay) return;
  const places = [0, 40, 95, 150, 210, 290].map(
      (s) => new Map(roadAt(world, stops, delay, middle + s, incident.rail)),
    ),
    waiting = [...places[0].keys()].filter(
      (id) =>
        id.startsWith("truck") &&
        places.every((p) => p.get(id)?.every((b, k) => far(b, places[0].get(id)[k]) < 0.01)),
    );
  assert.equal(figure(middle, "en cola"), waiting.length);
});
only(
  gale,
  "Con las plumas arriba los carros están en tierra y nada rueda",
  ({ world, incident }) => {
    const { traffic } = world,
      { boom, delay, effect, marks, stops, window } = incident,
      // Hours at which all has stopped and at which the wind goes down
      [, [still], , , [calm]] = marks,
      cranes = traffic.cranes.flatMap((lane, i) => (lane ? [i] : [])),
      wind = (t) => effect(t)[0][0];
    for (let t = Math.ceil(window[0]); t <= window[1]; t++)
      for (const i of cranes) {
        const lane = incident.lane(i, t),
          { crane, hook, locked } = stsAt(t + lane.phase, lane.calls, lane);
        if (!boom(i, t)) continue;
        assert.ok(!locked && hook > 22, `sts ${i} con el gancho a ${hook} m`);
        assert.ok(
          Math.abs(crane - (lane.laneZ ?? -10)) < 0.05,
          `sts ${i} con el carro a ${crane} m`,
        );
      }
    // Each boom is up when the gust comes, and down when its crane works again.
    for (const i of cranes) {
      const back = stops.get(`sts ${i}`).cut + delay;
      assert.deepEqual(
        [window[0], incident.at, back].map((t) => boom(i, t)),
        [0, 1, 0],
      );
    }
    const [first, last] = [still + 8, calm - 1].map(
      (t) => new Map(roadAt(world, stops, delay, t, incident.rail)),
    );
    for (const [id, list] of first)
      assert.ok(
        last.get(id)?.every((b, k) => far(b, list[k]) < 0.01),
        `${id} se mueve con el viento`,
      );
    // The limit is 22 m/s, and the gust goes far over it.
    assert.ok(wind(window[0]) < 80 && wind(still) > 80 && wind(calm + 20) < 80);
    assert.ok(wind(incident.at + 5) > 108);
  },
);
test("Nadie atraviesa la guía del cable de la grúa", () => {
  // Cranes with the technician on each side of them
  for (const [name, ids] of [
    ["ejemplo", [0, 1]],
    ["demo", [0, 5]],
  ])
    for (const id of ids) {
      const world = worldOf(name),
        { G } = world,
        { at, window, people } = dropped.make(world, id, now),
        { frame } = quayOf(G, G.cranes[id].ship);
      for (let t = at; t < window[1]; t += 0.5)
        for (const [i, o] of people.entries()) {
          const p = o.at(t);
          if (!p) continue;
          const { x, z } = within(frame, p),
            // On one side or the other by its maker, as reels.js gives it
            off = Math.abs(Math.abs(x - G.cranes[id].x) - 11.82);
          assert.ok(
            off > 1 || Math.abs(z + 4.6) > 0.5,
            `${name} ${id}: la persona ${i} la atraviesa a los ${t - at} s`,
          );
        }
    }
});
test("La furgoneta deja sitio a los conos aunque el contenedor caiga a un lado de la grúa", () => {
  const { G, ...rest } = worldOf("demo"),
    id = 5,
    { at, vehicles, props } = dropped.make({ G, ...rest }, id, now),
    van = vehicles.find((v) => v.kind === "van").at(at + 400),
    cones = props.filter((p) => p.kind === "cone");
  // Room for whoever takes them away, between them and the front of the van
  for (const { x, z } of cones)
    assert.ok(!touching(discs("van", van), [x, z, x, z, x, z, x, z, 0.4]), `${x}, ${z}`);
});
test("Ninguna grúa de patio pasa por la cámara de cerca de la caída", () => {
  for (const name of ["ejemplo", "esquina"]) {
    const world = worldOf(name);
    for (const { id, name: crane } of dropped.places(world).list) {
      const incident = dropped.make(world, id, now);
      if (!incident) continue;
      const { eye } = incident.views.find((v) => v.key === "near").at(incident.at);
      for (const b of world.G.blocks) {
        const [u, w] = workOf(b).from({ x: eye[0], z: eye[2] }),
          ends = b.stops.map((dx) => dx * b.heading);
        assert.ok(
          u < Math.min(...ends) - 9 || u > Math.max(...ends) + 9 || w < -7.5 || w > 3 * b.rows + 8,
          `${crane}, ${name}: la grúa del ${b.name} pasa por la cámara`,
        );
      }
    }
  }
});
only(overboard, "Las eslingas van del gancho a las esquinas del contenedor", ({ incident }) => {
  const { boxes, rods, window, at } = incident,
    slings = rods.filter((r) => r.color === 0xd9a21a),
    step = 0.25;
  let lifted = 0;
  for (let t = at + 60; t < window[1]; t += step) {
    const ends = slings.map((r) => r.at(t)[1]);
    for (const [i, r] of slings.entries())
      assert.ok(far(r.at(t + step)[1], ends[i]) < 6 * step, `una eslinga salta a los ${t - at} s`);
    // In the air it hangs from the four of them.
    const up = boxes.map((b) => b.at(t)).find((p, i) => p.y > boxes[i].at(t - step).y + 0.02);
    if (!up || up.y < 1) continue;
    lifted++;
    const middle = [0, 1, 2].map((k) => ends.reduce((sum, p) => sum + p[k] / 4, 0));
    assert.ok(far(middle, [up.x, up.y, up.z]) < 1.6, `cuelga del aire a los ${t - at} s`);
  }
  assert.ok(lifted > 20);
});
// The incident of a place where somebody has to wait from before it
test("Hasta que pasa algo no cuenta nadie parado ni en cola", () => {
  const world = worldOf("ejemplo");
  let seen = 0;
  for (const { id } of toppled.places(world).list) {
    const incident = toppled.make(world, id, now);
    if (!incident || seen === 2) continue;
    const { stops, at, effect } = incident,
      cuts = [...stops.values()].map(({ cut }) => cut);
    if (Math.min(...cuts) > at - 9) continue;
    seen++;
    for (let t = Math.min(...cuts); t < at; t++) {
      const [[cranes], [vehicles]] = effect(t);
      assert.deepEqual([cranes, vehicles], [0, 0], `a los ${t - at} s`);
    }
  }
  assert.ok(seen, "nadie espera desde antes");
});
// The containers of the exchange at t, by their way and their turn, as an incident leaves them or as always
const goodsAt = (yard, t, held) =>
  new Map(
    yard.loads.flatMap((l, k) => loadsAt(yard, l, t, held).map((p) => [`${k} ${p.turn}`, p])),
  );
only(
  rammed,
  "El contenedor da en la trasera del remolque y no lo atraviesa",
  ({ world: { traffic }, id, incident }) => {
    const { exchange: held, at, window, marks } = incident,
      { shuttle } = traffic.exchange.trucks[id],
      leaves = marks.at(-3)[0],
      // Metres from the container to the trailer, whose rear is 6.4 m behind the middle of the truck
      gap = (t) => {
        const [p, q] = [held.truck(id, t), held.shuttle(shuttle, t)];
        return Math.abs(p.z - q.z) > 2 ? Infinity : Math.abs(p.x - q.x) - longOf(40) / 2 - 6.4;
      };
    assert.ok(Math.abs(gap(at)) < 0.2, `están a ${gap(at)} m`);
    // The bottom of the container is under that of the trailer, or it would go over it.
    assert.ok(held.shuttle(shuttle, at).y - 1.31 < 1);
    for (let t = window[0]; t < leaves; t += 0.1)
      assert.ok(gap(t) > -0.2, `${gap(t)} m a los ${t - at} s`);
    const [before, after, last] = [at, at + 3, leaves].map((t) => held.truck(id, t).x),
      pushed = Math.abs(after - before);
    assert.ok(pushed > 0.5 && pushed < 3, `lo empuja ${pushed} m`);
    assert.ok(Math.abs(last - after) < 0.01);
    // Its driver is in the cabin until it is time to go.
    assert.equal(held.driver(id, at), 1);
    assert.equal(held.driver(id, leaves - 10), 1);
    assert.equal(held.driver(id, leaves), 0);
  },
);
only(
  rammed,
  "Los de mantenimiento revisan el shuttle y se van antes de que llegue el siguiente camión",
  ({ world: { traffic }, id, incident }) => {
    const { exchange: held, marks, people, vehicles } = incident,
      [left, checked, back] = marks.slice(-3).map((m) => m[0]),
      { x, z } = held.shuttle(traffic.exchange.trucks[id].shuttle, checked);
    for (const t of [left + 20, checked - 5])
      for (const o of people) {
        const p = o.at(t);
        assert.ok(p && far([p.x, 0, p.z], [x, 0, z]) < 10, "no están junto al shuttle");
      }
    // From when they leave until the next one comes there is somebody at work nearly all the time.
    let next = checked;
    while (!held.truck(id, next)) next++;
    const gone = vehicles.findLast((v) => v.kind === "van").at;
    assert.ok(gone(next - 90) && !gone(next));
    assert.ok(next - checked < 240 && back - next < 240);
  },
);
only(
  rammed,
  "En el intercambio no salta nada, y los contenedores que cambian de máquina son los de las cifras",
  ({ world: { traffic }, incident }) => {
    const { exchange: held, window, effect, at } = incident,
      { trucks, shuttles } = traffic.exchange,
      step = 0.5,
      moves = [0, 0], // from a truck to a shuttle or the other way round, as always and with the incident
      last = [];
    for (let t = window[0]; t < window[1]; t += step) {
      for (const [k, how] of [null, held].entries()) {
        const goods = goodsAt(traffic.exchange, t, how);
        for (const [key, p] of goods) {
          const q = last[k]?.get(key);
          if (!q) continue;
          const gone = far([p.x, p.y, p.z], [q.x, q.y, q.z]);
          assert.ok(gone < 14 * step, `${key} salta ${gone} m a los ${t - at} s`);
          if (p.on !== q.on && [p.on, q.on].every((o) => /truck|shuttle/.test(o))) moves[k]++;
        }
        last[k] = goods;
      }
      for (const [kind, list] of Object.entries({ truck: trucks, shuttle: shuttles }))
        for (const i of list.keys()) {
          const [p, q] = [t, t + step].map((u) => held[kind](i, u)),
            gone = p && q ? far([p.x, p.y ?? 0, p.z], [q.x, q.y ?? 0, q.z]) : 0;
          assert.ok(gone < 14 * step, `${kind} ${i} salta ${gone} m a los ${t - at} s`);
        }
      if (Math.round(2 * (t - window[0])) % 200 === 0)
        assert.ok(Math.abs(effect(t)[2][0] - moves[0] + moves[1]) <= 1);
    }
    assert.equal(effect(window[1])[2][0], moves[0] - moves[1]);
    assert.equal(moves[0] - moves[1], 16);
    // Two shuttles that go round every five minutes, with two moves each time
    for (const t of [window[0], at, window[1]]) assert.deepEqual(incident.rate(t), [48, 48]);
    assert.deepEqual(incident.rate(at + 600), [48, 0]);
  },
);
