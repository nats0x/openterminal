import { shapes } from "./liveries.js";

// How big each mark is on one of 20 ft, next to the one of 40: the wide ones fill its side from
// post to post, and the rest are as tall as it lets them, below the number.
const short = [0.68, 0.88, 0.7, 0.86, 0.7, 0.85, 1.3, 0.73];
// What COSCO has at the ends of a side w wide: its name in Chinese and the yellow marks
function ends(g, w, ink) {
  g.fillStyle = ink;
  g.font = "bold 10px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  [..."中远海运集团"].forEach((ch, j) => g.fillText(ch, 24, 27 + j * 11));
  g.fillStyle = "#ffc535";
  for (const x of [13, w - 39]) for (let k = 0; k < 4; k++) g.fillRect(x + k * 4, 3, 2, 4);
}
// Livery of carrier i on a side w wide and 112 high, 512 for one of 40 ft or 256 for one of 20.
// ONE, Evergreen and CMA CGM are drawn here, the last one with the curved symbol of its 2017
// identity. The rest are the logos of liveries.js. `plain` is the colour of the lettering that is
// white on the paint of its line.
export function mark(g, i, _lines, plain = "white", w = 512) {
  g.save();
  if (i === 6) ends(g, w, plain);
  if (w < 512) {
    g.translate(w / 2, 64);
    g.scale(short[i], short[i]);
  } else g.translate(232, 56);
  g.textAlign = "center";
  g.textBaseline = "middle";
  // Heavy lettering centred at x, y, squeezed if it is wider than w
  const ink = (str, size, w, color, x = 0, y = 2, font = "Arial") => {
    g.fillStyle = color;
    g.font = `900 ${size}px ${font}`;
    g.fillText(str, x, y, w);
  };
  // Fills the path data of an SVG
  const path = (d, c) => {
    g.fillStyle = c;
    g.fill(new Path2D(d));
  };
  switch (i) {
    case 0:
      g.scale(2.42, 2.42);
      g.translate(-68, -15);
      for (const [color, d] of shapes.maersk) path(d, color);
      break;
    case 1:
      g.scale(2.14, 2.14);
      g.translate(-24.27, -21.3);
      for (const [color, d] of shapes.msc) path(d, color);
      break;
    case 2:
      g.scale(2.44, 2.44);
      g.translate(-65, -10);
      for (const [color, d] of shapes.hl) {
        g.fillStyle = color;
        g.fill(new Path2D(d), "evenodd");
      }
      break;
    case 3:
      ink("ONE", 82, 225, plain, 0, -4);
      ink("OCEAN NETWORK EXPRESS", 10, 169, plain, 0, 38);
      break;
    case 4:
      ink("EVERGREEN", 54, 319, plain);
      break;
    case 5:
      g.scale(0.39, 0.3);
      g.translate(-250, -153);
      path(
        "M81 97 C130 16 243 -11 309 5 L279 35 C201 18 123 46 81 97Z M418 207 C375 281 266 316 191 300 L220 270 C289 284 378 263 418 207Z",
        "#ff493d",
      );
      g.fillStyle = plain;
      g.textBaseline = "middle";
      g.font = "bold 101px Arial";
      for (const [k, ch] of [..."CMACGM"].entries())
        g.fillText(ch, [37, 116, 194, 292, 370, 451][k], 155, 78);
      break;
    case 6:
      g.scale(1.6, 1.58);
      g.translate(w < 512 ? -50.5 : -34, -20);
      for (const [, d] of shapes.cosco) path(d, plain);
      break;
    case 7:
      g.scale(1.64, 1.64);
      g.translate(-92, -28.5);
      for (const [color, d] of shapes.oocl) {
        g.fillStyle = color;
        g.fill(new Path2D(d), "evenodd");
      }
      break;
  }
  g.restore();
}

// Paints the lettering of a brand or, with `funnel`, its emblem, stretched to width by height, from
// the same SVG as the containers. Only for "hl" and "maersk": its numbers are those of their paths.
export function shipMark(g, brand, funnel, width, height) {
  const hl = brand === "hl",
    paths = shapes[brand];
  const selected = hl
    ? funnel
      ? paths.slice(0, 1)
      : paths.slice(1)
    : funnel
      ? paths.slice(6)
      : paths.slice(0, 6);
  const [x, y, w, h] = funnel
    ? hl
      ? [0, 0, 31, 20]
      : [0, 0, 29, 30]
    : hl
      ? [32, 2, 99, 19]
      : [41, 8, 94, 14];
  g.scale(width / w, height / h);
  g.translate(-x, -y);
  for (const [color, d] of selected) {
    g.fillStyle = funnel ? color : hl ? "#ffffff" : "#121e29";
    g.fill(new Path2D(d), "evenodd");
  }
}

// The OOCL lettering stretched to a canvas. It returns its own proportion.
export function oocl(g, width, height, ink) {
  const [x, y, w, h] = [3, 3.5, 178, 50.5];
  g.scale(width / w, height / h);
  g.translate(-x, -y);
  g.fillStyle = ink;
  for (const [, d] of shapes.oocl) g.fill(new Path2D(d), "evenodd");
  return w / h;
}
// Stamens of its plum blossom, centred
export function blossom(g, ink) {
  g.translate(-74.2, -28.6);
  g.fillStyle = ink;
  g.fill(new Path2D(shapes.oocl[1][1]), "evenodd");
}

// Logos of the railway companies in liveries.js: how wide each one is and its middle
const plates = {
  renfe: [2904, 1527, 499],
  alsa: [299, 149, 58],
  captrain: [370, 185, 53],
  medway: [1478, 739, 131],
  logitren: [2775, 1392, 475],
};
// One of them, w wide and centred on x, y, on a canvas in metres with Y up. With `ink`, all of it
// takes that colour.
export function railMark(g, name, x, y, w, ink) {
  const [wide, cx, cy] = plates[name],
    k = w / wide;
  g.save();
  g.translate(x, y);
  g.scale(k, -k);
  g.translate(-cx, -cy);
  for (const [color, d] of shapes[name]) {
    g.fillStyle = ink ?? color;
    g.fill(new Path2D(d), "evenodd");
  }
  g.restore();
}
