import { real } from "../ui/live.js";
import { walls } from "./facades.js";
import { harbour } from "./harbour.js";
import { beam, box, cylinder, flush, sign, strip, white } from "./kit.js";
import { G } from "./plan.js";
import { lamps, scene, skyLight } from "./stage.js";

// What lights up at night together with the lamps
const windows = [walls];
// Arrow on the road, for the next flush(). It points to +Z with a = 0 and to +X with Math.PI / 2.
function arrow(x, z, a, c = white) {
  const u = Math.sin(a),
    v = Math.cos(a);
  box(x, 0.148, z, 0.32, 0.035, 4.2, c).rotation.y = a;
  for (const d of [-1, 1])
    beam(
      [x + u * 2.15, 0.15, z + v * 2.15],
      [x + u * 0.44 + v * d, 0.15, z + v * 0.44 - u * d],
      0.23,
      c,
    );
}
const animateHarbour = harbour({
  G,
  scene,
  box,
  flush,
  cylinder,
  lamps,
  skyLight,
  sign,
  arrow,
  strip,
  real,
});

export { animateHarbour, arrow, windows };
