import { viaductHalf } from "../model/viaduct.js";
import { box } from "./kit.js";
import { addLight } from "./light.js";
import { oval, rect, warp } from "./mason.js";
import { works as m } from "./plots.js";
import { lamps } from "./stage.js";

// The curved way over the water to the city: a slender girder of concrete that gets deeper over its piers,
// with a walkway on each side, its line of light and its lamps. In the curve it has no piers: a white mast that
// leans away from it holds it from its inside with a fan of stays. It opens little by little to the width of the
// avenue where it gets to the city.
const pale = 0xf1f0ea,
  belly = 0xc9ccc7,
  asphalt = 0x3b4b58,
  steel = 0x5d6f7b,
  teal = 0x248285,
  wood = 0xa98a68,
  white = 0xe7eeed,
  yellow = 0xf0c245,
  warm = 0xffe2b0,
  narrow = 5.5, // half of its asphalt
  broad = 10, // and at the end, as the avenue
  widens = 70, // metres that it takes to get there
  walk = viaductHalf - narrow, // from its asphalt to the outer edge
  wall = 0.8, // height of the low walls by the road
  foot = 9, // metres of them on the ground, which rise little by little
  lift = 0.06, // over the road that it goes on from
  soft = (v) => {
    const u = Math.min(1, Math.max(0, v));
    return u * u * (3 - 2 * u);
  };

