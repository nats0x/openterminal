// What the machines of each maker are painted: all of them like the rest of the terminal, whose cranes
// may have their colour in the plan, or, with the box «Color de cada fabricante» of the settings
// ticked, each one like those of its maker.
import { orange, yellow } from "../kit.js";
import { G } from "../plan.js";

// A colour of the plan as a number, or undefined
const read = (v) => v && Number.parseInt(v.slice(1), 16),
  sts = read(G.plan.colours?.sts),
  yard = read(G.plan.colours?.yard);
// What the plan says of the cranes of the quay and of those of the yard, undefined for the usual one
export const chosen = { sts, yard };
// The colour of each kind of crane, with or without a maker
export const craneColour = { sts: sts ?? orange, rtg: yard ?? orange, asc: yard ?? orange };
const ours = { body: orange, second: 0x4a5358, hook: yellow },
  // By kind of machine and maker: the plate, the machinery and, if it has one of its own, the spreader
  house = {
    rtg: {
      konecranes: { body: 0x565c60, second: 0xd2232c },
      zpmc: { body: 0xd8321f, second: 0x59666d },
      kalmar: { body: 0xd4141c, second: 0xb0121a },
      liebherr: { body: 0xf2bd16, second: 0x4a5358 },
    },
    asc: {
      konecranes: { body: 0x565c60, second: 0xe2431f },
      kalmar: { body: 0xd4141c, second: 0x2b363d },
      kunz: { body: 0xe9edec, second: 0xc4262b },
      zpmc: { body: 0xd42a1e, second: 0x59666d },
    },
    // `boom` is for the girder and the boom of those that have them in another colour.
    sts: {
      zpmc: { body: 0xd42a1e, second: 0x59666d },
      konecranes: { body: 0x565c60, second: 0xd2232c },
      liebherr: { body: 0x1f55a5, second: 0xf2bd16, boom: 0xf2bd16 },
      kalmar: { body: 0x3a4a5a, second: 0xb8432f, boom: 0xe9eeee },
    },
    shuttle: {
      kalmar: { body: 0xd4141c, hook: 0xd4141c },
      konecranes: { body: 0x565c60, hook: 0xc9d2d7 },
      zpmc: { body: 0x24408f, hook: 0xee8a1c },
    },
    agv: {
      konecranes: { body: 0x2c5f9e },
      kalmar: { body: 0xd4141c },
      zpmc: { body: 0x2a5fc0 },
    },
    straddle: { kalmar: { body: 0xd4141c, hook: 0xd4141c } },
  },
  made = new Map();
let own = false;
// The geometry of a piece, built once. `kind` and `maker` say its paint, which is always ours for
// those that are not in the list, and `name` tells it from the other pieces of that machine.
// build(paint) makes it with bake(), always with the same parts.
export function painted(kind, maker, name, build) {
  const key = `${kind} ${maker} ${name}`;
  if (!made.has(key)) {
    // Builds the piece in the colours of its maker or in those of the terminal.
    const paint = () =>
      build((own && house[kind]?.[maker]) || { ...ours, body: craneColour[kind] ?? orange });
    made.set(key, { geometry: paint(), paint });
  }
  return made.get(key).geometry;
}
// Paints each machine as its maker does, or all of them alike again. Only the colours are written.
export function ownColours(on) {
  if (own === on) return;
  own = on;
  for (const { geometry, paint } of made.values()) {
    const fresh = paint(),
      { color } = geometry.attributes;
    color.array.set(fresh.attributes.color.array);
    color.needsUpdate = true;
  }
}
