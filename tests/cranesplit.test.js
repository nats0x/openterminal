// How the cranes of a ship share its work again when some of them stop
import assert from "node:assert/strict";
import test from "node:test";
import { split } from "../src/model/cranesplit.js";

// Numbers from 0 to 1 and whole ones between two, always the same ones
function dice(seed) {
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  return { next, whole: (a, b) => a + Math.floor(next() * (b - a + 1)) };
}
const sum = (list) => list.reduce((a, b) => a + b, 0),
  movesOf = (c) => sum(c.bays.map(([, n]) => n)),
  beginsOf = (c) => Math.max(c.from ?? 0, c.back ?? 0);

// The first hour by which all the moves can be made, up to `high`, trying everything that the cranes can do
// step by step: a move takes one step and to change to the bays of another crane, `hop` of them. Null when
// there is none.
function best(cranes, { apart, hop }, high) {
  const bays = cranes.flatMap((c, of) => c.bays.map(([bay, n]) => ({ bay, of, n }))),
    begins = cranes.map(beginsOf),
    goes = cranes.map((c, k) => (c.leaves ? begins[k] + movesOf(c) : Infinity));
  const fits = (end) => {
    const seen = new Set();
    // `at` is, by crane, whose bays it is in, the steps of its change that are left and the bay it goes to
    const from = (t, at, left) => {
      const all = sum(left);
      if (!all) return true;
      const room = cranes.map((_, k) => Math.min(end, goes[k]) - Math.max(t, begins[k]) - at[k][1]);
      if (sum(room.map((s) => Math.max(0, s))) < all) return false;
      const key = `${t}|${at.join(";")}|${left}`;
      if (seen.has(key)) return false;
      seen.add(key);
      const then = [],
        stands = [],
        rest = [...left];
      const choose = (k) => {
        if (k === cranes.length) return from(t + 1, [...then], [...rest]);
        const [among, trip, to] = at[k],
          // Crane k is in a bay, or out of the way with null, and what comes after
          put = (bay, next) => {
            const near = stands.slice(0, k).some((o, j) => o !== null && bay - o < apart * (k - j));
            if (bay !== null && near) return false;
            stands[k] = bay;
            then[k] = next;
            return choose(k + 1);
          };
        if (t < (cranes[k].back ?? 0)) return put(cranes[k].home, [k, 0, 0]);
        if (t < begins[k]) return put(null, [k, 0, 0]);
        if (trip) return put(bays[to].bay, [among, trip - 1, to]);
        if (t < goes[k])
          for (const [i, { bay, of }] of bays.entries()) {
            if (!rest[i]) continue;
            if (of !== among) {
              if (put(bay, [of, hop - 1, i])) return true;
              continue;
            }
            rest[i]--;
            const done = put(bay, [among, 0, 0]);
            rest[i]++;
            if (done) return true;
          }
        return put(null, [among, 0, 0]);
      };
      return choose(0);
    };
    const start = cranes.map((_, k) => [k, 0, 0]);
    return from(
      0,
      start,
      bays.map((b) => b.n),
    );
  };
  for (let end = 0; end <= high; end++) if (fits(end)) return end;
  return null;
}

// Two or three cranes with a few moves in each bay, one of them stopped, in steps of the search above
function small({ next, whole }) {
  const m = whole(2, 3),
    cranes = [];
  let x = 0;
  for (let k = 0; k < m; k++) {
    const wide = whole(2, m === 2 ? 4 : 3),
      bays = Array.from({ length: wide }, (_, j) => [x + j, whole(0, 3)]);
    cranes.push({ home: x + Math.floor((wide - 1) / 2), bays, leaves: next() < 0.25 });
    x += wide;
  }
  cranes[whole(0, m - 1)].back = whole(1, 6);
  if (next() < 0.1) cranes[whole(0, m - 1)].from = whole(1, 3);
  return cranes;
}
// A ship of up to eight cranes with up to twenty hours of work, one or two of them stopped
function large({ next, whole }) {
  const m = whole(2, 8),
    ends = 1800 * whole(1, 40),
    cranes = [];
  let x = 0;
  for (let k = 0; k < m; k++) {
    const wide = whole(4, 7),
      own = next() < 0.25 ? 1800 * whole(1, ends / 1800) : ends,
      pace = next() < 0.2 ? 900 / 7 : 150,
      each = Math.max(1, Math.round(own / pace / wide));
    cranes.push({
      ...{ home: x + Math.floor(wide / 2), pace, leaves: own < ends },
      bays: Array.from({ length: wide }, (_, j) => [x + j, whole(0, 2 * each)]),
    });
    x += wide;
  }
  const hurt = whole(0, m - 1),
    back = 300 * whole(3, 30);
  cranes[hurt].back = back;
  if (next() < 0.3) cranes[Math.min(m - 1, hurt + 1)].back = back + whole(0, 300);
  return { cranes, rules: { apart: 3, hop: 180, rest: back + 300 } };
}

