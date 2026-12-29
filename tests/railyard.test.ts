import assert from "node:assert/strict";
import test from "node:test";
import { problems } from "../src/model/drawing.js";
import { drive, driveCargo, startDrive, toggleLock } from "../src/model/drive.ts";
import { movements } from "../src/model/history.ts";
import { bestColumns, draw, preset, repair, terminal, validate } from "../src/model/layout.js";
import type { RailSite, Unit } from "../src/model/rail.ts";
import {
  bodyPose,
  consist,
  craneWide,
  haulerOf,
  haulers,
  wagonKinds,
  type YardTrain,
  yardCargo,
  yardCrane,
  yardEngine,
  yardInset,
  yardKey,
  yardManual,
  yardMoves,
  yardPoint,
  yardTrains,
  yardWork,
} from "../src/model/railyard.ts";
import { code, firsts } from "../src/model/sim.js";

// The example terminal with another quay and a yard on the right of the gate
function plan(quay: number, tracks: number, cranes?: number) {
  const base = Object.assign(preset(), { quay, side: false, rail: 0, bands: 4 });
  base.cols = Array(bestColumns(base)).fill(1);
  const p = draw(repair(base)),
    rear = Math.min(...p.roads.flatMap((r: { z?: number }) => (r.z === undefined ? [] : [r.z])));
  p.rail = { tracks, z: rear - 8 - yardInset, dir: 1, ...(cranes && { cranes }) };
  return p;
}
const site = (quay: number, tracks: number, cranes?: number) =>
  terminal(plan(quay, tracks, cranes)).rail as RailSite;
const start = 1766570000;
const long = (u: Unit) => (u.feet === 20 ? 6 : 12.1);
const overlap = (a: Unit, b: Unit) =>
  Math.abs(a.x - b.x) < (long(a) + long(b)) / 2 &&
  Math.abs(a.z - b.z) < 2.4 &&
  Math.abs(a.y - b.y) < 2.6;

test("El haz llega a diez vías, cuatro grúas y trenes de casi 700 m", () => {
  const r = site(2200, 10, 4);
  assert.ok(r.yard);
  assert.equal(r.trackZ.length, 10);
  assert.equal(r.lineX.length, 2);
  assert.equal(r.yard.cranes, 4);
  assert.ok(r.yard.part * 4 > 640 && r.yard.part * 4 <= 700, `${r.yard.part * 4} m`);
  assert.ok(new Set(consist(r, 1).bodies.map((b) => b.kind)).size === 4);
});

for (const [quay, tracks, cranes] of [
  [2200, 10, 4],
  [2200, 4, 4],
  [1200, 7, 3],
  [900, 5, 1],
])
  test(`Haz de ${tracks} vías en ${quay} m: sin saltos, choques ni contenedores perdidos`, () => {
    const r = site(quay, tracks, cranes),
      { period } = r.yard as NonNullable<RailSite["yard"]>,
      dt = 0.5;
    let before = new Map<number, Unit>();
    // Seconds of two periods. In between only a part, for the time that it takes
    for (let t = start; t < start + 2 * period; t += dt) {
      if (quay > 900 && (t - start) % 600 >= 150) {
        before = new Map();
        continue;
      }
      const units = yardCargo(r, t),
        now = new Map(units.map((u) => [u.n, u]));
      assert.equal(now.size, units.length, `número repetido en ${t}`);
      assert.ok(units.every((u) => u.n >= firsts.rail && u.n < firsts.yard));
      if (before.size)
        for (const n of new Set([...before.keys(), ...now.keys()])) {
          const [old, u] = [before.get(n), now.get(n)];
          // Only the tunnel takes them away or brings them.
          if (!old || !u) {
            const one = (old ?? u) as Unit;
            assert.ok(one.ride && one.z < r.tunnel - 10, `contenedor perdido en ${t}`);
          } else {
            const moved = Math.hypot(u.x - old.x, u.y - old.y, u.z - old.z);
            assert.ok(moved < (old.ride && u.ride ? 13 : 5) * dt, `salto de ${moved} m en ${t}`);
          }
        }
      const work = yardWork(r, t);
      for (const [j, c] of (before.size ? yardWork(r, t - dt) : []).entries()) {
        const v = Math.hypot(work[j].x - c.x, work[j].y - c.y, work[j].z - c.z) / dt;
        assert.ok(v < 5, `la grúa ${j + 1} va a ${v} m/s en ${t}`);
      }
      const held = units.filter((u) => u.crane !== undefined);
      assert.equal(held.length, work.filter((c) => c.locked).length, `en ${t}`);
      for (const h of held)
        for (const u of units) assert.ok(u === h || !overlap(u, h), `choque en ${t}`);
      const xs = work.map((c) => c.x * r.dir).sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++)
        assert.ok(xs[i] - xs[i - 1] > craneWide, `grúas a ${xs[i] - xs[i - 1]} m en ${t}`);
      const used = yardTrains(r, t).map((n) => n.track);
      assert.equal(new Set(used).size, used.length, `dos trenes en una vía en ${t}`);
      before = now;
    }
  });

