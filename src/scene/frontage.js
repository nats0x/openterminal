import { pavement, roadHalf } from "../model/outskirts.js";
import { circle } from "../model/viaduct.js";
import { around } from "./around.js";
import { oval, rect } from "./mason.js";
import { G } from "./plan.js";
import { green, works } from "./plots.js";

// The road in front of the port area: its pavements, the ways into the plots with their gates, and the
// circle where it ends.
const m = works,
  asphalt = 0x3b4b58,
  yard = 0x55636c,
  slabs = 0xc3c7c1,
  steel = 0x66747e,
  white = 0xe7eeed,
  red = 0xc8372d,
  { front } = G;
const flat = (x0, z0, x1, z1, y, color) =>
  m.lid(rect(x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2), () => y, color);
// What closes the way into a plot: a gate that slides along a fence, or a barrier. The rest are open.
const closed = {
  slide: [
    "docks",
    "tanks",
    "cold",
    "silos",
    "cars",
    "brick",
    "hub",
    "bulk",
    "timber",
    "isotanks",
    "boatyard",
    "solar",
    "gravel",
    "water",
  ],
  arm: ["offices", "authority", "sailing"],
};
// Pavement from x0 to x1 on the side s of the road, with round corners towards it. Between two ways in
// that almost touch there is only asphalt.
function walk(x0, x1, s) {
  const wide = Math.min(pavement, (x1 - x0) / 2 - 0.2);
  if (x1 - x0 < 1) return;
  const arc = [1, 2, 3].map((k) => [
      wide * (1 - Math.cos((k * Math.PI) / 6)),
      pavement * (1 - Math.sin((k * Math.PI) / 6)),
    ]),
    list = [
      [x0, pavement],
      [x1, pavement],
      ...arc.map(([u, v]) => [x1 - u, v]),
      ...arc.toReversed().map(([u, v]) => [x0 + u, v]),
    ].map(([x, v]) => [x, front + s * (roadHalf + v)]);
  m.prism(s > 0 ? list : list.reverse(), -0.05, 0.17, { color: 0xaeb4b0, cap: slabs });
}
// Rails on posts along X, w metres long
function fence(x0, x1, z) {
  if (x1 - x0 < 1) return;
  for (const y of [0.6, 1.75])
    m.block((x0 + x1) / 2, y, z, x1 - x0, 0.07, 0.07, steel, { cap: null });
  const n = Math.max(1, Math.round((x1 - x0) / 11));
  for (let i = 0; i <= n; i++)
    m.block(x0 + ((x1 - x0) * i) / n, 0, z, 0.12, 2, 0.12, steel, { cap: null });
}
// The way in from the road at `z` to a plot that begins at `line`. A lorry that leaves it keeps right.
function mouth({ x, wide, deep, z }, line, s) {
  const h = wide / 2,
    [a, b] = [z, line].sort((p, q) => p - q),
    [c, d] = [line, line + s * deep].sort((p, q) => p - q);
  flat(x - h - pavement, a, x + h + pavement, b, 0.05, asphalt);
  flat(x - h, c, x + h, d, 0.135, yard);
  const stop = line + s * 0.7;
  flat(
    ...(s > 0 ? [x + 0.3, stop, x + h - 0.3] : [x - h + 0.3, stop, x - 0.3]),
    stop + 0.4,
    0.15,
    white,
  );
  if (deep > 5) {
    const [e, f] = [line + s * 1.6, line + s * 4.6].sort((p, q) => p - q);
    flat(x - 0.07, e, x + 0.07, f, 0.15, white);
  }
}
// The front of a plot between its ways in, which stand open
function close({ kind, box, gates }, line, s) {
  const z = line + s * 1.6,
    slide = closed.slide.includes(kind);
  if (!slide && !closed.arm.includes(kind)) return;
  let from = box[0] + 0.4;
  for (const { x, wide } of gates.toSorted((p, q) => p.x - q.x)) {
    const h = wide / 2 + 0.35;
    if (!slide) {
      // Barrier up, with its cabinet and a booth on the other side
      m.block(x - h - 0.2, 0, z, 0.5, 1.2, 0.6, 0xf0a423);
      m.rod([x - h - 0.2, 1.1, z], [x - h, 3, z], 0.09, white);
      m.rod([x - h, 3, z], [x - h + 0.2, 4.9, z], 0.09, red);
      m.block(x + h + 1.6, 0.1, z + s * 1.4, 2.2, 2.7, 2.6, 0xe4e9e7, {
        style: "ribbon",
        floor: 2.7,
      });
      m.block(x + h + 1.6, 2.8, z + s * 1.4, 2.9, 0.18, 3.3, 0x24323b);
      continue;
    }
    fence(from, x - h, z);
    for (const e of [-1, 1]) m.block(x + e * h, 0, z, 0.36, 2.5, 0.36, 0x24323b);
    // The leaf, open, behind the fence
    const mid = x - h - wide / 2 - 0.3 > box[0] ? x - h - wide / 2 : x + h + wide / 2;
    for (const y of [0.3, 1.85])
      m.block(mid, y, z + s * 0.35, wide, 0.12, 0.08, 0x2f6f62, { cap: null });
    from = x + h;
  }
  if (slide) fence(from, box[2] - 0.4, z);
}
// Whether x is on a way into a plot of the side s, or less than `by` metres from it
const gated = (x, s, by) =>
  (s > 0 ? around.road : around.shore).some((p) =>
    p.gates.some((g) => Math.abs(g.x - x) < g.wide / 2 + by),
  );

