// What is outside the fence on the plan: the road of the port, the avenues from the bridges, the ways of the
// trucks through their pre-gates, these ones, and the places where trucks wait beside them.
import { besides, edgesOf, leaves, plazaOf, ring } from "../model/circuit.js";
import { viaductHalf, viaductOf } from "../model/viaduct.js";
import { brush } from "./planbrush.js";
import { footing, truck } from "./planstacks.js";

// The ground of a road, from the places of its middle
const ribbon = (way) => [
  ...way.map((q) => besides(q, 10)),
  ...way.toReversed().map((q) => besides(q, -10)),
];
// `left` and `right` are the ends of the ground. The roads go in the colour `road`, their middle in `line` and
// the islands of the roundabouts in `land`.
export function roadsOutside(p, G, [left, right], { road, land }, line) {
  const { g, px } = p,
    { front, city } = G,
    { portal } = G.gate,
    // The ways of the gates with pre-gates, up to their lanes
    ways = G.gates
      .filter((o) => o.way)
      .map((o) => [...o.way.flat(), { x: o.x, z: portal, h: [0, 1] }]),
    middles = ways.map((way) => way.map(({ x, z }) => [x, z]));
  for (const o of G.gates) p.shape(plazaOf(o), road);
  for (const way of ways) p.shape(ribbon(way), road);
  const rings = G.gates.flatMap((o) => o.ring ?? []);
  for (const o of rings) p.shape(edgesOf(o, 10).flat(), road);
  const over = viaductOf(G);
  if (over) p.shape(curved(over), road);
  // The road of the port, which comes out of its tunnel on the left
  p.flat([left - 49, front - 7, right, front + 7], road);
  middles.push([
    [left - 49, front],
    [right, front],
  ]);
  for (const x of G.bridges) {
    const end = G.gates.some((o) => o.x === x && !o.way) ? portal : front + leaves;
    p.flat([x - 10, city, x + 10, end], road);
    middles.push([
      [x, city],
      [x, end],
    ]);
  }
  g.strokeStyle = line;
  g.lineWidth = Math.max(0.3, 0.6 * px);
  g.setLineDash([6, 6]);
  g.beginPath();
  for (const [first, ...rest] of middles) {
    g.moveTo(...first);
    for (const q of rest) g.lineTo(...q);
  }
  g.stroke();
  g.setLineDash([]);
  // The island of each roundabout
  for (const { x, z } of rings)
    p.shape(
      Array.from({ length: 24 }, (_, k) => {
        const a = (k * Math.PI) / 12;
        return [x + ring.island * Math.cos(a), z + ring.island * Math.sin(a)];
      }),
      land,
    );
  p.flat([left - 57, front - 10, left - 48, front + 10], "#b9b4a6");
}
// The viaduct to the city, as its outline on the plan
function curved({ at, long }) {
  const steps = Array.from({ length: 31 }, (_, i) => at((i * long) / 30)),
    edge = (d) =>
      steps.map(({ x, z, angle }) => [x + d * Math.sin(angle), z + d * Math.cos(angle)]);
  return [...edge(viaductHalf), ...edge(-viaductHalf).reverse()];
}
// A pre-gate, whose trucks go towards `h`: the island and the kiosk of each lane that comes, a truck in one
// and the arch that reads them. One that no gate uses has only its own piece of road.
export function control({ x, z, h, gates }, color, road) {
  const frame = { x, z, angle: Math.atan2(-h[1], h[0]) },
    own = (draw) => (p) => p.within(frame, () => draw(p)),
    arch = [-17, -0.4, -13, 10.4],
    kiosk = (v) => [6.2, v - 0.8, 9.8, v + 0.8];
  return {
    ...footing(frame, -20, -1, 18, 11),
    high: 7,
    ground: own((p) => {
      if (!gates.length) p.flat([-30, -10, 30, 10], road);
    }),
    shade: own((p) => {
      for (const v of [0, 4.8]) p.shadow(kiosk(v), 4);
      p.shadow(arch, 6.6, 5.4);
    }),
    solid: own((p) => {
      for (const v of [0, 4.8]) {
        p.prism([-19, v - 0.5, 17.6, v + 0.5], 0, 0.4, "#dcdcd4");
        p.prism(kiosk(v), 0.4, 4, "#f1f4f3", "#cfdadd");
      }
      truck(p, 0, 7.1, 1, 0.6);
      p.prism(arch, 5.4, 6.6, color);
    }),
  };
}
// Where trucks wait beside a pre-gate, from outskirts()
export function waiting({ x, z, angle }, road) {
  const frame = { x, z, angle },
    own = (draw) => (p) => p.within(frame, () => draw(p));
  return {
    ...footing(frame, -29, -28.9, 29, 21.5),
    high: 5,
    ground: own((p) => {
      p.flat([-29, -28.9, 29, 21.5], road);
      // Its two ways in, from the edge of the road
      for (const u of [-22, 22]) p.flat([u - 4.5, 21.5, u + 4.5, 26], road);
    }),
    solid: own((p) => {
      // Two rows of lorries face to face, as in the plot of the 3D scene
      for (const [v, n, way] of [
        [-18.5, 9, 1],
        [9.5, 5, -1],
      ])
        for (let k = 0; k < n; k += k % 4 === 2 ? 2 : 1)
          p.within({ x: (k - (n - 1) / 2) * 5, z: v, angle: Math.PI / 2 }, () =>
            truck(p, 0, 0, -way, (k * 0.37 + n * 0.11) % 1),
          );
    }),
  };
}
// Draws a pre-gate that is about to be put with its road and the ground that it needs, over the plan of G,
// from seatPregate()
export function preview(g, G, { way, node, shore }, look, { road, gate, land }) {
  const p = brush(g, look),
    it = control(node, gate, road);
  if (shore < G.shore) p.flat([-G.half, shore, G.half, G.shore], land);
  p.shape(ribbon(way.flat()), road);
  it.shade(p);
  p.shadows("rgba(12, 26, 38, 0.24)");
  it.solid(p);
}
