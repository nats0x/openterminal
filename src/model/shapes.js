// Shapes of quay to begin with, the yard that goes with each one and the changes that keep a
// drawn terminal attached to its quay.
import { blockDepth, drawLimits } from "./drawing.js";
import { pick } from "./fleet.js";
import { apronZ, conflicts, landOf, outline, quayRoads, stretches, widthOf } from "./front.js";
import {
  fits,
  gateWidth,
  limits,
  maxCranes,
  misfits,
  moor,
  railInset,
  rowsPerBlock,
  setback,
  terminal,
} from "./layout.js";
import { railSite } from "./rail.ts";

const quay = (length, berth = true) => ({ length, dir: 0, berth }),
  inland = (length) => ({ length, dir: 1, berth: true }),
  out = (length) => ({ length, dir: -1, berth: true });
export const shapes = {
  straight: () => [quay(620)],
  corner: () => [quay(620), inland(340)],
  dock: () => [quay(300), inland(320), quay(170, false), out(320), quay(300)],
  docks: () => [
    quay(180, false),
    inland(320),
    quay(170, false),
    out(320),
    quay(200, false),
    inland(320),
    quay(170, false),
    out(320),
    quay(180, false),
  ],
  mixed: () => [quay(520), inland(320), quay(170, false), out(320), quay(180, false)],
  pier: () => [quay(340), out(320), quay(140, false), inland(320), quay(340)],
};
const column = 205; // metres between streets, more or less

