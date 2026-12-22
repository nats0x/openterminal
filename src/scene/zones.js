// Ground with another use: truck aprons, empty depots, buildings and car parks.
import { container, storage } from "./containers.js";
import { asphalt } from "./ground.js";
import { box, cylinder, dark, flush, random, sign, steel, strip, white } from "./kit.js";
import { addLight } from "./light.js";
import { G } from "./plan.js";
import { lamps, scene } from "./stage.js";
import { arrow } from "./surroundings.js";

const parked = [], // road trucks at rest, as [x, z, heading]
  blue = 0x2f4a5c;
// As many as fit, evenly spaced around the middle
const spots = (length, step) => {
  const n = Math.floor(length / step);
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);
};
const kinds = {
  // Open apron with truck bays on both sides of a drive aisle
  apron({ x, z, w, d }) {
    box(x, 0.03, z, w, 0.07, d, 0xc9d0cd);
    const deep = d / 2 - 6,
      columns = spots(w - 16, 20);
    for (const s of deep < 7 ? [1] : [-1, 1]) {
      const at = deep < 7 ? 0 : deep;
      for (const u of columns) {
        for (const e of [-10, 10]) strip(x + u + e, z + s * at, 0.2, 10, blue);
        for (const e of [-3, 1.6]) if (random() < 0.45) parked.push([x + u, z + s * (at + e), s]);
      }
      if (at) arrow(x - s * 20, z + s * 2, (s * Math.PI) / 2, blue);
    }
  },
  // Empty containers, in piles of four rows with an aisle for the handler
  empties({ name, x, z, w, d, h }) {
    box(x, 0.03, z, w, 0.07, d, 0x707c81);
    const tiers = Math.max(1, Math.min(6, Math.floor(h / 2.64)));
    for (const v of spots(d - 4, 20))
      for (const u of spots(w - 4, 12.7))
        for (let k = 0; k < 4; k++) {
          const levels = Math.max(1, tiers - Math.floor(random() * 3));
          for (let l = 0; l < levels; l++)
            container(
              x + u,
              1.38 + l * 2.64,
              z + v + (k - 1.5) * 2.6,
              undefined,
              null,
              name.trim(),
            );
        }
  },
  building({ name, x, z, w, d, h }) {
    box(x, 0.12, z, w, 0.24, d, 0xb3bfc0);
    const [W, D] = [w - Math.min(4, w / 5), d - Math.min(4, d / 5)];
    box(x, h / 2, z, W, h, D, 0xe7eeed);
    box(x, h + 0.2, z, W + 0.6, 0.5, D + 0.6, 0x119689);
    for (const u of spots(W - 14, 16)) box(x + u, h + 0.9, z, 4, 1.2, Math.min(5, D / 3), steel);
    // Doors on the side of the quay and a line of windows under the roof
    for (const u of spots(W - 4, 7)) {
      box(x + u, Math.min(2.4, h * 0.4), z + D / 2, 4.6, Math.min(4.6, h * 0.75), 0.16, dark);
      if (h > 9) box(x + u, h - 1.8, z - D / 2, 5, 1.4, 0.16, random() < 0.5 ? lamps : dark);
    }
    if (h > 5 && W > 10) {
      const wide = Math.min(24, W * 0.7),
        tall = Math.min(2.4, h * 0.24);
      box(x, h - tall, z + D / 2 + 0.1, wide + 0.6, tall + 0.4, 0.3, white);
      sign(name.trim(), x, h - tall, z + D / 2 + 0.3, wide, tall, 0x123752, white, 0);
    }
  },
  parking({ x, z, w, d }) {
    box(x, 0.03, z, w, 0.07, d, asphalt);
    for (const v of spots(d - 1, 17))
      for (const s of d < 17 ? [1] : [-1, 1])
        for (const u of spots(w - 2, 3)) {
          const at = z + v + s * 5.4;
          strip(x + u - 1.5, at, 0.12, 5.4);
          if (random() < 0.4) continue;
          const color = [0xd9dfe2, 0x7d1f22, 0x25405c, 0x30363b][Math.floor(random() * 4)];
          box(x + u, 0.75, at, 1.8, 0.7, 4.3, color);
          box(x + u, 1.35, at + 0.2, 1.6, 0.7, 2.3, 0x1b2c38);
          for (const e of [-1.35, 1.35])
            box(x + u, 0.41, at + e, 0.64, 1.94, 0.64, 0x14191d, null, cylinder).rotation.z =
              Math.PI / 2;
        }
  },
};
for (const zone of G.zones) {
  kinds[zone.use](zone);
  if (zone.use !== "building")
    for (const u of spots(Math.max(zone.w, 60), 60))
      for (const v of spots(Math.max(zone.d, 60), 60)) addLight(zone.x + u, zone.z + v, 44);
}
flush(scene, storage);

export { parked };
