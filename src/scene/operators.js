import { railMark } from "./brands.js";
import { word } from "./cabs.js";

// Companies that take freight by rail in Spain, with the colours of the engines that they have. The
// pictures are elevations in metres with Y up: `side` goes along the engine from its middle and
// `front` across from its centre line. Both get a function that draws the doors, windows and lamps,
// to call it over the paint and under the names.
export const low = 1, // from the ground to the lower edge of a body
  high = 4.3; // and to the top of the pictures
const white = "#ffffff",
  pale = "#e9ecee",
  cream = "#e6e4de",
  coal = "#1b1d21",
  slate = "#555b63",
  purple = "#830065",
  violet = "#8b1a85",
  lime = "#d3e11e",
  gold = "#f8e31c",
  amber = "#f6d21f",
  blue = "#1f3f94",
  cobalt = "#2b4a9b",
  red = "#c6202e";

export function fill(g, color, x0, y0, x1, y1) {
  g.fillStyle = color;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
}
// Filled shape with [x, y] corners, as poly() in cabs.js
export function shape(g, color, points) {
  g.fillStyle = color;
  g.beginPath();
  for (const p of points) g.lineTo(...p);
  g.fill();
}
// The whole picture in one colour
const all = (g, color) => fill(g, color, -11, low, 11, high);
// The end of a side, at both ends of it, from x0 at the frame and x1 at the roof
const cabs = (g, color, x0, x1) => {
  for (const d of [-1, 1])
    shape(g, color, [
      [d * 11, low],
      [d * x0, low],
      [d * x1, high],
      [d * 11, high],
    ]);
};
// Band w wide that leans, also at both ends
const bands = (g, color, x0, x1, w) => {
  for (const d of [-1, 1])
    shape(g, color, [
      [d * x0, low],
      [d * x1, high],
      [d * (x1 + w), high],
      [d * (x0 + w), low],
    ]);
};
// Lower part of a front, up to y at its edges and to `drop` metres less in the middle
function chin(g, color, y, drop) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-1.6, y);
  g.quadraticCurveTo(0, y - 2 * drop, 1.6, y);
  g.lineTo(1.6, low);
  g.lineTo(-1.6, low);
  g.fill();
}
// Ribbon of Logitren, w wide and from x at the frame, at both ends of a side
function ribbons(g, x, w) {
  g.fillStyle = red;
  for (const d of [-1, 1]) {
    g.beginPath();
    g.moveTo(d * x, low);
    g.bezierCurveTo(d * (x - 1.6), 2.2, d * (x + 2.2), 2.9, d * (x + 0.8), high);
    g.lineTo(d * (x + 0.8 + w), high);
    g.bezierCurveTo(d * (x + 2.2 + w), 2.9, d * (x - 1.6 + w), 2.2, d * (x + w), low);
    g.fill();
  }
}
// Continental Rail, in two lines that lean, centred on x, y and w wide
function continental(g, x, y, w) {
  g.save();
  g.transform(1, 0, 0.3, 1, x - 0.3 * y, y);
  word(g, "CONTINENTAL", 0, 0.06 * w, 0.11 * w, w, white);
  word(g, "RAIL", 0.34 * w, -0.09 * w, 0.11 * w, 0.4 * w, white);
  g.restore();
}

