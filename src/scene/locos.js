import { atlas, decal, prism, region, sidePanels, word, wrapFront } from "./cabs.js";
import { bake, box, cylinder, dark, steel, yellow } from "./kit.js";

// Two broad-gauge diesel locomotives of Renfe Mercancías, 22 m long and with a cab at
// each end: the 333.3 series and the 335 series, a Vossloh Euro 4000.
const purple = "#7b1a5b",
  pale = "#e9ecee",
  grey = "#8d989f",
  black = "#161d22",
  glass = "#1a313d";
const half = 1.45,
  floor = 1.25;
const models = [
  {
    number: "333.3",
    // Nose from the frame to the roof, for the end at +X
    nose: [
      [10.45, floor],
      [10.5, 2.3],
      [9.75, 3.75],
      [9.2, 4.1],
    ],
    roof: 4.1,
    side(g) {
      g.fillStyle = pale;
      g.fillRect(-11, floor, 22, 3);
      g.fillStyle = purple;
      g.fillRect(-11, floor, 22, 0.85);
      for (const d of [-1, 1])
        shape(
          g,
          [
            [d * 11, floor],
            [d * 7.2, floor],
            [d * 8.6, 4.2],
            [d * 11, 4.2],
          ],
          purple,
        );
      grilles(g, [-5.6, -4.2, -2.8, 2.6, 4, 5.4], 1.15, 2.55, 3.75);
      word(g, "renfe", 0, 2.8, 0.95, 3.4, purple);
      word(g, "Mercancías", 0, 1.68, 0.42, 3, "#ffffff");
      word(g, "333.3", 7, 1.68, 0.36, 1.6, "#ffffff");
    },
    front(g, h) {
      g.fillStyle = purple;
      g.fillRect(0, 0, 2.9, h);
      g.fillStyle = "#ffd12e";
      g.fillRect(0, 0, 2.9, 0.22);
    },
  },
  {
    number: "335",
    nose: [
      [10.5, floor],
      [10.5, 1.9],
      [10.2, 2.65],
      [9.45, 3.95],
      [9, 4.25],
    ],
    roof: 4.25,
    side(g) {
      g.fillStyle = pale;
      g.fillRect(-11, floor, 22, 3.2);
      shape(
        g,
        [
          [-11, floor],
          [-3.2, floor],
          [-5.4, 4.3],
          [-11, 4.3],
        ],
        purple,
      );
      shape(
        g,
        [
          [11, floor],
          [3.2, floor],
          [5.4, 4.3],
          [11, 4.3],
        ],
        purple,
      );
      g.fillStyle = grey;
      g.fillRect(-11, floor, 22, 0.28);
      grilles(g, [-7, -5.9, 5.9, 7], 0.9, 2.2, 3.8);
      word(g, "renfe", 0, 3.05, 1.05, 3.8, purple);
      word(g, "Mercancías", 0, 2.05, 0.45, 3.2, purple);
      word(g, "335", 7.3, 1.75, 0.36, 1.2, "#ffffff");
    },
    front(g, h) {
      g.fillStyle = pale;
      g.fillRect(0, 0, 2.9, h);
      shape(
        g,
        [
          [0, 0.3],
          [2.9, 0.3],
          [2.9, 1.15],
          [0, 1.15],
        ],
        purple,
      );
    },
  },
];
function shape(g, points, color) {
  g.fillStyle = color;
  g.beginPath();
  for (const p of points) g.lineTo(...p);
  g.fill();
}
function grilles(g, list, w, y0, y1) {
  for (const x of list) {
    g.fillStyle = "#4b565d";
    g.fillRect(x - w / 2, y0, w, y1 - y0);
    g.fillStyle = "#2b343a";
    for (let y = y0 + 0.08; y < y1; y += 0.16) g.fillRect(x - w / 2 + 0.05, y, w - 0.1, 0.07);
  }
}
const mirror = (points) => points.map(([x, y]) => [-x, y]);

