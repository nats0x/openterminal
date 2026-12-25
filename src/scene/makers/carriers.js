import { agv } from "./agv.js";
import { kalmarSc, kalmarShc } from "./shc-kalmar.js";
import { konecranesShc } from "./shc-konecranes.js";
import { zpmcShc } from "./shc-zpmc.js";

const machines = {
  shuttle: { kalmar: kalmarShc, konecranes: konecranesShc, zpmc: zpmcShc },
  agv,
  straddle: { kalmar: kalmarSc },
};
for (const [kind, list] of Object.entries(machines))
  for (const [maker, machine] of Object.entries(list)) Object.assign(machine, { kind, maker });
// The machine of a kind as its maker builds it, in metres from its middle, with its front to -X:
// body(paint): its geometry, without wheels
// axles, track: X of its wheels and how far they are from the middle, across. The first and the
//   last ones steer, each to its side.
// wheel, tyre, hub: radius, width and colour of the wheels
// rope, reach, wide, sheaves: only with a spreader. rope is the height that its ropes come from, and
//   the others are for carrierSpreader()
// kind and maker: its place in this list, and in that of the colours
// A new one also goes in src/model/makers.js and in `house` of colores.js.
export const carrierOf = ({ type, maker }) => machines[type][maker];
