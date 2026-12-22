import assert from "node:assert/strict";
import test from "node:test";
import { drive, driveCargo, startDrive, toggleLock } from "../src/model/drive.ts";
import { preset, terminal } from "../src/model/layout.js";
import {
  along,
  type RailSite,
  railCargo,
  railCrane,
  trainPeriod,
  trains,
  type Unit,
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
