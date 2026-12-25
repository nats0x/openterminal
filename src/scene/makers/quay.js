// The quay cranes that a plan may ask for: who made them, and whether they work without a driver.
import { bake, box, cylinder } from "../kit.js";
import { glass, iron, pipe, plumb, zinc } from "./parts.js";
import { kalmarSts } from "./sts-kalmar.js";
import { konecranesSts } from "./sts-konecranes.js";
import { liebherrSts } from "./sts-liebherr.js";
import { land, pale, sea } from "./sts-parts.js";
import { zpmcSts } from "./sts-zpmc.js";

const cranes = {
    zpmc: zpmcSts,
    konecranes: konecranesSts,
    liebherr: liebherrSts,
    kalmar: kalmarSts,
  },
  // The crane of OpenTerminal has no beam over the wheels: the equipment brings its own.
  plain = { sill: null, portal: { x: 9, low: 15.5 }, half: 8.6 };
// The cranes of plan.sts, or undefined for those of OpenTerminal with their driver. In metres, with
// the crane at the origin:
// tower(paint), boom(paint) and trolley(paint, cab): their geometry, the boom down and the trolley
//   with its rails, `rails` high, at 0. ropes.build() makes the ropes, which hang from ropes.top
// stays, rope: of stay(), with their X at the mast and at the boom
// sill, portal: top of the beam over the wheels, and outer face and lower edge of the portal beam
// half, tall: half the width of the boom, and height
// boards, plates: for the name and the number, as [x, y, z, wide, high, quarter turns]. tip is the
//   number at the end of the boom, as [y, z, wide, high]
// lamps: places of the floodlights of the tower and the boom
// Without a maker it only has what the equipment without a driver needs.
export function quayCrane({ maker, remote } = {}) {
  const crane = cranes[maker];
  if (!crane) return remote ? { ...plain, remote } : undefined;
  // The ropes, from the trolley down to the spreader
  const ropes = { top: crane.sheaves, build: () => plumb(1.3) };
  return { kind: "sts", maker, remote, ...crane, ropes };
}
// Places of the lights that say whether a lane is free, as [x, y, z, side]
export const signals = ({ portal: { x, low } }) =>
  // Over the tallest machine that goes under the crane
  [-1, 1].map((d) => [d * (x + 0.3), Math.max(low - 2.6, 11) + 1.02, -10, d]);
// Cameras of the lanes on the beams over the wheels, a third each
const eyes = [-1.28, 1.87, 5.17];
// What ABB adds to a crane without a driver: cameras that read the numbers of the containers from
// the beams over the wheels, with the marks where a truck stops, and a light and scanners for the
// lane under the beams of the portal
export function remoteKit(crane) {
  const { sill, portal } = crane,
    high = sill ?? 4.2;
  for (const z of [sea, land]) {
    const o = z === sea ? -1 : 1, // towards the lane
      face = z + o * (sill ? 0.8 : 0.25);
    if (!sill) box(0, 3.95, z, 21.4, 0.5, 0.5, zinc);
    else {
      box(0, high - 0.8, face, 18.6, 0.4, 0.14, zinc);
      for (const x of [3.03, 6.1, 6.86])
        for (const d of [-1, 1]) box(d * x, high - 0.62, face + o * 0.08, 0.07, 1.24, 0.02, pale);
    }
    for (const x of eyes) {
      const u = z === sea ? x : -x;
      for (const e of [-0.2, 0, 0.2]) {
        const m = box(u + e, high + 0.13, face + o * 0.02, 0.18, 0.24, 0.08, pale);
        m.rotation.y = (o > 0 ? 0 : Math.PI) + e * o * 1.6;
      }
      box(u, high - 0.08, face + o * 0.2, 0.26, 0.14, 0.26, pale, null, cylinder);
      box(u, high - 0.2, face + o * 0.2, 0.2, 0.12, 0.2, glass, null, cylinder);
      for (const e of [-0.18, 0.18]) box(u + e, high - 0.08, face + o * 0.14, 0.03, 0.3, 0.3, zinc);
      pipe(zinc, [u, high - 0.25, face + o * 0.1], [u, high - 0.7, face + o * 0.1], 0.03);
    }
  }
  for (const [x, y, z, d] of signals(crane)) {
    box(x, y - 0.32, z, 0.18, 1.4, 0.42, 0x59666d);
    for (const e of [-0.13, 0.13])
      pipe(iron, [x, y + 0.3, z + e], [x, Math.max(portal.low + 0.4, y + 0.6), z + e], 0.035);
    box(x - d * 0.2, Math.max(portal.low + 0.3, y + 0.5), z, 0.5, 0.1, 0.5, iron);
    // Scanner and cameras of the lane, under the beam
    const in_ = d * (portal.x - 0.6);
    box(in_, portal.low - 0.23, -9, 0.5, 0.46, 0.62, pale);
    box(in_, portal.low - 0.5, -9, 0.4, 0.12, 0.46, glass);
    for (const u of [-5.6, -13.2]) {
      box(in_, portal.low - 0.17, u, 0.34, 0.34, 0.5, pale);
      box(in_ - d * 0.18, portal.low - 0.2, u, 0.06, 0.22, 0.3, glass);
    }
  }
  return bake();
}
// Strokes of the figures 0 and 1, as [across, up, wide, high] in halves of a figure
const figures = [
  [
    [0, 1, 1, 0.16],
    [0, -1, 1, 0.16],
    [-0.5, 0, 0.16, 2],
    [0.5, 0, 0.16, 2],
  ],
  [[0, 0, 0.16, 2]],
];
// What shines in that equipment by day and by night: the panels of the cameras and how many cranes
// work over the lane, which is one
export function remoteLamps(crane, material) {
  for (const [z, o] of [
    [sea, -1],
    [land, 1],
  ])
    for (const x of eyes)
      box(
        o < 0 ? x : -x,
        (crane.sill ?? 4.2) + 0.13,
        z + o * (crane.sill ? 0.87 : 0.32),
        0.5,
        0.18,
        0.02,
        material,
      );
  for (const [x, y, z, d] of signals(crane))
    for (const [k, strokes] of figures.entries())
      for (const [u, v, w, h] of strokes)
        box(
          x + d * 0.1,
          y - 0.62 + v * 0.13,
          z + d * (0.09 - k * 0.18) - d * u * 0.11,
          0.02,
          h * 0.13 + 0.02,
          w * 0.11 + 0.01,
          material,
        );
  return bake();
}
