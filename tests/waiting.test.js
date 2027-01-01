// Where a yard crane waits between two orders: in the bay of the last one, and an automatic one also over
// the row where it has left its container, with its hook up
import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { draw, preset, readLayout } from "../src/model/layout.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { keeps, yardAt } from "../src/model/sim.js";
import { waterside } from "../src/model/waterside.js";
import { worldOf } from "../src/model/world.js";
import { motionsOf } from "./motions.js";

const start = Date.parse("2026-12-28T06:00:00Z") / 1000,
  high = 13.2, // height of the empty hook of an automatic crane
  exchanged = () => {
    const p = preset();
    p.gate = { ...p.gate, type: "exchange" };
    return p;
  },
  // A plan with its automatic blocks of six tiers
  tall = (plan) => ({
    ...plan,
    blocks: plan.blocks.map((b) => (b.mode === "auto" ? { ...b, tiers: 6 } : b)),
  }),
  // Blocks w metres long end-on to a quay, with a crane at each end, and most of them without vehicles
  yard = (w) => {
    const back = -43 - w,
      road = (z) => ({ z, from: -338, to: 338, width: 16 }),
      aisle = (x) => ({ x, from: back - 57, to: -26, width: 16 });
    return {
      ...{ version: 4, quay: 700, road: 16, side: 0, queue: 2, zones: [] },
      gate: { x: 0, z: back - 167, lanes: 3 },
      rail: { tracks: 0, z: back - 67, dir: -1 },
      carrier: { type: "shuttle", maker: "kalmar" },
      ships: [
        {
          ...{ name: "Buque 1", length: 200, x: -150, line: 1 },
          cranes: [{ on: true, loading: false }],
        },
      ],
      roads: [road(back - 17), road(back - 57), aisle(-338), aisle(0), aisle(338)],
      blocks: Array.from({ length: 14 }, (_, i) => ({
        ...{ name: `Q${i + 1}`, x: (i < 7 ? -304 : 34) + (i % 7) * 45, z: -43 - w / 2, w },
        ...{ rows: 6, tiers: 5, dir: i % 2 ? 1 : -1, turn: 1, mode: "auto", maker: "kalmar" },
        transfer: { lo: "shuttle", hi: "trucks" },
      })),
    };
  },
  plans = {
    demo: rotterdam,
    automática: automated,
    muelles: waterside,
    ejemplo: () => draw(preset()),
    intercambio: () => draw(exchanged()),
    "automática de seis": () => tall(automated()),
    "muelles de seis": () => tall(waterside()),
    "bloques de 150 m": () => yard(150),
    "bloques de 420 m": () => yard(420),
  },
  made = new Map(),
  // The yard cranes of a plan, kept for all the tests
  cranesOf = (name) => {
    if (!made.has(name))
      made.set(
        name,
        motionsOf(worldOf(readLayout(plans[name]()), "Europe/Madrid", false)).map((o) => ({
          ...o,
          name: `${o.b.name.trim()}${{ "-1": "<", 1: ">" }[o.b.end] ?? ""} (${o.role}, ${name})`,
        })),
      );
    return made.get(name);
  },
  all = Object.keys(plans).flatMap(cranesOf),
  auto = all.filter(({ b }) => b.mode === "auto"),
  // With stacks of six the empty hook only goes along over the lane
  low = auto.filter(({ b }) => b.tiers < 6),
  tyres = all.filter(({ b }) => b.mode !== "auto"),
  // One of each kind, as some tests go over every tenth of a second
  kinds = [
    ...new Map(
      all.map((o) => [
        [o.name.split(" (")[1], o.b.mode, o.b.end, Boolean(o.b.racks), o.b.stops.length].join(),
        o,
      ]),
    ).values(),
  ];

