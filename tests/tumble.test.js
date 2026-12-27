import assert from "node:assert/strict";
import test from "node:test";
import { contacts, cornersOf, tumble, upright } from "../src/model/incidents/tumble.js";

const long = [12.19, 2.62, 2.44],
  box = (at, more) => ({ size: long, at, mass: 20000, ...more }),
  // Axes of a quaternion, as those of the solver
  axes = ([x, y, z, w]) => [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  ],
  body = ({ x, y, z, q }, size = long) => ({
    p: [x, y, z],
    half: size.map((v) => v / 2),
    axes: axes(q),
  }),
  // Metres that two of them share at most
  sunk = (a, b) => Math.max(0, ...contacts(a, b).map(([, , depth]) => depth)),
  low = (o) => Math.min(...cornersOf(o).map((c) => c[1]));

test("Un contenedor que cae al suelo se queda plano, quieto y encima de él", () => {
  const fall = tumble({
    boxes: [box([0, 12, 0], { q: [0.04, 0.02, 0.09, 0.995] })],
    floor: 0.1,
    from: 1000,
  });
  const end = fall.at(0, fall.ends + 500);
  assert.deepEqual(fall.at(0, 990), fall.at(0, 1000));
  assert.ok(Math.abs(end.y - 1.41) < 0.03, `queda a ${end.y}`);
  assert.ok(fall.ends < 1012, `tarda ${fall.ends - 1000} s`);
  for (let t = 1000; t < fall.ends; t += 0.05)
    assert.ok(low(body(fall.at(0, t))) > 0.1 - 0.12, `se hunde a los ${t - 1000} s`);
  assert.equal(fall.hits.length, 1);
  // It falls 10 m in some 1.4 s.
  assert.ok(Math.abs(fall.hits[0].t - 1001.4) < 0.15);
  assert.ok(Math.abs(fall.hits[0].speed - 13.7) < 1);
});
test("Una caída es la misma cada vez y se puede mirar en cualquier orden, sin saltos", () => {
  const make = () =>
      tumble({
        boxes: [box([0, 9, 0], { speed: [0, 0, 2], spin: [0.5, 0.1, 0] }), box([1, 4, 0.6])],
        floor: 0,
        from: 0,
      }),
    [a, b] = [make(), make()];
  assert.equal(a.ends, b.ends);
  for (const t of [3, 0.4, 7, 1.2, 0])
    for (const i of [0, 1]) assert.deepEqual(a.at(i, t), b.at(i, t));
  for (let t = 0; t < a.ends; t += 1 / 60)
    for (const i of [0, 1]) {
      const [p, q] = [a.at(i, t), a.at(i, t + 1 / 60)];
      assert.ok(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.35, `salta a los ${t} s`);
    }
});
test("Los que caen unos sobre otros se apoyan y no se atraviesan", () => {
  const fall = tumble({
    boxes: [
      box([0, 1.31, 0]),
      box([1.5, 6, 0.9], { angle: 0.5 }),
      box([-1, 11, -0.4], { q: [0.1, 0.3, 0.1, 0.9434] }),
    ],
    fixed: [{ size: long, at: [0, 1.31, 5], angle: 0 }],
    floor: 0,
    from: 0,
  });
  const wall = { p: [0, 1.31, 5], half: long.map((v) => v / 2), axes: axes(upright(0)) };
  for (let t = 0; t <= fall.ends; t += 0.1) {
    const all = [0, 1, 2].map((i) => body(fall.at(i, t)));
    for (const [i, a] of all.entries()) {
      assert.ok(low(a) > -0.15, `${i} se hunde en el suelo a los ${t}`);
      for (const b of [...all.slice(i + 1), wall])
        assert.ok(sunk(a, b) < 0.2, `${i} atraviesa ${sunk(a, b)} m a los ${t} s`);
    }
  }
  const all = [0, 1, 2].map((i) => body(fall.at(i, fall.ends)));
  for (const [i, a] of all.entries())
    for (const b of [...all.slice(i + 1), wall]) assert.ok(sunk(a, b) < 0.03);
});
test("Lo que empuja una carga cae por el borde, y en el agua flota y se deja llevar", () => {
  const boxes = [0, 2.7].map((z) => box([0, 11.31, z])),
    fall = tumble({
      boxes,
      fixed: [{ size: [12.19, 10, 5.2], at: [0, 5, 1.35], angle: 0 }],
      movers: [
        {
          size: long,
          at: (t) => ({ x: 0, y: 11.4, z: -2.7 + 2.5 * Math.min(1.9, Math.max(0, t)) }),
        },
      ],
      water: { level: -2.6, flow: [0.2, 0] },
      from: 0,
      most: 60,
    }),
    [near, far] = [0, 1].map((i) => fall.at(i, 60));
  assert.ok(far.z > 4 && Math.abs(far.y + 2.6) < 1.5, `el primero acaba en ${far.y}, ${far.z}`);
  // It goes with the water, at 0.2 m/s.
  assert.ok(Math.abs(far.x - fall.at(1, 50).x - 2) < 0.6);
  assert.ok(near.y > 11 || near.y < -1.5, `el segundo se queda a medias, a ${near.y}`);
  assert.ok(fall.hits.some((h) => h.wet && h.i === 1));
});