// Streets, blocks, gate and tracks behind a quay of any shape. Every wall has a street that
// goes on inland from its road; between them there are rows of blocks, in pairs. The first
// rows fill the land between the docks and the `bands` run behind all of them.
export function yard(front, { road: R, bands, lanes, tracks }) {
  const half = widthOf(front) / 2,
    points = outline(front),
    land = landOf(points, 0),
    own = quayRoads(front, R),
    deep = Math.min(...points.map((p) => p[1])),
    spine = deep + apronZ,
    level = (a, b) => Math.min(...land.filter((l) => l[0] < b && l[2] > a).map((l) => l[3])),
    one = blockDepth(rowsPerBlock);
  const ends = own.filter((r) => r.x !== undefined).map((r) => ({ x: r.x, to: r.from }));
  for (const [end, x] of [
    [front[0], 4 + R / 2 - half],
    [front.at(-1), half - 4 - R / 2],
  ])
    if (!end.dir) ends.push({ x, to: level(x, x) + apronZ });
  ends.sort((a, b) => a.x - b.x);
  const aisles = ends.flatMap((a, i) => {
    const wide = (ends[i + 1]?.x ?? a.x) - a.x,
      n = Math.max(1, Math.round(wide / column));
    return Array.from({ length: n }, (_, k) => {
      const x = Math.round(a.x + (k * wide) / n);
      return k ? { x, to: level(x, x) + apronZ } : a;
    });
  });
  const [first, last] = [aisles[0].x, aisles.at(-1).x],
    roads = [],
    blocks = [],
    names = {};
  // Rows of one column from the Z of its top. The pairs share a letter with their neighbours.
  const stack = ({ x: a }, { x: b }, z, dir, letter) => {
    const w = b - a - R - 2 * setback;
    if (w < drawLimits.long[0]) return;
    names[letter] = (names[letter] ?? 0) + 1;
    blocks.push({
      name: String.fromCharCode(65 + letter) + String(names[letter]).padStart(2, "0"),
      x: (a + b) / 2,
      z: z - one / 2,
      w,
      rows: rowsPerBlock,
      tiers: 4,
      dir,
      turn: 0,
      mode: "manual",
    });
  };
  // Land between docks
  let group = null,
    letters = 0;
  for (const [i, a] of aisles.slice(0, -1).entries()) {
    const b = aisles[i + 1],
      z = level(a.x, b.x);
    if (group?.z !== z) group = { z, streets: [] };
    let top = z + apronZ - R / 2 - 1;
    const bottom = spine + R / 2 + 1;
    for (let k = 0; top - bottom >= one; k++) {
      stack(a, b, top, -1, k);
      if (top - bottom >= 2 * one) stack(a, b, top - one, 1, k);
      letters = Math.max(letters, k + 1);
      top -= 2 * one + R + 2;
      if (top - bottom < one) break;
      group.streets[k] ??= { z: top + 1 + R / 2, from: a.x, width: R };
      group.streets[k].to = b.x;
      if (!roads.includes(group.streets[k])) roads.push(group.streets[k]);
    }
  }
  // Behind the docks, the first street goes on from the roads of the quay.
  let from = first;
  for (const r of own.filter((r) => r.z === spine)) {
    if (r.from - from > 1) roads.push({ z: spine, from, to: r.from, width: R });
    from = r.to;
  }
  if (last - from > 1) roads.push({ z: spine, from, to: last, width: R });
  let top = spine - R / 2 - 1;
  for (let k = 0; k < bands; k++) {
    for (const [i, a] of aisles.slice(0, -1).entries())
      stack(a, aisles[i + 1], top, k % 2 ? 1 : -1, letters + (k >> 1));
    top -= one;
    if (k % 2 === 0 && k < bands - 1) continue;
    roads.push({ z: top - 1 - R / 2, from: first, to: last, width: R });
    top -= R + 2;
  }
  const rear = roads.at(-1).z,
    room = half - 38 - 10 * lanes,
    x = aisles
      .map((a) => a.x)
      .filter((v) => Math.abs(v) <= room)
      .sort((a, b) => Math.abs(a) - Math.abs(b))[0],
    gate = { x: x ?? 0, z: rear - R / 2 - 85, lanes },
    edge = rear - R / 2,
    rail = railSite(tracks, {
      half,
      edge,
      gate: { x: gate.x, width: gateWidth(lanes) },
      side: false,
      city: 0,
    });
  roads.push(...aisles.map(({ x, to }) => ({ x, from: rear, to, width: R })));
  return {
    roads,
    blocks,
    zones: [],
    gate,
    rail: { tracks: rail ? tracks : 0, z: edge - railInset, dir: rail?.dir ?? -1 },
  };
}
// One ship for every 300 m of each quay, as long as it can be.
function fleet(plan) {
  const quays = stretches(plan.front, plan.road),
    land = landOf(outline(plan.front), plan.gate.z),
    used = new Set(plan.blocks.map((b) => b.name)),
    lines = [2, 0, 5, 1, 3, 4, 6, 7];
  const works = (ships) => {
    const p = { ...plan, ships };
    if (!fits(p)) return false;
    const { narrow, corner } = conflicts(moor(p, quays), land);
    return !narrow.length && !corner.length;
  };
  function add(ships, q, x, room) {
    const line = lines[ships.length % 8],
      longest = Math.min(300, Math.floor((room - 70) / 10) * 10);
    for (let length = longest; length >= limits.shipLength[0]; length -= 10)
      for (let n = Math.min(3, maxCranes(length)); n > (length < 150 ? 0 : 1); n--)
        for (let far = 0; far <= room / 2; far += 10)
          for (const at of far ? [x - far, x + far] : [x]) {
            const name = pick(line, length, used) ?? `Buque ${ships.length + 1}`,
              cranes = Array.from({ length: n }, (_, i) => ({ loading: i % 2 === 1, on: true })),
              next = [...ships, { name, length, x: Math.round(at), line, cranes, quay: q.index }];
            if (!works(next)) continue;
            used.add(name.toUpperCase());
            return next;
          }
    return ships;
  }
  let ships = [];
  // The walls first: their ships need more room to come in than the others.
  const order = quays.filter((q) => q.berth).sort((a, b) => Math.abs(b.dir) - Math.abs(a.dir));
  for (const q of order) {
    const n = Math.min(3, Math.max(1, Math.round(q.length / 300)));
    for (let k = 0; k < n && ships.length < limits.ships[1]; k++)
      ships = add(ships, q, ((k + 0.5) * q.length) / n, q.length / n);
  }
  // Every crane needs a block and the gate, another one.
  while (ships.flatMap((s) => s.cranes).length >= plan.blocks.length) {
    const most = ships.reduce((a, s) => (s.cranes.length >= a.cranes.length ? s : a));
    if (most.cranes.length > 1) most.cranes.pop();
    else ships.splice(ships.indexOf(most), 1);
  }
  return ships.sort((a, b) => a.quay - b.quay || a.x - b.x);
}
// A whole terminal behind a quay
export function compose(front, { road = 16, bands = 4, lanes = 3, tracks = 2, queue = 2 } = {}) {
  let made = yard(front, { road, bands, lanes, tracks });
  while (62 - made.gate.z > drawLimits.depth[1] && bands > 2)
    made = yard(front, { road, bands: --bands, lanes, tracks });
  const plan = { version: 4, quay: widthOf(front), road, side: 0, front, queue, ...made };
  return { ...plan, ships: fleet(plan) };
}

