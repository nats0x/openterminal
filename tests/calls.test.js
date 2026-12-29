import assert from "node:assert/strict";
import test from "node:test";
import {
  boomAt,
  callOf,
  callsBetween,
  currentCall,
  laneCargo,
  movesAt,
  portCalls,
  share,
  shipAt,
  shipOf,
  shipsAt,
  timesOf,
  tugsAt,
  visit,
} from "../src/model/calls.js";
import { coastOf } from "../src/model/coast.js";
import { laneUnit, movements } from "../src/model/history.ts";
import { bestColumns, preset, repair, terminal, validate } from "../src/model/layout.js";
import { place, within } from "../src/model/motion.js";
import { proforma, week } from "../src/model/proforma.js";
import { compose, shapes } from "../src/model/shapes.js";
import {
  cargoAt,
  clocks,
  cycleSeconds,
  jobAt,
  laneFeet,
  laneRtg,
  liftsOf,
  round,
  spanOf,
  splitAt,
  stsAt,
} from "../src/model/sim.js";
import { half } from "../src/model/sizes.js";
import { craneTrucks, dispatch, trailerOf } from "../src/model/traffic.js";
import { tugBase } from "../src/model/tugs.js";
import { aboard, hullOf, meet, tugOf } from "./outlines.js";

function port(quay, lengths, rest) {
  const p = Object.assign(preset(), { quay }, rest);
  p.cols = Array(bestColumns(p)).fill(1);
  if (lengths)
    p.ships = lengths.map((length, i) => ({
      name: `Buque ${i + 1}`,
      length,
      x: Math.round(((i + 0.5) / lengths.length - 0.5) * quay),
      line: i % 8,
      cranes: [{ on: true, loading: i % 2 === 1 }],
    }));
  const G = terminal(validate(repair(p)));
  return { G, P: portCalls(G, { cranes: G.cranes.map(() => null), stations: [] }) };
}
const G = terminal(preset()),
  P = portCalls(G, dispatch(G)),
  lanes = P.traffic.cranes.map((l, i) => ({ l, c: G.cranes[i], berth: P.berths[l.berth] }));
const both = terminal(validate(repair({ ...preset(), double: true, duo: true }))),
  twin = portCalls(both, dispatch(both));
// The template with shuttles or AGV: the terminal and its calls
const served = (type) => {
  const site = terminal(validate({ ...preset(), carrier: { type, maker: "kalmar" } }));
  return [site, portCalls(site, dispatch(site))];
};
const modes = [
  ["remolque sencillo", G, P],
  ["doble remolque", both, twin],
  ["AGV", ...served("agv")],
  ["shuttles", ...served("shuttle")],
];
const ports = [
  ["plantilla", { G, P }],
  ["un buque de 400 m", port(620, [400])],
  ["tres buques", port(1000, [250, 200, 300])],
  ["ocho buques", port(1600, Array(8).fill(130))],
  ["cuatro grandes", port(1600, Array(4).fill(330))],
  ["patio pequeño", port(400, [180], { bands: 4 })],
  ["patio profundo", port(900, [300, 200, 250], { bands: 8 })],
  ...[1420, 1080, 590, 370].map((quay, i) => {
    const n = [8, 6, 3, 2][i],
      bands = [12, 10, 6, 6][i];
    return [`${n} buques en ${quay} m`, port(quay, Array(n).fill(125 + 7 * i), { bands })];
  }),
  ["sin Muelle 2", port(620, [228, 172], { side: false })],
];

const start = 1_790_000_000, // a day like any other
  hour = 3600,
  day = 24 * hour;
// The next calls of a berth
const next = (P, b, n) =>
  callsBetween(P, start, start + 14 * day)
    .filter((c) => c.berth === b.index && c.etb > start)
    .slice(0, n);
// Times around the manoeuvres of a call: from out of sight to the first moves, and the other way
const around = ({ eta, etb, etd }, work = 100) => [
  [eta - 60, etb + work],
  [etd - work, etd + 1000],
];

test("El plan se repite cada semana, con escalas de 9 a 26 h y un 65-80 % de ocupación", () => {
  for (const [name, { G, P }] of ports) {
    const times = P.berths.flatMap((b) => b.plan.flatMap(({ etb, stay }) => [etb, etb + stay]));
    // Two manoeuvres never share a half hour, so they are at least 30 minutes apart.
    assert.ok(
      times.every((t) => t % 1800 === 0),
      name,
    );
    assert.equal(new Set(times.map((t) => t % week)).size, times.length, name);
    for (const b of P.berths) {
      assert.ok(b.plan.length >= 4, name);
      for (const { stay } of b.plan) assert.ok(stay >= 9 * hour && stay <= 26 * hour, name);
      const load = b.plan.reduce((sum, c) => sum + c.stay, 0) / week;
      assert.ok(load >= 0.65 && load <= 0.8, `${name}: ${load}`);
      for (const c of [0, 1, 2]) {
        const [a, z] = [c, c + b.plan.length].map((k) => timesOf(b, k));
        assert.deepEqual([z.etb - a.etb, z.etd - a.etd], [week, week]);
        assert.ok(timesOf(b, c + 1).etb - a.etd >= 2 * hour, name);
      }
    }
    // The same terminal always gets the same plan.
    const again = portCalls(G, { cranes: P.traffic.cranes, stations: [] });
    assert.deepEqual(
      again.berths.map((b) => b.plan),
      P.berths.map((b) => b.plan),
    );
  }
  // With the same cranes a longer ship stays longer.
  const mean = (length) => {
    const [plan] = proforma([{ length, cranes: 3, main: true }]);
    return plan.reduce((sum, c) => sum + c.stay, 0) / plan.length;
  };
  assert.ok(mean(330) > mean(180) + 3 * hour);
});

