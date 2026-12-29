import assert from "node:assert/strict";
import test from "node:test";
import { draw, preset, terminal } from "../src/model/layout.js";
import { coldYard, plug, plugAt, rowsOf, visitAt, workerAt } from "../src/model/reefer.js";

// Blocks of reefers with their trucks to each side, a turned automatic one and one with few bays
const plan = draw(preset());
for (const b of plan.blocks) b.cargo = "reefer";
plan.blocks[1].w = 70;
// And one with its trucks at the end, where the reefers have two more rows
const shuttles = draw(preset());
shuttles.blocks[1] = { ...shuttles.blocks[1], cold: { lo: 2, hi: 4 }, transfer: { lo: "trucks" } };
const wide = terminal(shuttles).blocks.filter((b) => b.fore),
  blocks = [...terminal(plan).blocks, ...wide],
  start = 1_790_000_000,
  day = 86400;
// Every plug of a block
const plugs = (b) =>
  b.racks.flatMap((r, rack) =>
    r.bays.flatMap((bay) =>
      Array.from({ length: rowsOf(b) * b.tiers }, (_, i) => [
        rack,
        bay,
        (i % rowsOf(b)) - b.fore,
        Math.floor(i / rowsOf(b)),
      ]),
    ),
  );
const count = (t, b) => {
  const sum = [0, 0, 0, 0];
  for (const p of plugs(b)) sum[plugAt(t, b, ...p)]++;
  return sum;
};

test("Nadie enchufa donde trabaja la grúa ni en lo que recorre", () => {
  let seen = 0;
  for (const b of blocks) {
    const reach = [0, ...b.stops].map((dx) => b.x + dx),
      [a, z] = [Math.min(...reach) - 8.5, Math.max(...reach) + 8.5];
    for (let t = start; t < start + day; t += 97) {
      const v = visitAt(t, b);
      if (!v) continue;
      seen++;
      assert.ok(v.from <= t && t < v.to, b.name);
      for (const i of b.racks[v.rack].bays)
        assert.ok(b.bays[i] + 6.06 < a || b.bays[i] - 6.06 > z, `${b.name} ${i}`);
    }
  }
  assert.ok(seen > 1000);
});
test("Cada rack que está libre de la grúa recibe su visita, y entre visita y visita queda abierto", () => {
  const b = blocks[0],
    racks = new Set();
  let open = 0;
  for (let t = start; t < start + day; t += 60) {
    const v = visitAt(t, b);
    if (v) racks.add(v.rack);
    else open++;
  }
  assert.ok(racks.size >= 2);
  assert.ok(open > 100);
});
test("Lo que está sin enchufar pasa a tener corriente mientras dura la visita", () => {
  const b = blocks[0];
  let plugged = 0;
  for (let t = start; t < start + day / 4; t += 30) {
    // The visit may begin between both looks.
    const v = visitAt(t, b) ?? visitAt(t + 30, b);
    for (const p of plugs(b)) {
      const [was, now] = [plugAt(t, b, ...p), plugAt(t + 30, b, ...p)];
      if (was !== plug.out || now === plug.out) continue;
      plugged++;
      assert.equal(v?.rack, p[0]);
    }
    // When it ends there is nothing left to plug in at that rack.
    if (v && visitAt(t + 30, b)?.rack !== v.rack)
      for (const p of plugs(b).filter((p) => p[0] === v.rack))
        assert.notEqual(plugAt(v.to - 1, b, ...p), plug.out);
  }
  assert.ok(plugged > 10, `${plugged}`);
});
test("Casi todos tienen corriente, unos pocos la han perdido y otros están por enchufar", () => {
  const total = [0, 0, 0, 0];
  let tripped = 0;
  for (let t = start; t < start + day; t += 900)
    for (const b of blocks) {
      const sum = count(t, b);
      for (const s of [0, 1, 2, 3]) total[s] += sum[s];
      // A whole rack goes out at once.
      for (const rack of b.racks.keys()) {
        const own = plugs(b).filter((p) => p[0] === rack);
        if (own.every((p) => plugAt(t, b, ...p) !== plug.on)) tripped++;
      }
    }
  const all = total.reduce((a, n) => a + n, 0),
    share = total.map((n) => n / all);
  assert.equal(total[plug.free], 0);
  assert.ok(share[plug.on] > 0.88 && share[plug.on] < 0.97, `${share}`);
  assert.ok(share[plug.off] > 0.01 && share[plug.off] < 0.05, `${share}`);
  assert.ok(share[plug.out] > 0.02 && share[plug.out] < 0.09, `${share}`);
  assert.ok(tripped > 0);
});
test("El estado de una toma depende solo de la hora", () => {
  const b = blocks[3],
    all = plugs(b),
    at = (t) => all.map((p) => plugAt(t, b, ...p)).join("");
  const first = at(start + 5000);
  at(start + 90000);
  assert.equal(at(start + 5000), first);
  assert.notEqual(at(start + 9000), first);
});
test("Quien enchufa está junto a cada toma cuando pasa a tener corriente", () => {
  let seen = 0;
  for (const b of blocks)
    for (let t = start; t < start + day / 6; t += 5) {
      const w = workerAt(t, b),
        v = visitAt(t, b);
      assert.equal(w?.rack, v?.rack);
      if (!w) continue;
      for (const p of plugs(b)) {
        if (p[0] !== v.rack || plugAt(t, b, ...p) !== plug.out) continue;
        if (plugAt(t + 5, b, ...p) === plug.out) continue;
        seen++;
        const [, bay, row, tier] = p;
        assert.equal(w.tier, tier, b.name);
        assert.ok(Math.abs(w.row - row) < 1.1, `${b.name} fila ${w.row} ${row}`);
        const { bays } = b.racks[v.rack];
        // At the last row they turn from one side to the other.
        if (row < b.rows - 1) assert.equal(bays[w.side] ?? bays[0], bay, b.name);
      }
    }
  assert.ok(seen > 50, `${seen}`);
});

