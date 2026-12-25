// Second sample terminal, the size of the largest automated ones: 2350 m of quay, seven berths,
// automatic blocks end-on to the quay, AGVs and remote quay cranes. The roads to the ships run
// between groups of eight blocks.
import { t } from "../i18n/index.js";
import { blockDepth } from "./drawing.js";
import { pick } from "./fleet.js";
import { apronZ } from "./front.js";
import { setback } from "./layout.js";

const quay = 2350,
  road = 16,
  length = 300, // of a block
  rows = 6,
  group = 8, // blocks between two streets
  columns = 7;
// Length of each ship, its cranes and its carrier, from one end of the quay to the other
const calls = [
  [172, 3, 0],
  [366, 5, 7],
  [300, 4, 2],
  [200, 3, 1],
  [300, 4, 5],
  [300, 4, 3],
  [228, 3, 4],
];

// A new copy of the plan, drawn
export function automated() {
  const first = 12 - quay / 2, // X of the first street
    pitch = (-2 * first) / columns,
    wide = blockDepth(rows),
    top = apronZ - road / 2 - setback,
    rear = top - length - setback - road / 2,
    gate = { x: 0, z: rear - road / 2 - 85, lanes: 4 };
  const streets = Array.from({ length: columns + 1 }, (_, i) => first + i * pitch),
    blocks = streets.slice(0, -1).flatMap((x, i) =>
      Array.from({ length: group }, (_, k) => ({
        name: String.fromCharCode(65 + i) + String(k + 1).padStart(2, "0"),
        x: x + pitch / 2 + (k - (group - 1) / 2) * wide,
        z: top - length / 2,
        w: length,
        rows,
        tiers: 5,
        dir: k % 2 ? 1 : -1,
        turn: 1,
        mode: "auto",
        maker: "zpmc",
      })),
    );
  for (const k of [2, 3, 26, 27]) blocks[k].cargo = "reefer";
  for (const k of [54, 55]) blocks[k].cargo = "imo";
  // Behind the last street, on both sides of the gate
  const behind = (name, use, x, w, h) => ({ name, use, x, z: rear - road / 2 - 36, w, d: 56, h });
  const free = quay - 180 - calls.reduce((sum, [l]) => sum + l, 0);
  let x = 90 - quay / 2;
  const ships = calls.map(([l, cranes, line]) => {
    const ship = {
      name: pick(line, l, new Set()),
      length: l,
      x: Math.round(x + l / 2),
      line,
      cranes: Array.from({ length: cranes }, (_, k) => ({ on: true, loading: k % 2 === 1 })),
    };
    x += l + free / (calls.length - 1);
    return ship;
  });
  return {
    version: 4,
    quay,
    road,
    side: 0,
    gate,
    rail: { tracks: 0, z: rear - 40, dir: -1 },
    queue: 2,
    sts: { maker: "zpmc", remote: true },
    carrier: { type: "agv", maker: "zpmc" },
    ships,
    roads: [
      { z: rear, from: first, to: -first, width: road },
      ...streets.map((x) => ({ x, from: rear, to: apronZ, width: road })),
    ],
    blocks,
    zones: [
      behind(t("Vacíos"), "empties", -700, 420, 14),
      behind(t("Baterías"), "building", -300, 120, 12),
      behind(t("Taller"), "building", 300, 140, 14),
      behind(t("Peligrosas"), "imo", 800, 260, 3),
    ],
  };
}
