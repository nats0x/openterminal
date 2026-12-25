// Third sample terminal: a headland with quays on four of its faces. Automatic blocks stand end-on
// to each quay, with shuttles on that side and road trucks on the other. The rail yard and the gate
// are behind.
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
  { dir: 0, length: 860, berth: true },
  { dir: 1, length: 180, berth: false },
  { dir: 0, length: 640, berth: true },
  { dir: 1, length: 539, berth: true },
];
const half = 750, // of all the fronts
  rear = -614, // the last street
  step = 110, // X where the quay goes inland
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
      maker: "kalmar",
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
      12,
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
    ["S", -30.5, 213],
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
        maker: "kalmar",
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
    centre = step - 17,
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
    sts: { maker: "kalmar" },
    carrier: { type: "shuttle", maker: "kalmar" },
    ships,
    roads: [
      // The last street goes from wall to wall. On the right a ring leaves it, around the offices.
      across(rear, -wall, wall),
      along(606, -745, rear),
      across(-745, 606, wall),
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
      zone(t("Control"), "building", -640, -78, 60, 42, 32, "tower"),
      zone(t("Subestación"), "building", -530, -78, 90, 44, 9, "substation"),
      zone(t("Vacíos"), "empties", -580, -548, 236, 92, 14),
      zone(`${t("Vacíos")} 2`, "empties", -277, -570, 206, 58, 14),
      zone(t("Almacén CFS"), "building", -30, -570, 190, 54, 13, "cfs"),
      zone(t("Taller"), "building", 175, -577, 110, 44, 14, "workshop"),
      zone(t("Baterías"), "building", 320, -577, 110, 44, 9, "battery"),
      // On the right they look at the last street: customs with the trucks that wait for it, and the
      // offices with their parking.
      zone(`${t("Vacíos")} 3`, "empties", 553, -573, 130, 56, 9),
      zone(t("Remolques"), "apron", 668, -573, 84, 56, 3),
      zone(t("Aduana"), "building", 548, -660, 90, 60, 14, "customs"),
      zone(t("Espera de camiones"), "apron", 548, -729, 90, 60, 3),
      zone(t("Oficinas"), "building", 665, -651, 90, 44, 24, "terraces"),
      zone(t("Aparcamiento"), "parking", 665, -707, 90, 56, 3),
    ],
  };
}