// `lamp` is the one of harbour(), `strip` that of kit.js and onTrack(x, m) tells where the tracks go
export function frontage({ lamp, strip, box, left, onTrack }) {
  const { rail } = G,
    { turn } = around,
    avenues = G.bridges.toSorted((p, q) => p - q);
  // Without a circle it ends at the last avenue, whose edge goes on.
  if (turn === Infinity) strip(avenues.at(-1) + 9.2, front, 0.2, 16);
  for (let k = 0; k < avenues.length + (turn < Infinity); k++) {
    // From one avenue to the next. On the left it goes on, out of the port.
    const [before, after] = [avenues[k - 1], avenues[k]],
      a = k ? before + 10 : left + 10,
      b = after === undefined ? turn - circle + 1.5 : after - 10,
      // Whether the tracks cross it
      rails = rail && rail.lineX[0] > a && rail.lineX[0] < b;
    if (b - a < 30) continue;
    box((a + b) / 2, 0, front, b - a, 0.1, 2 * roadHalf, asphalt);
    for (const s of [-1, 1]) {
      const plots = s > 0 ? around.road : around.shore,
        gaps = plots
          .flatMap((p) => p.gates)
          .filter((g) => g.x > a && g.x < b)
          .map((g) => [g.x - g.wide / 2, g.x + g.wide / 2]);
      // The streets of the staff
      for (const x of s > 0 ? around.staff.mouths : [])
        if (x > a && x < b) gaps.push([x - 3, x + 3]);
      // The level crossing
      if (rails) gaps.push([Math.min(...rail.lineX) - 5, Math.max(...rail.lineX) + 5]);
      let from = k ? a + pavement : a - 10;
      const end = after === undefined ? b : b - pavement;
      for (const [u, v] of [...gaps.sort((p, q) => p[0] - q[0]), [end, end]]) {
        walk(from, u, s);
        if (u - from > 2 * pavement) strip((from + u) / 2, front + s * 4.9, u - from - 1, 0.18);
        from = v;
      }
      // The corners of the avenues
      const [e, f] = [roadHalf, roadHalf + pavement]
        .map((v) => front + s * v)
        .sort((u, v) => u - v);
      if (after !== undefined) flat(b - pavement, e, b, f, 0.05, asphalt);
      if (k) flat(a, e, a + pavement, f, 0.05, asphalt);
    }
    for (let x = a + 12; x < b - 10; x += 9) if (!onTrack(x, 4)) strip(x, front, 4, 0.18);
    // Stop lines at the level crossing
    if (rails)
      for (const e of [0, 1])
        strip(
          (e ? Math.max(...rail.lineX) : Math.min(...rail.lineX)) + (e ? 8 : -8),
          front + (e ? -2.5 : 2.5),
          0.5,
          4.6,
        );
    if (after !== undefined) strip(after - 13, front + 2.5, 0.5, 4.6);
    if (k) strip(before + 13, front - 2.5, 0.5, 4.6);
    for (let x = a + 16; x < b - 8; x += 34) {
      let at = x;
      while (gated(at, -1, 4)) at += 1;
      if (!onTrack(at, 3) && at < b - 6) lamp(at, front - 6.4, 0);
    }
  }
  for (const [s, plots] of [
    [1, around.road],
    [-1, around.shore],
  ])
    for (const p of plots) {
      const line = front + s * (roadHalf + pavement);
      for (const g of p.gates) mouth(g, line, s);
      close(p, line, s);
    }
  if (turn < Infinity) end(turn, lamp, Boolean(around.viaduct));
}
// Circle to turn round, with a planted island and a pavement around it. With `on` a road leaves it on the
// right as well.
function end(x, lamp, on) {
  m.lid(oval(2 * circle, 2 * circle, 30, x, front), () => 0.052, asphalt);
  const n = 30,
    open = Math.asin((roadHalf + 0.4) / circle),
    at = (r, a, y) => [x - r * Math.cos(a), y, front - r * Math.sin(a)],
    step = (2 * (Math.PI - open)) / n,
    // The road on the right opens to the circle with an arc of radius r on each side.
    r = 9,
    off = roadHalf + r,
    far = Math.sqrt((circle + r) ** 2 - off ** 2),
    opening = Math.atan2(off, far);
  if (on)
    for (const s of [-1, 1]) {
      const arc = Array.from({ length: 8 }, (_, k) => {
          const a = -Math.PI / 2 - ((Math.PI / 2 - opening) * k) / 7;
          return [x + far + r * Math.cos(a), front + s * (off + r * Math.sin(a))];
        }),
        list = [[x + circle - 3, front + s * (roadHalf - 1)], ...arc];
      m.lid(s < 0 ? list : list.toReversed(), () => 0.052, asphalt);
    }
  for (let i = 0; i < n; i++) {
    const [a, b] = [open + i * step, open + (i + 1) * step];
    if (on && Math.abs((a + b) / 2 - Math.PI) < opening) continue;
    const [r, R] = [circle, circle + 2.6];
    m.face(at(r, a, 0.17), at(r, b, 0.17), at(R, b, 0.17), at(R, a, 0.17), slabs);
    m.face(at(r, a, 0), at(r, b, 0), at(r, b, 0.17), at(r, a, 0.17), 0xaeb4b0);
  }
  m.prism(oval(10, 10, 18, x, front), 0, 0.24, { color: 0xc9cec8, cap: 0xc9cec8, smooth: true });
  m.prism(oval(9.2, 9.2, 18, x, front), 0.2, 0.3, { color: 0x8ba05e, cap: 0x8ba05e, smooth: true });
  m.prism(oval(6, 6, 12, x, front), 0.3, 0.9, {
    to: oval(4.6, 4.6, 12, x, front),
    color: 0x4c7a55,
    cap: 0x5a8a5f,
    smooth: true,
  });
  for (const [k, c] of [0x3f7350, 0x5d8148, 0x47795a].entries()) {
    const a = 2.1 * k;
    green.put("cypress", x + 1.4 * Math.cos(a), 0.6, front + 1.4 * Math.sin(a), 6.4 - k * 0.6, c);
  }
  for (const a of on ? [1.2, 5.1] : [1.2, 3.14, 5.1]) {
    const [u, , v] = at(circle + 1.5, a, 0);
    lamp(u, v, 0);
  }
  // Benches on the far side
  for (const a of [2.5, 3.8]) {
    const [u, , v] = at(circle + 1.9, a, 0);
    m.block(u, 0.5, v, 0.6, 0.12, 2.4, 0x9c7a52, { angle: -a });
    m.block(u, 0.17, v, 0.4, 0.33, 1.8, 0x4a565c, { angle: -a });
  }
}