test("Nada de lo que está quieto se pisa, y las grúas trabajan en trenes distintos", () => {
  const r = site(2200, 10, 4),
    seen = new Set<string>();
  for (let t = start; t < start + 40000; t += 1111) {
    const units = yardCargo(r, t).sort((a, b) => a.x - b.x);
    for (const [i, a] of units.entries())
      for (let k = i + 1; k < units.length && units[k].x - a.x < 12.1; k++)
        assert.ok(!overlap(a, units[k]), `${a.place} y ${units[k].place} en ${t}`);
    for (const u of units) if (u.ride) seen.add(u.cargo ?? String(u.feet ?? 40));
    assert.equal(new Set(yardWork(r, t).map((c) => c.track)).size, 4);
    const standing = yardTrains(r, t).filter((n) => !n.shift).length;
    assert.ok(standing >= 7 && standing <= 9, `${standing} trenes parados`);
  }
  assert.deepEqual([...seen].sort(), ["20", "40", "reefer", "tank"]);
});

test("Mientras no cambia la clave solo se mueve lo que lleva una grúa o un tren en marcha", () => {
  const r = site(2200, 8, 3),
    rest = (t: number) => {
      const moving = new Set(yardTrains(r, t).flatMap((n) => (n.moving ? [n.turn] : [])));
      return yardCargo(r, t)
        .filter((u) => u.crane === undefined && !(u.ride && moving.has(u.ride.turn)))
        .map((u) => [u.n, u.x, u.y, u.z].join());
    };
  let [key, old] = [yardKey(r, start), rest(start)],
    changes = 0;
  for (let t = start + 3; t < start + 6000; t += 3) {
    const now = yardKey(r, t);
    if (now === key) assert.deepEqual(rest(t), old, `en ${t}`);
    else {
      old = rest(t);
      changes++;
    }
    key = now;
  }
  assert.ok(changes > 50);
});

// Sample points along something that is `size` metres long
const body = (p: { x: number; z: number; angle: number }, size: number) =>
  Array.from({ length: 9 }, (_, i) => [
    p.x + Math.cos(p.angle) * size * (i / 8 - 0.5),
    p.z - Math.sin(p.angle) * size * (i / 8 - 0.5),
  ]);
const gap = (a: number[][], b: number[][]) =>
  Math.min(...a.flatMap(([x, z]) => b.map(([u, v]) => Math.hypot(x - u, z - v))));

// The engine of a train as its points, or none when it is not in sight
const engineOf = (r: RailSite, n: YardTrain) => {
  const p = yardEngine(r, n);
  return p ? [body(p, haulers[haulerOf(n.turn)].long)] : [];
};

test("Ningún tren ni locomotora toca a otro en el haz, los desvíos, la curva o el viaducto", () => {
  for (const [quay, tracks] of [
    [2200, 10],
    [1500, 9],
    [1100, 4],
  ]) {
    const r = site(quay, tracks),
      { period } = r.yard as NonNullable<RailSite["yard"]>;
    let moves = 0;
    // The wagons of a train and its engine, each one as its points
    const pieces = (n: YardTrain) => [
      ...consist(r, n.turn).bodies.flatMap((b) => {
        const p = bodyPose(r, n, b);
        return p ? [body(p, 2 * b.pivot + 2.6)] : [];
      }),
      ...engineOf(r, n),
    ];
    for (let t = start; t < start + tracks * period; t += quay > 2000 ? 23 : 11) {
      const list = yardTrains(r, t),
        moving = list.filter((n) => n.moving);
      assert.ok(moving.length <= 1, `${moving.length} trenes a la vez en ${t}`);
      if (!moving.length) continue;
      moves++;
      const own = pieces(moving[0]),
        xs = own.flat().map(([x]) => x),
        [x0, x1] = [Math.min(...xs) - 4, Math.max(...xs) + 4];
      for (const other of list)
        if (other !== moving[0])
          for (const b of pieces(other)) {
            if (b[0][0] < x0 - 20 || b[0][0] > x1 + 20) continue;
            for (const a of own)
              if (Math.abs(a[4][0] - b[4][0]) < 30)
                assert.ok(gap(a, b) > 3.3, `${quay} m: a ${gap(a, b)} m en ${t}`);
          }
    }
    assert.ok(moves > 40, `${moves}`);
  }
});

