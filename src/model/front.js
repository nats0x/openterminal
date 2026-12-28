// The quay as a chain of straight stretches, walked from the left end of the terminal with the
// water on the right. `dir` says where each one goes, in quarter turns: 0 along the front, 1
// inland, -1 out to sea, 2 back and any number in between. The furthest point out is at Z = 0 and
// the middle of the whole width at X = 0.
import { place } from "./motion.js";
import { common, cornersOf, frameOf, slabs, wrap } from "./polygon.js";
import { models } from "./shipmodels.js";
import { shipClass } from "./stowage.js";

export const apronZ = -26; // centre of the road that follows the quay
export const strip = (road) => road / 2 - apronZ; // ground that quay and road take
export const frontLimits = { stretches: 30, length: [40, 4000], pier: 80 };
const margin = 58; // from the first and the last crane to the ends of the road
const mouth = 70; // Z where the way of a ship into a dock is clear of the ones of the front
const quarter = Math.PI / 2;
const neat = (v) => Math.round(v * 1e6) / 1e6 + 0; // without the last figures of a sum

// Unit vector [x, z] along a stretch, exact when it is square to the front
export const heading = (dir) =>
  Number.isInteger(dir)
    ? [1 - Math.abs(dir), Math.abs(dir) === 2 ? 0 : 0 - dir]
    : [Math.cos(dir * quarter), -Math.sin(dir * quarter)];
// Quarter turns from one stretch to the next one, from -2 to 2. After a positive one the land has a
// corner that comes out, and after a negative one it is the water that goes in.
export const bend = (a, b) => ((((b - a + 2) % 4) + 4) % 4) - 2;
// Corners of the quay, from one end to the other.
export function outline(front) {
  let x = 0,
    z = 0;
  const points = [[x, z]];
  for (const { dir, length } of front) {
    const [dx, dz] = heading(dir);
    x += length * dx;
    z += length * dz;
    points.push([x, z]);
  }
  const [left, , right, out] = frameOf(points);
  return points.map(([x, z]) => [neat(x - (left + right) / 2), neat(z - out)]);
}
// Metres from one side of the terminal to the other
export function widthOf(front) {
  const [left, , right] = frameOf(outline(front));
  return right - left;
}
// Land behind the quay, whose corners are `line`: from its ends to the sides of the terminal, `half`
// metres from the middle or where the quay gets to, and down them to the fence. `wing` is the box of the
// ground that goes further back on one of them.
export function landOf(line, fence, half, wing) {
  const [left, , right] = half ? [-half, 0, half] : frameOf(line),
    [a, deep, b] = wing ?? [];
  return [
    ...line,
    [right, line.at(-1)[1]],
    ...(b === right
      ? [
          [right, deep],
          [a, deep],
          [a, fence],
        ]
      : [[right, fence]]),
    ...(a === left
      ? [
          [b, fence],
          [b, deep],
          [left, deep],
        ]
      : [[left, fence]]),
    [left, line[0][1]],
  ].filter(([x, z], i, all) => {
    const [u, w] = all.at(i - 1);
    return x !== u || z !== w;
  });
}
// Z of the edge of the land that is furthest inland between two X, or Infinity beyond the sides.
// `parts` are the ones of partsOf().
export const edgeOf = (parts, a, b) =>
  Math.min(
    ...parts.flatMap(({ points: [[x0, low], [x1], [, d], [, c]] }) => {
      // Only the land that goes on up to the fence
      if (x0 >= b || x1 <= a) return [];
      if (parts.some(({ points: [p] }) => p[0] === x0 && p[1] < low)) return [];
      const at = (x) => (x === x0 ? c : x === x1 ? d : c + ((x - x0) * (d - c)) / (x1 - x0));
      return [at(Math.max(a, x0)), at(Math.min(b, x1))];
    }),
  );
