import { serviceOf, serviceRoad } from "../model/coast.js";
import { tugBase } from "../model/tugs.js";
import { rect } from "./mason.js";
import { G } from "./plan.js";
import { build, green, servicePlots, works } from "./plots.js";

// The yard of the tugs and the pilots on the coast, and its road to the one in front of the port.
const m = works,
  asphalt = 0x3b4b58,
  slabs = 0xc3c7c1,
  white = 0xe7eeed;
const flat = (x0, z0, x1, z1, y, color) =>
  m.lid(rect(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2), () => y, color);

// Once, from harbour() and before it closes `works`. `lamp` is the one of harbour().
export function service(lamp) {
  const { box, way, z } = serviceOf(G, tugBase(G)),
    [x0, z0, x1, z1] = box,
    along = way[0][0],
    w = serviceRoad;
  // Ground of the yard, with its wall where the coast falls back
  m.block((x0 + x1) / 2 - 0.05, -6, (z0 + z1) / 2, x1 - x0 - 0.1, 6.03, z1 - z0, 0xb0b6b2, {
    style: "concrete",
    bay: 6,
    floor: 6,
  });
  // With the water to the east
  for (const [draw, at] of [
    [servicePlots.tugs, z + 3],
    [servicePlots.pilots, z - 59],
  ])
    build(draw, { x: x1 - 36, z: at }, -Math.PI / 2);
  // Pavement with a way in for each one
  const gates = [z - 66, z + 12];
  let from = z0;
  for (const g of [...gates, z1 + 4]) {
    flat(x0 - 3, from, x0, g - 4, 0.14, slabs);
    if (g < z1) flat(x0 - 3.2, g - 4, x0 + 7, g + 4, 0.13, asphalt);
    from = g + 4;
  }
  // The road, whose points go from the yard to the port, with its edges and its broken line
  const side = way.map(([x, v], i) => {
    const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return (u, y) => [x - (u * (b[1] - a[1])) / l, y, v + (u * (b[0] - a[0])) / l];
  });
  const band = (u0, u1, y, color, skip) => {
    for (let i = 0; i < side.length - 1; i++)
      if (!skip?.(i))
        m.face(side[i](u0, y), side[i](u1, y), side[i + 1](u1, y), side[i + 1](u0, y), color);
  };
  band(-w - 1.2, w + 1.2, 0.02, 0x8d958f);
  band(-w, w, 0.06, asphalt);
  for (const u of [-w + 0.4, w - 0.6]) band(u, u + 0.2, 0.09, white, (i) => i > side.length - 3);
  band(-0.09, 0.09, 0.09, white, (i) => i % 2 === 1 || i > side.length - 4);
  // End by the yard, to turn round, and the mouth on the road of the port
  flat(along - w - 5, z1 - 14, along + w, z1 - 5, 0.05, asphalt);
  const [ex, ez] = way.at(-1);
  flat(ex - w - 2.5, ez, ex + w + 2.5, ez + 8, 0.055, asphalt);
  flat(ex - w + 0.5, ez + 6.4, ex - 0.4, ez + 6.9, 0.11, white);
  for (let i = 4; i < way.length - 5; i += 9) {
    const [x, , v] = side[i](-w - 1.4, 0);
    lamp(x, v, x < way[i][0] ? -1 : 1);
  }
  for (let v = z1 - 12; v > z0; v -= 32) lamp(along - w - 1.4, v, -1);
  // Trees behind the road
  for (let v = z1 - 24, i = 0; v > z0; v -= 11, i++)
    green.put(i % 4 ? "round" : "pine", along - w - 5, -0.2, v, 6 + (i % 3), 0x5d8148);
}