// Everything that a way of sharing the work has to be true to
function right(cranes, { apart, hop }, { ends, alone, floor, takes, jobs }) {
  assert.ok(floor <= ends + 1 && ends <= alone, `${floor} ${ends} ${alone}`);
  if (!jobs) return assert.deepEqual([ends, takes], [alone, []]);
  // Each move once, in its bay
  const count = (list) => {
    const n = {};
    for (const [bay, moves] of list) if (moves) n[bay] = (n[bay] ?? 0) + moves;
    return n;
  };
  assert.deepEqual(
    count(jobs.flat().map((o) => [o.bay, o.moves])),
    count(cranes.flatMap((c) => c.bays)),
  );
  for (const [k, list] of jobs.entries()) {
    const c = cranes[k];
    let [t, among] = [beginsOf(c), k];
    for (const { bay, of, moves, from, to } of list) {
      assert.ok(cranes[of].bays.some(([b]) => b === bay));
      assert.ok(from >= t + (of === among ? 0 : hop) - 0.01, "empieza sin haber llegado");
      assert.ok(Math.abs(to - from - moves * cranes[of].pace) < 0.01, "va más deprisa");
      [t, among] = [to, of];
    }
    assert.ok(t <= ends + 0.01);
    if (c.leaves && list.length)
      assert.ok(t <= beginsOf(c) + movesOf(c) * c.pace + 1.01, "se queda después de su turno");
    // The ones that are farther along the quay stay on their side, and so does the stopped one.
    const held = (n) => [
      ...jobs[n].map((o, i) => [
        o.bay,
        o.from - (o.of === (jobs[n][i - 1]?.of ?? n) ? 0 : hop),
        o.to,
      ]),
      ...(cranes[n].back ? [[cranes[n].home, 0, cranes[n].back]] : []),
    ];
    for (let j = k + 1; j < cranes.length; j++)
      for (const [a, from, to] of held(k))
        for (const [b, begins, done] of held(j))
          if (from < done - 0.01 && begins < to - 0.01)
            assert.ok(b - a >= apart * (j - k), `las grúas ${k} y ${j} en ${a} y ${b}`);
  }
  assert.equal(
    sum(takes.map((o) => o.moves)),
    sum(jobs.flatMap((list, k) => list.filter((o) => o.of !== k).map((o) => o.moves))),
  );
}

test("El reparto sale igual de bien que probándolo todo", () => {
  const random = dice(3),
    step = 150,
    rules = { apart: 2, hop: 1 },
    off = [];
  let [tried, better, proven] = [0, 0, 0];
  for (let i = 0; i < 400; i++) {
    const cranes = small(random),
      long = cranes.map((c) => ({
        ...{ ...c, pace: step, back: (c.back ?? 0) * step, from: (c.from ?? 0) * step },
      })),
      rest = Math.max(...long.map((c) => c.back)),
      found = split(long, { ...rules, hop: step, rest }),
      alone = Math.round(found.alone / step);
    if (!alone) continue;
    right(long, { ...rules, hop: step }, found);
    const least = best(cranes, rules, alone);
    // With so few bays there may be no room for them even with their own work.
    if (least === null) continue;
    tried++;
    if (least < alone) better++;
    if (found.ends - found.floor <= 1) proven++;
    assert.ok(found.floor <= least * step + 1, "la cota pasa del óptimo");
    assert.ok(found.ends >= least * step - 0.01, "mejor que el óptimo");
    if (found.ends > least * step + 0.01) off.push(Math.round(found.ends / step) - least);
  }
  assert.ok(tried > 300 && better > 60 && proven > 0.6 * tried, `${tried} ${better} ${proven}`);
  // It may be one move away in one of each hundred.
  assert.ok(off.length <= tried / 100 && off.every((n) => n === 1), `${off} de ${tried}`);
});

test("Ninguna grúa se cruza, atraviesa la averiada ni pierde movimientos, y nunca es peor", () => {
  const random = dice(11);
  let shared = 0;
  for (let i = 0; i < 500; i++) {
    const { cranes, rules } = large(random),
      found = split(cranes, rules);
    right(cranes, rules, found);
    if (found.takes.length) shared++;
  }
  assert.ok(shared > 200, `${shared}`);
});

test("Con dos grúas iguales se reparte la mitad de la parada, y con una sola no hay reparto", () => {
  const bays = (from) => Array.from({ length: 6 }, (_, i) => [from + i, 40]),
    rules = { apart: 3, hop: 180, rest: 3900 },
    stopped = { home: 3, pace: 150, back: 3600, bays: bays(0) },
    two = split([stopped, { home: 9, pace: 150, bays: bays(6) }], rules);
  // 240 moves of 150 s each one, and an hour less the change of bays between the two of them
  assert.equal(two.alone, 3600 + 240 * 150);
  assert.ok(two.ends <= 240 * 150 + (3600 + 180 + 150) / 2, `${two.ends}`);
  assert.ok(two.ends - two.floor <= 1);
  assert.deepEqual(
    two.takes.map(({ by, of, moves }) => [by, of, moves]),
    [[1, 0, 11]],
  );
  assert.ok(two.takes[0].at >= rules.rest);
  const one = split([stopped], rules);
  assert.deepEqual([one.ends, one.floor, one.takes], [one.alone, one.alone, []]);
});

test("Si se paran todas a la vez no hay reparto", () => {
  const cranes = [0, 1, 2, 3].map((k) => ({
      ...{ home: 6 * k + 3, pace: 150, back: 1800 },
      bays: Array.from({ length: 6 }, (_, i) => [6 * k + i, 30]),
    })),
    { ends, alone, floor, takes } = split(cranes, { apart: 3, hop: 180, rest: 2100 });
  assert.deepEqual([ends, floor, takes], [alone, alone, []]);
});