test("El plan semanal siempre se cierra, por muchas dársenas hondas que haya", () => {
  for (let n = 1; n <= 9; n++)
    for (const slow of [n, Math.ceil(n / 2), 0])
      for (const cranes of [1, 3, 6]) {
        const plans = proforma(
            Array.from({ length: n }, (_, i) => ({
              length: 130 + 30 * i,
              cranes,
              main: i >= slow,
              slow: i < slow,
            })),
          ),
          moves = plans.map((p) => p.flatMap((c) => [c.etb, (c.etb + c.stay) % week])),
          when = `${n} atraques, ${slow} lentos, ${cranes} STS`;
        assert.equal(new Set(moves.flat()).size, moves.flat().length, when);
        // Nothing else moves half an hour before or after a slow one.
        for (const [i, own] of moves.entries())
          for (const t of i < slow ? own : [])
            for (const other of moves.filter((m) => m !== own).flat())
              assert.ok(Math.abs(((t - other + 1.5 * week) % week) - week / 2) > 1800, when);
        for (const { stay } of plans.flat()) assert.ok(stay >= 9 * hour && stay <= 26 * hour, when);
      }
});

test("Ninguna escala se queda sin barco, y dos seguidas no son de la misma naviera", () => {
  const feeders = [
    [160, 160, 130],
    [150, 140, 120, 140],
    [120, 130, 140, 150, 160],
    Array(8).fill(130),
  ];
  for (const quay of [830, 900, 1200, 1600])
    for (const lengths of feeders)
      for (const side of [true, false]) {
        const { P } = port(quay, lengths, { bands: 4, side });
        for (const { ships } of P.berths)
          for (const [i, ship] of ships.entries()) {
            assert.ok(ship?.design, `${quay} m con ${lengths}: escala ${i} sin barco`);
            assert.notEqual(ship.line, ships[(i + 1) % ships.length].line, `${quay} m, ${i}`);
          }
      }
});

test("Siempre hay un buque trabajando en el Muelle 1", () => {
  for (const [name, { G, P }] of ports) {
    const main = P.berths.filter((b) => !b.ship.frame.angle);
    if (main.length < 2) continue;
    // The crane clocks go up to five minutes ahead.
    for (let t = start; t < start + 7 * day; t += 300)
      assert.ok(
        main.some((b) => {
          const cycle = Math.floor(t / cycleSeconds);
          return jobAt(cycle, b.calls) && jobAt(cycle + 2, b.calls);
        }),
        `${name}: ${G.berths.length} buques, ${t - start}`,
      );
  }
});

