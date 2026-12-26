// Draws the buildings that have a style in the plan. A long plot takes several, each with its forecourt.
import { noise } from "../../model/noise.js";
import { box } from "../kit.js";
import { headquarters, pavilion, terraces, tower } from "./offices.js";
import { battery, customs, substation } from "./plant.js";
import { cfs, store, workshop } from "./sheds.js";
import { finish, light, onFoot, paving, within } from "./site.js";

// Function of each style, the least width, depth and height it can be built with, and about how wide
// and how deep each one is when several fill a plot, and its colour
const formats = {
  headquarters: [headquarters, [16, 11, 3], [66, 62], 0x2f6f9a],
  terraces: [terraces, [16, 11, 3], [64, 62], 0xb88a5c],
  tower: [tower, [16, 11, 3], [58, 56], 0x119689],
  workshop: [workshop, [20, 14, 5.5], [84, 58], 0xd8a025],
  cfs: [cfs, [20, 14, 4.5], [110, 86], 0x2074bb],
  store: [store, [20, 14, 6], [110, 80], 0x31627e],
  substation: [substation, [18, 13, 4], [90, 46], 0x5b8f6a],
  customs: [customs, [30, 26, 5], [96, 72], 0x8a3b3b],
  battery: [battery, [26, 24, 5], [96, 62], 0x35b46a],
};
// `x, z` is the middle of its plot of w by d, `turn` where its front looks (0 to +Z) and h how tall it
// can be. `lone` is that of tower(), and to one that is `shut` nobody drives. When the plot is deeper
// than wide, the front takes its long side.
export function building(
  style,
  { name = "", x, z, w, d, h, turn = 0, lone = false, shut = false },
) {
  const [draw, least, most, accent] = formats[style],
    across = d > w * 1.15,
    [W, D] = across ? [d, w] : [w, d];
  within(x, z, turn + (across ? Math.PI / 2 : 0), () => {
    onFoot(shut);
    box(0, 0.1, 0, W, 0.2, D, paving);
    const small = W < least[0] || D < least[1] || h < least[2],
      [n, m] = small
        ? [Math.ceil(W / 30), Math.ceil(D / 24)]
        : [Math.max(1, Math.round(W / most[0])), Math.max(1, Math.round(D / most[1]))];
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++)
        within(((i + 0.5) / n - 0.5) * W, ((j + 0.5) / m - 0.5) * D, 0, () =>
          (small ? pavilion : draw)({
            w: W / n,
            d: D / m,
            h,
            accent,
            key: `${style} ${name} ${i} ${j}`,
            name: i === Math.floor((n - 1) / 2) && j === m - 1 ? name.trim() : "",
            lone: lone || i !== Math.floor((n - 1) / 2) || j > 0,
          }),
        );
    // Light over the plot, whatever stands on it
    for (let u = -W / 2 + 15; u < W / 2; u += 45) light(u, D / 2, 26, noise("luz", u) < 0.3, 0.5);
  });
}
export { finish };
