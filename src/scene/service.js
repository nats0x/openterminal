import { roundabout, serviceOf, serviceRoad } from "../model/coast.js";
import { roadHalf } from "../model/outskirts.js";
import { tugBase } from "../model/tugs.js";
import { oval, rect } from "./mason.js";
import { G } from "./plan.js";
import { build, green, works } from "./plots.js";
import { tugYard } from "./tugyard.js";

// The yard of the tugs and the pilots on the coast, and its road to the one in front of the port.
const m = works,
  asphalt = 0x3b4b58,
  slabs = 0xc3c7c1,
  kerb = 0x8d958f,
  white = 0xe7eeed;
const flat = (x0, z0, x1, z1, y, color) =>
  m.lid(rect(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2), () => y, color);
// Places of an arc around x, z, from one angle to another
const arc = (x, z, r, from, to, n = 9) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [x + r * Math.cos(a), z + r * Math.sin(a)];
  });
// What draws strips along some places, between two distances to their right, but for the stretches that `skip`
// says by their place
function along(list) {
  const side = list.map(([x, z], i) => {
    const [a, b] = [list[Math.max(0, i - 1)], list[Math.min(list.length - 1, i + 1)]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return (u, y) => [x - (u * (b[1] - a[1])) / l, y, z + (u * (b[0] - a[0])) / l];
  });
  const band = (u0, u1, y, color, skip) => {
    for (let i = 0; i < side.length - 1; i++)
      if (!skip?.(list[i], i))
        m.face(side[i](u0, y), side[i](u1, y), side[i + 1](u1, y), side[i + 1](u0, y), color);
  };
  return { side, band };
}
// Rounds the corner x, z of two edges with the asphalt between it and the places of a curve. With `edge` it
// has its kerb and its line.
function curve(x, z, list, y, edge = true) {
  // Whether the corner is on the right as the curve goes
  const [[ax, az], [bx, bz]] = list,
    right = (bx - ax) * (z - az) - (bz - az) * (x - ax) > 0;
  for (let i = 0; i < list.length - 1; i++) {
    const [a, b] = right ? [list[i], list[i + 1]] : [list[i + 1], list[i]];
    m.lid([[x, z], b, a], () => y, asphalt);
  }
  if (!edge) return;
  const { band } = along(list);
  band(...(right ? [-1.2, 0] : [0, 1.2]), 0.03, kerb);
  band(...(right ? [0.4, 0.6] : [-0.6, -0.4]), 0.1, white);
}

// Once, from harbour() and before it closes `works`. `lamp` is the one of harbour().
export function service(lamp) {
  const { box, way, z, round } = serviceOf(G, tugBase(G)),
    [x0, z0, x1, z1] = box,
    road = way[0][0],
    w = serviceRoad;
  // Ground of the yard, with its wall where the coast falls back
  m.block((x0 + x1) / 2 - 0.05, -6, (z0 + z1) / 2, x1 - x0 - 0.1, 6.03, z1 - z0, 0xb0b6b2, {
    style: "concrete",
    bay: 6,
    floor: 6,
  });
  // With the water to the east
  build(tugYard, { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }, -Math.PI / 2);
  // Pavement with a way in for each one
  const gates = [z - 66, z + 12];
  let from = z0;
  for (const g of [...gates, z1 + 4]) {
    flat(x0 - 3, from, x0, g - 4, 0.14, slabs);
    if (g < z1) {
      flat(x0 - 3.2, g - 4, x0 + 7, g + 4, 0.13, asphalt);
      for (const e of [-1, 1])
        curve(
          x0 - 3,
          g + 4 * e,
          arc(x0, g + 7 * e, 3, Math.PI, Math.PI * (1 + e / 2), 6),
          0.15,
          false,
        );
    }
    from = g + 4;
  }
  // The road, whose points go from the yard to the port, with its edges and its broken line
  const first = Math.round((way[0][1] - way[1][1]) / 4),
    list = [
      ...Array.from({ length: first }, (_, i) => [
        road,
        way[0][1] - (i * (way[0][1] - way[1][1])) / first,
      ]),
      ...way.slice(1),
    ],
    { side, band } = along(list),
    [ex, end] = way.at(-1),
    ez = end + roadHalf, // the edge of the other road
    mouth = 10, // radius of its corners there
    [cx, cz] = round,
    outer = roundabout + mouth,
    // Where the curve that takes the road to the roundabout begins
    enter = cz - Math.sqrt(outer * outer - (w * 2 - roundabout + mouth) ** 2);
  band(-w - 1.2, w + 1.2, 0.02, kerb);
  band(-w, w, 0.06, asphalt);
  const past = (v) => v < ez + mouth + 2;
  band(-w + 0.4, -w + 0.6, 0.09, white, ([, v]) => v > enter || past(v));
  // In front of the yard it stops at each way in.
  band(
    ...[w - 0.6, w - 0.4, 0.09, white],
    ([, v]) => past(v) || gates.some((g) => v > g - 7 && v < g + 11) || v > gates[1],
  );
  band(-0.09, 0.09, 0.09, white, ([, v], i) => i % 2 === 1 || v > enter || past(v));
  turnAround(cx, cz, enter);
  // The mouth on the road of the port, where who comes stops on the right
  for (const e of [-1, 1]) {
    const x = ex + e * w,
      turn = arc(x + e * mouth, ez + mouth, mouth, -Math.PI / 2, e > 0 ? -Math.PI : 0);
    curve(x, ez, turn, 0.055);
  }
  flat(ex + 0.4, ez + mouth, ex + w - 0.7, ez + mouth + 0.5, 0.11, white);
  for (let i = first + 4; i < list.length - 5; i += 9) {
    const [x, , v] = side[i](-w - 1.4, 0);
    lamp(x, v, x < list[i][0] ? -1 : 1);
  }
  for (let v = enter - 4; v > z0; v -= 32) lamp(road - w - 1.4, v, -1);
  // Trees behind the road
  for (let v = round[1] - roundabout - 9, i = 0; v > z0; v -= 11, i++)
    green.put(i % 4 ? "round" : "pine", road - w - 5, -0.2, v, 6 + (i % 3), 0x5d8148);
}
// Roundabout at x, z where the road ends, with its island of grass and its trees. The road begins to open
// into it at the Z of `enter`.
function turnAround(x, z, enter) {
  const ring = (r, n = 40) => oval(2 * r, 2 * r, n, x, z),
    island = 5.2,
    w = serviceRoad,
    // On the side away from the yard, a curve from the edge of the road to that of the roundabout
    [u, r] = [x + roundabout - 2 * w, 10],
    touch = Math.atan2(z - enter, x - u + r);
  m.lid(ring(roundabout + 1.2), () => 0.03, kerb);
  m.lid(ring(roundabout), () => 0.065, asphalt);
  curve(u, z - roundabout + 0.8, arc(u - r, enter, r, 0, touch), 0.07);
  along(arc(x, z, roundabout, 0.15, touch + Math.PI, 30)).band(0.4, 0.6, 0.1, white);
  // Who comes in gives way.
  for (let v = u + 0.8; v < u + w - 0.6; v += 0.8)
    flat(v, enter + 7, v + 0.45, enter + 7.4, 0.1, white);
  m.prism(ring(island + 1.1), 0, 0.17, { color: slabs, cap: slabs, smooth: true });
  m.prism(ring(island), 0, 0.34, { color: 0xd3d5d0, cap: 0x8ba05e, smooth: true });
  for (const [i, [a, b]] of oval(5, 5, 3, x, z).entries())
    green.put(i ? "round" : "pine", a, 0.2, b, 5 + i, 0x5d8148);
}
