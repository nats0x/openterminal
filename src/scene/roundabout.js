import { besides, edgesOf, ring } from "../model/circuit.js";
import { sign, strip, surface } from "./kit.js";
import { oval, warp } from "./mason.js";
import { green, works as m } from "./plots.js";

// The roundabout between a pre-gate and its gate: its ground, which opens to each of its roads, the kerbs,
// the paving where the wheels of a long trailer may go, the planted island and its signs.
const kerb = 0xc9cec8,
  paving = 0x9a7f70,
  grass = 0x8ba05e,
  hedge = 0x4c7a55,
  blue = 0x1f5fae,
  steel = 0x66747e,
  white = 0xe7eeed;

// `c` is the ring of a gate and `half` half the width of its roads. `lamp` puts a street lamp beside a place
// and `arrow` paints one on the ground.
export function roundabout(c, half, { lamp, arrow, asphalt }) {
  const { x, z, arms } = c,
    at = (r, a, y) => [x + r * Math.cos(a), y, z + r * Math.sin(a)],
    // Whether an angle is in front of a road
    open = (a) => arms.some(({ h }) => Math.cos(a) * h[0] + Math.sin(a) * h[1] > 0.72);
  surface(edgesOf(c, half).flat(), 0.06, asphalt);
  for (const line of edgesOf(c, half, 0.7)) follow(line, 0.2, 0.1, white);
  const [inner, outer] = [edgesOf(c, half), edgesOf(c, half, -0.35)];
  for (const [i, line] of inner.entries())
    for (const [k, b] of line.slice(1).entries()) {
      const a = line[k],
        [p, q] = [outer[i][k], outer[i][k + 1]];
      m.face([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 0.17, b[1]], [a[0], 0.17, a[1]], 0xaeb4b0);
      m.face([a[0], 0.17, a[1]], [b[0], 0.17, b[1]], [q[0], 0.17, q[1]], [p[0], 0.17, p[1]], kerb);
    }
  // A line on the ground through some points
  function follow(line, w, y, color) {
    for (const [k, b] of line.slice(1).entries()) {
      const a = line[k],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        [u, v] = [((b[1] - a[1]) * w) / long / 2, ((a[0] - b[0]) * w) / long / 2];
      m.face(
        [a[0] + u, y, a[1] + v],
        [a[0] - u, y, a[1] - v],
        [b[0] - u, y, b[1] - v],
        [b[0] + u, y, b[1] + v],
        color,
      );
    }
  }
  // Between its two lanes, and arrows for the way round
  const between = 17;
  for (let a = 0; a < 2 * Math.PI - 0.1; a += Math.PI / 12)
    if (!open(a + 0.06))
      follow(
        [a, a + 0.12].map((v) => [x + between * Math.cos(v), z + between * Math.sin(v)]),
        0.16,
        0.1,
        white,
      );
  // Everybody goes round with the island on the left.
  for (const a of [0, 1, 2, 3].map((k) => (k * Math.PI) / 2 + Math.PI / 4))
    if (!open(a)) {
      const [u, , w] = at(20.6, a, 0);
      arrow(u, w, Math.atan2(Math.sin(a), -Math.cos(a)));
      lamp(
        { x: x + 14.6 * Math.cos(a), z: z + 14.6 * Math.sin(a), h: [Math.sin(a), -Math.cos(a)] },
        1,
      );
    }
  // The island: paving, kerb, grass and plants
  const round = (d, n = 28) => oval(2 * d, 2 * d, n, x, z);
  m.prism(round(ring.paving), 0, 0.12, { color: kerb, cap: paving, smooth: true });
  m.prism(round(ring.island), 0.1, 0.36, { color: kerb, cap: kerb, smooth: true });
  m.prism(round(ring.island - 0.4), 0.36, 1, {
    to: round(3.4),
    color: grass,
    cap: grass,
    smooth: true,
  });
  m.prism(round(3, 18), 0.9, 1.75, {
    to: round(2.7, 18),
    color: hedge,
    cap: 0x5a8a5f,
    smooth: true,
  });
  for (const [k, color] of [0x3f7350, 0x5d8148, 0x47795a].entries()) {
    const a = 2.1 * k + 0.5;
    green.put("cypress", x + 1.3 * Math.cos(a), 1.6, z + 1.3 * Math.sin(a), 6.8 - k * 0.7, color);
  }
  for (const { h } of arms) {
    const turn = Math.atan2(h[0], h[1]),
      angle = Math.atan2(h[1], h[0]),
      // u metres from the middle along this road and v to the right of who leaves by it
      place = (u, v) => besides({ x, z, h }, v, u);
    // What a driver who comes finds on the island: the way round
    const [bx, , bz] = at(5.9, angle, 0);
    for (const v of [-1.5, 1.5]) {
      const [p, q] = besides({ x: bx, z: bz, h }, v);
      m.rod([p, 0.3, q], [p, 2.1, q], 0.06, steel, { n: 3 });
    }
    sign(">>>", bx, 1.65, bz, 3, 0.95, blue, 0xffffff, turn);
    // The island between who comes and who goes, with its sign
    m.prism(
      ring.nose.map(([u, v]) => place(u, v)),
      0,
      0.2,
      { color: kerb, cap: kerb },
    );
    const [p, q] = place(28, -0.5);
    m.rod([p, 0.2, q], [p, 2.9, q], 0.05, steel, { n: 4 });
    m.prism(warp(oval(0.9, 0.09, 4, p, q), turn, 1, p, q), 0.9, 1.7, { color: blue, cap: blue });
    // Where who comes gives way
    for (let v = 1.6; v < half; v += 1.05) {
      const [e, f] = place(25.4 + (v * v) / 60, -v);
      strip(e, f, 0.7, 0.45).rotation.y = turn;
    }
  }
}