// Centre lines of the road along the quay, one for each straight run of stretches. A square one has
// `x` or `z`, and the others the point `x`, `z` in front of which the run begins, their `way` and
// where they start and end along it. `ends` are its first and its last point.
export function quayRoads(front, width) {
  const points = outline(front),
    edge = 4 + width / 2;
  // From the edge of the quay to the middle of the road
  const inward = (dir) => {
    const [dx, dz] = heading(dir);
    return [-apronZ * dz, apronZ * dx];
  };
  // Metres that the road of a stretch goes on past the end of the terminal, less than 0 when it ends
  // before it. `out` is 1 at the right end and -1 at the left one.
  const past = (dir, out) => {
    const [dx, dz] = heading(dir);
    return dx > 0 ? Math.min(-apronZ, (-edge + out * apronZ * dz) / dx) : -apronZ;
  };
  // Where the road turns behind corner k of the quay, or where it ends at the sides
  const corner = (k) => {
    const [a, b] = [front[k - 1]?.dir, front[k]?.dir],
      [x, z] = points[k];
    if (a === undefined || b === undefined) {
      const dir = a ?? b,
        out = b === undefined ? 1 : -1,
        [dx, dz] = heading(dir),
        [u, w] = inward(dir),
        s = out * past(dir, out);
      return [x + u + s * dx, z + w + s * dz];
    }
    const [[u, w], [p, q]] = [inward(a), inward(b)],
      k2 = 1 + (u * p + w * q) / apronZ ** 2;
    return [x + (u + p) / k2, z + (w + q) / k2];
  };
  const runs = [];
  for (const [i, { dir }] of front.entries())
    if (i && front[i - 1].dir === dir) runs.at(-1).last = i;
    else runs.push({ dir, first: i, last: i });
  // Two roads that follow each other share their corner. The square ones take the X or the Z of their
  // quay to the last figure.
  const turns = [0, ...runs.map((r) => r.last + 1)].map(corner);
  for (const [i, { dir, first }] of runs.entries()) {
    if (!Number.isInteger(dir)) continue;
    const k = dir % 2 ? 0 : 1;
    for (const p of [turns[i], turns[i + 1]]) p[k] = points[first][k] + inward(dir)[k];
  }
  return runs.map(({ dir, first, last }, i) => {
    const [a, b] = [turns[i], turns[i + 1]],
      base = { first, last, width, ends: [a, b] };
    if (Number.isInteger(dir))
      return dir % 2
        ? { ...base, x: a[0], from: Math.min(a[1], b[1]), to: Math.max(a[1], b[1]), inland: -dir }
        : {
            ...base,
            z: a[1],
            from: Math.min(a[0], b[0]),
            to: Math.max(a[0], b[0]),
            ...(dir && { inland: 1 }),
          };
    const way = heading(dir),
      [x, z] = points[first].map((v, k) => v + inward(dir)[k]),
      along = ([u, w]) => (u - x) * way[0] + (w - z) * way[1];
    return { ...base, x, z, way, from: along(a), to: along(b) };
  });
}
// Z where the quay ends on each side of the terminal. A wall goes on up to the edge of the road that
// comes round behind it.
export const quayEnds = (front, line, width) =>
  [
    [line[0], -front?.[0].dir],
    [line.at(-1), front?.at(-1).dir],
  ].map(([[, z], wall]) => (wall > 0.75 ? z - strip(width) : z));
// Name of bollard i of a quay, counting from 0: B01, B02…
export const bollardId = (i) => `B${String(i + 1).padStart(2, "0")}`;
// Stretches with their frame, X along each one from its beginning. All have bollards every 20 m
// and `lo` and `hi`, the ends of the room for the cranes. Where no ship berths `name` is empty.
export function stretches(front, width) {
  const points = outline(front),
    roads = quayRoads(front, width);
  let n = 0;
  // `road` is an index of quayRoads(). The row of bollards is centred, 2 m or more from each end.
  return front.map(({ dir, length, berth, name }, index) => {
    const [x, z] = points[index],
      road = roads.findIndex((r) => r.last >= index),
      { from, to, first: run, way } = roads[road],
      [dx, dz] = heading(dir),
      // Metres from the start of the run to the one of this stretch
      before = front.slice(run, index).reduce((sum, s) => sum + s.length, 0),
      ends = way
        ? [from - before, to - before]
        : [from, to].map((u) => (dir % 2 ? (u - z) * dz : (u - x) * dx)),
      count = Math.floor((length - 4) / 20) + 1,
      first = (length - 20 * (count - 1)) / 2;
    ends.sort((a, b) => a - b);
    if (berth) n++;
    return {
      index,
      dir,
      length,
      berth,
      name: berth ? name?.trim() || `Muelle ${n}` : "",
      frame: { x, z, angle: (dir * Math.PI) / 2 },
      start: 0,
      road,
      lo: ends[0] + margin,
      hi: ends[1] - margin,
      bollards: Array.from({ length: count }, (_, i) => ({ id: bollardId(i), x: first + 20 * i })),
    };
  });
}

