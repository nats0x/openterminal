import assert from "node:assert/strict";
import test from "node:test";
import { drive, driveCargo, driveStatus, startDrive, toggleLock } from "../src/model/drive.ts";
import { movements } from "../src/model/history.ts";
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
import { code } from "../src/model/sim.js";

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
      // Only a train brings containers or takes them away. The crane goes at 1.3 m in half a second.
      const onTrain = (u?: Unit) => !u || u.place.startsWith("Vía");
      if (before.size)
        for (const n of new Set([...before.keys(), ...now.keys()])) {
          const [old, u] = [before.get(n), now.get(n)],
            train = onTrain(old) && onTrain(u);
          if (!old || !u) assert.ok(train, `contenedor perdido en ${t}`);
          else {
            const moved = Math.hypot(u.x - old.x, u.y - old.y, u.z - old.z);
            assert.ok(moved < (train ? 9 : 2), `salto en ${t}`);
          }
        }
      const held = units.find((u) => u.place === "Grúa del tren");
      if (railCrane(r, t).locked) {
        assert.ok(held, `la grúa va vacía en ${t}`);
        for (const u of units) assert.ok(u === held || !overlap(u, held), `choque en ${t}`);
      }
      const used = trains(r, t).map((n) => n.track);
      if (tracks > 1) assert.equal(new Set(used).size, used.length, `dos trenes en una vía ${t}`);
      before = now;
    }
  });

test("El histórico apunta cada contenedor del tren cuando la grúa lo suelta, en su vagón", () => {
  const G = terminal({ ...preset(), rail: 2 }),
    r = G.rail as RailSite,
    from = 6 * trainPeriod(r), // a train that is unloaded and then one that is loaded
    log = movements(G, { cranes: [], stations: [] } as never, from, from + 2 * trainPeriod(r));
  const rail = log.filter((e) => e.kind === "Tren");
  assert.equal(rail.length, 2 * r.wagons);
  for (const e of rail) {
    const loading = e.to.startsWith("Vía"),
      [, track, wagon] =
        (loading ? e.to : e.from).match(/^Vía (\d), vagón (\d+)$/)?.map(Number) ?? [],
      train = trains(r, e.t).find((n) => n.track === track - 1),
      box = railCargo(r, e.t + 1).find((u) => code(u.n) === e.unit);
    assert.ok(railCrane(r, e.t - 1).locked && !railCrane(r, e.t + 1).locked, `${e.t}`);
    assert.ok(train && box);
    assert.equal(train.loading, loading);
    assert.equal(e.text, loading ? "Cargado en vagón" : "Descargado del tren");
    const place = wagonPose(r, train, wagon - 1);
    assert.ok(Math.abs(box.x - place.x) < 0.1, `${e.unit} en el vagón ${wagon}`);
    assert.equal(Math.abs(box.z - place.z) < 0.1, loading, e.unit);
  }
});

test("El tren entra a la misma velocidad en una terminal ancha", () => {
  for (const quay of [620, 1200, 1600])
    for (const tracks of [1, 2]) {
      const r = terminal({ ...preset(), quay, cols: [1], ships: [], rail: tracks }).rail,
        start = 5 * trainPeriod(r as RailSite),
        at = (t: number) => trains(r as RailSite, t).find((n) => n.turn === 5)?.shift;
      let top = 0;
      for (let t = start - 200; t < start; t++) {
        const [a, b] = [at(t), at(t + 1)];
        if (a !== undefined && b !== undefined) top = Math.max(top, a - b);
      }
      assert.ok(top > 10 && top < 18, `${quay} m: ${Math.round(top * 3.6)} km/h`);
    }
});