test("Un tren, una locomotora: entra detrás, empujando, y sale delante", () => {
  for (const [quay, tracks] of [
    [2200, 10],
    [1100, 4],
  ]) {
    const r = site(quay, tracks),
      { period, first, runway } = r.yard as NonNullable<RailSite["yard"]>,
      // Metres from the buffers along the straight
      far = ({ x }: { x: number }) => (x - r.end) * r.dir,
      seen = { comes: 0, goes: 0, stands: 0 };
    assert.ok(first > craneWide / 2 + runway[0]);
    for (let t = start; t < start + 2 * period; t += 7)
      for (const n of yardTrains(r, t)) {
        const engine = yardEngine(r, n),
          own = consist(r, n.turn).bodies,
          wagons = own.flatMap((b) => bodyPose(r, n, b) ?? []);
        // It is never seen without its wagons, which are the first ones in and the last ones out.
        if (engine) assert.ok(wagons.length, `sola en ${t}`);
        else if (wagons.length) seen[n.s < 0 ? "comes" : "goes"]++;
        if (n.shift) continue;
        // At rest it touches the last wagon, away from the buffers and from the cranes.
        assert.ok(engine && wagons.length === own.length);
        const near = far(engine) - haulers[haulerOf(n.turn)].long / 2,
          gap = near - first - (r.yard?.part ?? 0) * (r.yard?.cranes ?? 0);
        assert.ok(gap > 0 && gap < 0.5, `${gap} m en ${t}`);
        assert.ok(Math.max(...wagons.map(far)) < near && Math.min(...wagons.map(far)) > first);
        seen.stands++;
      }
    assert.ok(seen.comes > 3 && seen.goes > 3 && seen.stands > 100, JSON.stringify(seen));
  }
});

test("Los trenes y las locomotoras aceleran poco a poco y no pasan de 45 km/h", () => {
  const r = site(2200, 10, 4),
    { period } = r.yard as NonNullable<RailSite["yard"]>,
    dt = 0.5,
    last = new Map<number, { x: number; z: number; angle: number }>();
  let top = 0;
  for (let t = start; t < start + 2 * period; t += dt)
    for (const n of yardTrains(r, t)) {
      if (!n.moving) continue;
      const p = yardEngine(r, n),
        old = last.get(n.turn);
      if (p && old) {
        top = Math.max(top, Math.hypot(p.x - old.x, p.z - old.z) / dt);
        assert.ok(Math.abs(p.angle - old.angle) < 0.3 * dt, `giro en ${t}`);
      }
      if (p) last.set(n.turn, p);
      else last.delete(n.turn);
    }
  assert.ok(top > 9 && top < 14, `${top} m/s`);
});

test("Las vías del haz son continuas y salen por dos generales", () => {
  for (const tracks of [4, 5, 9, 10]) {
    const r = site(2000, tracks),
      ends = new Set<string>();
    for (let k = 0; k < tracks; k++) {
      let old = yardPoint(r, k, 0);
      for (let u = 1; u < 1500; u++) {
        const p = yardPoint(r, k, u);
        assert.ok(Math.abs(Math.hypot(p.x - old.x, p.z - old.z) - 1) < 0.01, `vía ${k} a ${u} m`);
        old = p;
      }
      ends.add(old.x.toFixed(2));
    }
    assert.deepEqual([...ends].sort(), r.lineX.map((x) => x.toFixed(2)).sort());
  }
});

