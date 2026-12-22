import * as T from "three";
import { real } from "../ui/live.js";
import { harbour } from "./harbour.js";
import { beam, box, cylinder, flush, group, paint, sign, strip, surface, white } from "./kit.js";
import { G } from "./plan.js";
import { lamps, scene, skyLight, software } from "./stage.js";

// Facades: 16 x 16 windows per tile, some of them lit at night.
const windows = [0, 1].map((style) => {
  const draw = (night) => (g, W) => {
    const u = W / 16;
    g.fillStyle = night ? "#000" : "#ffffff";
    g.fillRect(0, 0, W, W);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        const on = (i * 73 + j * 151 + ((i * j) % 7) * 31 + style * 17) % 100 < 34;
        if (night && !on) continue;
        g.fillStyle = night
          ? ["#ffd48a", "#ffe9bd", "#cfe3ff"][(i + 2 * j) % 3]
          : ["#5d7687", "#4c6577", "#6d8796"][(i * 3 + j) % 3];
        if (style) g.fillRect(i * u + 1, j * u + u * 0.12, u - 2, u * 0.7);
        else g.fillRect(i * u + u * 0.24, j * u + u * 0.2, u * 0.5, u * 0.56);
      }
  };
  const m = paint(512, 512, draw(false)),
    night = paint(512, 512, draw(true));
  for (const t of [m.map, night.map]) t.wrapS = t.wrapT = T.RepeatWrapping;
  m.vertexColors = true;
  m.emissiveMap = night.map;
  m.emissive.set(0xffffff);
  m.emissiveIntensity = 0;
  night.dispose();
  return m;
});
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
  beam,
  flush,
  group,
  cylinder,
  lamps,
  skyLight,
  sign,
  arrow,
  surface,
  strip,
  windows,
  software,
  real,
});

export { animateHarbour, arrow, windows };
