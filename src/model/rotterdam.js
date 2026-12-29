// The terminal of the demo: an automatic one with two quays in an L, drawn over a real one of Rotterdam,
// with the quays, the blocks, the tracks, the gate and the buildings where it has them. Map data ©
// OpenStreetMap contributors, ODbL. The figures are metres of that map, turned so that its longest quay
// looks to +Z.
import { t } from "../i18n/index.js";
import { blockDepth } from "./drawing.js";
import { pick } from "./fleet.js";
import { insetOf } from "./layout.js";

const road = 16,
  left = -325, // X of the sides of the terminal, and of the short quay
  right = 801,
  corner = -194,
  quay = right - left,
  X = (x) => x - (left + right) / 2, // from the map to the plan, which has X = 0 in the middle
  // Z of the ends of the blocks, and of the two streets of the road trucks behind them. On the map they begin
  // 50 m further from the quay, but its cranes are twice as wide and there it would look empty.
  [low, high] = [-67, -468],
  rear = high - 9 - road / 2,
  loop = -498 - 26, // in line with that of the shore by the offices
  back = loop - 120, // and of the one behind the tracks
  tracks = 4;
// The quay from the left end: the shore by the offices, the short quay and the long one
const front = [
  { dir: 0, length: corner - left, berth: false },
  { dir: -1, length: 498, berth: true },
  { dir: 0, length: right - corner, berth: true },
];
// Ships, each one with its stretch, its place there, its length, its cranes and its carrier, which has one of
// about that length
const calls = [
  [1, 200, 139, 1, 5],
  [1, 370, 139, 1, 1],
  [2, 100, 155, 1, 0],
  [2, 469, 399, 5, 1],
  [2, 832, 270, 2, 2],
];

// A new copy of the plan, drawn
export function rotterdam() {
  const wide = blockDepth(5),
    across = (z, from, to) => ({ z, from: X(from), to: X(to), width: road }),
    along = (x, from, to) => ({ x: X(x), from, to, width: road }),
    zone = (name, use, x, z, w, d, h, style) => ({
      ...{ name, use, x: X(x), z, w, d, h },
      ...(style && { style }),
    });
  // Twenty-one blocks and, past a gap, six more, end-on to the long quay
  const blocks = Array.from({ length: 27 }, (_, k) => ({
    name: `A${String(k + 1).padStart(2, "0")}`,
    x: X(-132 + wide * (k + 0.5) + (k > 20 ? 6 : 0)),
    z: (low + high) / 2,
    w: low - high,
    ...{ rows: 5, tiers: 5, dir: k % 2 ? -1 : 1, turn: 1, mode: "auto", maker: "kunz" },
    transfer: { lo: "shuttle", hi: "trucks" },
    ...([8, 9, 10].includes(k) && { cold: { lo: 2, hi: 2 } }),
  }));
  const ships = calls.map(([index, x, length, cranes, line]) => ({
    ...{ name: pick(line, length, new Set()), length, quay: index, x, line },
    cranes: Array.from({ length: cranes }, (_, k) => ({ on: true, loading: k % 2 === 1 })),
  }));
  return {
    version: 4,
    quay,
    front: front.map((s) => ({ ...s })),
    road,
    side: 0,
    gate: { x: X(-150), z: -677, lanes: 6, type: "canopy", via: [0] },
    // Its trucks check in further out and come to it through a roundabout.
    pregates: [{ x: X(-217), out: 112, turn: 1, round: true }],
    offices: "headquarters",
    rail: {
      ...{ tracks, z: loop - road / 2 - insetOf(tracks), dir: -1, cranes: 2 },
      ...{ from: X(752), to: X(10) },
    },
    queue: 2,
    sts: { maker: "kalmar", remote: true },
    carrier: { type: "agv", maker: "konecranes" },
    colours: { sts: "#58abd8", yard: "#58abd8" },
    ships,
    roads: [
      across(rear, corner + 26, 786),
      across(loop, corner + 26, 786),
      along(786, back, -26),
      across(back, 24, 786),
    ],
    blocks,
    zones: [
      zone(t("Inspección"), "building", -245, -585, 84, 58, 12, "border"),
      zone(t("Taller"), "building", -102, -572, 58, 46, 14, "workshop"),
      zone(t("Subestación"), "building", 150, -614, 60, 30, 10, "substation"),
      zone(t("Edificio del tren"), "building", 428, -615, 56, 32, 10, "modules"),
      zone(t("Aduana"), "building", 260, -695, 96, 72, 11, "customs"),
      zone(t("Almacén"), "building", 525, -695, 200, 74, 16, "store"),
      // The map has nothing in these places.
      zone(t("Vacíos"), "empties", 710, -692, 130, 60, 14),
      zone(t("Bomberos"), "building", 61, -693, 74, 58, 18, "firehouse"),
      zone(t("Escáner"), "building", 154, -693, 66, 56, 11, "scanner"),
      zone(t("Lavado"), "building", 365, -693, 92, 62, 12, "wash"),
      zone(t("Aparcamiento"), "parking", 72, -615, 80, 34, 4),
      zone(t("Bombas"), "building", 224, -615, 58, 34, 11, "pumps"),
      { ...zone(t("Comedor"), "building", 306, -615, 66, 36, 9, "canteen"), access: "yard" },
      zone(t("Taller de reefers"), "building", 526, -615, 90, 36, 13, "workshop"),
      zone(t("Combustible"), "building", 626, -615, 74, 36, 12, "fuel"),
      zone(t("Espera de camiones"), "apron", 724, -615, 90, 36, 4),
      // Between the two streets of the land side
      zone(`${t("Semirremolques")} 1`, "apron", 0, -504.5, 180, 17, 4),
      zone(`${t("Semirremolques")} 2`, "apron", 180, -504.5, 120, 17, 4),
      zone(`${t("Semirremolques")} 3`, "apron", 370, -504.5, 200, 17, 4),
      zone(`${t("Semirremolques")} 4`, "apron", 590, -504.5, 160, 17, 4),
    ],
  };
}
