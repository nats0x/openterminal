type Lamp = { x: number; z: number; dx: number; dz: number };
type Street = {
  axis: string;
  at: number;
  lo: number;
  hi: number;
  width: number;
  inland?: number; // side of the land, along a quay
  cross: { at: number; width: number }[];
  // Of the road of a quay at an angle: a point of its middle and the way that it goes from there
  x?: number;
  z?: number;
  way?: number[];
};
type End = { road: Street } | undefined;
type Terminal = {
  R: number;
  gates: { rear: number }[]; // the street that each one comes to
  roads: { h: Street[]; v: Street[]; o: Street[] };
  blocks: Block[];
};
type Block = {
  lane: number;
  lo: End;
  hi: End;
  turn: number;
  end: number; // other than 0 with a transfer area, which opens from `top` to `bottom`
  top: number;
  bottom: number;
  angle?: number; // degrees, of one that is not square to the front
  way: number[]; // of its trucks
  at: (u: number, v: number) => { x: number; z: number };
};
const spacing = 30,
  kerb = 0.8; // the poles stand on the 1 m strip between road and block

// Evenly spaced positions between two corners.
function spread(a: number, b: number) {
  const n = Math.max(1, Math.round((b - a) / spacing));
  return Array.from({ length: n }, (_, i) => a + ((i + 0.5) * (b - a)) / n);
}
// Street lamps along every road inside the terminal. dx, dz point towards the road.
export function roadLamps({ roads, blocks, gates }: Terminal): Lamp[] {
  const out: Lamp[] = [],
    east = Math.max(...roads.v.map((r) => r.at));
  for (const r of [...roads.h, ...roads.v, ...roads.o]) {
    const flat = r.axis === "h",
      // The street of a gate has its road on the far side, and that of a quay at an angle, the land.
      d = flat
        ? gates.some((g) => r.at === g.rear)
          ? 1
          : -1
        : (r.inland ?? (r.way || r.at === east ? -1 : 1)),
      far = d * (r.width / 2 + kerb),
      // Of a place of the lane of a block, that along the road, and how much longer the metres are there
      along = (v: number, turn: number) =>
        r.way
          ? (v - (turn ? (r.x ?? 0) : (r.z ?? 0)) - far * r.way[turn] * (turn ? -1 : 1)) /
            r.way[1 - turn]
          : v,
      slant = (turn: number) => (r.way ? 1 / Math.abs(r.way[1 - turn]) : 1),
      // The same two for a line of a block at an angle, `v` metres across it
      skewed = (b: Block, v: number) => {
        const [dx, dz] = r.way ?? (flat ? [1, 0] : [0, 1]),
          [lx, lz] = b.way,
          { x, z } = b.at(0, v),
          [px, pz] = r.way ? [r.x ?? 0, r.z ?? 0] : flat ? [0, r.at] : [r.at, 0],
          // Across the street, towards the side where a pole has its `far`
          [nx, nz] = r.way || flat ? [-dz, dx] : [dz, dx],
          sine = lx * nx + lz * nz,
          k = (far - (x - px) * nx - (z - pz) * nz) / sine;
        return { at: (x + k * lx - px) * dx + (z + k * lz - pz) * dz, slant: 1 / Math.abs(sine) };
      };
    // Truck lanes and transfer areas that open on that side
    const mouths = blocks.filter((b) =>
        r.way || b.angle
          ? [b.lo, b.hi].some((end) => end?.road === r)
          : b[(flat ? -d : d) > 0 ? "lo" : "hi"]?.road === r,
      ),
      lanes = mouths
        .filter((b) => !b.end)
        .map((b) =>
          b.angle ? skewed(b, b.lane) : { at: along(b.lane, b.turn), slant: slant(b.turn) },
        ),
      docks = mouths
        .filter((b) => b.end)
        .map((b) => {
          const [top, bottom] = [b.top, b.bottom]
            .map((v) => (b.angle ? skewed(b, v).at : along(v, b.turn)))
            .sort((p, q) => p - q);
          return { top, bottom };
        }),
      done: number[] = []; // poles that stand next to a transfer area
    const cuts = r.cross.map((c) => [c.at - c.width / 2, c.at + c.width / 2]);
    let from = r.lo;
    for (const [a, b] of [...cuts, [r.hi, r.hi]]) {
      if (a - from > 12)
        for (const at of spread(from, a)) {
          // Trucks swing through the block entrances, wider the narrower the road. The pole
          // moves clear of them, to the other side when it would end up in the crossing.
          const clear = Math.max(11, 27 - r.width),
            lane = lanes.find((l) => Math.abs(l.at - at) < clear * l.slant);
          let u = at;
          const dock = docks.find((b) => at > b.top - 1 && at < b.bottom + 1);
          if (dock) {
            u = at - dock.top < dock.bottom - at ? dock.top : dock.bottom;
            if (u < from || u > a || done.some((v) => Math.abs(v - u) < 12)) continue;
            done.push(u);
          }
          if (lane) {
            const side = Math.sign(at - lane.at || 1),
              by = side * clear * lane.slant;
            u = lane.at + by;
            if (u < from || u > a) u = lane.at - by;
          }
          if (r.way) {
            const [dx, dz] = r.way;
            out.push({
              x: (r.x ?? 0) + u * dx - far * dz,
              z: (r.z ?? 0) + u * dz + far * dx,
              dx: d * dz,
              dz: -d * dx,
            });
          } else if (flat) out.push({ x: u, z: r.at + far, dx: 0, dz: -d });
          else out.push({ x: r.at + far, z: u, dx: -d, dz: 0 });
        }
      from = Math.max(from, b);
    }
  }
  return out;
}
