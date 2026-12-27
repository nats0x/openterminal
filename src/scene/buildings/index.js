// Draws the buildings that have a style in the plan. A long plot takes several, each with its forecourt.
import { kindOf, sizeOf } from "../../model/buildings.js";
import { noise } from "../../model/noise.js";
import { box } from "../kit.js";
import { modules, stacked } from "./cabins.js";
import { cantilever, curved, lattice, twin } from "./glass.js";
import { brick, courtyard, meadow } from "./masonry.js";
import { headquarters, pavilion, terraces, tower } from "./offices.js";
import { academy, beacon, canteen, clinic } from "./people.js";
import { battery, customs, substation } from "./plant.js";
import { firehouse, fuel, parkdeck, pumps } from "./services.js";
import { cfs, store, workshop } from "./sheds.js";
import { finish, light, onFoot, paving, within } from "./site.js";
import { border, coldstore, scanner, wash } from "./works.js";

// Function of each style, the least width, depth and height it can be built with, and its colour
export const formats = {
  headquarters: [headquarters, [16, 11, 3], 0x2f6f9a],
  curved: [curved, [16, 11, 3], 0x3c8fa8],
  cantilever: [cantilever, [16, 11, 3], 0x8f5136],
  twin: [twin, [16, 11, 3], 0x9c8f78],
  lattice: [lattice, [16, 11, 3], 0xc79a4a],
  courtyard: [courtyard, [16, 11, 3], 0xb96f52],
  terraces: [terraces, [16, 11, 3], 0xb88a5c],
  brick: [brick, [16, 11, 4], 0x9c5745],
  meadow: [meadow, [16, 11, 3], 0x6f8f4c],
  stacked: [stacked, [18, 13, 3.4], 0xd9772b],
  modules: [modules, [14, 11, 3.4], 0x2f6ea3],
  tower: [tower, [16, 11, 3], 0x119689],
  beacon: [beacon, [16, 11, 3], 0xe2682f],
  canteen: [canteen, [16, 11, 3.4], 0x3f8fbd],
  clinic: [clinic, [16, 11, 3], 0x2f9e6b],
  academy: [academy, [16, 11, 3], 0xe2a02e],
  parkdeck: [parkdeck, [16, 14, 3], 0x1f9e8f],
  workshop: [workshop, [20, 14, 5.5], 0xd8a025],
  cfs: [cfs, [20, 14, 4.5], 0x2074bb],
  store: [store, [20, 14, 6], 0x31627e],
  coldstore: [coldstore, [22, 16, 5], 0x3f7f9f],
  wash: [wash, [16, 18, 5], 0x1f8fb0],
  customs: [customs, [30, 26, 5], 0x8a3b3b],
  border: [border, [24, 18, 4.6], 0x1d7d84],
  scanner: [scanner, [16, 18, 5], 0xe2682f],
  firehouse: [firehouse, [18, 14, 4.6], 0xb5261f],
  fuel: [fuel, [18, 16, 4.6], 0x2f7fb8],
  battery: [battery, [26, 24, 5], 0x35b46a],
  substation: [substation, [18, 13, 4], 0x5b8f6a],
  pumps: [pumps, [18, 13, 4], 0xb5261f],
};
// `x, z` is the middle of its plot of w by d, `turn` where its front looks (0 to +Z) and h how tall it
// can be. `lone` is that of tower(), and to one that is `shut` nobody drives. When the plot is deeper
// than wide, the front takes its long side.
export function building(
  style,
  { name = "", x, z, w, d, h, turn = 0, lone = false, shut = false },
) {
  const [draw, least, accent] = formats[style],
    most = sizeOf(style),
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
      for (let i = 0; i < n; i++) {
        const key = `${style} ${name} ${i} ${j}`,
          middle = i === Math.floor((n - 1) / 2),
          // In a row of offices only one takes the whole height.
          low = kindOf(style) === "office" && !small && !(middle && !j);
        within(((i + 0.5) / n - 0.5) * W, ((j + 0.5) / m - 0.5) * D, 0, () =>
          (small ? pavilion : draw)({
            w: W / n,
            d: D / m,
            h: low ? h * (0.7 + 0.25 * noise("altura", key)) : h,
            accent,
            key,
            name: middle && j === m - 1 ? name.trim() : "",
            lone: lone || !middle || j > 0,
          }),
        );
      }
    // Light over the plot, whatever stands on it
    for (let u = -W / 2 + 15; u < W / 2; u += 45) light(u, D / 2, 26, noise("luz", u) < 0.3, 0.5);
  });
}
export { finish };
