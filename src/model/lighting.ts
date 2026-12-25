type Lamp = { x: number; z: number; dx: number; dz: number };
type Street = {
  axis: string;
  at: number;
  lo: number;
  hi: number;
  width: number;
  inland?: number; // side of the land, along a quay
  cross: { at: number; width: number }[];
};
type End = { road: Street } | undefined;
type Terminal = {
  R: number;
  rear: number;
  roads: { h: Street[]; v: Street[] };
  blocks: {
    lane: number;
    lo: End;
    hi: End;
    turn: number;
    end: number; // other than 0 with a transfer area, which opens from `top` to `bottom`
    top: number;
    bottom: number;
  }[];
};
const spacing = 30,
  kerb = 0.8; // the poles stand on the 1 m strip between road and block

// Evenly spaced positions between two corners.
function spread(a: number, b: number) {
  const n = Math.max(1, Math.round((b - a) / spacing));
  return Array.from({ length: n }, (_, i) => a + ((i + 0.5) * (b - a)) / n);
}
// Street lamps along every road inside the terminal. dx, dz point towards the road.
export function roadLamps({ roads, blocks, rear }: Terminal): Lamp[] {
  const out: Lamp[] = [],
    east = Math.max(...roads.v.map((r) => r.at));
  for (const r of [...roads.h, ...roads.v]) {
    const flat = r.axis === "h",
      // The rear road has the gate road on its far side.
      d = flat ? (r.at === rear ? 1 : -1) : (r.inland ?? (r.at === east ? -1 : 1)),
      edge = r.at + d * (r.width / 2 + kerb);
    // Truck lanes and transfer areas that open on that side
    const mouths = blocks.filter((b) => b[(flat ? -d : d) > 0 ? "lo" : "hi"]?.road === r),
      lanes = mouths.filter((b) => !b.end).map((b) => b.lane),
      docks = mouths.filter((b) => b.end),
      done: number[] = []; // poles that stand next to a transfer area
    const cuts = r.cross.map((c) => [c.at - c.width / 2, c.at + c.width / 2]);
    let from = r.lo;
    for (const [a, b] of [...cuts, [r.hi, r.hi]]) {
      if (a - from > 12)
        for (const at of spread(from, a)) {
          // Trucks swing through the block entrances, wider the narrower the road. The pole
          // moves clear of them, to the other side when it would end up in the crossing.
          const clear = Math.max(11, 27 - r.width),
            lane = lanes.find((l) => Math.abs(l - at) < clear);
          let u = at;
          const dock = docks.find((b) => at > b.top - 1 && at < b.bottom + 1);
          if (dock) {
            u = at - dock.top < dock.bottom - at ? dock.top : dock.bottom;
            if (u < from || u > a || done.some((v) => Math.abs(v - u) < 12)) continue;
            done.push(u);
          }
          if (lane !== undefined) {
            const side = Math.sign(at - lane || 1);
            u = lane + side * clear;
            if (u < from || u > a) u = lane - side * clear;
          }
          out.push(flat ? { x: u, z: edge, dx: 0, dz: -d } : { x: edge, z: u, dx: -d, dz: 0 });
        }
      from = Math.max(from, b);
    }
  }
  return out;
}
