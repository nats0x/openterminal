// Streets of the staff: from the road of the port, through the fence, to the offices of the gate and to
// the buildings and car parks where people go. They never touch a street where the cranes work. What
// has nothing free as far as that road stays shut, with a path to go on foot.
import { accessOf } from "./buildings.js";
import { groundOf, plazaOf } from "./circuit.js";
import { boxOf, pieces } from "./drawing.js";
import { frameOf } from "./polygon.js";
import { ahead, beltOf, hits, left, linkOf, meet, wayBoxes, yardOf, zoneWay } from "./ways.js";

export const pavement = 2; // metres on each side of a street
const wide = 6, // of a street between its kerbs
  h = wide / 2,
  // From the middle of a street to the end of the grass for its trees or, where that does not fit, to
  // the end of its pavement
  rooms = [7.4, 5.4],
  foot = 2.4, // width of a path
  close = 16; // metres between two grounds that are planted as one

// Ground between two boxes that face each other closely, or null
function between(a, b) {
  const [x0, x1] = [Math.max(a[0], b[0]), Math.min(a[2], b[2])],
    [z0, z1] = [Math.max(a[1], b[1]), Math.min(a[3], b[3])],
    narrow = (from, to) => from - to > 0.6 && from - to <= close;
  if (x1 - x0 > 3 && narrow(z0, z1)) return [x0, z1, x1, z0];
  return z1 - z0 > 3 && narrow(x0, x1) ? [x1, z0, x0, z1] : null;
}
// Sides of some boxes taken together, as [x0, z0, x1, z1], without what is inside another one or
// against it, 0.1 m out of them so that no post stands on a plot. `gaps` are more boxes that open them.
function outline(boxes, gaps) {
  return boxes.flatMap((box, i) =>
    [0, 1, 2, 3].flatMap((side) => {
      const flat = side % 2 === 1,
        at = box[side],
        [u0, u1, v0, v1] = flat ? [0, 2, 1, 3] : [1, 3, 0, 2],
        cuts = [...boxes, ...gaps]
          // Of two sides on the same line only the first one stays.
          .filter((o, k) => k !== i && !(k > i && Math.abs(o[side] - at) < 0.6))
          .filter((o) => at > o[v0] - 0.6 && at < o[v1] + 0.6)
          .map((o) => [o[u0], o[u1]]);
      const out = at + (side < 2 ? -0.1 : 0.1);
      return left(box[u0], box[u1], cuts)
        .filter(([a, b]) => b - a > 0.5)
        .map(([a, b]) => (flat ? [a + 0.1, out, b - 0.1, out] : [out, a + 0.1, out, b - 0.1]));
    }),
  );
}
// Ground that some boxes shut in, between them, the fence at Z = `fence` and the ends of the land at
// X = `end` and at -`end`, as more boxes
function pockets(boxes, fence, end) {
  const [xs, zs] = [0, 1].map((k) => [
      ...new Set(boxes.flatMap((b) => [b[k], b[k + 2]]).concat(k ? fence : [])),
    ]),
    size = [xs, zs].map((list) => list.sort((a, b) => a - b).length - 1),
    // Each square between two X and two Z is open until something takes it.
    open = Array.from({ length: size[0] }, (_, i) =>
      Array.from({ length: size[1] }, (_, j) => {
        const [x, z] = [(xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2];
        return !boxes.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
      }),
    ),
    next = [];
  // From the yard inwards
  for (let i = 0; i < size[0]; i++) next.push([i, size[1] - 1]);
  for (let j = 0; j < size[1]; j++) {
    if (xs[0] > -end) next.push([0, j]);
    if (xs.at(-1) < end) next.push([size[0] - 1, j]);
  }
  while (next.length) {
    const [i, j] = next.pop();
    if (!open[i]?.[j]) continue;
    open[i][j] = false;
    next.push([i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]);
  }
  return open.flatMap((list, i) =>
    list.flatMap((shut, j) => (shut ? [[xs[i], zs[j], xs[i + 1], zs[j + 1]]] : [])),
  );
}
// Where a path crosses the street that it comes to, one of the boxes `streets`, or null when it would
// come out at a corner or against something
function crossing({ points }, streets, solid) {
  const [[x0, z0], [x, z]] = points.slice(-2),
    k = z0 === z ? 0 : 1, // it goes along X or along Z
    s = Math.sign(k ? z - z0 : x - x0),
    [at, u] = k ? [z, x] : [x, z],
    on = (box) => Math.abs(box[s > 0 ? k : k + 2] - at) < 0.02 && box[1 - k] < u && box[3 - k] > u,
    street = streets.find(on);
  if (!street) return null;
  const to = street[s > 0 ? k + 2 : k],
    // Up to `by` metres past its other side and with `room` metres on each side
    box = (by, room) => {
      const [a, b] = [at, to + s * by].sort((p, q) => p - q);
      return k ? [x - room, a, x + room, b] : [a, z - room, b, z + room];
    };
  return streets.some((o) => o !== street && meet(o, box(4, 6))) ||
    solid.some((o) => o.kind !== "roads" && hits(o, box(4, 2)))
    ? null
    : box(0, foot / 2);
}

// Whether a space of a car park, one of the `parks` of staffOf(), is on an aisle that crosses its rows
export const onAisle = (park, x, z) =>
  !!park &&
  [park.x ?? Number.NaN, ...(z > park.box[3] - 9 ? park.open : [])].some(
    (v) => Math.abs(x - v) < 4.6,
  );

// `roads` are the parts of the road of the port where a street may come out, as boxes, and `waits` the
// shapes where trucks wait beside the pre-gates. Of what it gives:
// - `streets`, each with what it is `of`, its `zone`, its `points`, that end on that road or on what it
//   comes to, `room` metres on each side of them and the `turn` of the front of its building
// - `boxes`, all the ground that they take, on both sides of the fence, and `mouths` and `doors`, the X
//   where they come out to the road and where they go through the fence
// - `offices`, the ground of those of the gate: its side `d`, its middle x, its `end` and where its
//   `cars` are, or null
// - `grounds`, all that is fenced off from the yard, with its `fences`, and `lawns`, what is planted
// - `parks`, the X of the aisle that crosses each car park by its `zone`, with those where it is `open`
// - `paths` to what is shut, with their `crossing` over a street
export function staffOf(G, roads, waits = []) {
  const { x: main, portal: P, fence: F, width } = G.gate,
    w = width / 2,
    far = 1e4, // beyond everything
    track = G.rail?.lineX,
    solid = pieces(G),
    framed = (shape) => ({ shape, box: frameOf(shape) }),
    // The ways of the trucks through the pre-gates, each one as a list of shapes
    ways = G.gates.map((g) => groundOf(g, 13.5)).filter((list) => list.length),
    trucks = ways.flat().map(framed),
    walls = [
      ...solid,
      ...waits.map(framed),
      ...[
        [-far, -far, 1 - G.half, far],
        [G.half - 1, -far, far, far],
        // Nothing goes past the road of the port.
        [-far, -far, far, roads[0]?.[3] ?? -far],
        // Outside the fence, the ground that opens before each gate with its avenue, and the tracks
        ...G.gates.map((g) => [
          g.x - g.width / 2 - 4,
          g.way ? plazaOf(g)[0][1] : -far,
          g.x + g.width / 2 + 4,
          F,
        ]),
        ...(G.wing ? [G.wing] : []),
        ...(track ? [[Math.min(...track) - 5, -far, Math.max(...track) + 5, F]] : []),
      ].map((box) => ({ box })),
    ],
    yard = yardOf(G),
    kerbs = [...roads], // where a street may come to
    streets = [],
    taken = [], // the ground of the streets
    lawns = [],
    offices = [],
    fixed = [],
    parks = [];
  // Those that work with the yard keep the way to it.
  for (const z of G.zones) {
    const way = accessOf(z) === "yard" && zoneWay(z, yard, walls);
    if (way) walls.push(...wayBoxes(way).map((box) => ({ box })));
  }
  // How many metres a street may go on from a place that way, with `room` on each side of it, before it
  // comes to a wall and to the ground of another street
  function clearance(at, way, room) {
    const k = way[0] ? 0 : 1,
      s = way[k],
      from = at[k],
      side = at[1 - k];
    // None goes along the fence on top of it.
    if (!k && Math.abs(side - F) < room) return [0, 0];
    const [wall, lane, other] = [walls, trucks, taken].map((list) => {
      let most = far;
      for (const o of list) {
        const { box } = o;
        // Behind it, beside it or further than another one
        if (s > 0 ? box[k + 2] < from + 0.02 : box[k] > from - 0.02) continue;
        if (box[1 - k] > side + room - 0.02 || box[3 - k] < side - room + 0.02) continue;
        let near = Math.max(0, s > 0 ? box[k] - from : from - box[k + 2]);
        if (near >= most) continue;
        // One that is not square to the front begins somewhere inside its box.
        for (let i = 0, end = most; o.shape && i < 12; i++) {
          const half = (near + end) / 2,
            [u, v] = s > 0 ? [from, from + half] : [from - half, from];
          if (hits(o, k ? [side - room, u, side + room, v] : [u, side - room, v, side + room]))
            end = half;
          else near = half;
        }
        most = Math.min(most, near);
      }
      return most;
    });
    return [Math.min(wall, lane), other];
  }
  // Whether it may go `long` metres to the street where it ends, over the pavement and the grass of that
  // one, or to its next turn
  const fits = ([wall, other], long, last, room) =>
    last ? long < wall + 0.01 && long - 4.5 < other : long + room < Math.min(wall, other) + 0.01;
  // Takes the ground of a street and lets the next ones come to it.
  function open(street) {
    streets.push({ wide, turn: 0, ...street });
    kerbs.push(...wayBoxes(streets.at(-1)));
    for (const box of wayBoxes({ points: street.points, wide: 2 * street.room })) {
      taken.push({ box });
      if (box[3] > F) lawns.push([box[0], Math.max(box[1], F), box[2], box[3]]);
    }
  }
  // The shortest street from a zone, which turns only beside what stands in its way and never goes back
  // towards the yard, or null. `sides` gives how many metres more each one counts as. After 1500 places
  // it leaves off, so that a plan half done costs little.
  function find({ x, z, box }, sides, room) {
    const by = room + 0.1,
      // The X and the Z where it may turn
      turns = [0, 1].map((k) => {
        const round = ways.map((list) => ({ box: frameOf(list.flat()) })),
          edges = [...walls, ...round, ...taken, { box: [x, F, x, F] }].flatMap((o) => [
            o.box[k] - by,
            o.box[k + 2] + by,
          ]);
        return [...new Set(edges)].sort((p, q) => p - q);
      }),
      costs = new Map(), // the least one of each place and way
      queue = [], // what is left to look at, by its cost in whole metres
      add = (points, way, cost) => {
        const key = [...points.at(-1), ...way].join();
        if (cost >= (costs.get(key) ?? far)) return;
        costs.set(key, cost);
        const c = Math.floor(cost);
        queue[c] ??= [];
        queue[c].push({ points, way, cost, key });
      };
    for (const [side, extra] of Object.entries(sides)) {
      const way = { back: [0, -1], right: [1, 0], left: [-1, 0] }[side],
        [w, d] = [box[2] - box[0], box[3] - box[1]],
        long = way[0] ? d : w;
      for (const u of [0, 0.2, -0.2, 0.36, -0.36].map((k) => k * long))
        if (Math.abs(u) + h <= long / 2)
          add(
            [way[0] ? [x + (way[0] * w) / 2, z + u] : [x + u, box[1]]],
            way,
            extra + 0.15 * Math.abs(u),
          );
    }
    let best = null,
      looked = 0;
    for (let c = 0; c < queue.length && !(best && c >= best.cost); c++)
      for (const { points, way, cost, key } of queue[c] ?? []) {
        if (cost > costs.get(key)) continue;
        if (++looked > 1500) return best;
        const at = points.at(-1),
          k = way[0] ? 0 : 1,
          free = clearance(at, way, room),
          // A car park opens on the sides where its rows are.
          on = ahead(at, way, wide, k ? [...kerbs, ...parks.map((p) => p.box)] : kerbs, []);
        if (on && fits(free, on.far, true)) {
          // To come out to the road counts as 60 m, so that neighbours share a street.
          const whole = cost + on.far + (roads.some((r) => r[3] === on.end[1]) ? 60 : 0);
          if (!best || whole < best.cost) best = { points: [...points, on.end], room, cost: whole };
        }
        for (const v of way[k] > 0 ? turns[k] : turns[k].toReversed()) {
          const long = way[k] * (v - at[k]);
          if (long < (points.length > 1 ? 12 : room)) continue;
          if (!fits(free, long, false, room) || (best && cost + long + 15 >= best.cost)) break;
          const turn = k ? [at[0], v] : [v, at[1]],
            // Every way through the fence needs its barrier.
            door = k && at[1] > F && v < F ? 30 : 0;
          for (const next of k
            ? [
                [-1, 0],
                [1, 0],
              ]
            : [[0, -1]])
            add([...points, turn], next, cost + long + 15 + door);
        }
      }
    return best;
  }
  // The offices of the gate. Their street goes along the outer side of them to the car park behind and,
  // where that side is not free, straight to the one of the visitors, before them.
  for (const d of G.offices) {
    const x = main + d * (w + 38),
      belt = beltOf(G, d),
      // Where their ground ends: at a road or at what stands there
      end = Math.min(
        G.gate.rear - G.gate.rearWidth / 2,
        belt?.own && belt.lane ? belt.lane.z - belt.lane.wide / 2 : far,
        linkOf(G, d, G.gate, belt)?.[1][1] ?? far,
        ...solid
          .filter(({ box }) => box[1] > P + 28 && box[0] < x + 30.5 && box[2] > x - 30.5)
          .map((p) => p.box[1] + (p.kind === "roads" ? 0 : 3)),
      ),
      behind = end - P - 35 > 26 ? end - 17 : null,
      out = main + d * (w + 73),
      visitors = P - 46.4;
    // Down to the road from a place, or null
    const down = (from) => {
      const on = ahead(from, [0, -1], wide, roads, []),
        room = on && rooms.find((v) => fits(clearance(from, [0, -1], v), on.far, true, v));
      return room ? { of: "office", d, points: [from, on.end], room } : null;
    };
    // The same with turns outside the fence, round the ways of the trucks, which go across before a gate
    // with pre-gates
    const winding = (from) => {
      const [room, u, z] = [rooms[1], from[0], F - 5],
        best = find({ x: u, z, box: [u - h, z, u + h, z] }, { back: 0 }, room);
      return best && from[1] - z <= Math.min(...clearance(from, [0, -1], room))
        ? { of: "office", d, points: [from, ...best.points.slice(1)], room }
        : null;
    };
    const beside = [out, (behind ?? visitors) + h],
      before = [20, 10, 0, -10, -20].map((u) => [x + d * u, P - 53]),
      only = (from) => (s, at) => s ?? from(at);
    let aside = down(beside),
      street = before.reduce(only(down), aside);
    if (!street) street = aside = winding(beside);
    street ??= before.reduce(only(winding), null);
    if (street) open(street);
    // Into both car parks
    for (const [u, z] of aside ? [[30, visitors], ...(behind ? [[31.2, behind]] : [])] : []) {
      const points = [
        [x + d * u, z],
        [out - d * h, z],
      ];
      open({ of: "office", d, points, room: rooms[1] });
    }
    offices.push({ d, x, end, cars: aside && behind });
    // From the lanes of the gate to the far side of their street, which others may come to
    const ground = (from, to) => {
      const [a, b] = [main + d * from, main + d * to].sort((p, q) => p - q);
      return [a, F, b, end - 3.5];
    };
    // With the grass at the other side of their street, unless a zone takes that place
    const whole = ground(w + 4.5, aside ? w + 73 + aside.room : w + 70);
    lawns.push(G.zones.some((z) => meet(boxOf(z), whole)) ? ground(w + 4.5, w + 70) : whole);
    fixed.push({ box: ground(w + 4.5, aside ? w + 73 - h : w + 70) });
  }
  walls.push(...fixed);
  // The buildings and the car parks, beginning with those nearest to the road
  let people = G.zones
    .map((z, zone) => ({ ...z, zone, box: boxOf(z), to: accessOf(z) }))
    .filter((z) => ["out", "foot"].includes(z.to))
    .sort((a, b) => a.box[1] - b.box[1]);
  const plots = people.map((z) => z.box);
  // Opens the street of a zone and says whether it has any. While no other street opens it is not worth
  // looking again.
  const reach = (z) => {
    if (z.seen === streets.length) return false;
    z.seen = streets.length;
    // The front of a building looks to that road or, when it is deeper than wide, to the left.
    const across = z.use !== "parking" && z.d > z.w * 1.15,
      sides = across ? { left: 0, back: 30, right: 60 } : { back: 0, left: 40, right: 40 },
      bare = z.to === "out" && find(z, sides, rooms[1]),
      best = bare && (find(z, sides, rooms[0]) ?? bare);
    if (!best) return false;
    const { points, room } = best,
      [from, to] = [points[0], points.at(-1)],
      turn = across && from[0] === z.box[2] ? 0 : Math.PI;
    open({ of: z.use, zone: z.zone, points, room, turn });
    // It goes into the car park that it comes to.
    for (const { box, open } of parks)
      if (Math.abs(box[3] - to[1]) < 0.02 && to[0] > box[0] && to[0] < box[2]) open.push(to[0]);
    if (z.use === "parking") {
      const x = from[1] === z.box[1] ? from[0] : z.x;
      // One with a single aisle needs no other when its street comes to an end of it.
      parks.push({
        zone: z.zone,
        box: z.box,
        x: x === z.x && z.d < 35 && from[1] !== z.box[1] ? null : x,
        open: [],
      });
    }
    return true;
  };
  for (let n = -1; n !== people.length; ) {
    n = people.length;
    people = people.filter((z) => !reach(z));
  }
  const paths = people.flatMap((z) => {
    const path = zoneWay(z, yard, walls, foot);
    return path ? [{ zone: z.zone, ...path, crossing: crossing(path, yard, solid) }] : [];
  });
  // What is left between two of them, and between them and the fence, where there is nothing else
  const bare = (box) => !walls.some((o) => o.kind && hits(o, box)),
    e = G.half - 1,
    edges = [
      [-e, F - 1, e, F],
      [-e - 1, F, -e, 0],
      [e, F, e + 1, 0],
    ];
  for (const [i, box] of plots.entries())
    for (const other of [...plots.slice(i + 1), ...lawns, ...edges]) {
      const gap = between(box, other);
      if (gap && bare(gap)) lawns.push(gap);
    }
  lawns.push(...pockets([...lawns, ...plots], F, e).filter(bare));
  const grounds = [...lawns, ...plots],
    onFence = ([a, b, c, d]) =>
      (b === d && Math.abs(b - F) < 0.6) || (a === c && Math.abs(Math.abs(a) - e) < 0.6);
  return {
    ...{ streets, offices, grounds, lawns, parks, paths },
    boxes: taken.map((o) => o.box),
    mouths: streets
      .map((s) => s.points.at(-1))
      .flatMap(([x, z]) => (z < F && roads.some((r) => r[3] === z) ? [x] : [])),
    doors: streets.flatMap(({ points }) =>
      points.slice(1).flatMap(([x, z], i) => (z < F && points[i][1] > F ? [x] : [])),
    ),
    fences: outline(grounds, paths.flatMap(wayBoxes)).filter((side) => !onFence(side)),
  };
}