// Each rest of a crane between two hours, from when it lets go of a container until it takes the next one:
// where both are, the metres that its gantry and its trolley have gone in between, how far from the lane
// its trolley has been on the way, the seconds that it has waited in another bay, and the lowest and the
// highest that its hook has been while it waited or went along the block
function* restsOf(at, from, to) {
  const dt = 0.25;
  let a = at(from),
    rest = null,
    hooks = [];
  for (let t = from + dt; t < to; t += dt) {
    const m = at(t),
      [along, across, up] = ["dx", "trolley", "height"].map((k) => Math.abs(m[k] - a[k]));
    if (a.locked && !m.locked) {
      rest = { t, left: m, along: 0, across: 0, lane: 0, still: 0, away: 0, aside: 0 };
      hooks = [];
    } else if (rest && !a.locked && m.locked) {
      // It stops some seconds with its hook down, before it takes one and after it lets go.
      const own = hooks.flatMap(([hour, y]) => (hour > rest.t + 5 && hour < t - 5 ? y : []));
      yield Object.assign(rest, { next: m, low: Math.min(...own), top: Math.max(...own) });
      rest = null;
    } else if (rest) {
      rest.along += along;
      rest.across += across;
      if (along > 1e-9)
        rest.lane = Math.max(rest.lane, Math.min(Math.abs(m.trolley), Math.abs(a.trolley)));
      if (along > 1e-9 || Math.max(across, up) < 1e-9) hooks.push([t, m.height]);
      if (Math.max(along, across, up) < 1e-9 && m.height > 10) {
        rest.still += dt;
        if (Math.abs(m.dx - rest.left.dx) > 1e-6) rest.away += dt;
        else if (Math.abs(m.trolley - rest.left.trolley) > 1e-6) rest.aside += dt;
      }
    }
    a = m;
  }
}
// Those of an hour, kept for all the tests
const restsIn = (o) => {
  o.rests ??= [...restsOf(o.at, start, start + 3600)];
  return o.rests;
};
const near = (a, b) => Math.abs(a - b) < 1e-6;

test("Una grúa automática espera donde ha dejado su último contenedor, con el gancho arriba", () => {
  let waits = 0;
  for (const o of low)
    for (const r of restsIn(o)) {
      const when = `${o.name}, ${(r.t - start).toFixed(0)} s`;
      // It may get to its next place some seconds before.
      assert.ok(r.aside < 4.5, `${when}: ${r.aside} s parada en otra fila`);
      assert.ok(r.away < 4.5, `${when}: ${r.away} s parada en otra bahía`);
      assert.ok(r.low > high - 1e-6, `${when}: espera o se mueve con el gancho a ${r.low}`);
      if (r.still > 20) waits++;
    }
  assert.ok(waits > 2000, `${waits} esperas`);
});

test("Y de ahí va directa a la orden siguiente, sin volver a su punto de partida", () => {
  for (const o of low)
    for (const { t, left, next, along, across } of restsIn(o)) {
      const when = `${o.name}, ${(t - start).toFixed(0)} s`;
      assert.ok(near(along, Math.abs(next.dx - left.dx)), `${when}: ${along} m de pórtico`);
      assert.ok(near(across, Math.abs(next.trolley - left.trolley)), `${when}: ${across} m`);
    }
});

test("Y su ficha dice que espera, no que vuelve", () => {
  const [rails, tyres] = ["rails", "tyres"].map((k) => (s) => yardAt(s, 150, keeps[k]).stage);
  assert.deepEqual([65, 70, 86, 90].map(rails), ["Retorno", ...Array(3).fill("En espera")]);
  assert.deepEqual([65, 70, 86, 90].map(tyres), [...Array(3).fill("Retorno"), "En espera"]);
});

test("Una RTG también espera en la bahía de su última orden, con el carro sobre la calle", () => {
  for (const o of tyres)
    for (const r of restsIn(o)) {
      const when = `${o.name}, ${(r.t - start).toFixed(0)} s`;
      assert.ok(near(r.along, Math.abs(r.next.dx - r.left.dx)), `${when}: ${r.along} m`);
      assert.ok(r.lane < 1e-6, `${when}: se mueve con el carro a ${r.lane} m de la calle`);
      assert.ok(r.away < 4.5 && r.low > 10.4 && r.top < 11.1, `${when}: ${r.away} s, ${r.low} m`);
    }
});