test("Cada escala del plan de siete días es la que se ve en el muelle y la que mueven sus grúas", () => {
  for (const from of [start, start + 52 * week]) {
    const plan = callsBetween(P, from, from + 7 * day);
    assert.deepEqual(
      plan,
      [...plan].sort((a, b) => a.etb - b.etb),
    );
    assert.equal(new Set(plan.map((c) => c.id)).size, plan.length);
    for (const c of plan) {
      const b = P.berths[c.berth],
        middle = (c.etb + c.etd) / 2;
      for (const [t, state] of [
        [c.eta + 5, "arriving"],
        [c.etb - 150, "arriving"],
        [c.etb, "moored"],
        [middle, "moored"],
        [c.etd, "moored"],
        [c.etd + 20, "leaving"],
      ]) {
        const [seen, ...others] = shipsAt(P, b, t);
        assert.deepEqual([seen.call, seen.state, others.length], [c.call, state, 0], c.visit);
        assert.equal(currentCall(P, b, t), c.call);
        assert.equal(shipOf(b, seen.call), c.ship);
        assert.equal(visit(b, seen.call), c.visit);
      }
      assert.equal(shipAt(P, b, c.call, c.eta - 5), null);
      assert.ok(c.etb - c.eta > 180 && c.etb - c.eta < 900, `${c.etb - c.eta}`);
      // Its cranes are of its berth, and one of them at least works all the call.
      assert.ok(c.cranes.length && c.cranes.every((n) => G.cranes[n - 1].ship === b.ship));
      assert.ok(c.crew.some(({ from, to }) => from === 0 && to === 1));
      // Every move of the plan is made by a crane while the ship is moored.
      const log = movements(G, P.traffic, c.etb, c.etd, P).filter((e) =>
          c.cranes.includes(Number(e.equipment.match(/^STS-(\d+)/)?.[1])),
        ),
        count = (kind) => log.filter((e) => e.kind === kind).length;
      assert.deepEqual({ in: count("Descarga"), out: count("Carga") }, c.moves, c.visit);
      assert.ok(log.every((e) => `${e.from} ${e.to}`.includes(c.ship.vessel)));
      // One each 150 s, and one more for each pair of 20 ft that goes one by one
      const lifts = c.crew.reduce(
          (sum, k) => sum + ((k.to - k.from) * liftsOf(P.traffic.cranes[k.id - 1])) / round,
          0,
        ),
        rate = log.length / lifts / ((c.etd - c.etb) / hour);
      assert.ok(rate > 21.5 && rate <= 24, `${rate}`);
      assert.deepEqual(movesAt(P, b, c.call, c.etb), { in: 0, out: 0 });
      const half = log.filter((e) => e.t < middle),
        done = (kind) => half.filter((e) => e.kind === kind).length;
      assert.deepEqual(movesAt(P, b, c.call, middle), {
        in: done("Descarga"),
        out: done("Carga"),
      });
    }
  }
  // A call belongs to the list from the moment when the ship is in sight until it lets go.
  const [c] = callsBetween(P, start, start + day),
    has = (a, b) => callsBetween(P, a, b).some((o) => o.id === c.id);
  assert.ok(has(c.etd - 1, c.etd + 1) && has(c.eta - 1, c.eta + 1));
  assert.ok(!has(c.etd, c.etd + hour) && !has(c.eta - hour, c.eta));
});

for (const [name, { G, P }] of ports)
  test(`Buques, ${name}: sin saltos ni choques, y se mueven de uno en uno`, () => {
    const extent = Math.max(416, G.half + 106),
      end = G.side ? G.side.x : Infinity,
      base = tugBase(G),
      edge = coastOf(G),
      [e0, e1] = [-1, 1].map((e) => base.x + (e * base.wide) / 2),
      pontoon = [
        [e0, base.z0],
        [e1, base.z0],
        [e1, base.z1],
        [e0, base.z1],
      ];
    // The whole way of the tugs, there and back
    for (const c of P.berths.flatMap((b) => next(P, b, 3)))
      for (const [from, to] of [
        [Math.min(c.eta - 60, c.etb - 890), c.etb + 890],
        [c.etd - 890, c.etd + 1000],
      ]) {
        let before = new Map();
        for (let t = from; t < to; t += 2) {
          const now = new Map(),
            hulls = [];
          for (const b of P.berths) {
            const list = shipsAt(P, b, t);
            assert.ok(list.length <= 1, `${list.length} buques en ${t}`);
            for (const s of list) {
              now.set(`${b.index}:${s.call}`, s);
              hulls.push(hullOf(s, shipOf(b, s.call).design));
            }
          }
          for (const g of tugsAt(P, t)) hulls.push(tugOf(g));
          const moving = [...now.values()].filter((s) => s.state !== "moored");
          assert.ok(moving.length <= 1, `${moving.length} maniobras en ${t}`);
          for (const [k, s] of now) {
            const o = before.get(k);
            if (o) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) < 27, `salto en ${t}`);
            // They come and go beyond the haze.
            else if (before.size) assert.ok(Math.abs(s.x) > 1900, `aparece a ${s.x} m`);
          }
          for (const [k, o] of before) if (!now.has(k)) assert.ok(o.x > 1900, "desaparece cerca");
          for (const [i, a] of hulls.entries()) {
            for (const [x, z] of a) {
              const west = x < -G.half - 60 && x > edge(z) + 5;
              assert.ok(z >= 3.5 || x > end + 3.49 || west, `toca el muelle en ${t}: ${x}, ${z}`);
              assert.ok(z < 258, `toca el rompeolas en ${t}`);
              // Buoys east of the breakwater start at z = 162.5.
              if (x > extent + 20) assert.ok(z < 162, `pisa las boyas en ${t}: ${x}, ${z}`);
            }
            assert.ok(!meet(a, pontoon), `toca el pontón en ${t}`);
            for (const b of hulls.slice(i + 1))
              assert.ok(
                !meet(a, b),
                `choque en ${t}: ${a.flat().map(Math.round)} y ${b.flat().map(Math.round)}`,
              );
          }
          before = now;
        }
      }
  });

