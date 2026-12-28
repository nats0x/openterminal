import { viaductHalf as half } from "../model/viaduct.js";
import { box } from "./kit.js";
import { oval, rect, warp } from "./mason.js";
import { works as m } from "./plots.js";
import { lamps } from "./stage.js";

// The curved way over the water to the city: a slender box girder of concrete on single piers that open
// under it, with its line of light and its lamps.
const pale = 0xf1f0ea,
  belly = 0xc9ccc7,
  asphalt = 0x3b4b58,
  steel = 0x5d6f7b,
  white = 0xe7eeed,
  road = 5.5, // half of its asphalt
  wall = 0.95, // height of its parapets
  deep = 2.3; // of the girder
// Its outline, as [metres to the right, metres over the road, colour of what comes next, its shine], from the
// right edge of the asphalt to the left and back under the deck. The colour is that of the piece up to the
// next point.
const outline = [
  [road, 0, asphalt, 0.2],
  [-road, 0, pale, 0.25],
  [-half + 0.45, wall, pale, 0.1],
  [-half, wall, pale, 0.12],
  [-half, -0.2, 0xffd9a0, 1.3],
  [-half, -0.4, belly, 0.1],
  [-3.4, -0.8, belly, 0.1],
  [-2.3, -deep, belly, 0.05],
  [2.3, -deep, belly, 0.1],
  [3.4, -0.8, belly, 0.1],
  [half, -0.4, 0xffd9a0, 1.3],
  [half, -0.2, pale, 0.12],
  [half, wall, pale, 0.1],
  [half - 0.45, wall, pale, 0.25],
];

// Once, from harbour() and before it closes `works`. `way` is that of viaductOf().
export function viaduct(way) {
  const { at, long } = way,
    lift = 0.06, // as the road that it goes on from
    // The point u metres to its right and h over its road, at s metres from the ground
    point = (s, u, h) => {
      const { x, y, z, angle } = at(s);
      return [x + u * Math.sin(angle), y + lift + h, z + u * Math.cos(angle)];
    },
    n = Math.ceil(long / 7),
    cuts = Array.from({ length: n + 1 }, (_, i) => (i * long) / n);
  for (let i = 0; i < n; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]];
    for (const [k, [u, h, color, shine]] of outline.entries()) {
      const [v, g] = outline[(k + 1) % outline.length];
      m.face(point(a, u, h), point(b, u, h), point(b, v, g), point(a, v, g), color, {
        shine: [shine, shine],
      });
    }
    // Edges and middle of the road, and the rail over each parapet
    for (const u of [-road + 0.5, road - 0.7]) paint(a, b, u, 0.2);
    if (i % 2) paint(a + 1, b - 1, -0.09, 0.18);
    for (const d of [-1, 1]) {
      const u = d * (half - 0.22);
      m.rod(point(a, u, wall + 0.35), point(b, u, wall + 0.35), 0.07, steel);
      m.rod(point(a, u, wall), point(a, u, wall + 0.35), 0.06, steel);
    }
  }
  // A line on the road, w metres wide from u to its right
  function paint(a, b, u, w) {
    m.face(
      point(a, u + w, 0.03),
      point(b, u + w, 0.03),
      point(b, u, 0.03),
      point(a, u, 0.03),
      white,
      { shine: [0.3, 0.3] },
    );
  }
  // Where it leaves the ground and where it gets to the city
  for (const [s, w] of [
    [2, 9],
    [long - 3, 7],
  ]) {
    const { x, y, z, angle } = at(s);
    m.prism(warp(rect(w, 2 * half + 1.2, x, z), angle, 1, x, z), -6, y - 0.5, {
      style: "concrete",
      color: belly,
      cap: belly,
    });
  }
  // Piers, with a longer span where it is higher
  const spans = Math.round((long - 30) / 42);
  for (let i = 1; i < spans; i++) {
    const { x, y, z, angle } = at(12 + ((long - 24) * i) / spans),
      ring = (w, d) => warp(oval(w, d, 14, x, z, 2.6), angle, 1, x, z),
      head = y - deep + lift;
    m.prism(ring(7.5, 11), -7, -1.6, { style: "concrete", color: belly, cap: belly });
    if (head < 0) continue;
    m.prism(ring(2.2, 4.2), -1.6, Math.max(-1.5, head - 3.2), {
      color: pale,
      smooth: true,
      cap: null,
      shine: [0.45, 0.2],
    });
    m.prism(ring(2.2, 4.2), Math.max(-1.5, head - 3.2), head, {
      to: ring(2.6, 5.4),
      color: pale,
      smooth: true,
      cap: null,
      shine: [0.2, 0.3],
    });
  }
  // Lamps on the outer side of the curve, with their arm over the road
  for (let s = 16; s < long - 10; s += 32) {
    const [foot, top, tip] = [
      point(s, half - 0.22, wall),
      point(s, half - 0.22, 9),
      point(s, half - 3, 9.5),
    ];
    m.rod(foot, top, 0.11, steel, { n: 5, thin: 0.07 });
    m.rod(top, tip, 0.06, steel);
    box(tip[0], tip[1] - 0.1, tip[2], 0.4, 0.12, 1.1, lamps).rotation.y = at(s).angle;
  }
}