// ---- Room to manoeuvre
// Beam in metres of the widest ship that takes a berth: that of its model or that of its length, as
// the ones of other carriers may have none. In the largest class it depends on the carrier.
const beamOf = ({ length, model }) =>
  length > 385 ? 61.5 : Math.max(shipClass(length).beam, models[model]?.beam ?? 0);
// Ships that cannot go straight from the fairway to their berth
export const inDock = ({ angle, z }) => Boolean(angle || z);
// Metres off the berth where a ship sails along its quay: past the ones moored on the side `way` of it,
// which is the one of the sea unless it is given
export function abeamOf(ship, ships, way = -Math.sign(ship.frame.angle)) {
  const outer = ships.filter((s) => s.quay === ship.quay && way * (s.x - ship.x) > 0);
  return outer.length ? Math.max(...outer.map(beamOf)) + 12 : 15;
}
// The line where the ships of the docks turn, clear of the ones at the front, and the breakwater, which
// leaves them room: its Z and how far it gets on both sides of a terminal of `half` metres each way
export function offing(ships, half) {
  const inner = ships.filter((s) => inDock(s.frame)),
    longest = Math.max(0, ...inner.map((s) => s.length)),
    lane = 75 + 0.51 * longest,
    // The ones that go along their quay may turn past the end of the terminal.
    turns = inner.filter((s) => s.along).map((s) => place(s.frame, s.x + s.along, 0).x);
  return (
    longest && {
      lane,
      tip: Math.max(276, lane + 0.51 * longest + 45),
      wide: Math.max(416, half + 106, ...turns.map((x) => Math.abs(x) + 0.51 * longest + 60)),
    }
  );
}
// A convex shape with the box around it, which tells most of the ones that are far apart
const solid = (points) => ({ points, box: frameOf(points) });
// The land, whose corners are `land`, in pieces for wayOut() and conflicts()
export const partsOf = (land) => slabs(land).map(solid);
// A box in the frame of a quay
const flat = (frame, u0, v0, u1, v1) =>
  solid(
    cornersOf([u0, v0, u1, v1]).map(([u, v]) => {
      const p = place(frame, u, v);
      return [p.x, p.z];
    }),
  );
// Metres that two of them share in the direction `across`, or 0
function shared(a, b, [dx, dz] = [1, 0]) {
  const [x, z] = [0, 1].map(
    (k) => Math.min(a.box[k + 2], b.box[k + 2]) - Math.max(a.box[k], b.box[k]),
  );
  if (!(x > 0.3 && z > 0.3)) return 0;
  const part = common(a.points, b.points);
  if (part.length < 3) return 0;
  const [wide, long] = [([x, z]) => x * dx + z * dz, ([x, z]) => z * dx - x * dz].map(
    (f) => Math.max(...part.map(f)) - Math.min(...part.map(f)),
  );
  return wide > 0.3 && long > 0.3 ? wide : 0;
}
// Water that a ship takes from its berth to the open sea, up to v metres off the wall, as legs with
// the direction across each one. It goes `along` its quay, if it has to, and then straight out.
function passage({ frame, stern, bow, along }, v) {
  const [a, b] = [stern - 5, bow + 5],
    { points, box } = flat(frame, a + along, 3, b + along, v),
    out = solid(wrap([...points, ...points.map(([x, z]) => [x, z + mouth - box[1]])]));
  if (!along) return [out];
  const { x, z } = place({ ...frame, x: 0, z: 0 }, 0, 1);
  return [
    { ...flat(frame, a + Math.min(0, along), 3, b + Math.max(0, along), v), across: [x, z] },
    out,
  ];
}
// The most that some legs share with a shape
const inWay = (legs, shape) => Math.max(...legs.map((l) => shared(l, shape, l.across)));
const tugRoom = 27, // metres that the tugs take beside a ship
  dogleg = 90; // least metres of a way along the quay, for the turns of the tugs
