// The quay as a chain of stretches at right angles, walked from the left end of the terminal
// with the water on the right. `dir` says where each one goes: 0 along the front, 1 inland and
// -1 out to sea. The furthest point out is at Z = 0 and the middle of the whole width at X = 0.
import { boxIn } from "./motion.js";
import { shipClass } from "./stowage.js";

export const apronZ = -26; // centre of the road that follows the quay
export const strip = (road) => road / 2 - apronZ; // ground that quay and road take
export const frontLimits = { stretches: 15, length: [40, 1600], pier: 80 };
const margin = 58; // from the first and the last crane to the ends of the road
const mouth = 70; // Z where the way of a ship into a dock is clear of the ones of the front

// Metres from one side of the terminal to the other. The walls take none.
export const widthOf = (front) => front.reduce((w, s) => w + (s.dir ? 0 : s.length), 0);
// Corners of the quay, from one end to the other.
export function outline(front) {
  let x = -widthOf(front) / 2,
    z = 0;
  const points = [[x, z]];
  for (const { dir, length } of front) {
    if (dir) z -= dir * length;
    else x += length;
    points.push([x, z]);
  }
  const out = Math.max(...points.map((p) => p[1]));
  return points.map(([x, z]) => [x, z - out]);
}
// Land in front of the fence, as boxes that go from it to the quay.
export const landOf = (points, fence) =>
  points.slice(1).flatMap(([x, z], i) => (x > points[i][0] ? [[points[i][0], fence, x, z]] : []));
// Centre lines of the road along the quay, one for each straight run of stretches.
export function quayRoads(front, width) {
  const points = outline(front),
    edge = 4 + width / 2;
  // Where the road turns behind corner k of the quay, or where it ends at the sides
  const corner = (k) => {
    const dir = front[k - 1]?.dir || front[k]?.dir || 0,
      [x, z] = points[k];
    return [dir ? x + dir * apronZ : x + (k ? -edge : edge), z + apronZ];
  };
  const runs = [];
  for (const [i, { dir }] of front.entries())
    if (i && front[i - 1].dir === dir) runs.at(-1).last = i;
    else runs.push({ dir, first: i, last: i });
  return runs.map(({ dir, first, last }) => {
    const [a, b] = [corner(first), corner(last + 1)],
      base = { first, last, width };
    return dir
      ? { ...base, x: a[0], from: Math.min(a[1], b[1]), to: Math.max(a[1], b[1]), inland: -dir }
      : { ...base, z: a[1], from: a[0], to: b[0] };
  });
}
// Z where the quay ends on each side of the terminal. A wall goes on up to the edge of the road that
// comes round behind it.
export const quayEnds = (front, line, width) =>
  [
    [line[0], front?.[0].dir === -1],
    [line.at(-1), front?.at(-1).dir === 1],
  ].map(([[, z], wall]) => (wall ? z - strip(width) : z));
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
      { from, to } = roads[road],
      ends = dir ? [z - to, z - from].map((u) => u * dir) : [from - x, to - x],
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
// Beam in metres by the length alone. In the largest class it depends on the carrier, and here it
// is the widest.
const beamOf = ({ length }) => (length > 385 ? 61.5 : shipClass(length).beam);
// Ships that cannot go straight from the fairway to their berth
export const inDock = ({ angle, z }) => Boolean(angle || z);
// Metres off the berth where a ship sails along a wall: past the ones moored further out.
export function abeamOf(ship, ships) {
  const dir = Math.sign(ship.frame.angle),
    outer = ships.filter((s) => s.quay === ship.quay && dir * (ship.x - s.x) > 0);
  return outer.length ? Math.max(...outer.map(beamOf)) + 12 : 15;
}
// The line where the ships of the docks turn, clear of the ones at the front, and the
// breakwater, which leaves them room.
export function offing(ships) {
  const longest = Math.max(0, ...ships.filter((s) => inDock(s.frame)).map((s) => s.length)),
    lane = 75 + 0.51 * longest;
  return longest && { lane, tip: Math.max(276, lane + 0.51 * longest + 45) };
}
// Box [x0, z0, x1, z1] of the terminal from two corners in the frame of a quay
const flat = (frame, u0, v0, u1, v1) => {
  const [x0, , z0, x1, , z1] = boxIn(frame, [u0, 0, v0, u1, 0, v1]);
  return [x0, z0, x1, z1];
};
// Metres that two boxes share across, or 0
const shared = (a, b) => {
  const [x, z] = [0, 1].map((k) => Math.min(a[k + 2], b[k + 2]) - Math.max(a[k], b[k]));
  return x > 0.3 && z > 0.3 ? x : 0;
};
// What does not fit on the water: `narrow`, ships without room to come in and the metres that
// they lack, and `corner`, pairs of ships of different quays whose cranes or hulls touch.
export function conflicts(berths, land) {
  // Boxes that each berth takes. `sails` and `tugs` are the way in, for the ship and with its tugs,
  // and only the ships of inDock() have them.
  const all = berths.map((s) => {
    const { frame, stern, bow } = s,
      beam = beamOf(s),
      at = s.columns.map((c) => s.x + c * 12.8),
      // The whole way from the berth to the open water, as wide as v on a wall
      way = (v) => {
        const [x0, z0, x1] = flat(frame, stern - 5, 3, bow + 5, frame.angle ? v : 10);
        return [x0, z0, x1, mouth];
      };
    return {
      s,
      hull: flat(frame, stern, 3, bow, beam + 5),
      booms: at.map((u) => flat(frame, u - 10, 0, u + 10, 50)),
      cranes: at.map((u) => flat(frame, u - 14, -34, u + 14, 50)),
      ...(inDock(frame) && {
        sails: way(beam + 5 + s.abeam),
        tugs: way(beam + 5 + s.abeam + 27),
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
            ...land.map((l) => shared(a.tugs, l)),
            ...others.flatMap((b) => [
              shared(a.tugs, b.hull),
              ...b.booms.map((boom) => shared(a.sails, boom)),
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
