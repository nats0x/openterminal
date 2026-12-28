// Gate with a building over its lanes: a floor of glass from one side to the other, on legs that open
// under it, and the control room on top.
import { floors, pane, rooftop, rooms, solar, within } from "../buildings/site.js";
import { beam, box, sign } from "../kit.js";
import { handrail } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { islandAt, lanes, timber } from "./lanes.js";
import { graphite, hatch, ivory, navy, planter, teal } from "./parts.js";

const base = 7.1, // height of its floor
  deep = 13, // along the lanes
  roof = base + 4.5;

// Draws it and returns its barriers. `stop` is the material of a red signal.
export function bridge({ gate, arrow, stop }) {
  const { x, portal, width, lanes: n } = gate,
    core = width / 2 - 3.4, // from the middle to the stairs at each end
    long = 2 * core - 5,
    room = Math.min(44, long * 0.56);
  within(x, portal, 0, () => {
    floors(0, 0, long, deep, base, 1, 4.2, "puente", { fin: 0.5, c: 0xdfe6e6, body: 0x24323b });
    box(0, base - 0.12, 0, long - 0.6, 0.12, deep - 0.6, timber);
    floors(0, 0, room, 9, roof + 0.02, 1, 3.7, "control", { cells: rooms.control, out: 0.7 });
    rooftop(0, roof + 4, 0, room, 9, "puente", { panels: false });
    // Terraces at both sides of the control room, with solar panels
    const side = (long - room) / 2;
    for (const e of [-1, 1]) {
      const mid = e * (room / 2 + side / 2);
      if (side > 5) solar(mid, roof, 0, side - 3, 8);
      handrail(
        [
          [e * (room / 2 + 0.8), roof, -deep / 2],
          [e * (long / 2), roof, -deep / 2],
          [e * (long / 2), roof, deep / 2],
          [e * (room / 2 + 0.8), roof, deep / 2],
        ],
        0xd5dcdd,
      );
      // Stairs and lift, in a tower of concrete with a strip of glass
      const u = e * core;
      box(u, 7, 0, 5, 14, 11, 0xcfd5d3);
      box(u, 14.1, 0, 5.4, 0.3, 11.4, graphite);
      box(u + e * 2.53, 7, 0, 0.08, 13.4, 3, teal);
      for (const f of [-1, 1]) {
        const v = f * 5.54;
        for (let y = 0.4; y < 13; y += 3.4)
          pane(
            ...(f > 0
              ? [
                  [u - 1.4, v],
                  [u + 1.4, v],
                ]
              : [
                  [u + 1.4, v],
                  [u - 1.4, v],
                ]),
            y,
            y + 3.2,
            5,
          );
        for (const s of [-1.45, 0, 1.45]) box(u + s, 7.1, v + f * 0.03, 0.12, 13.5, 0.12, graphite);
      }
      for (let k = 0; k < n; k++) {
        // Legs that open under the floor
        for (const v of [-4.95, 4.95])
          for (const s of [-1, 1])
            beam(
              [e * islandAt(k), 0.3, v],
              [e * islandAt(k) + 2.4 * s, base - 0.1, v],
              0.52,
              ivory,
            );
        for (const v of [-3, 3]) box(e * (10 + 10 * k), base - 0.2, v, 0.3, 0.06, 4, lamps);
      }
    }
    planter(0, 0, 4.6, 24, 0.6);
    hatch(-2.6, 2.6, -28, -13.5);
    for (const e of [-6, 6]) box(e, roof + 5, -3.9, 0.2, 2.2, 0.2, graphite);
    sign("OpenTerminal", 0, roof + 5.8, -4.1, 15, 2, navy, 0xffffff, Math.PI);
  });
  return lanes({ gate, arrow, stop }, { cab: {}, panel: [6.2, 7.2], roof: () => base });
}
