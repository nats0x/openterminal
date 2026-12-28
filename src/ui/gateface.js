// The drawing of each kind of gate for its panel, seen from the street, as the text of an SVG
import { rect, svg, truck } from "./blockface.js";

const steel = "#59666d",
  pale = "#eef2f1",
  edge = 'stroke="#142d40" stroke-opacity=".5" stroke-width=".4"',
  posts = [-21, -7, 7, 21], // between the lanes
  path = (d, fill, more = edge) => `<path d="${d}" fill="${fill}" ${more}/>`,
  line = (d, color, wide) => path(d, "none", `stroke="${color}" stroke-width="${wide}"`),
  columns = (high, wide, color) => posts.map((x) => rect(x - wide / 2, -high, wide, high, color)),
  // Booths of the drivers, beside the posts
  cabins = (color) =>
    posts
      .slice(1)
      .map((x) => [rect(x - 1.7, -3.4, 3.4, 3.4, color), rect(x - 1.3, -2.8, 2.6, 1.4, "#4f7f97")]),
  reader = [
    columns(6, 1.2, steel),
    rect(-24, -8.4, 48, 2.6, "#f05222", edge),
    [-14, 0, 14].map((x) => rect(x - 3, -7.7, 6, 1.2, "#142d40")),
  ];

const faces = {
  booths: () => [cabins(pale), columns(8, 0.9, steel), rect(-25, -9.6, 50, 2, "#f05222", edge)],
  portal: () => reader,
  canopy: () => [
    posts.map((x) => line(`M${x} 0V-4L${x - 4} -9M${x} -4L${x + 4} -9`, "#c79a69", 1)),
    path("M-28 -8Q0 -14 28 -8L27 -6.8Q0 -12 -27 -6.8z", pale),
    line("M-27 -7Q0 -12.4 27 -7", "#c79a69", 0.8),
  ],
  arch: () => [
    columns(8, 0.7, pale),
    [-18, -13.5, -9, -4.5, 0, 4.5, 9, 13.5, 18].map((x) =>
      line(`M${x} -8V${(-23 * (1 - (x / 27) ** 2)).toFixed(1)}`, "#9fb2bd", 0.3),
    ),
    path("M-24 -7.6L0 -9.6L24 -7.6L23 -7H-23z", pale),
    line("M-27 0Q0 -46 27 0", "#d9482b", 1.8),
  ],
  sails: () => [
    columns(15, 0.7, steel),
    posts.map((x) =>
      path(
        `M${x - 7} -7Q${x - 1.4} -8.6 ${x} -16.5Q${x + 1.4} -8.6 ${x + 7} -7Q${x} -9.4 ${x - 7} -7z`,
        "#c5d5d9",
      ),
    ),
    posts.map((x) => rect(x - 0.7, -17.6, 1.4, 1.3, "#f05222")),
  ],
  sawtooth: () => [
    columns(8, 1.3, "#f0a423"),
    [-24, -16, -8, 0, 8, 16].map((x) => [
      path(`M${x} -8.6V-13.4L${x + 8} -8.6z`, "#cfd8d9"),
      line(`M${x + 0.6} -13.6L${x + 7.6} -9.4`, "#1c3f5c", 1),
      line(`M${x + 0.3} -9V-12.8`, "#5f93a6", 0.7),
    ]),
    rect(-25, -8.8, 50, 1.2, "#f0a423", edge),
  ],
  tiled: () => [
    path(
      `M-24 0V-10H24V0H21.6${[14, 0, -14].map((x) => `H${x + 5}V-4.6A5 3.2 0 0 0 ${x - 5} -4.6V0`).join("")}H-24z`,
      "#a8684e",
    ),
    path("M-27 -9.6L-23 -15.4H23L27 -9.6z", "#b4573c"),
    path("M-7 -9.8V-16.6L0 -20.6L7 -16.6V-9.8z", "#a8684e"),
    path("M-8.6 -16L0 -21.6L8.6 -16L7.8 -15L0 -19.8L-7.8 -15z", "#b4573c"),
    `<circle cx="0" cy="-13.6" r="2.5" fill="#fbfaf4" ${edge}/>`,
    line("M0 -15.4V-13.6L1.5 -12.8", "#142d40", 0.5),
  ],
  bridge: () => [
    posts.slice(1, 3).map((x) => line(`M${x - 3} -7L${x} 0L${x + 3} -7`, "#9fb2bd", 1.2)),
    [-27, 21].map((x) => [
      rect(x, -16, 6, 16, "#cfd5d3", edge),
      rect(x + 2, -15, 2, 14, "#5f93a6"),
    ]),
    rect(-14, -17.4, 28, 5, "#2f5468", edge),
    rect(-21, -12.4, 42, 5.6, "#7fb2c6", edge),
    [-14, -7, 0, 7, 14].map((x) => rect(x - 0.3, -12.4, 0.6, 5.6, pale)),
    [-12.6, -7.2].map((y) => rect(-21, y, 42, 0.8, pale)),
    rect(-14, -18, 28, 0.9, pale),
  ],
  crates: () => [
    posts.map((x, i) =>
      rect(x - 1.7, -7, 3.4, 7, ["#35587a", "#d9772b", "#2b8a90", "#d6ab36"][i], edge),
    ),
    ["#2b8a90", "#e4e1d6", "#a63d33", "#d9772b"].map((c, i) => [
      rect(-26 + 13 * i, -10.4, 13, 3.4, c, edge),
      i % 2 === 0 && [0, 1, 2].map((k) => rect(-24.8 + 13 * i + 3.8 * k, -9.8, 3, 2.2, "#4f7f97")),
    ]),
    ["#d6ab36", "#35587a", "#7d9a66", "#e4e1d6", "#d9772b"].map((c, i) => [
      rect(-15 + 4 * i + (i > 2 ? 6 : 0), -13.8, 4, 3.4, c, edge),
      rect(-14.4 + 4 * i + (i > 2 ? 6 : 0), -13.2, 2.8, 2.2, "#4f7f97"),
    ]),
  ],
  // The portal, with a shuttle that carries a container
  exchange: () => [
    `<g transform="translate(-10 0) scale(.62 1)">${reader.flat(9).join("")}</g>`,
    rect(13, -6.4, 14, 3.2, "#2b8a90", edge),
    line("M14 0V-11H26V0M14 -7.4H26", "#f05222", 1.3),
    [14, 26].map((x) => rect(x - 1.4, -1.8, 2.8, 1.8, "#27333b", 'rx=".8"')),
  ],
};
export const gatePicture = (type) =>
  svg(
    [-30, -25, 60, 26.5],
    faces[type](),
    type === "exchange" ? truck(-10, "#e4e1d6") : truck(0, "#2b8a90"),
    rect(-30, 0, 60, 1.5, "#7c878c"),
  );