test("Quien enchufa anda sin saltos y solo sube y baja por la escalera, que está junto al carril", () => {
  // In a block with few bays the crane goes over every rack and nobody gets in.
  const open = blocks.filter((b) => visitAt(start, b) || visitAt(start + 900, b));
  assert.ok(open.length > 5 && open.length < blocks.length);
  for (const b of open) {
    let before = null,
      top = 0;
    for (let t = start; t < start + day / 12; t += 0.5) {
      const w = workerAt(t, b);
      if (w && before) {
        assert.ok(Math.abs(w.row - before.row) < 0.2, `${b.name} fila ${before.row} ${w.row}`);
        assert.ok(Math.abs(w.tier - before.tier) < 0.2, `${b.name} nivel ${before.tier} ${w.tier}`);
      }
      if (w) {
        assert.ok(w.row >= -1 - b.fore && w.row <= b.rows - 1);
        if (w.tier % 1) assert.equal(w.row, -1 - b.fore, `${b.name} nivel ${w.tier}`);
        top = Math.max(top, w.tier);
      } else if (before) assert.deepEqual([before.row, Math.round(before.tier)], [-1 - b.fore, 0]);
      before = w;
    }
    assert.equal(top, b.tiers - 1);
  }
});

test("En una zona de reefers caben los racks y un shuttle llega a todos los contenedores", () => {
  const zone = (w, d, h = 9) => coldYard({ name: "R1", x: 40, z: -60, w, d, h });
  for (const [w, d, bays, rows, tiers] of [
    [175, 32, 8, 7, 3],
    [32, 175, 8, 7, 3],
    [60, 40, 2, 8, 3],
    [20, 20, 1, 4, 3],
    [30, 9, 2, 1, 3],
  ]) {
    const b = zone(w, d),
      half = [w / 2, d / 2];
    assert.deepEqual([b.bays.length, b.rows, b.tiers], [bays, rows, tiers], `${w} x ${d}`);
    // Containers, racks and their stairs, as [u, half length, v, half width]
    const parts = [
      ...b.bays.flatMap((u) =>
        Array.from({ length: b.rows }, (_, k) => [u, 6.06, b.rowZ(k), 1.22]),
      ),
      ...b.racks.map(({ u }) => {
        const [near, far] = [b.lane - 2.9, b.rowZ(b.rows - 1) - b.step / 2 - 0.65];
        return [u, 1.4, (near + far) / 2, (near - far) / 2];
      }),
    ];
    for (const [u, a, v, c] of parts)
      for (const [i, j] of [
        [-1, -1],
        [1, 1],
      ]) {
        const p = b.at(u + i * a, v + j * c);
        assert.ok(Math.abs(p.x - 40) <= half[0] && Math.abs(p.z + 60) <= half[1], `${w} x ${d}`);
      }
    // Each container has its machinery at a rack, and room behind its doors.
    for (const [i, u] of b.bays.entries()) {
      const rack = b.racks.find((r) => r.bays.includes(i));
      assert.ok(Math.abs(u + b.face[i] * 7.46 - rack.u) < 0.01);
      for (const other of b.bays) {
        const free = (u - other) * b.face[i] - 12.12;
        if (other !== u && free > -1) assert.ok(free >= 16, `${free}`);
      }
    }
    assert.ok(b.step >= 4);
  }
  for (const size of [
    [14, 14],
    [60, 6],
  ])
    assert.deepEqual(zone(...size).racks, []);
  assert.equal(zone(60, 40, 3).tiers, 1);
});

test("A los racks de una zona se puede entrar siempre, porque no hay grúa encima", () => {
  const b = coldYard({ name: "R1", x: 0, z: 0, w: 175, d: 32, h: 9 }),
    seen = new Set();
  for (let t = start; t < start + day; t += 60) {
    const w = workerAt(t, b);
    if (w) seen.add(w.rack);
  }
  assert.equal(seen.size, b.racks.length);
  const sum = [0, 0, 0, 0];
  for (const p of plugs(b)) sum[plugAt(start, b, ...p)]++;
  assert.ok(sum[plug.on] > 100 && !sum[plug.free]);
});
