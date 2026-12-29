// Shapes of quay to begin with, the yard that goes with each one and the changes that keep a
// drawn terminal attached to its quay.
import { addPregate, dropPregate, entriesOf, movePregate, seatPregate } from "./circuit.js";
import {
  blockDepth,
  drawLimits,
  meet,
  overWater,
  pieces,
  problems,
  reached,
  slack,
} from "./drawing.js";
import { pick } from "./fleet.js";
import {
  apronZ,
  bend,
  conflicts,
  edgeOf,
  landOf,
  outline,
  partsOf,
  quayRoads,
  stretches,
  strip,
  widthOf,
} from "./front.js";
import { across, aside, gateWidth } from "./gates.js";
import {
  fits,
  insetOf,
  laneInset,
  limits,
  maxCranes,
  misfits,
  moor,
  rowsPerBlock,
  setback,
  terminal,
} from "./layout.js";
import { inside } from "./polygon.js";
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
function yard(front, { road: R, bands, lanes, tracks }) {
  const half = widthOf(front) / 2,
    points = outline(front),
    land = partsOf(landOf(points, Math.min(...points.map((p) => p[1])) - 1)),
    own = quayRoads(front, R),
    deep = Math.min(...points.map((p) => p[1])),
    // Clear of the roads of the quays that are almost as far inland
    spine = own.reduceRight(
      (z) => (own.some((r) => r.z !== z && r.z - z < R + 2) ? z - R - 2 : z),
      deep + apronZ,
    ),
    // Edge of the land between two X: the Z of the quay that is furthest inland there
    level = (a, b) => edgeOf(land, a, b),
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
    more = entry(
      half,
      rear,
      aisles.map((a) => a.x),
      { road: R, lanes, tracks },
    );
  roads.push(...aisles.map(({ x, to }) => ({ x, from: rear, to, width: R })));
  return { roads, blocks, ...more };
}
// Corners of the quays, or of their roads, without the ends that go inland at the sides of the terminal
const withoutSides = (points) =>
  points.slice(
    points[0][1] < points[1][1] ? 1 : 0,
    points.at(-1)[1] < points.at(-2)[1] ? -1 : undefined,
  );
// Name of block n of a letter: A01, A02… and after the Z, AA01
const nameOf = (letter, n) =>
  (letter < 26 ? "" : String.fromCharCode(64 + Math.floor(letter / 26))) +
  String.fromCharCode(65 + (letter % 26)) +
  String(n).padStart(2, "0");