const wrapped = (a) => Math.atan2(Math.sin(a), Math.cos(a));
for (const [name, { G, P }] of ports)
  test(`Remolcadores, ${name}: navegan de proa, sin saltos, y esperan en su pontón`, () => {
    const base = tugBase(G),
      moored = (g) =>
        base.z.some((z) => [base.out, base.inner].some((x) => Math.hypot(g.x - x, g.z - z) < 1e-6));
    for (const c of P.berths.flatMap((b) => next(P, b, 3)))
      for (const [at, leaving] of [
        [c.etb, false],
        [c.etd, true],
      ]) {
        const b = P.berths[c.berth];
        let a = null,
          speeds = null;
        for (let t = at - 899; t <= at + 899; t += 0.5) {
          const now = tugsAt(P, t);
          assert.equal(now.length, 4);
          // All of them are at home when there is no manoeuvre near.
          if (Math.abs(t - at) > 890) {
            assert.ok(now.every(moored), `fuera del pontón ${t - at} s`);
            assert.equal(new Set(now.map((g) => [g.x, g.z].join())).size, 4);
          }
          const ship = shipAt(P, b, c.call, t);
          const v = a?.map((g, i) => Math.hypot(now[i].x - g.x, now[i].z - g.z) / 0.5);
          a?.forEach((g, i) => {
            const when = `${i} a ${t - at} s de ${c.visit}`,
              turn = wrapped(now[i].angle - g.angle) / 0.5,
              dx = now[i].x - g.x,
              dz = now[i].z - g.z;
            assert.ok(v[i] < 6.6, `${v[i]} m/s, ${when}`);
            if (speeds) assert.ok(Math.abs(v[i] - speeds[i]) < 0.6, `tirón, ${when}`);
            assert.ok(Math.abs(turn) < 0.27, `gira ${turn} rad/s, ${when}`);
            // Away from the ship and from the pontoon it goes where the bow points.
            const { x, z } = now[i],
              d = c.ship.design,
              p = ship && within(ship, now[i]),
              free = leaving ? (b.ship.frame.angle ? 172 : 67) : 12,
              near = leaving
                ? t - at > -51
                : p?.x > d.stern && p.x < d.bow && p.z < d.centre + d.beam / 2 + 31;
            if (
              v[i] > 0.5 &&
              !(near && t - at < free) &&
              !(t - at >= free && t - at < free + 31) &&
              !(x < -G.half - 60 && z < 25)
            ) {
              const heading = Math.atan2(-dz, dx) - Math.PI / 2;
              const off = Math.abs(wrapped(heading - now[i].angle));
              assert.ok(off < 0.35, `navega de lado ${off}, ${when}`);
            }
          });
          // Two of them are with the ship when it moves sideways or swings.
          const [from, to] = leaving ? [-20, 60] : [-75, 10];
          if (t - at > from && t - at < to) {
            const d = c.ship.design,
              held = now.filter((g) => {
                const p = within(ship, g);
                return Math.abs(p.z - d.centre - d.beam / 2) < 14 && p.x > d.stern && p.x < d.bow;
              });
            assert.equal(held.length, 2, `sin remolcadores a ${t - at} s de ${c.visit}`);
          }
          // From the berth plan the scene opens 110 s before, with the tugs next to the ship.
          if (!leaving && t - at === -110) {
            const d = c.ship.design;
            for (const g of now.slice(0, 2)) {
              const p = within(ship, g);
              assert.ok(p.x > d.stern && p.x < d.bow && p.z < d.centre + d.beam / 2 + 32, c.visit);
            }
          }
          speeds = v;
          a = now;
        }
      }
  });

test("Los remolcadores no saltan en toda la semana", () => {
  let a = null;
  for (let t = start; t < start + 7 * day; t += 2) {
    const now = tugsAt(P, t);
    // At rest they are all the same, so any of them may take the place of another.
    for (const g of now)
      assert.ok(!a || a.some((o) => Math.hypot(o.x - g.x, o.z - g.z) < 13.2), `salto en ${t}`);
    a = now;
  }
});

test("El Muelle 2 recibe buques, con sus grúas, bloques, bolardos y números propios", () => {
  const side = P.berths.at(-1),
    own = G.cranes.filter((c) => c.ship === side.ship);
  assert.equal(side.ship.quay, "Muelle 2");
  assert.equal(own.length, 3);
  assert.equal(new Set(G.cranes.map((c) => c.block)).size, G.cranes.length);
  for (const c of G.cranes) assert.ok(!G.service.includes(c.block));
  // The crane bogies stay between the buffer stops, which stand 30 and 387 m from the corner.
  for (const c of own) assert.ok(c.x - 14 > 31 && c.x + 14 < G.side.length - 4, `${c.x}`);
  for (const { x } of [side.ship.from, side.ship.to]) assert.ok(x >= 5 && x < G.side.length - 0.6);
  // Side quays that are too short keep their cranes idle, and a plan without one has none.
  const small = port(310, [180], { bands: 2 }).G;
  assert.equal(small.berths.length, 1);
  assert.ok(small.side.cranes.length > 0);
  assert.equal(port(620, [228, 172], { side: false }).G.berths.length, 2);
});

