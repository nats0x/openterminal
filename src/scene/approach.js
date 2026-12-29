import { besides, farFrom, leaves } from "../model/circuit.js";
import { around } from "./around.js";
import { box, cylinder, placed, strip, surface } from "./kit.js";
import { addLight } from "./light.js";
import { rect } from "./mason.js";
import { G } from "./plan.js";
import { build, shorePlots, works } from "./plots.js";
import { roundabout } from "./roundabout.js";
import { lamps } from "./stage.js";

// The road that the trucks of a gate take through its pre-gates, from the road of the port to the lanes
// of the gate, with its lines, its lamps and its trees, and where they wait beside each pre-gate. Straight
// avenues are of harbour.js.

const grey = 0x697882,
  yellow = 0xf0c245,
  half = 10.8; // of these roads, as the lanes go further apart in their bends
// The parts of those roads, each one once although two gates share it, as lists of places. The last one of
// a gate goes on up to its lanes.
const parts = [
  ...new Map(
    G.gates.flatMap((g) =>
      (g.way ?? []).map((leg, i) => {
        const last = i === g.way.length - 1,
          // A roundabout has its own ground, up to where the last part goes on to the gate.
          from = last && g.ring ? leg.slice(-1) : leg,
          whole = last ? [...from, { ...leg.at(-1), z: g.portal - 124 }] : leg,
          ends = [whole[0], whole.at(-1)];
        return [ends.map((p) => [p.x, p.z, ...p.h].map((v) => v.toFixed(2))).join(), whole];
      }),
    ),
  ).values(),
];
// Places along a part from metre `from` on, every `every` metres, with their heading and `metre`
function* along(line, every, from = every / 2) {
  let next = from,
    gone = 0;
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]],
      long = Math.hypot(q.x - p.x, q.z - p.z);
    for (; next <= gone + long && long > 0.01; next += every) {
      const u = (next - gone) / long;
      yield {
        x: p.x + (q.x - p.x) * u,
        z: p.z + (q.z - p.z) * u,
        h: [(q.x - p.x) / long, (q.z - p.z) / long],
        metre: next,
      };
    }
    gone += long;
  }
}
const turnOf = ([u, w]) => Math.atan2(u, w); // the turn that takes +Z to a heading

// Once, from harbour(). `tree` is its own, and `arrow` that of surroundings.js.
export function approach({ tree, arrow, asphalt, onTrack }) {
  for (const [i, line] of parts.entries()) {
    // As wide as the avenue where it leaves the road of the port and where it gets to the gate
    const slim = [line[0].z < G.front + leaves + 0.1, line.at(-1).z > G.gate.portal - 124.1],
      widths = line.map((_, k) =>
        (slim[0] && !k) || (slim[1] && k === line.length - 1) ? 10 : half,
      ),
      total = line
        .slice(1)
        .reduce((s, b, k) => s + Math.hypot(b.x - line[k].x, b.z - line[k].z), 0),
      // The same for what is painted along its edge
      halfAt = (metre) =>
        half -
        (half - 10) *
          Math.max(slim[0] ? 1 - metre / 5.4 : 0, slim[1] ? 1 - (total - metre) / 14 : 0, 0);
    surface(
      [1, -1].flatMap((d) => {
        const side = line.map((p, k) => besides(p, d * widths[k]));
        return d > 0 ? side : side.reverse();
      }),
      0.06,
      asphalt,
    );
    // Nothing is painted where another one of them goes over it.
    const clear = (x, z) =>
      parts.every((o, k) => k === i || farFrom(o, x, z) > 9.9) &&
      G.gates.every((g) => g.way || Math.abs(x - g.x) > 10.3 || z > g.portal - 124);
    // A line v metres to the right of the middle, in pieces that follow it, `long` metres each, with or
    // without gaps
    const paint = (v, wide, color, long, every = long) => {
      for (const p of along(line, every)) {
        const [x, z] = besides(p, typeof v === "function" ? v(p.metre) : v);
        // Without gaps on the outer side of a bend, which is longer
        const own = long === every ? 1.35 * long : long + 0.15;
        if (clear(x, z)) strip(x, z, wide, own, color).rotation.y = turnOf(p.h);
      }
    };
    for (const d of [-1, 1]) {
      paint((metre) => d * (halfAt(metre) - 0.7), 0.2, undefined, 3);
      paint(d * 0.35, 0.18, yellow, 3);
      paint(d * 4.8, 0.16, undefined, 4, 9);
      for (const p of along(line, 64, 24))
        for (const v of [2.5, 7.1]) {
          const [x, z] = besides(p, d * v);
          if (clear(x, z)) arrow(x, z, turnOf(p.h) + (d > 0 ? 0 : Math.PI));
        }
      for (const p of along(line, 30)) {
        const [x, z] = besides(p, d * 11.5);
        if (!parts.some((o) => farFrom(o, x, z) < 11)) lamp(p, d);
      }
      for (const p of along(line, 10.5)) {
        const [x, z] = besides(p, d * 17);
        if (!around.onWay(x, z) && !onTrack(x, 6) && !around.byGate(x, z)) tree(x, z);
      }
    }
  }
  for (const g of G.gates) if (g.ring) roundabout(g.ring, half, { lamp, arrow, asphalt });
  for (const w of around.waits) {
    build(() => shorePlots.waiting.draw(), w, w.angle);
    // Its two ways in, from the edge of the road
    works.at(w.x, w.z, w.angle, () => {
      for (const u of [-22, 22]) {
        // As far as the road is there, which may bend away
        let end = 25.6;
        while (end < 40 && parts.every((line) => farFrom(line, ...works.spot(u, end)) > half - 1))
          end += 0.5;
        works.prism(rect(9, end - 21.2, u, (end + 21.2) / 2), -0.3, 0.07, {
          color: asphalt,
          cap: asphalt,
        });
      }
    });
    addLight(w.x, w.z, 40, false, 0.8);
  }
  for (const [x, z] of around.woods) tree(x, z);
}
// Street lamp on the side d of the road, whose arm looks to it
function lamp(p, d) {
  const [x, z] = besides(p, d * 11.5),
    [u, w] = besides(p, d * 8.9),
    high = 9;
  // Looking along the road, its right is -X.
  placed(x, z, turnOf(p.h), () => {
    box(0, high / 2, 0, 0.2, high, 0.2, grey, null, cylinder);
    box(d * 1.4, high, 0, 2.8, 0.14, 0.2, grey);
    box(d * 2.6, high - 0.14, 0, 1.1, 0.2, 0.5, lamps);
  });
  addLight(u, w, 27, true, 0.95, [u, high - 0.14, w]);
}
