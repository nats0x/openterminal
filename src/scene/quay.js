import { fleet } from "../model/carriers.js";
import { beam, box, cylinder, dark, hex, paint, steel, strip, yellow } from "./kit.js";
import { channel } from "./makers/reels.js";
import { cableZ } from "./makers/sts-parts.js";

// Black and yellow stripes of the crane stops
const hazard = paint(128, 128, (g) => {
  g.fillStyle = hex(yellow);
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = hex(dark);
  for (let x = -128; x < 128; x += 64) {
    g.beginPath();
    for (const [u, v] of [
      [0, 128],
      [32, 128],
      [160, 0],
      [128, 0],
    ])
      g.lineTo(x + u, v);
    g.fill();
  }
});
// Crane stop at the end of a rail: anchored frame with a rubber buffer at the height of
// the bogies. d points away from the crane.
function stop(x, z, d) {
  box(x + d * 1.1, 0.12, z, 2.7, 0.16, 1.7, steel);
  for (const u of [0.75, 2.2])
    for (const e of [-0.68, 0.68])
      box(x + d * u, 0.25, z + e, 0.2, 0.14, 0.2, dark, null, cylinder);
  box(x + d * 0.3, 1.2, z, 0.5, 2, 1.6, hazard);
  for (const e of [-0.5, 0.5])
    beam([x + d * 0.5, 1.95, z + e], [x + d * 2.1, 0.25, z + e], 0.26, yellow);
  box(x - d * 0.02, 1.45, z, 1.05, 0.16, 1.05, steel, null, cylinder).rotation.z = Math.PI / 2;
  box(x - d * 0.35, 1.45, z, 0.85, 0.6, 0.85, dark, null, cylinder).rotation.z = Math.PI / 2;
}

// What every quay shares, in its own frame: X along the quay and the water on +Z.
// Distances are measured from one end, at `start`, and grow towards d. deck, rails and
// coping say where each part begins, and `to` how far from the end they stop, so that two berths
// can meet at a corner. bollards has the distance to the first one or to all of them. Without a
// `berth` there are no crane rails.
export function quayside(
  start,
  d,
  length,
  {
    deck = 2,
    rails = 3,
    coping = 0.1,
    to = { deck: 2, rails: 3, coping: 0.1 },
    bollards,
    berth = true,
  },
) {
  // X of a distance along the quay
  const at = (s) => start + d * s;
  // Box between two distances along the quay, centred at y, z, h tall and w wide
  const run = (from, to, y, z, h, w, c) => box(at((from + to) / 2), y, z, to - from, h, w, c);
  run(deck, length - to.deck, 0.01, -10, 0.04, 16, 0x5a666e);
  if (berth && length - rails - to.rails > 30) {
    const end = length - to.rails;
    channel(at(rails), at(end), cableZ);
    for (const z of [-2, -17]) {
      run(rails - 2.6, end + 2.6, 0.02, z, 0.06, 1.2, 0xb6b8b2);
      // The rail, in its channel
      run(rails, end, 0.055, z, 0.02, 0.62, dark);
      run(rails, end, 0.09, z, 0.12, 0.18, 0xa9b4b9);
      stop(at(rails), z, -d);
      stop(at(end), z, d);
    }
  }
  for (let s = 0; s < length; s += 4)
    run(
      Math.max(s, coping),
      Math.min(s + 4, length - to.coping),
      0.09,
      -0.45,
      0.1,
      0.7,
      s % 8 ? dark : yellow,
    );
  for (let s = 4; s < length - 3; s += 8) box(at(s), -1.25, 0.25, 2, 2, 0.8, dark);
  const all = Array.isArray(bollards)
    ? bollards
    : Array.from(
        { length: Math.ceil((length - 0.6 - bollards) / 20) },
        (_, i) => bollards + 20 * i,
      );
  for (const s of all) {
    box(at(s), 0.42, -0.75, 0.78, 0.85, 0.78, yellow, null, cylinder);
    box(at(s), 0.9, -0.75, 1.14, 0.2, 1.14, dark, null, cylinder);
  }
}
// Both sides of the lane under the cranes, in Z of the quay. That of the shuttle carriers is wider and
// nearer to the water.
export function laneSides(shuttle) {
  const [middle, half] = shuttle ? [fleet.shuttle.laneZ, 2.9] : [-10, 2.1];
  return [middle - half, middle + half];
}
// That lane, dashed on both sides
export function craneLane(from, to, shuttle = false) {
  for (let x = from; x < to; x += 8)
    for (const z of laneSides(shuttle)) strip(x, z, 3.6, 0.14, yellow);
}