test("Con pilas de seis, una automática va y espera con el carro sobre la calle", () => {
  let [stays, back] = [0, 0];
  for (const o of auto.filter((o) => o.b.tiers === 6)) {
    // Where a rack of six crosses the lane between two bays, the crane goes back as it always has.
    const { b, name } = o,
      crossed =
        b.fore > 0 &&
        b.racks.some(
          (r) => r.tiers > 5 && b.stops.some((dx) => (r.u - b.x) * (r.u - b.x - dx) < 0),
        );
    for (const r of restsIn(o)) {
      const when = `${name}, ${(r.t - start).toFixed(0)} s`;
      if (crossed) {
        if (r.along > Math.abs(r.next.dx - r.left.dx) + 1) back++;
        continue;
      }
      stays++;
      assert.ok(near(r.along, Math.abs(r.next.dx - r.left.dx)), `${when}: ${r.along} m`);
      assert.ok(r.away < 4.5 && r.low > high - 1e-6, `${when}: ${r.away} s, ${r.low} m`);
      // With its vehicles it goes from the lane to their bay as always.
      if (b.stops.some((dx) => near(dx, r.left.dx)) && b.stops.some((dx) => near(dx, r.next.dx)))
        assert.ok(r.lane < 1e-6, `${when}: el carro va a ${r.lane} m de la calle`);
    }
  }
  assert.ok(stays > 1000 && back > 10, `${stays} y ${back}`);
});

test("Las dos grúas de un bloque guardan sus 21 m también cuando esperan lejos", () => {
  let pairs = 0;
  for (const name of Object.keys(plans)) {
    const list = cranesOf(name);
    for (const a of list) {
      const b = a.b.twin && a.b.end < 0 && list.find((o) => o.b.index === a.b.index && o !== a);
      if (!b) continue;
      pairs++;
      let waits = 0;
      for (let t = start; t < start + 4800; t += 0.5) {
        const [p, q] = [a.at(t), b.at(t)],
          gap = b.b.x + q.dx - a.b.x - p.dx;
        assert.ok(gap > 20.9, `${a.name}: ${gap.toFixed(1)} m a los ${t - start} s`);
        if (!p.away && !q.away && gap < 60) waits++;
      }
      if (a.role === b.role && a.b.w < 200 && !a.b.racks) assert.ok(waits > 0, a.name);
    }
  }
  assert.ok(pairs > 80, `${pairs} bloques`);
});

test("Ni el pórtico, ni el carro, ni el gancho, ni lo que mueven dan un salto", () => {
  const dt = 0.1;
  assert.ok(kinds.length > 25, `${kinds.length} clases`);
  for (const { name, b, at } of kinds) {
    const fast = b.mode === "auto" ? 4.3 : 2.7;
    let a = at(start);
    for (let t = start + dt; t < start + 5400; t += dt) {
      const m = at(t),
        when = `${name}, ${(t - start).toFixed(1)} s`;
      assert.ok(Math.abs(m.dx - a.dx) < fast * dt, `${when}: pórtico`);
      assert.ok(Math.abs(m.trolley - a.trolley) < 2.2 * dt, `${when}: carro`);
      assert.ok(Math.abs(m.height - a.height) < 1.65 * dt, `${when}: gancho`);
      assert.ok(Math.abs(m.open - a.open) < 1 * dt && Math.abs(m.twin - a.twin) < 0.4 * dt, when);
      for (const [k, box] of m.moved.entries()) {
        const o = a.moved[k];
        assert.ok(Math.hypot(box.row - o.row, box.y - o.y) < 2.4 * dt, `${when}: contenedor`);
        // The one that it has is under its hook.
        if (box.held)
          assert.ok(near(box.dx, m.dx) && near(box.row, m.trolley) && near(box.y, m.height), when);
      }
      if (m.locked !== a.locked)
        assert.ok(near(m.dx, a.dx) && near(m.trolley, a.trolley), `${when}: coge en marcha`);
      a = m;
    }
  }
});