// The same behind a quay at any angle, that goes back or that is very long. Rows of blocks along the
// front go from one end of the land to the other, in pairs with a street between them, and they are
// cut at the roads of the quays and by a street towards the gate every `column` metres.
function terraces(front, { road: R, bands, lanes, tracks, column, rows }) {
  const own = quayRoads(front, R),
    half = widthOf(front) / 2,
    // Middle of the roads of the quays, from one side of the terminal to the other
    chain = [own[0].ends[0], ...own.map((r) => r.ends[1])],
    // How far the paving gets into the land behind the corners of the quays that go in
    line = outline(front),
    tips = own.slice(1).flatMap((r, i) => {
      const [c, q] = [chain[i + 1], line[r.first]],
        reach = strip(R) / -apronZ;
      return bend(front[r.first - 1].dir, front[r.first].dir) < 0
        ? [[c, c.map((v, k) => q[k] + (v - q[k]) * reach)]]
        : [];
    }),
    // Without rows behind the quays, the ones that go inland at the sides get to the fence. Ends of
    // their roads in `chain`, and Z of the last street that leaves them that far.
    sides = bands ? [] : [0, chain.length - 1].filter((i) => chain[i][1] < chain[i ? i - 1 : 1][1]),
    end = Math.min(...sides.map((i) => line.at(i && -1)[1])) - strip(R),
    stop = end + toFence + R / 2,
    deep = Math.min(
      ...(bands ? chain : withoutSides(chain)).map((p) => p[1]),
      ...tips.map(([, p]) => p[1] + R / 2),
    ),
    one = blockDepth(rows),
    apart = R + 2,
    narrow = 70 + 2 * setback + R; // between two streets with the shortest block
  // Z of the streets along the front, and rows of blocks. The streets that go on from the road of a
  // quay and the one behind all of them come first, and then the rows that fit between them.
  const lines = [],
    list = [];
  let at = apronZ,
    letter = 0;
  // Rows from Z = `top` inland, in pairs, `most` or until `bottom`. Returns the Z where they end.
  const lay = (top, bottom, most = Infinity) => {
    let z = top;
    for (let k = 0; k < most && z - bottom >= one; k++) {
      list.push({ top: z, dir: k % 2 ? 1 : -1, letter: letter + (k >> 1) });
      z -= one;
      if (k % 2 === 0 || k === most - 1 || (most === Infinity && z - bottom < apart + one))
        continue;
      lines.push(z - apart / 2);
      z -= apart;
    }
    letter = 1 + Math.max(-1, ...list.map((r) => r.letter));
    return z;
  };
  const fixed = own.filter((r) => r.z !== undefined && !r.way && !r.inland).map((r) => r.z);
  for (const z of [...new Set([...fixed, deep])].sort((a, b) => b - a)) {
    if (at - z >= apart) lay(at - apart / 2, z + apart / 2);
    else if (lines.at(-1) === at) lines.pop();
    lines.push(z);
    at = z;
  }
  const top = at - apart / 2,
    low = bands ? lay(top, -Infinity, bands) : lay(top, stop + apart / 2),
    rear = low < top ? low - apart / 2 : at;
  if (rear === at) lines.pop();
  // The roads that go on past the last street count up to there.
  for (const i of sides) {
    const [[x, z], [u, w]] = [chain[i], chain[i ? i - 1 : 1]];
    if (z < rear) chain[i] = [x + ((u - x) * (rear - z)) / (w - z), rear];
  }
  const [first, last] = [chain[0], chain.at(-1)],
    behind = [last, first].filter((p) => p[1] > rear).map((p) => [p[0], rear]),
    ring = [...chain, ...behind],
    edges = [...ring.map((a, i) => [a, ring[(i + 1) % ring.length]]), ...tips].map(([a, b], i) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return {
        a,
        b,
        way: [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
        quay: i < own.length,
        tip: i >= ring.length,
      };
    });
  // Free places on the land for something along X between two Z, with k = 1, or along Z between two
  // X, with k = 0. Each one with its two ends and whether they are `open`, on a road that it can meet
  // at v or go on from. Roads that go almost the same way, and corners, stay `gap` metres away. `more`
  // are other ends.
  const room = (k, low, high, v, gap, more = []) => {
    const u = 1 - k,
      walls = edges.flatMap(({ a, b, way, quay, tip }) => {
        const steep = !tip && Math.abs(way[k]) > 0.3,
          by = gap - 0.01,
          [p, q] = a[k] < b[k] ? [a, b] : [b, a];
        if (q[k] < low - by || p[k] > high + by) return [];
        // The paving of a corner is no wall for a street that goes on from its road.
        if (tip && low === high && a[k] === v) return [];
        // Where it is at w, to the millimetre so that two that share a corner do
        const cut = (w) => {
            const f = q[k] - p[k] < 1e-6 ? [0, 1] : [(w - p[k]) / (q[k] - p[k])];
            return f.map((f) => Math.round(1e3 * (p[u] + f * (q[u] - p[u]))) / 1e3);
          },
          // The part of it that counts: a steep one that goes on past them, only between the two
          start = steep && p[k] < low - by ? low : Math.max(low - by, p[k]),
          end = steep && q[k] > high + by ? high : Math.min(high + by, q[k]),
          ends = [...cut(start), ...cut(end)],
          [from, to] = [Math.min(...ends), Math.max(...ends)],
          // Metres to the corners of the road of a quay, where nothing else meets it
          far = quay ? Math.min(v - p[k], q[k] - v) / Math.abs(way[k]) : Infinity;
        return [
          {
            from,
            to,
            // A block needs its street near both ends of its lane.
            open: !steep
              ? !tip && low === high && a[k] === v && b[k] === v
              : low < high
                ? far > 1 && to - from < 75
                : far >= apart,
            half: steep ? R / 2 / Math.abs(way[k]) : tip ? 1 : R / 2,
          },
        ];
      }),
      all = [...walls, ...more].sort((p, q) => p.from - q.from || q.open - p.open);
    const out = [];
    let before = null;
    for (const w of all) {
      if (before && w.from > before.to) {
        const [from, to] = [before.to, w.from],
          middle = [];
        middle[u] = (from + to) / 2;
        middle[k] = (low + high) / 2;
        // Between the paving of all of them. One at an angle may come further than the nearest.
        const free = [
          Math.max(...all.filter((o) => o.to <= from).map((o) => o.to + o.half)),
          Math.min(...all.filter((o) => o.from >= to).map((o) => o.from - o.half)),
        ];
        if (inside(ring, ...middle)) out.push({ from, to, free, ends: [before, w] });
      }
      if (!before || w.to > before.to || (w.to === before.to && w.open)) before = w;
    }
    return out;
  };
  // Free places for a street at v. An end that is not open goes back to the last one of `stops`.
  const street = (k, v, stops) =>
    room(k, v, v, v, apart).flatMap(({ from, to, ends }) => {
      const by = stops.filter((s) => s >= from && s <= to),
        a = ends[0].open ? from : Math.min(...by),
        b = ends[1].open ? to : Math.max(...by);
      return b - a > apart ? [{ from: a, to: b, width: R }] : [];
    });
  // X of the streets towards the gate: at the sides, going on from the walls, and others between them,
  // away from the corners of the quays
  const stops = [first[0], last[0]];
  for (const { x } of own
    .filter((r) => r.x !== undefined && !r.way)
    .sort((a, b) => a.from - b.from))
    if (stops.every((s) => Math.abs(s - x) >= narrow)) stops.push(x);
  stops.sort((a, b) => a - b);
  const corners = chain.map((p) => p[0]).filter((x) => !stops.includes(x)),
    aisles = [first, last]
      .filter((p) => p[1] > rear)
      .map(([x, z]) => ({ x, from: rear, to: z, width: R }));
  for (const [i, a] of stops.slice(0, -1).entries()) {
    const wide = stops[i + 1] - a,
      n = Math.max(
        1,
        Math.round(wide / column),
        Math.ceil(wide / (drawLimits.long[1] + narrow - 70)),
      );
    for (let k = i ? 0 : 1; k < n; k++) {
      let x = k ? Math.round(a + (k * wide) / n) : a;
      const near = k && corners.find((c) => Math.abs(c - x) < apart + 2);
      if (near) x = Math.round(near + (x < near ? -1 : 1) * (apart + 2));
      if (aisles.every((r) => Math.abs(r.x - x) >= apart))
        aisles.push(...street(0, x, [...lines, rear]).map((s) => ({ x, ...s })));
    }
  }
  const roads = [...aisles];
  for (const z of lines) {
    const by = aisles.filter((r) => r.from < z + 1 && r.to > z - 1).map((r) => r.x);
    roads.push(...street(1, z, by).map((s) => ({ z, ...s })));
  }
  // The last street goes on from the roads of the docks that are as far inland.
  let from = first[0];
  for (const r of own.filter((r) => r.z === rear && !r.way && !r.inland)) {
    if (r.from - from > 1) roads.push({ z: rear, from, to: r.from, width: R });
    from = r.to;
  }
  if (last[0] - from > 1) roads.push({ z: rear, from, to: last[0], width: R });
  const blocks = [],
    names = {};
  for (const { top, dir, letter } of list) {
    const [low, high] = [top - one, top],
      lane = dir < 0 ? high - laneInset : low + laneInset,
      cuts = aisles
        .filter((r) => r.from <= low + 1 && r.to >= high - 1)
        .map(({ x }) => ({ from: x, to: x, open: true, half: R / 2 }));
    for (const { free, ends } of room(1, low, high, lane, R / 2 + 1, cuts)) {
      const [a, b] = [free[0] + setback, free[1] - setback];
      if (!ends.every((e) => e.open) || b - a < 70 || b - a > drawLimits.long[1] + 60) continue;
      names[letter] = (names[letter] ?? 0) + 1;
      blocks.push({
        name: nameOf(letter, names[letter]),
        x: (a + b) / 2,
        z: top - one / 2,
        w: Math.min(b - a, drawLimits.long[1]),
        rows,
        tiers: 4,
        dir,
        turn: 0,
        mode: "manual",
      });
    }
  }
  const xs = aisles.map((r) => r.x),
    shut = [first, last].map((p) => p[1] <= rear);
  return {
    roads,
    blocks,
    ...entry(half, rear, xs, { road: R, lanes, tracks, first, last, shut, end }),
  };
}
// From the last street to the gate and to the fence
const toGate = 85,
  toFence = toGate + 62;
