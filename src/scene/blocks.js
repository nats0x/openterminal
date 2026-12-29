import { edgeOf } from "../model/front.js";
import { classAt } from "../model/imo.js";
import { otherOf } from "../model/layout.js";
import { place } from "../model/motion.js";
import { noise } from "../model/noise.js";
import { isCold } from "../model/reefer.js";
import { half, long, pairsIn } from "../model/sizes.js";
import { container, storage } from "./containers.js";
import { marks, placards } from "./danger.js";
import { asphalt, R } from "./ground.js";
import { box, cylinder, dark, flush, group, random, steel, strip, yellow } from "./kit.js";
import { addLight } from "./light.js";
import { G } from "./plan.js";
import { lamps, scene } from "./stage.js";
import { arrow } from "./surroundings.js";
import { transferGround } from "./transfer.js";

const gantries = G.blocks,
  // Dangerous goods: each container at rest with its class, and the class painted before each bay
  tagged = [],
  painted = [];
// Everything on the ground of a block goes in its own frame, so a turned one is drawn turned.
for (const angle of [...new Set(G.blocks.map((b) => b.frame.angle))].sort((a, b) => a - b)) {
  const blocks = G.blocks.filter((b) => b.frame.angle === angle);
  for (const b of blocks) {
    // The bays of reefers go in pairs, closer to each other.
    const color = { reefer: 0x2f7fd0, imo: 0xf07a1c }[b.cargo] ?? 0xcfd6d3;
    if (b.end) {
      transferGround(b, color);
      continue;
    }
    const w = b.x1 - b.x0,
      u = (b.x0 + b.x1) / 2,
      span = w + 8,
      rows = 3 * b.rows,
      far = 6.6 + rows, // from the truck lane to the second row of legs
      auto = b.mode === "auto";
    box(u, 0.02, b.lane + b.dir * (5 + rows / 2), span, 0.05, rows + 0.6, 0x707c81);
    for (const z of [6, -far]) {
      box(u, 0.03, b.lane - b.dir * z, span, 0.06, 2.4, 0xb4bab5);
      if (auto) box(u, 0.12, b.lane - b.dir * z, span, 0.12, 0.16, dark);
    }
    // The lane of an open block reaches the street at both ends, and goes under the road of a quay at
    // an angle. Any other stops 8.5 m out.
    const edge = (end, side) =>
        b.open ? end.u - (end.road.way ? 0 : side * (end.road.width / 2)) : null,
      a0 = edge(b.lo, -1) ?? b.x0 - 8.5,
      a1 = edge(b.hi, 1) ?? b.x1 + 8.5;
    box((a0 + a1) / 2, 0.03, b.lane, a1 - a0, 0.06, 5.4, asphalt);
    for (const d of [-1, 1]) strip(u, b.lane + d * 2.3, span, 0.16, yellow);
    for (let x = b.x0 + 20; x < b.x1 - 10; x += 60)
      arrow(x, b.lane, (b.heading * Math.PI) / 2, yellow);
    for (const [i, x] of b.bays.entries()) {
      const [side, tone] = isCold(b, i) ? [6.2, 0x2f7fd0] : [6.5, color];
      for (const e of [-side, side]) strip(x + e, b.lane + b.dir * (5 + rows / 2), 0.1, rows, tone);
    }
    if (auto) {
      // Nobody walks into an automatic block: fence on three sides, open to the truck lane.
      const back = b.lane + b.dir * (far + 1.6),
        front = b.lane + b.dir * 3.4,
        n = Math.round(span / 6);
      // Post of the fence, in the frame of the block
      const post = (x, z) => box(x, 1.1, z, 0.12, 2.2, 0.12, steel);
      for (let i = 0; i <= n; i++) post(b.x0 - 4 + (i * span) / n, back);
      for (const x of [b.x0 - 4, b.x1 + 4])
        for (let i = 0; i < 6; i++) post(x, front + ((back - front) * i) / 6);
      for (const y of [0.7, 1.4, 2.1]) {
        box(u, y, back, span, 0.06, 0.06, yellow);
        for (const x of [b.x0 - 4, b.x1 + 4])
          box(x, y, (front + back) / 2, 0.06, 0.06, Math.abs(back - front), yellow);
      }
    }
  }
  const frame = angle ? group() : scene;
  if (angle) frame.rotation.y = angle;
  flush(frame);
  // Stacks. Two full tiers under the working bay keep every move on solid support.
  for (const b of blocks) {
    b.levels = []; // containers at rest in each row of each bay, for the plugs of the reefers
    const tops = new Map(); // height of each stack and, if it may be of 45 ft, its last container
    for (const [i, x] of b.bays.entries()) {
      const imo = b.cargo === "imo" ? classAt(b, i) : undefined,
        cold = isCold(b, i),
        visited = [b, otherOf(G, b)].some((o) => o?.stops.some((dx) => Math.abs(o.x + dx - x) < 1)),
        // Up to where a crane with a transfer area may pile the bays that it goes over with a load
        most = Math.min(
          b.end ? ([3, 4, 4][b.end < 0 ? i : b.bays.length - 1 - i] ?? 6) : 6,
          // and up to where the rack of the reefers has plugs
          b.racks?.find((r) => r.bays.includes(i))?.tiers ?? 6,
        );
      if (imo) {
        const p = b.at(x, b.lane + b.dir * 3.9);
        painted.push([p.x, p.z, p.angle + (b.dir < 0 ? 0 : Math.PI), imo]);
      }
      // The rows in the place of the truck lane go before row 0. The stairs of the racks take one.
      for (let k = cold ? -b.fore : -b.extra; k < b.rows; k++) {
        // The RTG handles the third tier of its working bay and of the first two rows it visits.
        const work = (i === b.rtgBay && k < 5) || (k >= 0 && k < 2 && visited),
          levels = work
            ? 2
            : Math.min(
                // The crane puts those of 45 ft on the second row, over the bays beside it, and
                // they cross the first one on their way.
                (k === 0 || k === 1) && Math.abs(i - b.rtgBay) === 1 ? 3 - k : most,
                // The empty hook goes along the rows in the place of the lane, and down beside them.
                k < 0 ? (visited ? 4 : 5) : 6,
                Math.max(1, Math.round(b.tiers * (0.35 + 0.65 * random()))),
              ),
          // Two of 20 ft take a place below those of 40, and those that the crane moves stand on
          // them. A reefer needs its machinery at the rack, so there is only one, and the whole
          // stack.
          pairs = work && !cold && !imo ? 2 : pairsIn(levels, b.name, i, k),
          // Half of the place, 1 or -1, where a stack of only 20 ft is one higher than in the
          // other. With 0 both are the same.
          v = noise("20", b.name, i, k),
          higher = work || cold || pairs < levels || v > 0.6 ? 0 : v < 0.3 ? 1 : -1,
          turned = b.face?.[i] > 0 ? Math.PI : 0,
          single = cold && !work && pairs > 0,
          p = b.at(x, b.rowZ(k)),
          name = b.name.trim();
        if (k >= -b.fore) b.levels.push(levels);
        for (let l = 0; l < levels; l++) {
          const feet = single || (!cold && l < pairs) ? 20 : 40,
            alone = l === levels - 1 && higher,
            // Adds one, some metres along the block from the middle of the bay.
            add = (off, line) => {
              const at = off ? b.at(x + off, b.rowZ(k)) : p,
                c = container(at.x, 1.38 + l * 2.64, at.z, line, null, name, undefined, cold, feet);
              // The machinery of a reefer looks to its rack.
              c.rotation.y = p.angle + turned;
              c.userData.cargo.angle = p.angle;
              if (imo) {
                c.userData.cargo.imo = imo;
                tagged.push([c, imo, long[feet]]);
              }
              return c;
            },
            m = add(single ? b.face[i] * half : feet === 20 ? (alone || 1) * half : 0);
          // The other one of the pair is of the same carrier.
          if (feet === 20 && !single && !alone) add(-half, m.userData.cargo.n % 8);
          if (l === levels - 1)
            tops.set(100 * i + k, { i, levels, m: feet === 40 && !cold && !imo && m });
          // Its plug, for plugAt()
          if (cold)
            m.userData.cargo.plug = [b, b.racks.findIndex((r) => r.bays.includes(i)), i, k, l];
        }
      }
    }
    // Some of the highest ones are of 45 ft, where both ends are over lower stacks. The cranes do
    // not work next to them.
    const busy = [
      b.rtgBay,
      ...b.stops.map((dx) => b.bays.findIndex((x) => Math.abs(b.x + dx - x) < 1)),
    ];
    for (const [key, { i, levels, m }] of tops) {
      if (!m || b.end || busy.some((j) => Math.abs(j - i) < 2)) continue;
      const free = (d) =>
        !(i + d in b.bays) || (!isCold(b, i + d) && tops.get(key + 100 * d)?.levels < levels);
      if (!free(-1) || !free(1)) continue;
      if (noise("45", b.name, key) < 0.5) continue;
      m.scale.x = long[45];
      m.userData.cargo.feet = 45;
    }
  }
  flush(scene, storage);
}
if (tagged.length) {
  storage.add(placards(tagged));
  scene.add(marks(painted, 2.1));
}
// High masts stand on the strip between back-to-back blocks and along the apron.
function mast(x, z, h, radius) {
  box(x, h / 2, z, 0.36, h, 0.36, steel, null, cylinder);
  box(x, 0.5, z, 0.9, 1, 0.9, yellow, null, cylinder);
  box(x, h, z, 4.2, 0.36, 0.95, dark);
  for (const d of [-1, 1]) box(x + d * 1.15, h - 0.39, z, 1.7, 0.58, 1.14, lamps);
  addLight(x, z, radius, false, 1, [x, h - 0.6, z]);
}
// Two blocks back to back share theirs. The blocks on the quay get another line in front.
const masts = [];
// Row of masts h metres tall at v of the frame of a block, one every 52 m or so and `inset` metres
// short at both ends. It adds none within 14 m of another. `radius` is that of the light below.
function line(b, v, h, radius, inset = 0) {
  const a = b.x0 - 4 + inset,
    long = b.x1 - b.x0 + 8 - 2 * inset,
    n = Math.max(1, Math.round(long / 52));
  for (let i = 0; i <= n; i++) {
    const { x, z } = b.at(a + (long * i) / n, v);
    if (masts.some((m) => Math.hypot(m[0] - x, m[1] - z) < 14)) continue;
    masts.push([x, z]);
    mast(x, z, h, radius);
  }
}
for (const b of G.blocks) {
  const back = b.dir < 0 ? b.top : b.bottom,
    front = b.dir < 0 ? b.bottom : b.top;
  line(b, back, 30, 56);
  const quay = edgeOf(G.parts, b.cx - 1, b.cx + 1);
  if (!b.turn && !b.angle && front > quay + G.apronZ - R / 2 - 6) line(b, front - 0.6, 26, 44, 20);
}
// The crossings are away from the masts, so each one gets a pool of its own.
for (const r of G.roads.h) for (const c of r.cross) addLight(c.at, r.at, 40, false, 0.75);
for (const r of G.roads.o)
  for (const { point, road } of r.cross)
    if (road.axis === "v" || road.index < r.index) addLight(...point, 40, false, 0.75);
for (const c of G.cranes) {
  const { x, z } = place(c.ship.frame, c.x, -10);
  addLight(x, z, 34, false, 1);
}
flush();

export { gantries };
