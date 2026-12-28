// The terminal of the demo: three quays round a dock, drawn over a real one of the Baltic with the outline,
// the blocks, the streets, the tracks and the buildings where it has them. Map data © OpenStreetMap
// contributors, ODbL. The figures are metres of that map, turned so that its longest pier looks to +Z.
import { t } from "../i18n/index.js";
import { blockDepth } from "./drawing.js";
import { pick } from "./fleet.js";
import { widthOf } from "./front.js";
import { insetOf } from "./layout.js";
import { place } from "./motion.js";

const road = 16,
  setback = 9, // from the end of a block to its street
  tilt = -13.57, // degrees of the quay at an angle, and of its yard
  // The quay from the left end: the shore of the pond behind the pier, the pier, the dock and the quay at
  // an angle, with its wall at the end
  front = [
    { dir: 0, length: 385, berth: false },
    { dir: -Math.atan2(341, 125) / (Math.PI / 2), length: 363, berth: false },
    { dir: -1, length: 110, berth: false },
    { dir: 2, length: 510, berth: false },
    { dir: -1, length: 705, berth: true },
    { dir: 0, length: 82, berth: false },
    { dir: 1, length: 65, berth: false },
    { dir: 0, length: 466, berth: false },
    { dir: 1, length: 153, berth: false },
    { dir: 0, length: 315, berth: false },
    { dir: 1, length: 638, berth: true },
    { dir: 0, length: 57, berth: false },
    { dir: tilt / 90, length: 652, berth: true },
    { dir: Math.atan2(202, 70) / (Math.PI / 2), length: 224, berth: false },
  ],
  quay = widthOf(front),
  X = (x) => x + 742 - quay / 2, // from the map to the plan, which has X = 0 in the middle
  // Z of the streets that go across the pier and the dock, the ones along the edge of the quays with them
  pier = [-91, -385, -679],
  dock = [-244, -385, -548, -706, -882],
  rear = -1098, // the last street of the yard
  // Z of the road along the pond, 26 m from its edge. The street of the tracks goes on from it, and a way
  // only takes both when they are on the very same line.
  pond = -1181.82287,
  tracks = 7;
// Ships, each one with its stretch, its place there, its length, its cranes and its carrier, which has one of
// about that length
const calls = [
  [4, 245, 398, 5, 0],
  [4, 563, 172, 2, 0],
  [10, 200, 300, 4, 5],
  [10, 480, 199, 2, 0],
  [12, 118, 194, 3, 1],
  [12, 424, 366, 5, 1],
];