// Gate and tracks of a yard whose last street is at Z = `rear`, with the gate in front of the street
// nearest to the middle. `first` and `last` are where the roads of the quays at the sides get to that
// street, and `shut` whether each one goes on to the fence, which is at Z = `end` or further inland.
function entry(half, rear, xs, { road: R, lanes, tracks, first, last, shut = [], end = Infinity }) {
  const by = 38 + 10 * lanes,
    // Clear of the roads that go on to the fence
    beside = R / 2 + 2 + gateWidth(lanes) / 2,
    left = shut[0] ? first[0] + beside : by - half,
    right = shut[1] ? last[0] - beside : half - by,
    middle = (left + right) / 2,
    far = (v) => Math.abs(v - middle),
    x = xs.filter((v) => v >= left && v <= right).sort((a, b) => far(a) - far(b))[0],
    edge = rear - R / 2,
    gate = {
      x: x ?? Math.round(middle),
      z: Math.min(edge - toGate, Math.floor(end + 62)),
      lanes,
    },
    // The tracks leave on the side without ships.
    rail = railSite(shut[0] && shut[1] ? 0 : tracks, {
      half,
      edge,
      gate: { x: gate.x, width: gateWidth(lanes) },
      side: false,
      dir: shut[1] ? -1 : shut[0] ? 1 : undefined,
      shore: 0,
    });
  return {
    zones: [],
    gate,
    rail: { tracks: rail ? tracks : 0, z: edge - insetOf(tracks), dir: rail?.dir ?? -1 },
  };
}
// Ships of the plan and new ones for the quays whose index `own` accepts, as long as they can be up
// to 300 m. A quay gets one for every 300 m, from one to three with the ones it had, or more when it is
// very long, and the plan eight at most. Cranes without a block go, and then ships.
function fleet(plan, own) {
  const quays = stretches(plan.front, plan.road),
    { quays: made, parts } = terminal({ ...plan, ships: [] }),
    joints = new Map(made.map((q) => [q.name, q.joints])),
    used = new Set([...plan.blocks, ...plan.zones, ...plan.ships].map((b) => b.name.toUpperCase())),
    lines = [2, 0, 5, 1, 3, 4, 6, 7];
  // Whether the list fits on the quays and on the water, and its last ship has streets for its
  // trucks on both sides of the cranes
  const works = (ships) => {
    const p = { ...plan, ships },
      alone = { ...plan, ships: ships.slice(-1) };
    // By itself first, which takes much less when there is no way to that place
    if (!fits(p) || conflicts(moor(alone, quays, parts), parts).narrow.length) return false;
    const berths = moor(p, quays, parts),
      { quay, x, columns } = berths.find((b) => b.name === ships.at(-1).name),
      { narrow, corner } = conflicts(berths, parts);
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
      [least] = limits.shipLength,
      longest = Math.min(300, Math.floor((room - 70) / 10) * 10),
      // With one of so many metres and cranes at a place
      more = (length, n, at) => [
        ...ships,
        {
          name: pick(line, length, used) ?? `Buque ${ships.length + 1}`,
          ...{ length, x: Math.round(at), line },
          cranes: Array.from({ length: n }, (_, i) => ({ loading: i % 2 === 1, on: true })),
          quay: q.index,
        },
      ],
      // Whether the shortest one fits at a place. No other does where that one does not.
      open = new Map();
    for (let length = longest; length >= least; length -= 10)
      for (let n = Math.min(3, maxCranes(length)); n > (length < 150 ? 0 : 1); n--)
        for (let far = 0; far <= room; far += 10)
          for (const at of far ? [x - far, x + far] : [x]) {
            if (open.get(at) === false) continue;
            const next = more(length, n, at);
            if (!works(next)) {
              if (!open.has(at)) open.set(at, works(more(least, 1, at)));
              continue;
            }
            used.add(next.at(-1).name.toUpperCase());
            return next;
          }
    return ships;
  }
  let { ships } = plan;
  // The walls first: their ships need more room to come in than the others.
  const order = quays
    .filter((q) => q.berth && own(q.index))
    .sort((a, b) => Math.abs(b.dir) - Math.abs(a.dir));
  const has = (q) => ships.filter((s) => s.quay === q.index).length,
    // Ships that each one gets to
    wants = order.map(({ length: l }) =>
      Math.max(1, Math.min(l > 2400 ? Math.round(l / 400) : 3, Math.round(l / 300))),
    ),
    more = () => order.reduce((sum, q, i) => sum + Math.max(0, wants[i] - has(q)), 0);
  // When they are too many, the quay with the least metres for each ship does with one less.
  while (more() && ships.length + more() > limits.ships[1]) {
    const left = order.map((q, i) =>
      wants[i] > has(q) ? (q.length / wants[i]) * (wants[i] > 1 ? 1 : 1e4) : Infinity,
    );
    wants[left.indexOf(Math.min(...left))]--;
  }
  for (const [i, q] of order.entries())
    for (let k = has(q); k < wants[i]; k++)
      ships = add(ships, q, ((k + 0.5) * q.length) / wants[i], q.length / wants[i]);
  // Every crane needs a block and the gate, another one.
  while (ships.length > 1 && ships.flatMap((s) => s.cranes).length >= plan.blocks.length) {
    const most = ships.reduce((a, s) => (s.cranes.length >= a.cranes.length ? s : a));
    if (most.cranes.length > 1) most.cranes.pop();
    else ships.splice(ships.indexOf(most), 1);
  }
  return ships.sort((a, b) => a.quay - b.quay || a.x - b.x);
}
// Yards for a very large terminal: longer blocks and with more rows, until there are few enough
const sizes = [
  { column, rows: rowsPerBlock },
  { column: 300, rows: 6 },
  { column: 440, rows: 8 },
  { column: 440, rows: 10 },
];
// The yard that suits a quay. With more blocks than what fits in a plan, the ones furthest from the
// water go.
export function layYard(front, { road = 16, bands = 4, lanes = 3, tracks = 2 }) {
  const all = { road, bands, lanes, tracks },
    square = bands && front.every((s) => [0, 1, -1].includes(s.dir)),
    many = ({ blocks, roads }) => Math.max(blocks.length, roads.length) > drawLimits.items;
  let made = square && yard(front, all);
  for (const size of sizes) {
    if (made && !many(made)) break;
    made = terraces(front, { ...all, ...size });
  }
  // Behind a straight quay there are always some.
  if (!bands && !made.blocks.length) return layYard(front, { ...all, bands: 2 });
  made.blocks.splice(drawLimits.items);
  return made;
}
// A whole terminal behind a quay
export function compose(front, options = {}) {
  const { road = 16, queue = 2 } = options,
    made = layYard(front, options),
    plan = { version: 4, quay: widthOf(front), road, side: 0, front, queue, ...made, ships: [] };
  return { ...plan, ships: fleet(plan, () => true) };
}
// Whether there is ground at an X of the fence of a terminal for one more gate of so many lanes and
// for its way in: inside it, clear of its gates, of the water and of the roads of the quays, and with
// room for the tracks outside of the gates
function ground(G, lanes) {
  const { half, gates, R } = G,
    { fence, portal } = G.gate,
    { tracks, dir, z, cranes } = G.plan.rail,
    width = gateWidth(lanes),
    wide = width / 2 + aside,
    quays = pieces(G).filter((o) => o.kind === "quay"),
    dry = (box) => !overWater(G, box, slack) && !quays.some((q) => meet(q, { box }));
  return (x) =>
    Math.abs(x) <= half - wide &&
    gates.every((g) => Math.abs(x - g.x) >= (width + g.width) / 2 + 2 * aside) &&
    dry([x - wide, fence, x + wide, portal + 24]) &&
    dry([x - R, portal + 24, x + R, portal + 85]) &&
    (!tracks ||
      railSite(tracks, {
        ...{ half, edge: z + insetOf(tracks), gate: across([...gates, { x, width }]) },
        ...{ side: false, dir, shore: 0, cranes },
      }));
}
// Whole X on both sides of one, each time `by` metres further, up to the other end of a terminal
const around = (x, wide, by) =>
  Array.from({ length: Math.ceil((2 * wide) / by) }, (_, k) =>
    Math.round(x + (k % 2 ? 1 : -1) * by * Math.ceil(k / 2)),
  );
