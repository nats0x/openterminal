// Third sample terminal: a headland with quays on four of its faces. Automatic blocks stand end-on
// to each quay, with shuttles on that side and road trucks on the other. The rail yard and the gate
// are behind, and beside them, outside the yard, the buildings of the staff among their gardens.
import { t } from "../i18n/index.js";
import { blockDepth } from "./drawing.js";
import { pick } from "./fleet.js";

const road = 16,
  rows = 6,
  wide = blockDepth(rows),
  edge = 43, // from a quay to the blocks in front of it
  long = 304, // of the blocks end-on to the quay
  side = 9 + road / 2; // from the end of a block to the middle of its street
// The quay from the left end: a wall, the longest front, a step inland, the second front and
// another wall
const front = [
  { dir: -1, length: 588, berth: true },
  { dir: 0, length: 865, berth: true },
  { dir: 1, length: 180, berth: false },
  { dir: 0, length: 635, berth: true },
  { dir: 1, length: 408, berth: true },
];
const maker = "konecranes", // of the cranes of the quay and of the yard
  half = 750, // of all the fronts
  rear = -614, // the last street
  step = 115, // X where the quay goes inland
  wall = half - 26, // X of the roads along the walls
  back = -180; // and the Z of the second front
// Ships, each one with its stretch, its place there, its length, its cranes and its carrier, which
// has one of about that length
const calls = [
  [0, 328, 330, 4, 6],
  [1, 250, 400, 5, 1],
  [1, 640, 300, 3, 3],
  [3, 200, 200, 2, 4],
  [3, 440, 172, 2, 0],
  [4, 200, 260, 3, 2],
];