// A new copy of the plan, drawn
export function baltic() {
  const across = (z, from, to) => ({ z, from: X(from), to: X(to), width: road }),
    along = (x, from, to) => ({ x: X(x), from, to, width: road }),
    // The yard at an angle: u metres along its quay from the corner of the dock and v inland
    frame = { x: X(178), z: -856, angle: (tilt * Math.PI) / 180 },
    at = (u, v) => {
      const { x, z } = place(frame, u, -v);
      return { x, z };
    },
    street = (u, v0, v1) => ({ ...at(u, 0), angle: tilt - 90, from: -v1, to: -v0, width: road }),
    lane = (v, u0, u1) => ({ ...at(0, v), angle: tilt, from: u0, to: u1, width: road }),
    zone = (name, use, x, z, w, d, h, style) => ({
      ...{ name, use, x: X(x), z, w, d, h },
      ...(style && { style }),
    });
  const crane = { tiers: 5, turn: 1, maker: "konecranes" },
    blocks = [];
  // Two streets from Z = `low` to `high`, and the blocks end-on between them from X = `x` on, one next to the
  // other, with so many `rows` each
  const columns = (letter, first, x, [high, low], rows, more, special) => {
    let left = x;
    for (const [k, n] of rows.entries()) {
      const wide = blockDepth(n);
      blocks.push({
        ...{ ...crane, ...more, name: `${letter}${String(first + k).padStart(2, "0")}` },
        ...{ x: X(left + wide / 2), z: (high + low) / 2, w: high - low - road - 2 * setback },
        ...{ rows: n, dir: k % 2 ? -1 : 1, ...special?.[k] },
      });
      left += wide;
    }
  };
  const cold = { cold: { lo: 2, hi: 2 } };
  // The pier: twenty automatic blocks, in two rows of ten
  const wide = [10, 10, 10, 10, 10, 10, 10, 10, 10, 9];
  for (const i of [0, 1])
    columns("A", 1 + 10 * i, -707.9, pier.slice(i), wide, { mode: "auto" }, { 4: cold, 5: cold });
  // The dock: tyre cranes, in four rows of eight, and four more behind them
  for (const i of [0, 1, 2, 3])
    columns(
      "B",
      1 + 8 * i,
      -180.4,
      dock.slice(i),
      Array(8).fill(5),
      { mode: "manual" },
      i === 3 && { 2: cold, 3: cold },
    );
  columns(
    "C",
    1,
    -58.2,
    [dock[4], rear],
    Array(4).fill(6),
    { mode: "manual" },
    { 3: { cargo: "imo" } },
  );
  // The yard at an angle: tyre cranes in pairs back to back, three of them on both sides of a street and six
  // further back
  const deep = blockDepth(5),
    pairs = (letter, first, n, u0, u1, v0) => {
      for (let k = 0; k < 2 * n; k++)
        blocks.push({
          ...{ ...crane, mode: "remote", name: `${letter}${String(first + k).padStart(2, "0")}` },
          ...at((u0 + u1) / 2, v0 + (k + 0.5) * deep),
          ...{ w: u1 - u0, rows: 5, dir: k % 2 ? 1 : -1, turn: 0, angle: tilt },
        });
    };
  pairs("D", 1, 3, 19, 272, 36);
  pairs("E", 1, 3, 306, 602, 36);
  pairs("F", 1, 6, 184, 528, 253);
  const ships = calls.map(([quay, x, length, cranes, line]) => ({
    ...{ name: pick(line, length, new Set()), length, quay, x, line },
    cranes: Array.from({ length: cranes }, (_, k) => ({ on: true, loading: k % 2 === 1 })),
  }));
  return {
    version: 4,
    quay,
    front: front.map((s) => ({ ...s })),
    // The yard cranes in white, to tell them from those of the quay
    colours: { yard: "#e9edec" },
    road,
    side: 0,
    gate: { x: X(350), z: -1258, lanes: 4 },
    // The yard at an angle goes further back than the fence.
    back: { x: X(432), z: -1482 },
    offices: "headquarters",
    rail: { tracks, z: rear - 93 - insetOf(tracks), dir: 1, from: X(-623), to: X(200) },
    queue: 2,
    sts: { maker: "liebherr" },
    ships,
    roads: [
      across(pier[1], -716, 95),
      ...dock.slice(2, 4).map((z) => across(z, -206, 95)),
      across(dock[4], -206, 95),
      across(rear, -206, 409),
      // Along the tracks, and up to them
      across(pond, -339, 150),
      along(-206, rear, -820),
      along(-206, -679, dock[0]),
      along(95, rear, dock[4]),
      along(-223, pond, rear),
      along(-52, pond, rear),
      street(2, 26, 252),
      street(289, 26, 244),
      lane(244, 167, 650),
      street(167, 244, 661),
      street(545, 244, 661),
      lane(661, 167, 545),
    ],
    blocks,
    zones: [
      // Where the containers of the dock end, up to the last street
      zone(t("Vacíos"), "empties", -130, -941, 110, 78, 12),
      zone(`${t("Vacíos")} 2`, "empties", -130, -1039, 110, 78, 12),
      zone(t("Espera de camiones"), "apron", 147, -1004, 68, 148, 3),
      // Between that street and the tracks, from the left
      zone(t("Bomberos"), "building", -260, -1141, 50, 54, 14, "firehouse"),
      zone(t("Almacén CFS"), "building", -138, -1141, 123, 64, 13, "cfs"),
      zone(`${t("Almacén CFS")} 2`, "building", 12, -1141, 111, 54, 13, "cfs"),
      zone(t("Oficinas"), "building", 123, -1141, 88, 50, 20, "stacked"),
      zone(t("Escáner"), "building", 205, -1141, 62, 58, 11, "scanner"),
      zone(t("Inspección"), "building", 284, -1141, 84, 58, 12, "border"),
      // Behind the yard at an angle
      zone(t("Taller"), "building", 838, -1012, 72, 76, 14, "workshop"),
      zone(t("Lavado"), "building", 847, -1096, 56, 72, 12, "wash"),
      zone(t("Subestación"), "building", 861, -1205, 34, 70, 10, "substation"),
    ],
  };
}
