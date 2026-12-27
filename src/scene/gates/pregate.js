// The pre-gate, on the road that comes to a gate. An arch reads plates and containers on the two lanes
// that come, and at a kiosk the driver checks in before going on.
import { box, placed, strip } from "../kit.js";
import { addLight } from "../light.js";
import { lamps } from "../stage.js";
import {
  barrier,
  bollard,
  camera,
  graphite,
  island,
  ivory,
  kiosk,
  led,
  navy,
  teal,
  truss,
} from "./parts.js";

// Each lane of the road: from its middle to that of its kiosk, and how long its bar is
const lanes = [
  { side: 2.5, long: 4.1 },
  { side: 2.3, long: 4.4 },
];

// Draws it at a place of the road, whose trucks go towards `h`, and returns the barrier of each lane, the
// inner one first. `stop` is the material of a red signal. Trucks stop there, with the cab 8 m ahead.
export function pregate({ x: gx, z: gz, h: [u, w] }, { arrow, stop }) {
  const angle = Math.atan2(u, w),
    // The middle of the island of each lane, from that of the road
    middles = [0, -4.8];
  let bars;
  // Drawn towards +Z around the origin and then taken to its place
  placed(gx, gz, angle, () => {
    arch(middles, -15);
    bars = lanes.map(({ side, long }, k) => {
      const at = middles[k],
        x = at - side;
      island(at, -19, 17.6, k ? 0.9 : 1.2);
      kiosk(x, 8, 1, side);
      for (const z of [-18.2, 5.2, 11]) bollard(at, z);
      strip(x, 13.4, 3, 0.5);
      arrow(x, -24, 0);
      return { ...barrier(x, 15, 1, side, stop), long };
    });
  });
  // What moves or changes colour has a group of its own.
  for (const { arm, lamp } of bars)
    for (const { position: p, rotation } of [arm, lamp.parent]) {
      p.set(gx + p.x * w + p.z * u, p.y, gz - p.x * u + p.z * w);
      rotation.y += angle;
    }
  addLight(gx - 4.8 * w + 6 * u, gz + 4.8 * u + 6 * w, 26, false, 1);
  return bars;
}
// The arch, from the middle of the road to its edge, with the cameras of each lane
function arch([a, b], z) {
  const out = a - 10.2,
    deep = 3.4;
  for (const x of [a, out])
    for (const e of [-1, 1]) {
      box(x, 3.1, z + (e * deep) / 2, 0.3, 6.2, 0.3, ivory);
      box(x, 0.4, z + (e * deep) / 2, 0.44, 0.7, 0.5, graphite);
    }
  truss(out - 0.2, a + 0.2, 6, z, 0.9, deep, ivory);
  for (const e of [-1, 1]) {
    box((a + out) / 2, 6.1, z + e * (deep / 2 + 0.2), a - out + 0.9, 1, 0.12, navy);
    box((a + out) / 2, 5.55, z + e * (deep / 2 + 0.2), a - out + 0.9, 0.08, 0.16, teal);
  }
  for (const [k, at] of [a, b].entries()) {
    const x = at - lanes[k].side;
    led("↓", x, 6.1, z - deep / 2 - 0.34, 0.8, 0.8, Math.PI, 0x5dff9b);
    box(x, 5.42, z, 3, 0.1, 0.3, lamps);
    for (const e of [-1, 1]) camera(x + e * 0.9, 5.3, z + e * 1.2, [0, e]);
    // A line across the ground where the laser cuts
    strip(x, z, 3, 0.07, 0xff5a3c);
  }
  // Bars of light at the height of the containers, on both sides of each lane
  for (const [x, ways] of [
    [a, [-1]],
    [b, [-1, 1]],
    [out, [1]],
  ]) {
    box(x, 2.7, z, 0.2, 4.9, 0.4, graphite);
    for (const e of ways) {
      box(x + e * 0.12, 2.9, z, 0.05, 4, 0.14, lamps);
      for (const y of [1.3, 2.8, 4.1]) camera(x + e * 0.26, y, z + 0.4, [e, 0]);
    }
  }
}
