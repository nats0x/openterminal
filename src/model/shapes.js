// Shapes of quay to begin with, the yard that goes with each one and the changes that keep a
// drawn terminal attached to its quay.
import { blockDepth, drawLimits, problems, reached } from "./drawing.js";
import { pick } from "./fleet.js";
import { apronZ, conflicts, landOf, outline, quayRoads, stretches, widthOf } from "./front.js";
import {
  fits,
  gateWidth,
  insetOf,
  limits,
  maxCranes,
  misfits,
  moor,
  rowsPerBlock,
  setback,
  terminal,
} from "./layout.js";
import { railSite } from "./rail.ts";

// Stretch along the front, of so many metres. Without `berth` no ship moors there.
const quay = (length, berth = true) => ({ length, dir: 0, berth }),
  // Wall that goes inland, with ships
  inland = (length) => ({ length, dir: 1, berth: true }),
  // and one that comes out to sea
  out = (length) => ({ length, dir: -1, berth: true });
export const shapes = {
  // The same quay as the example
  straight: () => [quay(620)],
  // L: a wall goes inland on the right side of the terminal
  corner: () => [quay(620), inland(340)],
  // U: a dock 170 m wide and 320 m deep between two quays
  dock: () => [quay(300), inland(320), quay(170, false), out(320), quay(300)],
  // Two U, with ships only along their walls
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
  // A straight quay with a dock on its right
  mixed: () => [quay(520), inland(320), quay(170, false), out(320), quay(180, false)],
  // A pier that goes out to sea between two quays, with ships on both sides
  pier: () => [quay(340), out(320), quay(170, false), inland(320), quay(340)],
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
    // Clear of the roads of the quays that are almost as far inland
    spine = own.reduceRight(
      (z) => (own.some((r) => r.z !== z && r.z - z < R + 2) ? z - R - 2 : z),
      deep + apronZ,
    ),
    // Edge of the land between two X: the Z of the quay that is furthest inland there
    level = (a, b) => Math.min(...land.filter((l) => l[0] < b && l[2] > a).map((l) => l[3])),
    // Z where a street at x meets the road of its quay
    reach = (x) => level(x - R / 2, x + R / 2) + apronZ,
    one = blockDepth(rowsPerBlock),
    pair = 2 * one + R + 2;
  const ends = own.filter((r) => r.x !== undefined).map((r) => ({ x: r.x, to: r.from }));
  for (const [end, x] of [
    [front[0], 4 + R / 2 - half],
    [front.at(-1), half - 4 - R / 2],
  ])
    if (!end.dir) ends.push({ x, to: reach(x) });
  ends.sort((a, b) => a.x - b.x);
  // Streets towards the gate: the ones in `ends` and others between them, every 205 m or so
  const aisles = ends.flatMap((a, i) => {
    const wide = (ends[i + 1]?.x ?? a.x) - a.x,
      n = Math.max(1, Math.round(wide / column));
    return Array.from({ length: n }, (_, k) => {
      const x = Math.round(a.x + (k * wide) / n);
      return k ? { x, to: reach(x) } : a;
    });
  });
  const [first, last] = [aisles[0].x, aisles.at(-1).x],
    roads = [],
    blocks = [],
    names = {};
  // Adds one block between two streets, from the Z of its top, unless it is under 70 m long. The
  // pairs share a letter with their neighbours.
  const stack = ({ x: a }, { x: b }, z, dir, letter) => {
    const w = b - a - R - 2 * setback;
    if (w < 70) return;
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
    if (group?.z !== z) {
      // The streets of the group before go on through this one, or keep apart. They always keep
      // apart from the roads of the quays next to them.
      let n = i + 1;
      while (n < aisles.length - 1 && level(aisles[n].x, aisles[n + 1].x) === z) n++;
      const sides = [a.x, aisles[n].x],
        before = (group?.streets ?? []).map((r) => r.z),
        roadsBy = own
          .filter((r) => r.x === undefined)
          .filter((r) => sides.some((x) => Math.abs(r.from - x) < 1 || Math.abs(r.to - x) < 1))
          .map((r) => r.z),
        first = z + apronZ - pair,
        // Whether two streets along the front, given by their Z, leave 2 m or more between them
        apart = (a, b) => Math.abs(a - b) > R + 1.99,
        // Whether it is all like that with the streets of the group `gap` metres further inland
        clear = (gap) => {
          for (let s = first - gap; s - R - 2 - one >= spine; s -= pair)
            if (
              !roadsBy.every((r) => apart(s, r)) ||
              !before.every((r) => apart(s, r) || Math.abs(s - r) < 0.01)
            )
              return false;
          return true;
        },
        gaps = [...before, ...roadsBy].flatMap((r) =>
          [-R - 2, 0, R + 2].map((d) => (((first - r + d) % pair) + pair) % pair),
        ),
        gap = [0, ...gaps.sort((a, b) => a - b)].find(clear) ?? 0;
      group = { z, top: z + apronZ - R / 2 - 1 - gap, streets: [], old: group?.streets ?? [] };
    }
    let { top } = group;
    const bottom = spine + R / 2 + 1;
    for (let k = 0; top - bottom >= one; k++) {
      stack(a, b, top, -1, k);
      if (top - bottom >= 2 * one) stack(a, b, top - one, 1, k);
      letters = Math.max(letters, k + 1);
      top -= pair;
      if (top - bottom < one) break;
      const at = top + 1 + R / 2;
      group.streets[k] ??= group.old.find((r) => Math.abs(r.z - at) < 0.01) ?? {
        z: at,
        from: a.x,
        width: R,
      };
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
      shore: 0,
    });
  roads.push(...aisles.map(({ x, to }) => ({ x, from: rear, to, width: R })));
  return {
    roads,
    blocks,
    zones: [],
    gate,
    rail: { tracks: rail ? tracks : 0, z: edge - insetOf(tracks), dir: rail?.dir ?? -1 },
  };
}
// Ships of the plan and new ones for the quays whose index `own` accepts, as long as they can be up
// to 300 m. A quay gets one for every 300 m, from one to three with the ones it had, and the plan
// eight at most. Cranes without a block go, and then ships.
function fleet(plan, own) {
  const quays = stretches(plan.front, plan.road),
    joints = new Map(terminal({ ...plan, ships: [] }).quays.map((q) => [q.name, q.joints])),
    land = landOf(outline(plan.front), plan.gate.z),
    used = new Set([...plan.blocks, ...plan.zones, ...plan.ships].map((b) => b.name.toUpperCase())),
    lines = [2, 0, 5, 1, 3, 4, 6, 7];
  // Whether the list fits on the quays and on the water, and its last ship has streets for its
  // trucks on both sides of the cranes
  const works = (ships) => {
    const p = { ...plan, ships };
    if (!fits(p)) return false;
    const berths = moor(p, quays),
      { quay, x, columns } = berths.find((b) => b.name === ships.at(-1).name),
      { narrow, corner } = conflicts(berths, land);
    return (
      !narrow.length &&
      !corner.length &&
      reached(
        joints.get(quay),
        columns.map((c) => x + 12.8 * c),
      )
    );
  };
  // The list with one more ship near x on the quay q, the longest that finds place in its `room`
  // metres, with three cranes at most. The same list when none does
  function add(ships, q, x, room) {
    const line = lines[ships.length % 8],
      longest = Math.min(300, Math.floor((room - 70) / 10) * 10);
    for (let length = longest; length >= limits.shipLength[0]; length -= 10)
      for (let n = Math.min(3, maxCranes(length)); n > (length < 150 ? 0 : 1); n--)
        for (let far = 0; far <= room; far += 10)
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
  let { ships } = plan;
  // The walls first: their ships need more room to come in than the others.
  const order = quays
    .filter((q) => q.berth && own(q.index))
    .sort((a, b) => Math.abs(b.dir) - Math.abs(a.dir));
  for (const q of order) {
    const n = Math.min(3, Math.max(1, Math.round(q.length / 300)));
    for (
      let k = ships.filter((s) => s.quay === q.index).length;
      k < n && ships.length < limits.ships[1];
      k++
    )
      ships = add(ships, q, ((k + 0.5) * q.length) / n, q.length / n);
  }
  // Every crane needs a block and the gate, another one.
  while (ships.length > 1 && ships.flatMap((s) => s.cranes).length >= plan.blocks.length) {
    const most = ships.reduce((a, s) => (s.cranes.length >= a.cranes.length ? s : a));
    if (most.cranes.length > 1) most.cranes.pop();
    else ships.splice(ships.indexOf(most), 1);
  }
  return ships.sort((a, b) => a.quay - b.quay || a.x - b.x);
}
// The yard, with fewer `bands` when the terminal would be over 1200 m deep, but two at least
function fitted(front, { road = 16, bands = 4, lanes = 3, tracks = 2 }) {
  let made = yard(front, { road, bands, lanes, tracks });
  while (62 - made.gate.z > drawLimits.depth[1] && bands > 2)
    made = yard(front, { road, bands: --bands, lanes, tracks });
  return made;
}
// A whole terminal behind a quay
export function compose(front, options = {}) {
  const { road = 16, queue = 2 } = options,
    made = fitted(front, options),
    plan = { version: 4, quay: widthOf(front), road, side: 0, front, queue, ...made, ships: [] };
  return { ...plan, ships: fleet(plan, () => true) };
}
// After a change in the quay, the yard of p is laid again, without its zones, when a piece of the
// old one is in the way or the terminal gets over 1200 m deep. Returns whether it has been.
export function settle(p, before) {
  // Texts of the problems of the yard that stop the plan. Ships and quay do not count.
  const wrongs = (q) =>
      problems(terminal(q))
        .filter((o) => o.stop && ["roads", "blocks", "zones", "rail", "gate"].includes(o.kind))
        .map((o) => `${o.kind} ${o.index} ${o.text}`),
    old = new Set(before ? wrongs(before) : []);
  if (62 - p.gate.z <= drawLimits.depth[1] && wrongs(p).every((one) => old.has(one))) return false;
  const { cranes } = p.rail;
  Object.assign(
    p,
    fitted(p.front, {
      road: Math.min(limits.road[1], Math.round(p.road)),
      lanes: p.gate.lanes,
      tracks: p.rail.tracks,
    }),
  );
  if (cranes !== undefined) p.rail.cranes = cranes;
  return true;
}
// Gives p ships on the stretches that have just been drawn, whose indexes are `fresh`, and on the
// ones whose ship no longer fits, which goes.
export function crew(p, fresh) {
  const own = new Set(fresh);
  for (let k = p.ships.length; k > 0; k--) {
    const bad = problems(terminal(p)).find((o) => o.stop && o.kind === "ships");
    if (!bad) break;
    own.add(p.ships.splice(bad.index, 1)[0].quay);
  }
  p.ships = fleet(p, (index) => own.has(index));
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
// Moves all that is in the yard of p, with a function for X and another for Z. The quay and its
// ships stay.
function slide(p, x, z) {
  for (const o of [...p.blocks, ...p.zones, p.gate]) [o.x, o.z] = [x(o.x), z(o.z)];
  p.rail.z = z(p.rail.z);
  for (const r of p.roads)
    if (r.x === undefined) [r.z, r.from, r.to] = [z(r.z), x(r.from), x(r.to)];
    else [r.x, r.from, r.to] = [x(r.x), z(r.from), z(r.to)];
}
// Changes the chain of a plan with `fn`, which gets a copy to change and may give another one,
// where a stretch cut in two keeps its first and its last part. Returns the indexes of the new
// stretches and of that last part. What is next to each end of a stretch goes with it, the yard
// behind the docks stays behind them, and the streets that reached the road of the quay still do.
export function reshape(p, fn) {
  const before = p.front.map((s, was) => ({ ...s, was })),
    copy = structuredClone(before),
    after = fn(copy) ?? copy,
    [old, now] = [before, after].map(outline),
    // Z of the road of the quay that is furthest inland
    depth = (points) => Math.min(...points.map((q) => q[1])) + apronZ,
    // Index in `after` of a stretch, or of its first part when it has been cut. -1 if it is gone
    place = (s) => after.findIndex((o) => o.was === s.was),
    // and of its last part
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
  // Z of the quay in front of x, or undefined beyond the sides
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
  return after.flatMap((s, i) => (s.was === undefined || i > place(s) ? [i] : []));
}
// Turns p, whose quay has to be a chain, into its mirror image: what was on the left goes to the
// right.
export function mirror(p) {
  slide(
    p,
    (x) => -x,
    (z) => z,
  );
  for (const r of p.roads) if (r.x === undefined) [r.from, r.to] = [r.to, r.from];
  for (const b of p.blocks) {
    if (b.turn) b.dir *= -1;
    else for (const k of ["cold", "transfer"]) if (b[k]) b[k] = { lo: b[k].hi, hi: b[k].lo };
  }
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
      // Whether this ship fits with the ones on its left
      const free = () => fits({ ...p, ships: own.slice(0, i + 1) });
      for (s.x = 0; !free() && s.x < p.front[quay].length; ) s.x++;
    }
  }
}