// Opens one more gate on the fence of p, at one of the X of a list that have ground for it: the first
// one that brings no warning or, without any, no problem that stops the plan. Each place costs a
// terminal(), so it tries a few. False without a place for it
function gateAt(p, gate, places) {
  const G = terminal(p),
    free = ground(G, gate.lanes),
    stops = (list) => list.filter((o) => o.stop).length,
    now = problems(G);
  let spot,
    tries = 16;
  for (const x of places) {
    if (!free(x)) continue;
    if (!tries--) break;
    const gates = [...(p.gates ?? []), { ...gate, x }],
      then = problems(terminal({ ...p, gates }));
    if (stops(then) > stops(now)) continue;
    const clean = then.length <= now.length;
    if (clean || !spot) spot = gates;
    if (clean) break;
  }
  if (spot) p.gates = spot;
  return Boolean(spot);
}
// Finds ground on the fence for the gates of p besides the first one, after laying its yard again: each
// one as near as it can to where it was. The ones without any go, and nobody leaves by them any more.
// Returns where the ones that stay were, by their places in entriesOf().
export function spread(p) {
  const { gates = [] } = p,
    stay = [0];
  delete p.gates;
  for (const [i, own] of gates.entries())
    if (gateAt(p, own, around(own.x, p.quay, 10))) stay.push(i + 1);
  for (const own of entriesOf(p)) {
    if (stay.includes(own.exit)) own.exit = stay.indexOf(own.exit);
    else delete own.exit;
  }
  return stay;
}
// Gives p, whose gates already have their place, the pre-gates of another plan, each one as far from its gate as
// it was. The ones that do not fit there go in front of it, if there is room. `were` has the gates of that plan,
// and `stay` where each gate of p was among them.
function follow(p, were, pregates, stay) {
  const { outside } = terminal(p),
    vias = stay.map((i) => were[i].via ?? []),
    // The first gate whose trucks go through one, by its place in entriesOf()
    userOf = (i) => entriesOf(p).findIndex((g) => g.via?.includes(i)),
    again = [];
  for (const [k, own] of entriesOf(p).entries()) if (vias[k].length) own.via = [...vias[k]];
  p.pregates = pregates.map((one, i) => {
    const k = userOf(i),
      by = k < 0 ? 0 : entriesOf(p)[k].x - were[stay[k]].x,
      piece = { ...one };
    movePregate(piece, outside, one.x + by, outside.fence - one.out);
    return piece;
  });
  // The ones of a gate that is gone
  for (let i = pregates.length - 1; i >= 0; i--)
    if (userOf(i) < 0 && were.some((g) => g.via?.includes(i))) dropPregate(p, i);
  for (let n = p.pregates?.length; n > 0; n--) {
    const G = terminal(p),
      [from, to = from] = G.gates.find((g) => g.blocked)?.blocked ?? [],
      bad = to ?? problems(G).find((o) => o.stop && o.kind === "pregates")?.index;
    if (bad === undefined) break;
    again.push(userOf(bad));
    dropPregate(p, bad);
  }
  for (const k of again) if (k >= 0) openPregate(p, k);
}
// Gives p, whose yard has just been laid, the kind of gate of another plan, with its way out, and the other
// gates and the pre-gates of that one. An exchange that finds no room there is left out.
export function sameGates(p, { gate, gates = [], pregates = [] }) {
  const { type, pregate, exit } = gate;
  if (pregate) p.gate.pregate = true;
  if (exit !== undefined) p.gate.exit = exit;
  // The gates find their place first, without the ways through the pre-gates.
  delete p.pregates;
  p.gates = gates.map(({ via, ...own }) => own);
  const stay = spread(p);
  if (pregates.length) follow(p, [gate, ...gates], pregates, stay);
  if (type) p.gate.type = type;
  if (type === "exchange" && !terminal(p).exchange) delete p.gate.type;
}
// Opens one more gate of two lanes on the fence of p, near the middle of the widest room that there is
// and in front of a street if it can. False without a place for it
export function openGate(p) {
  const all = [p.gate, ...(p.gates ?? [])],
    half = p.quay / 2,
    ends = [
      -half,
      ...all.flatMap(({ x, lanes }) => [-1, 1].map((d) => x + (d * gateWidth(lanes)) / 2)),
      half,
    ].sort((a, b) => a - b),
    rooms = all.concat(0).map((_, i) => [ends[2 * i], ends[2 * i + 1]]),
    [a, b] = rooms.reduce((best, r) => (r[1] - r[0] > best[1] - best[0] ? r : best)),
    middle = Math.round((a + b) / 2),
    far = (x) => Math.abs(x - middle),
    streets = p.roads.flatMap(({ x }) => x ?? []).sort((a, b) => far(a) - far(b));
  if (all.length > drawLimits.gates) return false;
  return gateAt(p, { lanes: 2, type: "canopy" }, [...streets, ...around(middle, p.quay, 20)]);
}
// Adds a pre-gate for the trucks of gate k of p, by its place in entriesOf(): in front of it or, without room
// there, to one side, where it brings nothing wrong and the trucks do not go back. False without a place
export function openPregate(p, k) {
  const G = terminal(p),
    { x, fence } = G.gates[k],
    now = problems(G).length;
  for (const aside of [0, -70, 70, -140, 140])
    for (const out of [160, 240, 320, 400, 480, 560]) {
      const seat = seatPregate(p, G.outside, { x: x + aside, z: fence - out }, k);
      if (!seat || seat.way.flat().some(({ h }) => h[1] < -0.01)) continue;
      const index = addPregate(p, seat.piece, k);
      if (problems(terminal(p)).length <= now) return true;
      dropPregate(p, index);
    }
  return false;
}
// After a change in the quay, the yard of p is laid again, without its zones, when a piece of the
// old one is in the way or the terminal gets too deep. Returns whether it has been.
export function settle(p, before) {
  // Texts of the problems of the yard that stop the plan. Ships and quay do not count.
  const wrongs = (q) =>
      problems(terminal(q))
        .filter(
          (o) => o.stop && ["roads", "blocks", "zones", "rail", "gate", "gates"].includes(o.kind),
        )
        .map((o) => `${o.kind} ${o.index} ${o.text}`),
    old = new Set(before ? wrongs(before) : []);
  if (62 - p.gate.z <= drawLimits.depth[1] && wrongs(p).every((one) => old.has(one))) return false;
  const { gate, gates } = p,
    { cranes } = p.rail,
    road = Math.min(limits.road[1], Math.round(p.road)),
    far = Math.max(gate.z, 62 - drawLimits.depth[1]);
  // The most rows that leave the gate where it is, or the fewest
  const lay = (bands) =>
      layYard(p.front, { road, bands, lanes: gate.lanes, tracks: p.rail.tracks }),
    // A quay that is too short has no blocks, and it is refused later.
    rowOf = ({ blocks: [b] }) => blockDepth(b?.rows ?? rowsPerBlock) + road / 2 + 1;
  let made = lay(4),
    bands = Math.max(0, 6 + Math.floor((made.gate.z - far) / rowOf(made)));
  for (;;) {
    made = lay(bands);
    const over = far - made.gate.z;
    if (over <= 1 || !bands) break;
    bands = Math.max(0, bands - Math.max(1, Math.floor(over / rowOf(made))));
  }
  Object.assign(p, made);
  if (cranes !== undefined) p.rail.cranes = cranes;
  sameGates(p, { gate, gates, pregates: p.pregates });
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
  for (const g of [...(p.gates ?? []), ...(p.pregates ?? [])]) g.x = x(g.x);
  p.rail.z = z(p.rail.z);
  if (p.rail.from !== undefined) for (const e of ["from", "to"]) p.rail[e] = x(p.rail[e]);
  if (p.back) p.back = { x: x(p.back.x), z: z(p.back.z) };
  for (const r of p.roads)
    if (r.angle) [r.x, r.z] = [x(r.x), z(r.z)];
    else if (r.x === undefined) [r.z, r.from, r.to] = [z(r.z), x(r.from), x(r.to)];
    else [r.x, r.from, r.to] = [x(r.x), z(r.from), z(r.to)];
}
// Where the middle of the roads of the quays crosses the line of a street or, for the ones that go
// along it, where they end. Each one with its road and how far along the street it is
const crossings = (roads, { x, z, angle }) =>
  roads.flatMap((road) => {
    // One at an angle does not follow the quays when they change.
    if (angle) return [];
    // Place in a point of what goes along the street, and of what goes across it
    const [k, u, v] = x === undefined ? [0, 1, z] : [1, 0, x],
      [p, q] = road.ends.toSorted((a, b) => a[u] - b[u]),
      long = q[u] - p[u];
    if (v < p[u] - 0.01 || v > q[u] + 0.01) return [];
    return long < 0.01
      ? [p, q].map((e) => ({ road, at: e[k] }))
      : [{ road, at: p[k] + ((v - p[u]) / long) * (q[k] - p[k]) }];
  });
