// The road trucks that go in to leave a container for the train or to take one: that they get there, meet
// nobody on their way and are under the crane when it needs them
import assert from "node:assert/strict";
import { test } from "node:test";
import { portCalls } from "../src/model/calls.js";
import { discs } from "../src/model/incidents/crew.js";
import { scenarios } from "../src/model/incidents/index.js";
import { roadAt } from "../src/model/incidents/jam.js";
import { solidOf } from "../src/model/incidents/road.js";
import { terminal, validate } from "../src/model/layout.js";
import { roadJobs, yardCargo, yardCrane, yardMoves } from "../src/model/railyard.ts";
import { rotterdam } from "../src/model/rotterdam.js";
import { bodies, craneTrucks, dispatch, stationTrucks, touching } from "../src/model/traffic.js";
import {
  linksOf,
  rigsEach,
  trainPasses,
  trainTrucks,
  trucksCargo,
} from "../src/model/trainroad.js";

const G = terminal(validate(rotterdam())),
  traffic = dispatch(G),
  r = G.rail,
  { period, trucks } = r.yard,
  first = 100 * period;

test("Los carriles del tren se unen a su calle por los dos extremos", () => {
  const { road, mouths, from, to, d } = linksOf(G);
  for (const x of mouths) assert.ok(x > road.lo + 12 && x < road.hi - 12, `una boca en ${x}`);
  assert.ok(d * (to - from) > 300);
  assert.equal(trucks.length, Math.min(2, r.yard.cranes));
});

test("Van camiones a por contenedores del tren y a dejarlos", () => {
  const jobs = trucks.flatMap((_, j) => [0, 1, 2, 3].flatMap((q) => roadJobs(r, j, 100 + q)));
  assert.ok(jobs.filter((o) => o.leaves).length > 4);
  assert.ok(jobs.some((o) => !o.leaves));
});

test("Los camiones del tren no dan saltos, y no hay dos con el mismo número", () => {
  const last = new Map();
  for (let t = first; t < first + 2 * period; t++) {
    const now = trainTrucks(r, t);
    assert.equal(new Set(now.map((o) => o.rig)).size, now.length);
    for (const { rig, visit, pose } of now) {
      assert.ok(rig < rigsEach * trucks.length);
      const old = last.get(visit.n);
      if (old?.t === t - 1) {
        const far = Math.hypot(pose.x - old.x, pose.z - old.z);
        assert.ok(far < 13.5, `${far} m en un segundo`);
      }
      last.set(visit.n, { t, x: pose.x, z: pose.z });
    }
  }
});

test("Los camiones del tren van por su lado de la calle hasta la entrada y desde la salida", () => {
  const { road, mouths, d } = linksOf(G),
    middle = road.at + (d * road.width) / 4;
  for (const { come, go } of trucks)
    for (const [leg, side, x] of [
      [come, -1, mouths[0]],
      [go, 1, mouths[1]],
    ])
      for (let s = 0; s < leg.total; s++) {
        const p = leg.at(s),
          far = side * d * (p.x - x);
        // Clear of the turns, which take some metres of the next lane
        if (Math.abs(p.z - road.at) > road.width / 2 || far < 45 || Math.abs(p.x - road.hi) < 60)
          continue;
        if (Math.abs(p.x - G.gate.x) < 60) continue;
        assert.ok(Math.abs(p.z - middle) < 0.6, `a ${p.z - middle} m de su carril en ${p.x}`);
      }
});

