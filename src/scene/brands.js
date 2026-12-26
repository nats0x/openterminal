import { names, shapes } from "./liveries.js";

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

// Fills the paths of a mark with their own colours or, with `ink`, all of them with that one
function fill(g, paths, ink) {
  for (const [color, d] of paths) {
    g.fillStyle = ink ?? color;
    g.fill(new Path2D(d), "evenodd");
  }
}
// A name of liveries.js in its box, to go in a single ink
const lettered = (name) => [[0, 0, names[name][0], 100], [["", names[name][1]]]];
// The name of each carrier along the hull and its emblem on the funnel: the box of its paths, as
// [x, y, w, h], the paths, and the ink when they do not go in their own colours.
const along = [
    [[17.4, 5.2, 117.6, 19.8], shapes.maersk.slice(0, 6)],
    lettered("msc"),
    [[37.8, 4.3, 92, 15.6], shapes.hl.slice(1)],
    lettered("one"),
    lettered("evergreen"),
    lettered("cma"),
    lettered("cosco"),
    [[3.4, 3.4, 177.3, 50.7], shapes.oocl],
  ],
  badges = [
    [[1.7, 2.4, 25.3, 24.6], shapes.maersk.slice(7)],
    [[-13.2, -16.2, 75, 75], shapes.msc, "#e2c78a"],
    [[0, 0, 27.4, 19.5], shapes.hl.slice(0, 1)],
    [...lettered("one"), "white"],
    [[0, 0, 81, 100], shapes.star],
    [[0, 0, 164, 100], shapes.cma],
    [[19.2, 0, 62.7, 39.8], shapes.cosco, "white"],
    [[-90, -92, 180, 176], []],
  ];
// Paints the name of carrier i for the side of a ship, stretched from the origin to wide by high, and
// returns how many times wider than high it has to be there.
export function hullMark(g, i, wide, high, ink) {
  const [[x, y, w, h], paths] = along[i];
  g.scale(wide / w, high / h);
  g.translate(-x, -y);
  fill(g, paths, ink);
  if (i === 0) {
    // The star of Maersk goes ahead of its name, in a frame.
    g.translate(x, y);
    g.scale(0.66, 0.66);
    fill(g, shapes.maersk.slice(7), ink);
    g.lineWidth = 1.4;
    g.strokeStyle = ink;
    g.beginPath();
    g.roundRect(0.7, 0.7, 27.2, 28.6, 3.4);
    g.stroke();
  }
  return w / h;
}
// The same with the emblem that it carries on the funnel
export function funnelMark(g, i, wide, high) {
  const [[x, y, w, h], paths, ink] = badges[i],
    disc = (u, v, radius, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(u, v, radius, 0, 7);
      g.fill();
    };
  g.scale(wide / w, high / h);
  g.translate(-x, -y);
  if (i === 1) disc(24.3, 21.3, 37.4, "#14181b");
  if (i === 7) {
    // Plum blossom of OOCL, with the stamens in the colour of the funnel
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI) / 2.5;
      disc(48 * Math.sin(a), -48 * Math.cos(a), 42, "#e11e2e");
    }
    g.scale(6.4, 6.4);
    g.translate(-74.2, -28.6);
    fill(g, shapes.oocl.slice(1), "#e0b95a");
  }
  fill(g, paths, ink);
  return w / h;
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