// Plans of several sizes, so that short trains are covered too.
const sites = [1, 2, 3].flatMap((tracks) =>
  [260, 420, 620, 900, ...(tracks === 1 ? [1600] : [])].flatMap((quay) => {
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
    const { p, n } = far(work + 80);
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
    s = startDrive(r),
    list = () => driveCargo(s).sort((a, b) => a.n - b.n),
    all = list(),
    xs = s.piles.map((p) => p.x);
  // One frame with the levers at x, z and y
  const frame = (x: number, z: number, y: number) => {
    const old = { ...s };
    drive(s, r, { x, z, y }, 1 / 30);
    // It gains speed little by little, and it only stops dead when something is in its way.
    const gains = [s.vx - old.vx, s.vz - old.vz, s.vy - old.vy];
    for (const [k, v] of [s.vx, s.vz, s.vy].entries())
      assert.ok(v === 0 || Math.abs(gains[k]) < 0.05, `acelerón de ${gains[k]} m/s`);
    assert.ok(Math.hypot(s.x - old.x, s.z - old.z, s.y - old.y) < 3.1 / 30, "demasiado rápida");
    assert.ok(s.x >= Math.min(...xs) && s.x <= Math.max(...xs), "fuera de la vía");
    assert.ok(s.z > r.legs[1] + 3 && s.z < r.legs[0] - 3, "en las patas");
    // Without a load, the spreader takes the place of one that hangs from it, 2.64 m higher.
    const units = driveCargo(s),
      held = s.load === null ? ({ ...s, y: s.y + 2.63 } as unknown as Unit) : units.at(-1);
    for (const u of units) assert.ok(u === held || !overlap(u, held as Unit), "choque");
  };
  const run = (x: number, z: number, y: number, seconds: number) => {
    for (let k = 0; k < seconds * 30; k++) frame(x, z, y);
  };
  // To a pile, from above. The levers go back as it gets near.
  const go = ({ x, z }: { x: number; z: number }) => {
    const lever = (d: number) => Math.max(-1, Math.min(1, d / 6));
    run(0, 0, 1, 14);
    for (let k = 0; k < 9000 && Math.hypot(x - s.x, z - s.z, s.vx, s.vz) > 0.2; k++)
      frame(lever(x - s.x), lever(z - s.z), 0);
    run(0, 0, 0, 1);
  };
  // The twistlocks, with what they have to answer. The spreader goes to the container that it takes,
  // and one that it leaves goes to its place, half a metre away at most.
  const lock = (ok: boolean, message: string) => {
    const { load } = s,
      before = list();
    assert.deepEqual(toggleLock(s), { ok, text: message });
    for (const [k, u] of list().entries()) {
      const from = (p: { x: number; y: number; z: number }) =>
        Math.hypot(u.x - p.x, u.y - p.y, u.z - p.z);
      assert.ok(from(before[k]) < (ok && u.n === load ? 0.5 : 0.001), `${code(u.n)} se mueve`);
      if (ok && u.n === (load ?? s.load)) assert.ok(from(s) < 0.001, "el spreader no está encima");
    }
  };
  const wagons = s.piles.filter((p) => p.max === 1 && p.items.length),
    hole = s.piles.find((p) => p.max === 1 && !p.items.length),
    stack = s.piles.find((p) => p.items.length === 2),
    next = s.piles.find((p) => p.z === stack?.z && !p.items.length);
  assert.ok(hole && stack && next);
  for (const [k, from] of wagons.slice(2, 4).entries()) {
    go(from);
    run(0, 0, -1, 8);
    assert.match(driveStatus(s), /^Alineado con Vía \d, faltan 1,\d m$/);
    lock(false, "Baja hasta apoyar el spreader.");
    run(0, 0, -1, 6);
    // Up again by a quarter of a metre, which is still near enough
    run(0, 0, 1, 0.6);
    assert.equal(driveStatus(s), "Listo para bloquear");
    lock(true, `Cogido de ${from.place}`);
    go(stack);
    lock(false, k ? "Aquí no cabe otro contenedor." : "Baja hasta apoyar la carga.");
    run(0, 0, -1, 14);
    if (!k) {
      run(0, 0, 1, 0.6);
      assert.equal(driveStatus(s), "Listo para soltar");
      lock(true, "Suelto en Pila del tren");
    }
  }
  // Down beside the full pile and against it, first with the load and then without
  for (const load of [true, false]) {
    if (!load) {
      go(hole);
      run(0, 0, -1, 14);
      lock(true, `Suelto en ${hole.place}`);
      go(wagons[2]);
      assert.equal(driveStatus(s), `${wagons[2].place}: vacío`);
      lock(false, "Aquí no hay contenedor.");
    }
    for (const [x, z] of [
      [1, 0],
      [0, 1],
    ]) {
      go({ x: stack.x + x, z: stack.z + z });
      lock(false, "El spreader no está alineado.");
    }
    for (const [x, z] of [
      [next.x, stack.z],
      [stack.x, stack.z + 4],
      [stack.x, stack.z - 4],
    ]) {
      go({ x, z });
      run(0, 0, -1, 14);
      run(Math.sign(stack.x - x), Math.sign(stack.z - z), 0, 8);
    }
  }
  run(0, 0, 1, 14);
  run(1, 1, 0, 200);
  run(-1, -1, 0, 200);
  assert.equal(s.moves, 2);
  assert.deepEqual(
    list().map((u) => u.n),
    all.map((u) => u.n),
  );
  assert.equal(stack.items.length, 3);
});