test("El buque del Muelle 2 gira y sale lejos de las plumas", () => {
  const side = P.berths.at(-1);
  for (const [from, to] of next(P, side, 3).flatMap((c) => around(c)))
    for (let t = from; t < to; t += 1)
      for (const s of shipsAt(P, side, t)) {
        const turned = Math.abs(s.angle - Math.PI / 2) > 0.02;
        if (!turned) continue;
        // The booms reach 48 m over the water.
        for (const [x] of hullOf(s, shipOf(side, s.call).design))
          assert.ok(x > G.side.x + 50 || s.state === "arriving", `${x} en ${t}`);
      }
});

test("El buque que entra tiene otro nombre, otra naviera y otra carga", () => {
  for (const b of P.berths)
    for (let q = 0; q < b.ships.length; q++) {
      const [a, c] = [shipOf(b, q), shipOf(b, q + 1)];
      assert.notEqual(a.vessel, c.vessel);
      assert.notEqual(a.line, c.line);
      assert.notDeepEqual(a.design.load, c.design.load);
      assert.ok(c.design.load.length > 100 && c.design.load.length < 2500);
    }
  // A ship only calls at one berth, and in the template once a week.
  for (const [name, { P }] of ports) {
    const names = P.berths.flatMap((b) => [...new Set(b.ships)].map((s) => s.vessel));
    assert.equal(new Set(names).size, names.length, name);
    for (const b of P.berths) assert.ok(new Set(b.ships).size >= 4, name);
  }
  for (const b of P.berths) assert.equal(new Set(b.ships).size, b.ships.length);
  // Its voyage number goes up by one each time.
  for (const b of P.berths) {
    const [now, later] = [40, 40 + b.ships.length].map((n) => visit(b, n).split(" "));
    assert.equal(now[0], later[0]);
    assert.equal(Number.parseInt(later[1], 10), Number.parseInt(now[1], 10) + 1);
  }
});

test("Las STS de un barco cambian de una escala a otra, y cada una tiene sus horas", () => {
  const calls = callsBetween(P, start, start + 35 * day).filter((c) => c.etb >= start);
  for (const b of P.berths) {
    const own = calls.filter((c) => c.berth === b.index),
      teams = (list) => new Set(list.map((c) => c.cranes.join())).size;
    assert.ok(teams(own) > 2, `atraque ${b.index}`);
    // Nor has the same ship always the same ones.
    assert.ok(
      b.ships.some((s) => teams(own.filter((c) => c.ship === s)) > 1),
      `atraque ${b.index}`,
    );
    for (const c of own) {
      // Half of them at least, and none of them without most of its part
      assert.ok(c.cranes.length >= b.cranes.length / 2, c.visit);
      for (const { from, to } of c.crew) {
        assert.ok(from >= 0 && from <= 0.4 && to >= 0.6 && to <= 1, `${c.visit}: ${from} ${to}`);
        // They come and leave with the shifts, at 2, 8, 14 and 20 h by the clock of the terminal.
        const work = c.etd - c.etb - 1800,
          clock = (u) => {
            const at = new Date((c.etb + 900 + u * work) * 1000).toLocaleTimeString("es-ES", {
                timeZone: "Europe/Madrid",
              }),
              [h, m] = at.split(":").map(Number);
            return (h + m / 60 + 4) % 6;
          };
        if (from) assert.ok(clock(from) < 0.5, `${c.visit}: entra a ${clock(from)}`);
        if (to < 1) assert.ok(clock(to) > 5.5 || !clock(to), `${c.visit}: sale a ${clock(to)}`);
        // In whole rounds, so that the bay stays as it was
        const cycles = spanOf(c.call, b.calls)[1];
        for (const k of [from, to])
          assert.ok(Math.abs((k * cycles) / round - Math.round((k * cycles) / round)) < 1e-6);
      }
    }
    // The one that is always alone works all that its berth does, and the rest, less.
    for (const id of b.cranes) {
      const part = share(P.traffic.cranes[id - 1].calls, start),
        whole = b.calls.list.reduce((sum, [, n]) => sum + n, 0) / b.calls.weekly;
      if (b.cranes.length === 1) assert.ok(Math.abs(part - whole) < 1e-9);
      else assert.ok(part > 0.3 * whole && part < whole, `STS ${id}: ${part} de ${whole}`);
    }
  }
});

test("La salida de un barco a la hora en punto sale en la franja que empieza ahí", () => {
  const [c] = callsBetween(P, start, start + day),
    leaves = (from) =>
      movements(G, P.traffic, from, from + hour, P).filter(
        (m) => m.text === "Zarpa" && m.t === c.etd,
      );
  assert.equal(leaves(c.etd).length, 1);
  assert.equal(leaves(c.etd - hour).length, 0);
});

test("Un barco de la semana no se llama como un bloque ni como una zona del plano", () => {
  const plan = preset(),
    [, one, two] = P.berths[0].ships.map((s) => s.vessel);
  plan.blocks[0].name = one;
  plan.blocks.find((b) => b.use !== "stack").name = two;
  const G = terminal(validate(plan)),
    { berths } = portCalls(G, { cranes: G.cranes.map(() => null), stations: [] }),
    names = berths.flatMap((b) => b.ships.map((s) => s.vessel));
  assert.ok(names.length > 10 && !names.includes(one) && !names.includes(two));
});