// By name: the class of the engine, whose shape is in locos.js, the colour of its roof and the two
// of its wagons
export const operators = {
  "Renfe 333": {
    kind: 333,
    roof: 0x8d989f,
    wagons: [0x7a3b2e, 0x5c6a72],
    side(g, details) {
      all(g, pale);
      fill(g, purple, -11, low, 11, 1.42);
      cabs(g, purple, 7.2, 8.6);
      details();
      railMark(g, "renfe", 0, 2.42, 5);
    },
    front(g, details) {
      all(g, purple);
      fill(g, "#ffd12e", -1.6, low, 1.6, 1.16);
      details();
      railMark(g, "renfe", 0, 2.02, 1.5, white);
    },
  },
  "Renfe 253": {
    kind: 253,
    roof: 0xa9aca8,
    wagons: [0x7a3b2e, 0x5c6a72],
    side(g, details) {
      all(g, cream);
      fill(g, purple, -11, 1.4, 11, 1.54);
      fill(g, "#595e63", -6.7, low, 6.7, high);
      details();
      railMark(g, "renfe", 0, 2.4, 4.6, white);
    },
    front(g, details) {
      all(g, cream);
      fill(g, purple, -1.6, 1.16, 1.6, 1.3);
      details();
      railMark(g, "renfe", 0, 2.12, 1.1, purple);
    },
  },
  "Renfe 256": {
    kind: 256,
    roof: 0x8b949b,
    wagons: [0x7a3b2e, 0x5c6a72],
    side(g, details) {
      all(g, slate);
      fill(g, pale, -7, 3.42, 7, high);
      cabs(g, pale, 5, 5.8);
      cabs(g, violet, 6.9, 7.7);
      details();
      railMark(g, "renfe", -0.6, 2.35, 4.8, white);
    },
    front(g, details) {
      all(g, violet);
      shape(g, slate, [
        [-0.95, low],
        [0.95, low],
        [1.2, 2.3],
        [1.1, high],
        [-1.1, high],
        [-1.2, 2.3],
      ]);
      details();
      railMark(g, "renfe", 0, 2.1, 1.1, white);
    },
  },
  "Alsa 333": {
    kind: 333,
    roof: 0x5a656d,
    wagons: [0x4e626d, 0x7b8790],
    side(g, details) {
      all(g, "#c0c8cd");
      bands(g, "#4f5a62", 2.3, 2.9, 1.3);
      cabs(g, "#717d86", 7, 7);
      for (const x of [7.9, -9.95]) fill(g, "#d4148c", x, 1.42, x + 2.05, 1.66);
      details();
      railMark(g, "alsa", 0, 2.4, 3.5);
    },
    front(g, details) {
      all(g, "#8a959d");
      fill(g, "#59646c", -1.6, low, 1.6, 2.3);
      details();
      railMark(g, "alsa", 0, 1.98, 0.95, "#dfe4e6");
    },
  },
  "Alsa 256": {
    kind: 256,
    roof: 0x3b444b,
    wagons: [0x4e626d, 0x7b8790],
    side(g, details) {
      all(g, "#8c98a4");
      bands(g, "#aab5be", 2.6, 2, 2.4);
      details();
      railMark(g, "alsa", 0, 2.4, 3.6);
    },
    front(g, details) {
      all(g, "#8c98a4");
      details();
      railMark(g, "alsa", 0, 2.1, 0.8);
    },
  },
  "Captrain 335": {
    kind: 335,
    roof: 0x5e6b78,
    wagons: [0x2f5d8a, 0x6b7278],
    side(g, details) {
      all(g, pale);
      cabs(g, lime, 10, 8.9);
      details();
      railMark(g, "captrain", 0, 2.45, 6);
    },
    front(g, details) {
      all(g, lime);
      shape(g, pale, [
        [-0.95, 1.3],
        [0.95, 1.3],
        [1.2, 1.7],
        [1.2, 2.6],
        [-1.2, 2.6],
        [-1.2, 1.7],
      ]);
      details();
      railMark(g, "captrain", 0, 1.86, 1.25);
    },
  },
  "Captrain 256": {
    kind: 256,
    roof: 0x5e6b78,
    wagons: [0x2f5d8a, 0x6b7278],
    side(g, details) {
      all(g, "#dfe1da");
      cabs(g, lime, 9.1, 7.5);
      details();
      railMark(g, "captrain", -0.6, 2.4, 6);
    },
    front(g, details) {
      all(g, lime);
      fill(g, pale, -1.12, 1.88, 1.12, 2.4);
      details();
      railMark(g, "captrain", 0, 2.12, 1.2);
    },
  },
  "Medway 335": {
    kind: 335,
    roof: 0x8b959c,
    wagons: [0x33393d, 0xb8941f],
    side(g, details) {
      all(g, coal);
      // Plate with an arrow at each end, over a paler one
      for (const [x, color] of [
        [4.75, "#aeb6bb"],
        [4.3, gold],
      ])
        shape(g, color, [
          [-x - 1, 2.4],
          [-x, 1.35],
          [x, 1.35],
          [x + 1, 2.4],
          [x, 3.45],
          [-x, 3.45],
        ]);
      details();
      railMark(g, "medway", 0, 2.4, 6.4);
      for (const d of [-1, 1]) {
        g.save();
        g.translate(d * 7.45, 2.1);
        g.rotate(Math.PI / 2);
        railMark(g, "medway", 0, 0, 1.3, gold);
        g.restore();
      }
    },
    front(g, details) {
      all(g, coal);
      chin(g, gold, 2.36, 0.2);
      chin(g, coal, 2.16, 0.2);
      details();
      railMark(g, "medway", 0, 1.72, 0.95, gold);
    },
  },
  "Continental 335": {
    kind: 335,
    roof: 0x59656f,
    wagons: [0x234a8c, 0x6b7278],
    side(g, details) {
      all(g, blue);
      fill(g, amber, -11, 1.3, 11, 1.56);
      bands(g, pale, 3.7, 4.5, 2.2);
      bands(g, amber, 4.1, 4.9, 1.8);
      fill(g, amber, -11, 3.46, 11, high);
      details();
      continental(g, 0, 2.5, 5.4);
    },
    front(g, details) {
      all(g, amber);
      chin(g, blue, 2.3, 0.12);
      details();
      continental(g, 0, 1.78, 1.3);
    },
  },
  "Logitren 335": {
    kind: 335,
    roof: 0x4a5359,
    wagons: [0x9c2b2b, 0x8b9296],
    side(g, details) {
      all(g, pale);
      ribbons(g, 5.1, 0.6);
      ribbons(g, 6.4, 6);
      details();
      railMark(g, "logitren", 0, 2.4, 5.6);
    },
    front(g, details) {
      all(g, red);
      fill(g, pale, -1, 1.24, 1, 2.6);
      details();
      railMark(g, "logitren", 0, 1.82, 1.25);
    },
  },
  "Transfesa 256": {
    kind: 256,
    roof: 0x59656f,
    wagons: [0x8f2f2a, 0x6b7278],
    side(g, details) {
      all(g, "#eef0f0");
      fill(g, "#59656f", -7.4, 3.5, 7.4, high);
      fill(g, cobalt, -11, 2.02, 11, 2.24);
      fill(g, "#eef0f0", -3.3, 1.9, 3.3, 2.4);
      details();
      word(g, "Transfesa", 0, 2.3, 1, 6, cobalt);
    },
    front(g, details) {
      all(g, "#eef0f0");
      for (const x of [-1.6, 0.8]) fill(g, cobalt, x, 2, x + 0.8, 2.2);
      details();
      word(g, "Transfesa", 0, 2.1, 0.2, 1.3, cobalt);
    },
  },
};