// Once, from harbour() and before it closes `works`. `way` is that of viaductOf().
export function viaduct(way) {
  const { at, long, mast } = way,
    // Where it rests: at both ends of what the mast holds, and every 46 m or so from there to the city
    [first, last] = [-1, 1].map((d) => mast.s + d * (mast.reach + 10)),
    spans = Math.round((long - last) / 46),
    piers = [first, ...Array.from({ length: spans }, (_, i) => last + (i * (long - last)) / spans)],
    // The point u metres to its right and h over its road, at s metres from the edge of the ground
    point = (s, u, h) => {
      const { x, y, z, angle } = at(s);
      return [x + u * Math.sin(angle), y + lift + h, z + u * Math.cos(angle)];
    },
    road = (s) => narrow + (broad - narrow) * soft((s - long + widens) / widens),
    wallAt = (s) => 0.12 + (wall - 0.12) * soft((s + foot) / foot),
    // How deep the girder is: like an arch from each pier to the next one
    deep = (s) => {
      const near = Math.min(...[0, ...piers, long].map((p) => Math.abs(p - s)));
      return 1.45 + 1.65 * Math.max(0, 1 - near / 23) ** 2;
    },
    lampEvery = 30;
  // Its outline there, as [metres to the right, metres over the road, colour of what comes next and its
  // shine], from the right edge of the asphalt to the left and back under the deck
  const outline = (s) => {
    const r = road(s),
      h = wallAt(s),
      d = deep(s),
      half = [
        [r, 0, pale, 0.25],
        [r + 0.1, h, pale, 0.12],
        [r + 0.36, h, pale, 0.12],
        [r + 0.36, 0.14, wood, 0.2],
        [r + walk, 0.14, pale, 0.2],
        [r + walk, -0.16, 0xffd9a0, 1.3],
        [r + walk, -0.32, belly, 0.1],
        [r * 0.66, -0.85, belly, 0.1],
        [2.5, -d, belly, 0.05],
      ];
    return [
      [r, 0, asphalt, 0.08],
      ...half.map(([u, v, ...look]) => [-u, v, ...look]),
      // On the way back what comes next is what came before.
      ...half
        .slice(1)
        .map(([u, v], i) => [u, v, half[i][2], half[i][3]])
        .toReversed(),
    ];
  };
  const parts = Math.round(long / 6.5),
    cuts = [-foot, -foot / 2, ...Array.from({ length: parts + 1 }, (_, i) => (i * long) / parts)];
  for (const [i, b] of cuts.slice(1).entries()) {
    const a = cuts[i],
      [from, to] = [a, b].map(outline);
    for (const [k, [u, h, color, shine]] of from.entries()) {
      const j = (k + 1) % from.length,
        [v, g] = from[j],
        [p, q] = [to[k], to[j]];
      // Under the ground nothing is seen.
      if (b <= 0 && Math.min(h, g) < -0.1) continue;
      m.face(point(a, u, h), point(b, p[0], p[1]), point(b, q[0], q[1]), point(a, v, g), color, {
        shine: [shine, shine],
      });
    }
    // The edges of the road and its double line, as those of the avenue where it ends
    for (const d of [-1, 1]) {
      paint(a, b, (s) => d * (road(s) - 0.55), 0.18, white);
      paint(a, b, () => d * 0.32, 0.16, yellow);
    }
    rails(a, b);
  }
  // A line on the road between two places, w metres wide, whose middle goes u(s) metres to the right
  function paint(a, b, u, w, color, h = 0.03) {
    const [p, q] = [u(a), u(b)];
    m.face(
      point(a, p + w / 2, h),
      point(b, q + w / 2, h),
      point(b, q - w / 2, h),
      point(a, p - w / 2, h),
      color,
      { shine: [0.3, 0.3] },
    );
  }
  // The rail over each low wall, and the railing of each walkway with its handrail
  function rails(a, b) {
    const middle = (a + b) / 2;
    for (const d of [-1, 1]) {
      const inner = (s, h) => point(s, d * (road(s) + 0.23), h),
        outer = (s, h) => point(s, d * (road(s) + walk - 0.14), h);
      if (a >= 0) {
        m.rod(inner(a, wall + 0.32), inner(b, wall + 0.32), 0.065, steel);
        m.rod(inner(a, wall), inner(a, wall + 0.32), 0.06, steel, { n: 3 });
      }
      if (b <= 0) continue;
      m.rod(outer(a, 1.27), outer(b, 1.27), 0.08, teal);
      for (const h of [0.55, 0.9]) m.rod(outer(a, h), outer(b, h), 0.035, steel, { n: 3 });
      for (const s of [a, middle]) m.rod(outer(s, 0.14), outer(s, 1.27), 0.06, steel, { n: 3 });
    }
  }
  // The joints of the deck, in steel, where it leaves the ground and gets to the city
  for (const s of [0.3, long - 0.6]) {
    const r = road(s) - 0.05,
      across = (u0, u1, color, h) =>
        m.face(
          point(s + u0, r, h),
          point(s + u1, r, h),
          point(s + u1, -r, h),
          point(s + u0, -r, h),
          color,
        );
    across(-0.35, 0.35, 0x8f9ba1, 0.035);
    across(-0.12, 0.12, 0x20292f, 0.045);
  }
  // Its two ends, each one with a block of light on both sides
  for (const [s, w, u] of [
    [2, 9, 0.6],
    [long - 3, 7, long - 1.2],
  ]) {
    const { x, y, z, angle } = at(s),
      half = road(s) + walk;
    m.prism(warp(rect(w, 2 * half + 1.2, x, z), angle, 1, x, z), -6, y - 0.4, {
      style: "concrete",
      color: belly,
      cap: belly,
    });
    for (const d of [-1, 1]) {
      const [a, , b] = point(u, d * (road(u) + walk + 0.75), 0),
        turned = (long, thick) => warp(rect(long, thick, a, b), at(u).angle, 1, a, b);
      m.prism(turned(2.4, 1.5), -3, 2.6, {
        style: "concrete",
        color: pale,
        to: turned(1.7, 1.1),
        cap: null,
      });
      m.prism(turned(1.75, 1.15), 2.6, 2.75, { color: teal, cap: teal });
      m.prism(turned(1.3, 0.8), 2.75, 3.4, { color: warm, cap: warm, shine: [1.2, 1.2] });
    }
  }
  // Piers, each one a stem that opens like a cup under the girder
  for (const s of piers) {
    const { x, y, z, angle } = at(s),
      ring = (w, d) => warp(oval(w, d, 16, x, z, 2.6), angle, 1, x, z),
      head = y - deep(s) + lift + 0.05;
    m.prism(ring(6.6, 10.5), -7, -1.7, {
      style: "concrete",
      color: belly,
      cap: belly,
      smooth: true,
    });
    // Where it is low the girder rests on its base.
    if (head < 0) {
      m.prism(ring(2.4, 5), -1.7, head, { color: pale, smooth: true, cap: null });
      continue;
    }
    const levels = [
      [-1.7, 1.9, 3.4],
      [Math.max(-1.2, head - 4.2), 1.75, 3.2],
      [Math.max(-0.8, head - 2.2), 1.85, 3.7],
      [Math.max(-0.4, head - 0.9), 2.1, 4.5],
      [head, 2.5, 5.4],
    ];
    for (const [k, [y1, w1, d1]] of levels.slice(1).entries()) {
      const [y0, w0, d0] = levels[k];
      m.prism(ring(w0, d0), y0, y1, {
        to: ring(w1, d1),
        color: pale,
        smooth: true,
        cap: null,
        shine: [0.5 - 0.08 * k, 0.42 - 0.08 * k],
      });
    }
  }
  // The mast, a blade that springs from the water, leans away from the curve and gets thinner up to its tip
  {
    const { angle } = at(mast.s),
      tall = 84,
      rings = 14,
      // Its middle at a height from 0 to 1, as metres to the left of the way
      lean = (f) => mast.aside + 4 * f + 19 * f * f,
      up = (f) => -1.7 + (tall + 1.7) * f,
      ring = (f, w, d) => {
        const [x, , z] = point(mast.s, -lean(f), 0);
        return warp(oval(w, d, 14, x, z, 2.5), angle, 1, x, z);
      },
      level = (f) => ring(f, 7.4 - 5.6 * f ** 0.8, 4.4 - 3 * f);
    for (const [w, d, y0, y1, color] of [
      [24, 15, -7, -2.4, 0x3a454b],
      [21, 12.5, -2.4, -1.7, belly],
    ])
      m.prism(ring(0, w, d), y0, y1, {
        ...{ style: y1 > -2 ? "concrete" : "plain", color, cap: color, smooth: true },
      });
    for (let i = 0; i < rings; i++) {
      const [f, g] = [i / rings, (i + 1) / rings];
      m.prism(level(f), up(f), up(g), {
        ...{ to: level(g), color: 0xf7f7f4, cap: g === 1 ? pale : null, smooth: true },
        shine: [0.55 - 0.3 * f, 0.55 - 0.3 * g],
      });
    }
    // Its stays, white, from the outside of the walkway to the upper half of the mast
    const many = 12;
    for (const d of [-1, 1])
      for (let k = 1; k <= many; k++) {
        const s = mast.s + (d * mast.reach * (k + 0.6)) / (many + 0.6),
          f = 0.47 + (0.5 * k) / many,
          foot = point(s, -(road(s) + walk + 0.1), 0.1),
          [x, , z] = point(mast.s + 0.6 * d, 0.5 - lean(f), 0);
        m.rod(foot, [x, up(f), z], 0.13, 0xffffff, { n: 3, shine: [0.5, 0.2] });
        m.rod([foot[0], foot[1] - 0.9, foot[2]], foot, 0.32, teal, { n: 5 });
      }
    const [x, , z] = point(mast.s, -lean(1), 0);
    m.rod([x, tall, z], [x, tall + 4, z], 0.08, steel, { n: 3 });
    m.block(x, tall, z, 0.7, 0.7, 0.7, 0xe0301e, { shine: [1.6, 1.6] });
  }
  // Lamps on the outer side of the curve, with a bent arm over the road
  for (let s = 15; s < long - 8; s += lampEvery) {
    const u = road(s) + 0.23,
      line = [
        [u, wall, 0.11],
        [u, 7.2, 0.085],
        [u - 0.35, 8.5, 0.075],
        [u - 1.3, 9.3, 0.065],
        [u - 2.9, 9.6, 0.05],
      ];
    for (const [k, [b, h, thin]] of line.slice(1).entries())
      m.rod(point(s, line[k][0], line[k][1]), point(s, b, h), line[k][2], steel, { n: 5, thin });
    const [x, y, z] = point(s, u - 3, 9.5);
    box(x, y, z, 0.4, 0.12, 1.1, lamps).rotation.y = at(s).angle;
    addLight(x, z, 24, true, 0.9, [x, y - 0.14, z]);
  }
}
