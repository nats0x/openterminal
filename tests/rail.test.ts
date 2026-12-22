import assert from "node:assert/strict";
import test from "node:test";
import { drive, driveCargo, startDrive, toggleLock } from "../src/model/drive.ts";
import { preset, terminal } from "../src/model/layout.js";
import {
  along,
  locoAhead,
  locoPose,
  type RailSite,
  railCargo,
  railCrane,
  trainPeriod,
  trains,
  type Unit,
  wagonPose,
  workSeconds,
} from "../src/model/rail.ts";

const site = (tracks: number) => terminal({ ...preset(), rail: tracks }).rail as RailSite;
const overlap = (a: Unit, b: Unit) =>
  Math.abs(a.x - b.x) < 12 && Math.abs(a.z - b.z) < 2.4 && Math.abs(a.y - b.y) < 2.6;

for (const tracks of [1, 2, 3])
  test(`Tren automático con ${tracks} vías: sin saltos, solapes ni contenedores perdidos`, () => {
    const r = site(tracks),
      period = trainPeriod(r);
    let before = new Map<number, Unit>();
    for (let t = 5 * period; t < 7 * period; t += 0.5) {
      const units = railCargo(r, t),
        now = new Map(units.map((u) => [u.n, u]));
      assert.equal(now.size, units.length, `número repetido en ${t}`);
      for (const [n, u] of now) {
        const old = before.get(n);
        if (old) assert.ok(Math.hypot(u.x - old.x, u.y - old.y, u.z - old.z) < 12, `salto en ${t}`);
      }
      const c = railCrane(r, t),
        held = units.find((u) => u.place === "Grúa del tren");
      if (c.locked && held)
        for (const u of units) assert.ok(u === held || !overlap(u, held), `choque en ${t}`);
      const used = trains(r, t).map((n) => n.track);
      if (tracks > 1) assert.equal(new Set(used).size, used.length, `dos trenes en una vía ${t}`);
      before = now;
    }
  });

// Plans of several sizes, so that short trains are covered too.
const sites = [1, 2, 3].flatMap((tracks) =>
  [260, 420, 620, 900].flatMap((quay) => {
    const r = terminal({ ...preset(), quay, cols: [1], ships: [], rail: tracks }).rail as RailSite;
    return r ? [r] : [];
  }),
);
// Sample points along a body, and the gap between two of them.
const body = (p: { x: number; z: number; angle: number }, length: number) =>
  [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((k) => [
    p.x + (Math.cos(p.angle) * k * length) / 2,
    p.z - (Math.sin(p.angle) * k * length) / 2,
  ]);
const gap = (a: number[][], b: number[][]) =>
  Math.min(...a.flatMap(([x, z]) => b.map(([u, v]) => Math.hypot(x - u, z - v))));

test("La locomotora da la vuelta sin saltos y sin tocar ningún vagón", () => {
  assert.ok(sites.length >= 6);
  for (const r of sites) {
    const where = `${r.tracks} vías, ${r.wagons} vagones`,
      period = trainPeriod(r),
      dt = 0.25,
      last = new Map<number, { x: number; z: number; angle: number }>();
    for (let t = 6 * period; t < (6 + r.tracks + 1) * period; t += dt) {
      const list = trains(r, t);
      const wagons = list.flatMap((n) =>
        Array.from({ length: r.wagons }, (_, i) => body(wagonPose(r, n, i), 13.6)),
      );
      const locos = list.map((n) => ({ n, p: locoPose(r, n) }));
      for (const { n, p } of locos) {
        const old = last.get(n.turn);
        if (old) {
          assert.ok(
            Math.hypot(p.x - old.x, p.z - old.z) < (n.shift ? 24 : 9) * dt,
            `${where}: salto en ${t}`,
          );
          assert.ok(
            Math.abs(p.angle - old.angle) < (n.shift ? 0.6 : 0.3) * dt,
            `${where}: giro en ${t}`,
          );
        }
        last.set(n.turn, p);
        const own = body(p, 21);
        for (const w of wagons) assert.ok(gap(own, w) > 0.8, `${where}: choque en ${t}`);
        for (const o of locos)
          if (o.n !== n) assert.ok(gap(own, body(o.p, 21)) > 3.4, `${where}: locos en ${t}`);
      }
    }
  }
});

test("El tren llega y sale siempre con la locomotora delante", () => {
  for (const r of sites) {
    const period = trainPeriod(r),
      work = workSeconds(r),
      far = (s: number) => {
        const n = trains(r, 6 * period + s).find((q) => q.turn === 6);
        assert.ok(n);
        const p = locoPose(r, n),
          first = wagonPose(r, n, 0),
          end = wagonPose(r, n, r.wagons - 1);
        return {
          p,
          a: Math.hypot(p.x - first.x, p.z - first.z),
          b: Math.hypot(p.x - end.x, p.z - end.z),
          n,
        };
      };
    for (const s of [-60, -20, 0]) {
      const { a, b, n } = far(s);
      assert.ok(a < b && Math.abs(a - 18.3) < 1.5, `llegada ${s}: ${a}`);
      assert.equal(locoAhead(r, n), false);
    }
    for (const s of [work - 5, work + 20, work + 60]) {
      const { a, b, n } = far(s);
      assert.ok(b < a && Math.abs(b - 18.3) < 1.5, `salida ${s}: ${b}`);
      assert.equal(locoAhead(r, n), true);
    }
    // The departing engine is the end of the train nearest to the tunnel.
    const { p, n } = far(work + 40);
    assert.ok(p.z < wagonPose(r, n, r.wagons - 1).z);
  }
});

test("La vía es continua hasta el túnel", () => {
  const r = site(3);
  for (let k = 0; k < 3; k++)
    for (let u = 0; u < 700; u++) {
      const a = along(r, k, u),
        b = along(r, k, u + 1);
      assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 1) < 0.01);
    }
});

test("Grúa manual: coge, traslada, suelta y nunca atraviesa la carga", () => {
  const r = site(2),
    s = startDrive(r);
  const total = driveCargo(s).length;
  const run = (x: number, z: number, y: number, seconds: number) => {
    for (let k = 0; k < seconds * 30; k++) {
      drive(s, r, { x, z, y }, 1 / 30);
      const units = driveCargo(s),
        held = units.at(-1) as Unit;
      if (s.load !== null)
        for (const u of units) assert.ok(u === held || !overlap(u, held), "choque");
    }
  };
  assert.equal(toggleLock(s).ok, false);
  const pile = s.piles.find((p) => p.items.length && p.max === 1);
  const gap = s.piles.find((p) => p.items.length === 0 && p.max === 1);
  assert.ok(pile && gap);
  Object.assign(s, { x: pile.x + 0.3, z: pile.z - 0.2 });
  run(0, 0, -1, 20);
  assert.equal(toggleLock(s).ok, true);
  assert.equal(s.x, pile.x);
  run(0, 1, 0, 5);
  run(0, 0, 1, 20);
  Object.assign(s, { x: gap.x, z: gap.z });
  run(0, 0, -1, 20);
  assert.equal(toggleLock(s).ok, true);
  assert.equal(s.moves, 1);
  assert.equal(driveCargo(s).length, total);
  run(1, 1, -1, 200);
  run(-1, -1, -1, 200);
});
