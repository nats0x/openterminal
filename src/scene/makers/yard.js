import { kalmarAsc } from "./asc-kalmar.js";
import { konecranesAsc } from "./asc-konecranes.js";
import { kunzAsc } from "./asc-kunz.js";
import { zpmcAsc } from "./asc-zpmc.js";
import { kalmarRtg } from "./rtg-kalmar.js";
import { konecranesRtg } from "./rtg-konecranes.js";
import { liebherrRtg } from "./rtg-liebherr.js";
import { zpmcRtg } from "./rtg-zpmc.js";

const cranes = {
  rtg: { konecranes: konecranesRtg, zpmc: zpmcRtg, kalmar: kalmarRtg, liebherr: liebherrRtg },
  asc: { konecranes: konecranesAsc, kalmar: kalmarAsc, kunz: kunzAsc, zpmc: zpmcAsc },
};
for (const [kind, list] of Object.entries(cranes))
  for (const [maker, crane] of Object.entries(list)) Object.assign(crane, { kind, maker });
// The crane of a block as its maker builds it, or undefined for the one of OpenTerminal. In metres
// from the middle of the crane, with the truck lane at Z = 0 and the stacks on -Z:
// leg: half the distance between its legs, along the travel
// tower(sides, paint), trolley(paint, cab) and ropes.build(): their geometry. The origin of the
//   trolley is 15.6 above the ground, and the ropes are 1 m long and hang from ropes.top over it
// spreader: when it has no headblock, where they take it, as [x, z], and whether it carries two boxes
// lamps: X and height of its floodlights. sign: height of the name of the block and how far it is
//   from the legs
// dome: X and height of the lamps that flash when it is stopped, one on each end of the beams over its
//   wheels, and the height over the second row of legs when it is another one
// kind and maker: its place in this list, and in that of the colours
// A new one also goes in src/model/makers.js, with its name, and in `house` of colores.js.
export const craneOf = ({ mode, maker }) => cranes[mode === "auto" ? "asc" : "rtg"][maker];