test("La STS solo sale sobre el agua con el buque amarrado y se mueve sin saltos", () => {
  for (const { l, berth } of lanes)
    for (const [from, to] of next(P, berth, 2).flatMap((c) => around(c, hour))) {
      let a = null;
      for (let t = from; t < to; t += 0.1) {
        const m = stsAt(clocks(t, l).sts, l.calls, l);
        if (a) {
          assert.ok(Math.abs(m.dx - a.dx) < 0.08, `grúa en ${t}`);
          assert.ok(Math.abs(m.crane - a.crane) < 0.35, `carro en ${t}`);
          assert.ok(Math.abs(m.hook - a.hook) < 0.35, `gancho en ${t}`);
        }
        if (m.crane > -9.9 || m.locked) {
          const near = shipsAt(P, berth, t).some((s) => s.state === "moored");
          assert.ok(near, `STS sin buque en ${t.toFixed(1)}`);
        }
        a = m;
      }
    }
});

test("Las plumas suben para que el buque entre y salga, y bajan para trabajar", () => {
  for (const berth of P.berths)
    for (const [from, to] of next(P, berth, 2).flatMap((c) => around(c, hour))) {
      let last = null;
      for (let t = from; t < to; t += 0.5) {
        const up = boomAt(berth, t);
        assert.ok(up >= 0 && up <= 1);
        if (last !== null) assert.ok(Math.abs(up - last) < 0.005, `salto en ${t}`);
        last = up;
        if (shipsAt(P, berth, t).some((s) => s.state !== "moored"))
          assert.equal(up, 1, `pluma bajada con el buque en marcha en ${t}`);
        for (const { l } of lanes.filter((v) => v.berth === berth)) {
          const m = stsAt(clocks(t, l).sts, l.calls, l),
            own = boomAt(berth, t, l.calls);
          assert.ok(own >= up, "una STS no baja la pluma antes que las de su atraque");
          if (m.crane > -9.9 || m.locked) assert.equal(own, 0, `trabaja con la pluma alta en ${t}`);
        }
      }
    }
});

test("La pluma no pasa por encima del puente ni de la chimenea", () => {
  for (const b of P.berths)
    for (const { design: d } of b.ships)
      for (const c of G.cranes.filter((c) => c.ship === b.ship))
        for (const x of [d.bridge, d.funnel]) assert.ok(Math.abs(x - c.x) > 15);
});

for (const [name, site, port] of modes)
  test(`Con ${name} cada contenedor va del buque al bloque, o al revés, sin saltos`, () => {
    for (const [i, l] of port.traffic.cranes.entries()) {
      const c = site.cranes[i],
        berth = port.berths[l.berth],
        // The first call that this crane works
        [first, count] = next(port, berth, 9)
          .map(({ call }) => spanOf(call, l.calls))
          .find(([, n]) => n),
        cycles = [0, 1, 2, 3, 5, 7, 9, 11].flatMap((k) => [first + k, first + count - 1 - k]);
      for (const cycle of [...cycles, ...cycles.map((k) => k + 0.5)]) {
        if (cycle % 1 && !splitAt(l, cycle)) continue;
        const call = callOf(cycle, l.calls),
          at = Math.floor(cycle) * cycleSeconds - l.phase;
        let a = null;
        for (let t = at - 1000; t < at + 700; t += 0.1) {
          const m = cargoAt(t, l, c, cycle),
            s = shipAt(port, berth, call, t);
          if (m.where === "sts") assert.equal(s?.state, "moored");
          if (m.where === "sts" || m.where === "quay")
            Object.assign(m, place(c.ship.frame, m.x, m.z));
          if (m.where === "truck")
            Object.assign(m, aboard(m, trailerOf(l, craneTrucks(l, t), cycle)));
          if (m.where === "ship" && s) Object.assign(m, place(s, m.x, m.z));
          const gone = m.where === "ship" && !s;
          if (a && !gone) assert.ok(Math.hypot(m.x - a.x, m.z - a.z) < 1.6, `${m.where} en ${t}`);
          a = gone ? null : m;
        }
      }
    }
  });

test("La RTG de una STS sin buque descansa sin saltos", () => {
  for (const { l, c, berth } of lanes)
    for (const [from, to] of next(P, berth, 2).flatMap((v) => around(v, hour))) {
      let a = null;
      for (let t = from; t < to; t += 0.1) {
        const m = laneRtg(clocks(t, l).rtg, c.block.stops, l);
        if (a)
          for (const k of ["dx", "trolley", "height"])
            assert.ok(Math.abs(m[k] - a[k]) < 0.3, `${k} en ${t.toFixed(1)}`);
        a = m;
      }
    }
});

