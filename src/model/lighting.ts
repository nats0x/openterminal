type Lamp = { x: number; z: number; dx: number; dz: number };
type Terminal = {
  R: number;
  aisles: number[];
  roadsZ: number[];
  gate: { x: number };
  blocks: { col: number; lane: number; use: string }[];
};
const spacing = 30,
  kerb = 0.8; // the poles stand on the 1 m strip between road and block

// Evenly spaced positions between two corners.
function spread(a: number, b: number) {
  const n = Math.max(1, Math.round((b - a) / spacing));
  return Array.from({ length: n }, (_, i) => a + ((i + 0.5) * (b - a)) / n);
}
// Street lamps along every road inside the terminal. dx, dz point towards the road.
export function roadLamps(G: Terminal): Lamp[] {
  const edge = G.R / 2 + kerb,
    out: Lamp[] = [];
  for (const [k, z] of G.roadsZ.entries())
    for (let i = 1; i < G.aisles.length; i++)
      for (const x of spread(G.aisles[i - 1] + G.R / 2, G.aisles[i] - G.R / 2)) {
        // The rear road has the gate road on its far side.
        const d = k === G.roadsZ.length - 1 ? 1 : -1;
        out.push({ x, z: z + d * edge, dx: 0, dz: -d });
      }
  for (const [i, x] of G.aisles.entries()) {
    const d = i === G.aisles.length - 1 ? -1 : 1,
      col = d > 0 ? i : i - 1;
    const lanes = G.blocks.filter((b) => b.col === col && b.use === "stack").map((b) => b.lane);
    for (let k = 1; k < G.roadsZ.length; k++) {
      const [from, to] = [G.roadsZ[k] + G.R / 2, G.roadsZ[k - 1] - G.R / 2];
      for (const at of spread(from, to)) {
        // Trucks swing through the block entrances, wider the narrower the road. The pole
        // moves clear of them, to the other side when it would end up in the crossing.
        const clear = Math.max(11, 27 - G.R),
          lane = lanes.find((l) => Math.abs(l - at) < clear);
        let z = at;
        if (lane !== undefined) {
          const side = Math.sign(at - lane || 1);
          z = lane + side * clear;
          if (z < from || z > to) z = lane - side * clear;
        }
        out.push({ x: x + d * edge, z, dx: -d, dz: 0 });
      }
    }
  }
  return out;
}