test("El histórico apunta los contenedores del haz cuando la grúa los suelta", () => {
  const G = terminal(plan(1300, 8, 2)),
    r = G.rail as RailSite,
    log = movements(G, { cranes: [], stations: [] } as never, start, start + 5000);
  const rail = log.filter((e) => e.kind === "Tren");
  assert.ok(rail.length > 40, `${rail.length}`);
  assert.deepEqual([...new Set(rail.map((e) => e.equipment))].sort(), ["RMG-01", "RMG-02"]);
  for (const e of rail) {
    const j = Number(e.equipment.slice(-1)) - 1,
      loading = e.to.startsWith("Vía"),
      [, track, wagon] =
        (loading ? e.to : e.from).match(/^Vía (\d+), vagón (\d+)$/)?.map(Number) ?? [],
      box = yardCargo(r, e.t + 0.5).find((u) => code(u.n) === e.unit);
    assert.ok(yardCrane(r, j, e.t - 0.5).locked && !yardCrane(r, j, e.t + 0.5).locked);
    assert.ok(box);
    assert.equal(box.place, loading ? `Vía ${track}` : "Pila del tren");
    if (box.ride) assert.equal(consist(r, box.ride.turn).loads[box.ride.id].wagon, wagon - 1);
  }
  // Each one that goes to a train had come in another
  assert.ok(yardMoves(r, 500000).length > 20);
});

test("Las grúas de un plano son de 1 a 4, y el haz de 4 a 10 vías", () => {
  for (const [tracks, cranes, ok] of [
    [10, 4, true],
    [10, undefined, true],
    [4, 1, true],
    [2, undefined, true],
    [11, 4, false],
    [10, 5, false],
    [10, 0, false],
    [10, 1.5, false],
  ] as const) {
    const p = plan(2200, 10);
    p.rail = { ...p.rail, tracks, cranes };
    if (cranes === undefined) delete p.rail.cranes;
    if (tracks < 4) p.rail.z += 8;
    if (ok) assert.doesNotThrow(() => validate(p), `${tracks} y ${cranes}`);
    else assert.throws(() => validate(p), `${tracks} y ${cranes}`);
  }
  // A measured plan still has three at most.
  assert.throws(() => validate({ ...preset(), rail: 4 }), /Elige entre 0 y 3/);
});

test("El editor avisa si las vías pisan una calle o no tienen sitio para la curva", () => {
  const say = (p: ReturnType<typeof plan>) =>
    problems(terminal(p)).flatMap((o: { kind: string; stop: boolean; text: string }) =>
      o.kind === "rail" && o.stop ? [o.text] : [],
    );
  const p = plan(2200, 10, 4);
  assert.deepEqual(say(p), []);
  p.rail.z += 20;
  assert.match(say(p)[0], /Se pisan/);
  p.rail.z -= 70;
  assert.match(say(p)[0], /hasta la valla/);
  assert.match(say(plan(620, 10, 4))[0], /no caben/);
});

test("A mano, la grúa del haz coge y suelta sin atravesar nada", () => {
  const r = site(1500, 10, 4),
    s = startDrive(r),
    all = driveCargo(s).length;
  assert.ok(all > 150);
  const run = (x: number, z: number, y: number, seconds: number) => {
    for (let k = 0; k < seconds * 20; k++) {
      drive(s, r, { x, z, y }, 1 / 20);
      const units = driveCargo(s),
        held = s.load === null ? null : (units.at(-1) as Unit);
      if (held && k % 5 === 0)
        for (const u of units) assert.ok(u === held || !overlap(u, held), "choque");
    }
  };
  const go = ({ x, z }: { x: number; z: number }) => {
    const lever = (d: number) => Math.max(-1, Math.min(1, d / 6));
    run(0, 0, 1, 14);
    for (let k = 0; k < 800 && Math.hypot(x - s.x, z - s.z, s.vx, s.vz) > 0.2; k++)
      run(lever(x - s.x), lever(z - s.z), 0, 0.25);
    run(0, 0, 0, 1);
  };
  // The other cranes are at both ends.
  const [a, b] = yardManual(r).span.map((u) => r.end + r.dir * u),
    near = (p: { x: number }) => p.x > a && p.x < b;
  for (const feet of [40, 20]) {
    const wagon = s.piles.find((p) => p.max === 1 && p.items.length && p.feet === feet && near(p)),
      hole = s.piles.find((p) => p.max === 1 && !p.items.length && p.feet === feet && near(p));
    assert.ok(wagon && hole);
    go(wagon);
    run(0, 0, -1, 14);
    assert.equal(toggleLock(s).ok, true);
    go(hole);
    run(0, 0, -1, 14);
    assert.equal(toggleLock(s).ok, true);
    assert.equal(hole.items.length, 1);
  }
  assert.equal(driveCargo(s).length, all);
  assert.ok(wagonKinds.length === 4);
});