test("El histórico cita el buque atracado y anota atraques y salidas", () => {
  const log = movements(G, P.traffic, start, start + 2 * day, P),
    quay = log.filter((e) => e.kind === "Descarga" || e.kind === "Carga");
  assert.ok(quay.length > 2 * 24 * 24 * lanes.length * 0.5);
  for (const e of quay) {
    const { berth } = lanes[Number(e.equipment.slice(4)) - 1],
      s = shipsAt(P, berth, e.t).find((v) => v.state === "moored");
    assert.ok(`${e.from} ${e.to}`.includes(shipOf(berth, s.call).vessel));
  }
  const ships = log.filter((e) => e.kind === "Buque"),
    plan = callsBetween(P, start, start + 2 * day);
  for (const [text, key] of [
    ["Atraca", "etb"],
    ["Zarpa", "etd"],
  ])
    assert.deepEqual(
      ships.filter((e) => e.text === text).map((e) => [e.t, e.unit]),
      plan
        .filter((c) => c[key] >= start && c[key] < start + 2 * day)
        .sort((a, b) => a[key] - b[key])
        .map((c) => [c[key], `${c.visit}, ${c.ship.vessel}`]),
    );
  for (const e of ships) {
    const [, code, name] = e.unit.match(/^(\w{4}) \d{3}E, (.+)$/);
    assert.ok(P.berths.some((b) => b.ships.some((s) => s.vessel === name && s.code === code)));
  }
});

test("El buque actual es el amarrado y siempre hay contenedores que seguir", () => {
  for (const { l, c, berth } of lanes)
    for (let t = start; t < start + 7 * day; t += 97) {
      const moored = shipsAt(P, berth, t).find((s) => s.state === "moored");
      if (moored) assert.equal(currentCall(P, berth, t), moored.call);
      const list = laneCargo(P, { ...l, crane: c }, t);
      // More of them with a ship that this crane works
      const works = moored && spanOf(moored.call, l.calls)[1];
      assert.ok(list.length >= (works ? 5 : 3), `sin contenedores en ${t}`);
      assert.equal(new Set(list.map(([k]) => k)).size, list.length);
    }
});

test("Un contenedor no se da la vuelta al cambiar de manos", () => {
  // Rad between two headings, from 0 to PI
  const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const dock = terminal(compose(shapes.docks())),
    plans = [...modes, ["dos muelles", dock, portCalls(dock, dispatch(dock))]];
  for (const [name, G, P] of plans) {
    const hands = new Set();
    for (const [i, lane] of P.traffic.cranes.entries()) {
      if (!lane) continue;
      const l = { ...lane, crane: G.cranes[i] };
      let before = new Map();
      for (let t = start; t < start + 4 * cycleSeconds; t++) {
        const poses = craneTrucks(l, t),
          now = new Map();
        for (const [cycle, p] of laneCargo(P, l, t)) {
          const { angle } = p.where === "truck" ? trailerOf(l, poses, cycle) : p,
            old = before.get(cycle);
          now.set(cycle, { where: p.where, angle });
          if (!old || old.where === p.where) continue;
          hands.add(`${old.where} ${p.where}`);
          const turn = apart(angle, old.angle);
          assert.ok(
            turn < 0.1,
            `${name}, STS ${i + 1}: ${turn.toFixed(2)} de ${old.where} a ${p.where}`,
          );
        }
        before = now;
      }
    }
    // From the ship to the block and from the block to the ship. A shuttle carrier takes it from the
    // ground and leaves it there at both ends.
    const changes = P.traffic.cranes.some((l) => l?.carrier === "shuttle") ? 12 : 8;
    assert.equal(hands.size, changes, `${name}: ${[...hands]}`);
  }
});

test("Fuera de la escala no hay orden de trabajo", () => {
  const { calls } = lanes[0].l;
  for (const call of [0, 1, 500, -3]) {
    const [first, count] = spanOf(call, calls);
    assert.equal(callOf(first, calls), call);
    assert.equal(callOf(first + count, calls), call);
    assert.ok(jobAt(first, calls) && jobAt(first + count - 1, calls));
    assert.equal(jobAt(first - 1, calls), undefined);
    assert.equal(jobAt(first + count, calls), undefined);
  }
});