// The way of a ship from its berth to the open sea: metres `abeam` of it and then `along` its quay,
// towards the bow when they are more than 0. With nothing in front it goes straight out, and also
// when there is no way at all.
export function wayOut(ship, ships, parts) {
  const beam = beamOf(ship) + 5 + tugRoom,
    clear = (leg) => !parts.some((p) => shared(leg, p, leg.across)),
    straight = { abeam: abeamOf(ship, ships), along: 0 };
  if (clear(passage({ ...ship, along: 0 }, beam + straight.abeam)[0])) return straight;
  // It never goes back inland by more than 30 degrees.
  const far = parts.at(-1).box[2] - parts[0].box[0] + ship.length,
    ways = [-1, 1]
      .filter((way) => way * Math.sin(ship.frame.angle) < 0.501)
      .map((way) => ({ way, abeam: abeamOf(ship, ships, way), open: true }));
  for (let long = dogleg; long < far; long += 10)
    for (const w of ways) {
      if (!w.open) continue;
      const along = w.way * long,
        [run, out] = passage({ ...ship, along }, beam + w.abeam);
      w.open = clear(run);
      if (w.open && clear(out)) return { abeam: w.abeam, along };
    }
  return straight;
}
// Metres past the left side of the terminal, `half` from the middle, that the ships of the docks take
export const beyond = (ships, half) =>
  Math.max(
    0,
    ...ships
      .filter((s) => inDock(s.frame))
      .flatMap((s) => passage(s, beamOf(s) + 5 + s.abeam + tugRoom).map((l) => -half - l.box[0])),
  );
// What does not fit on the water: `narrow`, ships without room to come in and the metres that
// they lack, and `corner`, pairs of ships of different quays whose cranes or hulls touch.
export function conflicts(berths, parts) {
  // Shapes that each berth takes. `sails` and `tugs` are the way in, for the ship and with its tugs,
  // and only the ships of inDock() have them.
  const all = berths.map((s) => {
    const { frame, stern, bow } = s,
      beam = beamOf(s),
      at = s.columns.map((c) => s.x + c * 12.8);
    return {
      s,
      hull: flat(frame, stern, 3, bow, beam + 5),
      booms: at.map((u) => flat(frame, u - 10, 0, u + 10, 50)),
      cranes: at.map((u) => flat(frame, u - 14, -34, u + 14, 50)),
      ...(inDock(frame) && {
        sails: passage(s, beam + 5 + s.abeam),
        tugs: passage(s, beam + 5 + s.abeam + tugRoom),
      }),
    };
  });
  const narrow = [],
    corner = [];
  for (const [i, a] of all.entries()) {
    // The ships of the same quay are already apart, along it or by `abeam`.
    const others = all.filter((b) => b.s.quay !== a.s.quay),
      lack = !a.tugs
        ? 0
        : Math.max(
            ...parts.map((p) => inWay(a.tugs, p)),
            ...others.flatMap((b) => [
              inWay(a.tugs, b.hull),
              ...b.booms.map((boom) => inWay(a.sails, boom)),
            ]),
          );
    if (lack) narrow.push([a.s, Math.ceil(lack)]);
    for (const b of all.slice(i + 1))
      if (
        a.s.quay !== b.s.quay &&
        [
          [a.hull, b.hull],
          ...a.booms.map((k) => [k, b.hull]),
          ...b.booms.map((k) => [k, a.hull]),
          ...a.cranes.flatMap((k) => b.cranes.map((o) => [k, o])),
        ].some(([p, q]) => shared(p, q))
      )
        corner.push([a.s, b.s]);
  }
  return { narrow, corner };
}