// A new copy of the plan, drawn
export function waterside() {
  const block = {
      w: long,
      rows,
      tiers: 5,
      dir: 1,
      turn: 1,
      mode: "auto",
      maker,
    },
    crane = { ...block, transfer: { lo: "shuttle", hi: "trucks" } };
  // n blocks side by side, from the first one, `next` metres apart in X or in Z
  const row = (letter, n, first, next, more) =>
    Array.from({ length: n }, (_, k) => ({
      ...first,
      name: letter + String(k + 1).padStart(2, "0"),
      x: first.x + (next.x ?? 0) * k,
      z: first.z + (next.z ?? 0) * k,
      dir: k % 2 ? -1 : 1,
      ...more?.[k],
    }));
  const cold = { cold: { lo: 2, hi: 2 } },
    streets = { west: -half + edge + 250 + side, east: half - edge - 250 - side };
  const loops = { west: streets.west + 40, east: streets.east - 40 },
    front1 = -edge - long - side,
    front2 = back + front1;
  const blocks = [
    // In front of the wall on the left, along X
    ...row(
      "W",
      10,
      { ...crane, turn: 0, w: 250, x: -half + edge + 125, z: -130 },
      { z: -wide },
      { 2: cold, 3: cold, 8: { cargo: "imo" } },
    ),
    ...row(
      "A",
      13,
      { ...crane, x: loops.west + road / 2 + 1 + wide / 2, z: -edge - long / 2 },
      { x: wide },
      { 3: cold, 4: cold, 9: { cargo: "reefer" } },
    ),
    ...row(
      "B",
      7,
      { ...crane, x: step + 10 + wide / 2, z: back - edge - long / 2 },
      { x: wide },
      { 2: cold, 3: cold },
    ),
    ...row(
      "E",
      8,
      {
        ...crane,
        turn: 0,
        w: 250,
        x: half - edge - 125,
        z: -262,
        transfer: { lo: "trucks", hi: "shuttle" },
      },
      { z: -wide },
      { 4: cold, 5: cold },
    ),
  ];
  // Yard of tyre cranes between the trucks of the longest front and the last street
  const inner = [
    ["R", -277, 212],
    ["S", -29, 216],
  ];
  for (const [letter, x, w] of inner)
    blocks.push(
      ...[-392.6, -428.9, -480.2, -516.5].map((z, k) => ({
        name: `${letter}0${k + 1}`,
        x,
        z,
        w: w - 18,
        rows,
        tiers: 5,
        dir: k % 2 ? 1 : -1,
        turn: 0,
        mode: "remote",
        maker,
        ...(k === 1 && letter === "R" && { cargo: "reefer" }),
        ...(k === 3 && letter === "S" && { cargo: "imo" }),
      })),
    );
  const ships = calls.map(([quay, x, length, cranes, line]) => ({
    name: pick(line, length, new Set()),
    length,
    quay,
    x,
    line,
    cranes: Array.from({ length: cranes }, (_, k) => ({ on: true, loading: k % 2 === 1 })),
  }));
  const across = (z, from, to) => ({ z, from, to, width: road }),
    along = (x, from, to) => ({ x, from, to, width: road }),
    zone = (name, use, x, z, w, d, h, style) => ({
      name,
      use,
      x,
      z,
      w,
      d,
      h,
      ...(style && { style }),
    }),
    centre = step - 15,
    aisle = -154;
  return {
    version: 4,
    quay: 2 * half,
    front,
    road,
    side: 0,
    gate: { x: 340, z: rear - road / 2 - 85, lanes: 6, type: "exchange" },
    offices: "headquarters",
    rail: { tracks: 10, z: rear - road / 2 - 31, dir: -1, cranes: 4 },
    queue: 2,
    sts: { maker },
    colours: { yard: "#e9edec" },
    carrier: { type: "shuttle", maker: "kalmar" },
    ships,
    roads: [
      // The last street goes from wall to wall.
      across(rear, -wall, wall),
      // Streets of the road trucks behind the blocks of each quay. Those of the walls come back by
      // the street next to it.
      along(streets.west, rear, -52),
      along(loops.west, rear, -52),
      across(-52, streets.west, loops.west),
      across(front1, loops.west, centre),
      across(front2, centre, streets.east),
      along(centre, rear, front1),
      along(aisle, rear, front1),
      along(streets.east, rear, back - 48),
      along(loops.east, rear, back - 48),
      across(back - 48, loops.east, streets.east),
    ],
    blocks,
    zones: [
      // Power for the cranes and for the shuttles, and water against fire, by the quay
      zone(t("Baterías"), "building", -656, -70, 98, 58, 10, "battery"),
      zone(t("Subestación"), "building", -559, -70, 88, 50, 10, "substation"),
      zone(t("Bombeo"), "building", -484, -70, 54, 44, 11, "pumps"),
      // In the corner that the quay leaves between two rows of blocks
      zone(`${t("Vacíos")} 3`, "empties", 103, -285, 38, 134, 9),
      // Along the last street, from the left
      zone(t("Bomberos"), "building", -667, -511, 74, 54, 18, "firehouse"),
      zone(t("Lavado"), "building", -658, -574, 92, 60, 12, "wash"),
      zone(t("Vacíos"), "empties", -534, -545, 142, 118, 14),
      zone(`${t("Vacíos")} 2`, "empties", -277, -570, 206, 58, 14),
      zone(t("Almacén CFS"), "building", -30, -573, 220, 58, 13, "cfs"),
      zone(t("Taller"), "building", 158, -579, 98, 52, 14, "workshop"),
      zone(t("Nave frigorífica"), "building", 261, -579, 104, 52, 20, "coldstore"),
      zone(t("Combustible"), "building", 353, -579, 74, 48, 13, "fuel"),
      zone(t("Inspección"), "building", 505, -573, 104, 60, 12, "border"),
      zone(t("Escáner"), "building", 592, -573, 62, 58, 11, "scanner"),
      zone(t("Espera de camiones"), "apron", 669, -573, 84, 58, 3),
      // Those of the staff, in two rows with a street of their own that comes from the road of the port
      // and leaves 15 m between them
      zone(t("Aparcamiento"), "building", 541, -726, 82, 56, 18, "parkdeck"),
      zone(t("Oficinas"), "building", 631, -726, 66, 56, 28, "curved"),
      zone(t("Enfermería"), "building", 709, -726, 56, 54, 9, "clinic"),
      zone(t("Formación"), "building", 541, -656, 82, 56, 16, "academy"),
      zone(t("Comedor"), "building", 631, -657, 66, 52, 9, "canteen"),
      zone(t("Control"), "building", 709, -656, 58, 56, 40, "beacon"),
    ],
  };
}