for (const [name, site, port] of modes) {
  const lanes = port.traffic.cranes.map((l, i) => ({ ...l, index: i, crane: site.cranes[i] }));

  test(`Con ${name} ningún contenedor aparece ni desaparece a la vista`, () => {
    for (const l of lanes) {
      const berth = port.berths[l.berth];
      for (const c of next(port, berth, 2))
        for (const [from, to] of around(c, 1.2 * hour)) {
          let before = null;
          for (let t = from; t < to; t += 1) {
            const poses = craneTrucks(l, t),
              now = new Map(
                laneCargo(port, l, t).map(([cycle, p]) => [
                  cycle,
                  p.where === "truck" ? { y: 2.76, ...aboard(p, trailerOf(l, poses, cycle)) } : p,
                ]),
              );
            const fresh = [...now].filter(([k]) => before && !before.has(k)),
              lost = before ? [...before].filter(([k]) => !now.has(k)) : [];
            for (const [k, p] of now) {
              const o = before?.get(k);
              if (o) assert.ok(Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) < 30, `${k} en ${t}`);
              if (o && p.where !== "ship") {
                const far = Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z);
                assert.ok(far < 14, `${k} salta ${far.toFixed(1)} m en ${t}`);
              }
            }
            // At rest the box that comes gives way to the one that goes, in the same place and
            // of the same carrier. The rest come and go with their ship. Two of 20 ft may come
            // together and go one by one, or the other way round.
            const pair = (k) => laneFeet(l, k) === 20,
              alone = (k) => splitAt(l, k),
              same = ([k, p], [n, q]) => {
                const far = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z),
                  apart = alone(k) === alone(n) ? 0 : half;
                return (
                  Math.abs(far - apart) < 0.3 &&
                  pair(k) === pair(n) &&
                  laneUnit(k, l.index) % 8 === laneUnit(n, l.index) % 8
                );
              };
            const away = ([, p]) => p.where === "ship" && Math.abs(p.x) > 1500;
            for (const f of fresh)
              assert.ok(away(f) || lost.some((o) => same(f, o)), `aparece ${f[0]} en ${t}`);
            for (const o of lost)
              assert.ok(away(o) || fresh.some((f) => same(f, o)), `desaparece ${o[0]} en ${t}`);
            // Two boxes never share a place.
            const still = [...now.values()].filter((p) => ["ship", "block"].includes(p.where));
            assert.equal(
              new Set(still.map((p) => [p.x, p.y, p.z].map((v) => v.toFixed(1)).join())).size,
              still.length,
              `dos en el mismo sitio en ${t}`,
            );
            before = now;
          }
        }
    }
  });

  test(`Con ${name} los camiones solo salen si hay trabajo, y esperan bajo la RTG`, () => {
    for (const l of lanes) {
      // The first two calls that this crane works, as if the ship were there only for it
      const [a, b] = next(port, port.berths[l.berth], 12)
          .map(({ call }) => spanOf(call, l.calls))
          .filter(([, n]) => n)
          .map(([first, n]) => ({
            etb: first * cycleSeconds - 900,
            etd: (first + n) * cycleSeconds + 900,
          })),
        { block } = l.crane;
      let before = null,
        changes = 0;
      for (let t = a.etb - 1200; t < b.etb + 1200; t += 1) {
        const now = craneTrucks(l, t),
          out = now.filter(Boolean).length;
        // While the crane is at work all of them are on the road.
        if (t > a.etb + 1200 && t < a.etd - 1600) assert.equal(out, l.trucks, `${t}`);
        if (t > a.etd && t < b.etb - 600) assert.equal(out, 0, `camión sin buque en ${t}`);
        before?.forEach((p, i) => {
          if (Boolean(p) === Boolean(now[i])) return;
          changes++;
          // A shuttle waits 20 m behind, out of the way of the crane.
          const at = p ?? now[i],
            far = Math.hypot(at.x - block.x, at.z - block.lane);
          assert.ok(Math.abs(far - (l.carrier === "shuttle" ? 20 : 0)) < 0.1, `${i} en ${t}`);
        });
        before = now;
      }
      assert.equal(changes, 3 * l.trucks);
    }
  });

  test(`Con ${name} el patio ni se vacía ni crece en 30 días, tampoco un año después`, () => {
    for (const l of lanes) {
      const stock = (t) =>
        laneCargo(port, l, t).filter(([k, p]) => p.where === "block" && k % 1 === 0);
      for (const from of [start, start + 52 * week]) {
        let [low, high] = [Infinity, 0];
        for (let t = from; t < from + 30 * day; t += 211) {
          const n = stock(t).length;
          low = Math.min(low, n);
          high = Math.max(high, n);
        }
        assert.ok(low >= 1 && high <= 3, `${l.crane.block.name}: de ${low} a ${high}`);
      }
      // As many containers come into the block as leave it, but for the ones that stay in it.
      const log = movements(
          site,
          { cranes: port.traffic.cranes, stations: [] },
          start,
          start + week,
          port,
        ),
        block = l.crane.block.name.trim(),
        count = (text) =>
          log.filter((e) => e.text === text && e.equipment === `RTG-${block}`).length;
      assert.ok(Math.abs(count("Apilado en bloque") - count("Sale del bloque")) <= 2);
      // One of every two cycles that the crane works in the week takes one out.
      const cycles = Array.from({ length: week / cycleSeconds }, (_, k) =>
        jobAt(Math.floor(start / cycleSeconds) + k, l.calls),
      ).filter(Boolean).length;
      assert.ok(Math.abs(count("Sale del bloque") - cycles / 2) <= 2, `${cycles / 2}`);
    }
  });
}