export function engines(wheels) {
  return models.map(({ number, nose, roof, side, front }) => {
    const outline = [...nose, ...mirror(nose).reverse()];
    box(0, 0, 0, 1, 1, 1, 0xe9ecee, null, prism(outline, 2 * half));
    // Frame, fuel tank, bogies and couplings
    box(0, 1.12, 0, 20.6, 0.3, 2.7, dark);
    box(0, 0.75, 0, 5, 0.75, 2.5, 0x2a353b);
    for (const d of [-1, 1]) {
      box(d * 10.4, 0.85, 0, 0.35, 0.8, 2.7, 0x2a353b);
      for (const z of [-0.87, 0.87])
        box(d * 10.75, 1.12, z, 0.5, 0.5, 0.5, dark, null, cylinder).rotation.z = Math.PI / 2;
      box(d * 10.8, 1.05, 0, 0.5, 0.25, 0.25, dark);
      for (const z of [-1.25, 1.25]) box(d * 6, 0.85, z, 4.9, 0.5, 0.16, 0x2a353b);
      wheels(d * 6, [-1.85, 0, 1.85], 1);
      for (const z of [-1.5, 1.5]) box(d * 8.55, 2.6, z, 0.05, 1.9, 0.05, yellow);
      box(d * 8.9, roof + 0.12, 0, 0.35, 0.2, 0.9, dark);
      for (const x of [2.2, 4.6])
        box(d * x, roof + 0.08, 0, 1.7, 0.16, 1.7, 0x3a444a, null, cylinder);
    }
    box(0, roof + 0.05, 0, 15.5, 0.1, 2.1, steel);
    box(0.4, roof + 0.18, 0, 1.3, 0.24, 0.7, dark);
    const body = bake();
    const length = nose
      .slice(1)
      .reduce((a, p, i) => a + Math.hypot(p[0] - nose[i][0], p[1] - nose[i][1]), 0);
    const map = decal(2048, 512, (g) => {
      region(g, [0, 0, 2048, 280], [-10.5, floor, 10.5, roof], () => {
        g.beginPath();
        for (const q of outline) g.lineTo(...q);
        g.clip();
        side(g);
        for (const d of [-1, 1]) {
          // Side window and door of each cab
          g.fillStyle = glass;
          g.fillRect(d * 9.05 - 0.45, 2.75, 0.9, 0.75);
          g.fillStyle = "#0005";
          for (const x of [8, 8.55]) g.fillRect(d * x - 0.02, floor + 0.1, 0.04, 2.4);
          g.fillStyle = glass;
          g.fillRect(d * 8.27 - 0.17, 2.75, 0.34, 0.6);
        }
      });
      region(g, [0, 288, 360, 224], [0, 0, 2.9, length], () => {
        front(g, length);
        shape(
          g,
          [
            [0.22, 1.5],
            [2.68, 1.5],
            [2.5, 2.62],
            [0.4, 2.62],
          ],
          black,
        );
        shape(
          g,
          [
            [0.3, 1.56],
            [1.4, 1.56],
            [1.4, 2.54],
            [0.46, 2.54],
          ],
          glass,
        );
        shape(
          g,
          [
            [1.5, 1.56],
            [2.6, 1.56],
            [2.44, 2.54],
            [1.5, 2.54],
          ],
          glass,
        );
        for (const x of [0.45, 2.45]) {
          g.fillStyle = black;
          g.fillRect(x - 0.27, 0.42, 0.54, 0.3);
          g.fillStyle = "#fff6d0";
          g.fillRect(x - 0.22, 0.47, 0.2, 0.2);
          g.fillStyle = "#d8362b";
          g.fillRect(x + 0.03, 0.47, 0.17, 0.2);
        }
        word(g, "renfe", 1.45, 0.92, 0.32, 1.2, "#ffffff");
        word(g, number, 1.45, 0.52, 0.2, 0.8, "#ffffff");
      });
    });
    const [near, far] = sidePanels(-10.5, 10.5, floor, roof, half + 0.02);
    const livery = atlas([
      // The canvas has its origin at the top and the texture at the bottom.
      [near, 0, 1, 1 - 280 / 512, 1],
      [far, 0, 1, 1 - 280 / 512, 1],
      [wrapFront(nose, 2 * half, 1), 0, 360 / 2048, 0, 224 / 512],
      [wrapFront(mirror(nose), 2 * half, -1), 0, 360 / 2048, 0, 224 / 512],
    ]);
    return { body, livery, map };
  });
}