test("Los camiones del tren no tocan a nadie ni a las farolas", () => {
  const solid = solidOf(G),
    lanes = traffic.cranes.filter(Boolean);
  for (let t = first; t < first + period; t++) {
    const own = trainTrucks(r, t).map((o) => bodies(o.pose));
    if (!own.length) continue;
    const others = [
      ...lanes.flatMap((l) => craneTrucks(l, t).filter(Boolean)),
      ...traffic.stations.flatMap((st) => stationTrucks(st, t).map((v) => v.pose)),
    ].map(bodies);
    for (const [i, list] of own.entries()) {
      for (const other of [...others, ...own.slice(i + 1)])
        assert.ok(!list.some((a) => other.some((b) => touching(a, b))), `se tocan en ${t}`);
      // On the ground of the terminal, as the bridge has its own parapets
      if (list[0][3] > G.gate.rear) assert.ok(!solid(list), `una farola en ${t}`);
    }
  }
});

test("El contenedor pasa de la grúa al camión, o al revés, en el mismo sitio", () => {
  for (const j of trucks.keys())
    for (const job of [0, 1, 2].flatMap((q) => roadJobs(r, j, 100 + q))) {
      const [before, after] = [-0.1, 0.1].map((s) => {
        const t = job.at + s,
          crane = yardCrane(r, j, t),
          truck = trainTrucks(r, t).find((o) => o.visit.n === job.n),
          load = trucksCargo(r, t).find((u) => u.truck === truck?.rig);
        assert.ok(truck, "no hay camión");
        assert.ok(Math.hypot(crane.x - truck.pose.x, crane.z - truck.pose.z) < 0.4);
        return { crane, load };
      });
      const [held, resting] = job.leaves ? [before, after] : [after, before];
      assert.ok(held.crane.locked && !held.load && resting.load && !resting.crane.locked);
      assert.ok(Math.abs(held.crane.y - resting.load.y) < 0.3);
    }
});

test("Con camiones no se pierde ni se repite ningún contenedor del tren", () => {
  for (let t = first; t < first + period; t += 41) {
    const list = [...yardCargo(r, t), ...trucksCargo(r, t)].map((u) => u.n);
    assert.equal(new Set(list).size, list.length, `repetido en ${t}`);
  }
  // Every move of the log lets go of a container that is there afterwards.
  for (const { at, n, road } of [100, 101].flatMap((p) => yardMoves(r, p))) {
    const [box] = [...yardCargo(r, at + 0.5), ...trucksCargo(r, at + 0.5)].filter((u) => u.n === n);
    assert.ok(box, `falta el ${n}`);
    if (!road) assert.equal(box.truck, undefined);
  }
});

test("La barrera de la puerta solo se abre para los camiones que vienen", () => {
  for (const [j, { passes, due, period: every }] of trainPasses(r).entries())
    for (const [d, at] of passes) {
      const hours = Array.from(
          { length: Math.ceil(period / every) },
          (_, k) => 300 * Math.ceil(first / 300) + at + k * every,
        ),
        open = hours.filter((t) => due(d, t)).length;
      assert.ok(open > 0 && open <= roadJobs(r, j, 99).length + 2, `${open} veces`);
    }
});

const world = { G, port: portCalls(G, traffic), traffic },
  now = 1766379600;
world.traffic = world.port.traffic;
for (const scenario of scenarios)
  test(`${scenario.key}: nadie del incidente toca a los camiones del tren`, () => {
    const [id] = scenario.first(world, now),
      incident = id === undefined ? null : scenario.make(world, id, now, { ids: [id] });
    if (!incident) return;
    const { window, vehicles, stops, delay, at } = incident,
      rail = incident.rail ?? r;
    for (let t = Math.ceil(window[0]); t < window[1]; t++) {
      const own = trainTrucks(rail, t).map((o) => bodies(o.pose));
      if (!own.length) continue;
      const others = [
        ...vehicles.flatMap((v) => {
          const p = v.afloat ? null : v.at(t);
          return p ? [[v.kind, [discs(v.kind, p)]]] : [];
        }),
        ...roadAt(world, stops, delay, t, rail).filter(([name]) => !name.startsWith("train")),
      ];
      for (const list of own)
        for (const [name, other] of others)
          assert.ok(
            !list.some((a) => other.some((b) => touching(a, b))),
            `${name} a los ${t - at} s`,
          );
    }
  });