// The same terminal with its quay as a chain, which is what the editor changes. A side quay
// becomes a wall, and the streets that reached its road go on to the new one.
export function chained(plan) {
  if (plan.front) return plan;
  const { side, berths, half } = terminal(plan),
    p = structuredClone(plan),
    wide = plan.quay + (side ? 45 : 0),
    dx = (plan.quay - wide) / 2,
    guest = berths.find((b) => b.frame.angle);
  p.front = [quay(wide), ...(side ? [inland(side.length)] : [])];
  p.quay = wide;
  p.side = 0;
  p.ships = p.ships.map((s) => ({ ...s, x: s.x + half, quay: 0 }));
  if (guest) {
    const { name, length, x, line, cranes } = guest;
    p.ships.push({
      name,
      length,
      x: Math.round(x),
      line,
      cranes: cranes.map(({ on, loading }) => ({ on, loading })),
      quay: 1,
    });
  }
  if (!side) return p;
  for (const r of p.roads)
    if (r.x === undefined && r.to > half - 5 - p.road / 2 && -r.z < side.length + 26)
      r.to = wide / 2 + apronZ - dx;
  slide(
    p,
    (x) => x + dx,
    (z) => z,
  );
  return p;
}
function slide(p, x, z) {
  for (const o of [...p.blocks, ...p.zones, p.gate]) [o.x, o.z] = [x(o.x), z(o.z)];
  p.rail.z = z(p.rail.z);
  for (const r of p.roads)
    if (r.x === undefined) [r.z, r.from, r.to] = [z(r.z), x(r.from), x(r.to)];
    else [r.x, r.from, r.to] = [x(r.x), z(r.from), z(r.to)];
}
// Changes the chain of a plan with `fn`, which gets a copy to change and may give another one,
// where a stretch cut in two keeps its first and its last part.
// What is next to each end of a stretch goes with it, the yard behind the docks stays behind
// them, and the streets that reached the road of the quay still do.
export function reshape(p, fn) {
  const before = p.front.map((s, was) => ({ ...s, was })),
    copy = structuredClone(before),
    after = fn(copy) ?? copy,
    [old, now] = [before, after].map(outline),
    depth = (points) => Math.min(...points.map((q) => q[1])) + apronZ,
    place = (s) => after.findIndex((o) => o.was === s.was),
    end = (s) => after.findLastIndex((o) => o.was === s.was);
  const same = before.find((s) => !s.dir && after[place(s)]?.dir === 0),
    dz = same ? now[place(same)][1] - old[same.was][1] : 0,
    inner = depth(now) - depth(old);
  // How far each end of the stretches along the front has gone
  const ends = before.flatMap((s) => {
    const k = place(s);
    if (s.dir || after[k]?.dir !== 0) return [];
    const [a, b] = [old[s.was][0], old[s.was + 1][0]];
    return [
      { x: (a + b) / 2, by: now[k][0] - a },
      { x: b, by: now[end(s) + 1][0] - b },
    ];
  });
  const level = (points, x) => landOf(points, 0).find(([a, , b]) => x >= a && x <= b)?.[3],
    joined = p.roads.filter((r) => r.x !== undefined && r.to === level(old, r.x) + apronZ);
  slide(
    p,
    (x) => x + ((ends.find((e) => x <= e.x) ?? ends.at(-1))?.by ?? 0),
    (z) => z + (z < depth(old) + 1 ? inner : dz),
  );
  for (const r of joined) r.to = (level(now, r.x) ?? r.to - apronZ) + apronZ;
  p.ships = p.ships.flatMap((s) => {
    const own = before[s.quay],
      cut = s.x > after[place(own)]?.length,
      quay = cut ? end(own) : place(own),
      x = cut ? s.x - own.length + after[quay].length : s.x;
    return after[quay]?.berth ? [{ ...s, quay, x }] : [];
  });
  p.front = after.map(({ was, ...s }) => s);
  p.quay = widthOf(after);
}
// The plan seen in a mirror: what was on the left goes to the right.
export function mirror(p) {
  slide(
    p,
    (x) => -x,
    (z) => z,
  );
  for (const r of p.roads) if (r.x === undefined) [r.from, r.to] = [r.to, r.from];
  for (const b of p.blocks) if (b.turn) b.dir *= -1;
  p.rail.dir *= -1;
  for (const s of p.ships) {
    s.x = p.front[s.quay].length - s.x;
    s.quay = p.front.length - 1 - s.quay;
  }
  p.front = p.front.map((s) => ({ ...s, dir: s.dir && -s.dir })).reverse();
  // A ship is not the same from both ends, so the bollards may ask it to move a little.
  for (const quay of new Set(misfits(p).map((s) => s.quay))) {
    const own = p.ships.filter((s) => s.quay === quay).sort((a, b) => a.x - b.x);
    for (const [i, s] of own.entries()) {
      const free = () => fits({ ...p, ships: own.slice(0, i + 1) });
      for (s.x = 0; !free() && s.x < p.front[quay].length; ) s.x++;
    }
  }
}
