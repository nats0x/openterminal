import { rect } from "./mason.js";

// Small boats with the mason `m`, along X with the bow at +X and floating on water at -2.6 m, or
// with the edge of the deck at height y.
const white = 0xf6f7f5;
const hull = (l, w, k = 1, bow = 1) => [
  [-l / 2, (w / 2) * k],
  [l * 0.18, (w / 2) * k],
  [(l / 2) * bow, 0.03],
  [(l / 2) * bow, -0.03],
  [l * 0.18, (-w / 2) * k],
  [-l / 2, (-w / 2) * k],
];
// Sailing boat with its sails furled, or a motor boat
export function yacht(m, l, { sails = true, color = white, y = -1.5, cover = 0x2f5f8a } = {}) {
  const w = l * 0.29;
  m.prism(hull(l, w, 0.7, 0.88), y - 1.4, y, { to: hull(l, w), color, cap: 0xe4dcc8 });
  if (!sails) {
    m.prism(rect(l * 0.42, w * 0.62, -l * 0.02), y, y + 1.3, {
      to: rect(l * 0.3, w * 0.52, -l * 0.05),
      color: 0x2b3d49,
      cap: white,
    });
    return m.block(-l * 0.08, y + 1.3, 0, l * 0.32, 0.14, w * 0.58, white);
  }
  m.prism(rect(l * 0.42, w * 0.6, -l * 0.02), y, y + 0.6, {
    to: rect(l * 0.34, w * 0.5, -l * 0.02),
    color: white,
    cap: white,
  });
  m.rod([l * 0.06, y, 0], [l * 0.06, y + l * 1.22, 0], 0.09, 0xe4e8e8, { n: 3 });
  m.rod([l * 0.06, y + 1.3, 0], [-l * 0.4, y + 1.4, 0], 0.17, cover, { n: 3 });
}
// Fishing boat, with the wheelhouse ahead, its gantry aft and a mast
export function trawler(m, l, { color = 0x2f5d8a, y = -0.4 } = {}) {
  const w = l * 0.3;
  m.prism(hull(l, w, 0.66, 0.86), y - 2.6, y, { to: hull(l, w), color, cap: null });
  m.prism(hull(l + 0.08, w, 1.01, 1.005), y - 0.1, y + 0.7, {
    to: hull(l + 0.08, w, 1.04, 1.04),
    color: white,
    rim: 0.6,
    cap: 0xb58f62,
  });
  m.block(l * 0.1, y, 0, l * 0.2, 2.6, w * 0.62, white, {
    style: "ribbon",
    bay: 1.4,
    floor: 2.6,
    share: 0.5,
  });
  m.block(l * 0.1, y + 2.6, 0, l * 0.23, 0.25, w * 0.7, color);
  m.rod([l * 0.06, y + 2.8, 0], [l * 0.06, y + 7.6, 0], 0.12, 0xe9e4d6, { n: 4 });
  m.rod([l * 0.06, y + 6.8, 0], [-l * 0.3, y + 3.6, 0], 0.09, 0xe9e4d6, { n: 3 });
  for (const v of [-1, 1])
    m.rod([-l * 0.42, y, (v * w) / 2.4], [-l * 0.42, y + 3.6, v * w * 0.3], 0.14, 0xd9a441);
  m.rod([-l * 0.42, y + 3.6, -w * 0.32], [-l * 0.42, y + 3.6, w * 0.32], 0.14, 0xd9a441);
  m.block(-l * 0.2, y, 0, l * 0.12, 0.9, w * 0.4, 0x3f7f6d);
}
// Fast launch of the pilots
export function boat(m, l, color) {
  const w = l * 0.32,
    y = -1.3;
  m.prism(hull(l, w, 0.7, 0.86), y - 1.5, y, { to: hull(l, w), color: 0x24323b, cap: color });
  m.prism(hull(l + 0.08, w, 1.02, 1.01), y - 0.35, y + 0.15, { color, cap: color });
  m.prism(rect(l * 0.36, w * 0.66, -l * 0.04), y, y + 2, {
    to: rect(l * 0.27, w * 0.56, -l * 0.07),
    style: "ribbon",
    bay: 1.3,
    floor: 2,
    color,
    cap: white,
  });
  m.rod([-l * 0.08, y + 2, 0], [-l * 0.08, y + 4.4, 0], 0.08, white, { n: 3 });
}
// Fire and rescue boat l metres long, with its water cannons, in `color`
export function fireboat(m, l, color = 0xc8281f) {
  const w = l * 0.29,
    y = -0.5;
  m.prism(hull(l, w, 0.7, 0.88), y - 2.6, y, { to: hull(l, w), color, cap: 0x77868c });
  m.prism(hull(l + 0.3, w + 0.3), y - 0.5, y - 0.1, { color: 0x1b1d1f, cap: null });
  m.prism(rect(l * 0.42, w * 0.7, -l * 0.02, 0, 0.5), y, y + 2.7, {
    ...{ style: "ribbon", bay: 1.6, floor: 2.7, share: 0.6 },
    ...{ color: white, cap: 0xd7dbd9 },
  });
  m.prism(rect(l * 0.2, w * 0.56, l * 0.04, 0, 0.7), y + 2.7, y + 5, {
    to: rect(l * 0.23, w * 0.64, l * 0.05, 0, 0.7),
    ...{ style: "curtain", bay: 1.2, floor: 2.3, share: 0.8, cap: color },
  });
  // Mast with the radar and a blue lamp
  m.rod([l * 0.02, y + 5, 0], [l * 0.02, y + 9.4, 0], 0.13, white, { n: 4 });
  m.block(l * 0.02, y + 7.4, 0, 0.3, 0.25, 2.2, white);
  m.block(l * 0.02, y + 9.4, 0, 0.4, 0.4, 0.4, 0x2f7de0, { shine: [1.6, 1.6] });
  for (const [u, v, h] of [
    [l * 0.32, 0, 1.4],
    [-l * 0.16, w * 0.2, 4],
    [-l * 0.16, -w * 0.2, 4],
  ]) {
    m.rod([u, y, v], [u, y + h, v], 0.22, 0xf2b632);
    m.rod([u, y + h, v], [u + 1.7, y + h + 0.9, v], 0.2, 0xf2b632, { thin: 0.12 });
  }
  m.block(-l * 0.36, y, 0, l * 0.16, 0.9, w * 0.5, 0xf2b632);
}
// Buoy tender l metres long: wheelhouse ahead, and a crane and `load(x)` on the clear deck aft
export function tender(m, l, load) {
  const w = l * 0.27,
    y = -0.3;
  m.prism(hull(l, w, 0.76, 0.88), y - 2.8, y, { to: hull(l, w), color: 0x17303f, cap: 0x6d5a45 });
  m.prism(rect(l * 0.24, w * 0.78, l * 0.2, 0, 0.6), y, y + 3, {
    ...{ style: "ribbon", bay: 1.8, floor: 3, share: 0.5, color: 0xf2b632, cap: 0xd7dbd9 },
  });
  m.prism(rect(l * 0.17, w * 0.62, l * 0.21, 0, 0.7), y + 3, y + 5.6, {
    to: rect(l * 0.2, w * 0.7, l * 0.22, 0, 0.7),
    ...{ style: "curtain", bay: 1.3, floor: 2.6, share: 0.7, cap: white },
  });
  m.rod([l * 0.2, y + 5.6, 0], [l * 0.2, y + 10, 0], 0.13, white, { n: 4 });
  m.block(l * 0.2, y + 8, 0, 0.3, 0.25, 2.4, white);
  for (const e of [-1, 1])
    m.rod([-l * 0.46, y + 1, e * w * 0.44], [l * 0.06, y + 1, e * w * 0.47], 0.05, white, { n: 3 });
  // Its crane, folded over the deck
  m.rod([l * 0.03, y, 0], [l * 0.03, y + 4, 0], 0.4, 0xf2b632);
  m.rod([l * 0.03, y + 4, 0], [-l * 0.2, y + 6.4, 0], 0.28, 0xf2b632);
  m.rod([-l * 0.2, y + 6.4, 0], [-l * 0.36, y + 5.4, 0], 0.2, 0xf2b632);
  m.rod([-l * 0.36, y + 5.4, 0], [-l * 0.36, y + 4.2, 0], 0.05, 0x24323b, { n: 3 });
  for (const u of [-0.36, -0.24, -0.12]) load(u * l, y);
}