// Changes the chain of a plan with `fn`, which gets a copy to change and may give another one,
// where a stretch cut in two keeps its first and its last part. Returns the indexes of the new
// stretches and of that last part. What is next to each end of a stretch goes with it, the yard
// behind the docks stays behind them, and the streets that reached the road of the quay still do.
export function reshape(p, fn) {
  const before = p.front.map((s, was) => ({ ...s, was })),
    copy = structuredClone(before),
    after = fn(copy) ?? copy,
    [old, now] = [before, after].map(outline),
    [oldRoads, newRoads] = [before, after].map((front) => quayRoads(front, p.road)),
    // Z of the road of the quay that is furthest inland. The ones at the sides have the yard beside
    // them and not behind.
    depth = (points) => Math.min(...withoutSides(points).map((q) => q[1])) + apronZ,
    // Index in `after` of a stretch, or of its first part when it has been cut. -1 if it is gone
    place = (s) => after.findIndex((o) => o.was === s.was),
    // and of its last part
    end = (s) => after.findLastIndex((o) => o.was === s.was),
    // Whether a stretch goes towards the right side of the terminal, at any angle
    onward = (s) => Math.abs(s?.dir) < 1;
  const same =
      before.find((s) => !s.dir && after[place(s)]?.dir === 0) ?? before.find((s) => place(s) >= 0),
    dz = same ? now[place(same)][1] - old[same.was][1] : 0,
    inner = depth(now) - depth(old);
  // How far each end of those stretches has gone, from left to right
  const ends = before
    .flatMap((s) => {
      const k = place(s);
      if (!onward(s) || !onward(after[k])) return [];
      const [a, b] = [old[s.was][0], old[s.was + 1][0]];
      return [
        { x: (a + b) / 2, by: now[k][0] - a },
        { x: b, by: now[end(s) + 1][0] - b },
      ];
    })
    .sort((a, b) => a.x - b.x);
  // Ends of streets that are on the road of a quay, with the stretches of that one
  const joined = p.roads.flatMap((r) =>
    ["from", "to"].flatMap((e) => {
      const own = crossings(oldRoads, r).filter(({ at }) => Math.abs(at - r[e]) < 0.02);
      return own.length ? [{ r, e, of: own.flatMap(({ road }) => [road.first, road.last]) }] : [];
    }),
  );
  // The pre-gates go with the first gate that uses them, and stay as far from it as they were.
  const guarded = (p.pregates ?? []).flatMap((one, i) => {
    const own = entriesOf(p).find((g) => g.via?.includes(i));
    return own ? [{ one, own, by: one.x - own.x }] : [];
  });
  slide(
    p,
    (x) => x + ((ends.find((e) => x <= e.x) ?? ends.at(-1))?.by ?? 0),
    (z) => z + (z < depth(old) + 1 ? inner : dz),
  );
  // The fence stays behind the quays at the sides.
  p.gate.z = Math.min(p.gate.z, Math.floor(Math.min(...now.map((q) => q[1])) - strip(p.road) + 62));
  for (const { r, e, of } of joined) {
    const all = crossings(newRoads, r),
      // A street towards the gate goes on to another quay when its own is no longer there.
      own = all.filter(({ road }) =>
        after.slice(road.first, road.last + 1).some((s) => of.includes(s.was)),
      ),
      [near] = (own.length || r.x === undefined ? own : all).sort(
        (a, b) => Math.abs(a.at - r[e]) - Math.abs(b.at - r[e]),
      );
    if (near) r[e] = near.at;
  }
  // The street that went on from a quay at a side is gone when that one gets to the last street.
  p.roads = p.roads.filter((r) => r.to - r.from > 1);
  p.ships = p.ships.flatMap((s) => {
    const own = before[s.quay],
      cut = s.x > after[place(own)]?.length,
      quay = cut ? end(own) : place(own),
      x = cut ? s.x - own.length + after[quay].length : s.x;
    return after[quay]?.berth ? [{ ...s, quay, x }] : [];
  });
  p.front = after.map(({ was, ...s }) => s);
  p.quay = widthOf(after);
  // Clear of the ends of the quay
  const most = p.quay / 2 - 45;
  for (const { one, own, by } of guarded) one.x = Math.min(most, Math.max(-most, own.x + by));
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
  for (const r of p.roads) {
    if (r.angle < -45) {
      // One that goes towards the quay still does.
      r.angle = -180 - r.angle;
      continue;
    }
    if (r.angle) {
      r.angle *= -1;
      [r.from, r.to] = [-r.to, -r.from];
    } else if (r.x === undefined) [r.from, r.to] = [r.to, r.from];
    else continue;
    if (r.flow) r.flow *= -1;
  }
  for (const b of p.blocks) {
    if (b.angle) b.angle *= -1;
    if (b.turn) b.dir *= -1;
    else for (const k of ["cold", "transfer"]) if (b[k]) b[k] = { lo: b[k].hi, hi: b[k].lo };
  }
  for (const g of p.pregates ?? []) g.turn = 0 - (g.turn ?? 0);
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
