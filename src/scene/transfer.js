// Transfer areas at the ends of the automatic blocks: places for the shuttles or for the road trucks,
// between the street and the stacks. Everything goes in the frame of the block, for the next flush().
import { transferPlaces } from "../model/layout.js";
import { box, cylinder, dark, orange, sign, steel, strip, white, yellow } from "./kit.js";
import { addLight } from "./light.js";
import { lamps } from "./stage.js";

const concrete = 0x9aa3a2,
  asphalt = 0x3a4a57,
  glass = 0x174760,
  red = 0xe0402e,
  green = 0x23c26b,
  long = 6.1, // half of a container
  gate = 7.2; // from the middle of the places to the fence of the stacks

// Paint around a box of the ground, `w` wide
function frame(u, v, du, dv, w, color) {
  for (const e of [-1, 1]) {
    strip(u, v + e * dv, 2 * du + w, w, color);
    strip(u + e * du, v, w, 2 * dv, color);
  }
}
// Post that sees whether there is a machine under the crane, with its two lenses towards the place
function laser(u, v, side) {
  box(u, 0.62, v, 0.22, 1.24, 0.22, orange, null, cylinder);
  box(u, 1.36, v, 0.34, 0.26, 0.34, dark);
  box(u, 1.36, v + side * 0.19, 0.16, 0.12, 0.06, lamps);
}
// Traffic light of a place, that looks to the street
function light(u, v, d, free) {
  box(u, 1.7, v, 0.14, 3.4, 0.14, steel, null, cylinder);
  box(u, 3.3, v, 0.3, 1.02, 0.46, dark);
  for (const [k, c] of [
    [0.24, free ? 0x4a1c18 : red],
    [-0.24, free ? green : 0x123c26],
  ])
    box(u + d * 0.17, 3.3 + k, v, 0.06, 0.32, 0.32, c, null, cylinder).rotation.z = 0;
}
// Cabin where a driver waits off the truck, on the kerb between two places. The crane does not lower
// anything until somebody presses the button in it.
function booth(u, v, d) {
  box(u, 0.32, v, 1.5, 0.14, 1.3, concrete);
  box(u, 1.42, v, 1.3, 2.1, 1.06, white);
  box(u, 1.75, v, 1.34, 0.95, 0.84, glass);
  box(u + d * 0.2, 1.75, v, 0.7, 0.95, 1.1, glass);
  box(u, 2.56, v, 1.6, 0.14, 1.34, yellow);
  box(u, 2.72, v, 0.22, 0.2, 0.22, lamps);
}
// Fence between two points along one of the axes
function fence(u0, v0, u1, v1) {
  const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 6)),
    [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
  for (let i = 0; i <= n; i++)
    box(u0 + ((u1 - u0) * i) / n, 1.1, v0 + ((v1 - v0) * i) / n, 0.12, 2.2, 0.12, steel);
  for (const y of [0.7, 1.4, 2.1])
    box(u, y, v, Math.abs(u1 - u0) || 0.06, 0.06, Math.abs(v1 - v0) || 0.06, yellow);
}
// All that a block with a transfer area has on the ground. `d` goes from the block to the street.
export function transferGround(b, bayColor) {
  const d = b.end,
    [near, far] = [b.lane - b.dir * 6, b.lane + b.dir * (6.6 + 3 * b.rows)], // its two rails
    out = d < 0 ? b.x0 : b.x1,
    // The other end of the block, or its middle with a crane at each end
    inner = d < 0 ? b.x1 + (b.twin ? 0 : 4) : b.x0 - (b.twin ? 0 : 4),
    at = b.lo ?? b.hi,
    // It goes under the road of a quay at an angle.
    street = at && b.open ? at.u - (at.road.way ? 0 : (d * at.road.width) / 2) : out + d * 8.5,
    fenced = b.x - d * gate,
    trucks = b.transfer === "trucks",
    [top, bottom] = [near - b.dir * 1.2, far + b.dir * 1.2],
    mid = (top + bottom) / 2,
    wide = Math.abs(bottom - top),
    // Slab from u to w
    slab = (u, w, h, color) => box((u + w) / 2, h / 2, mid, Math.abs(w - u), h, wide, color);
  slab(fenced, street, 0.07, trucks ? asphalt : concrete);
  slab(inner, fenced, 0.05, 0x707c81);
  for (const v of [near, far]) {
    const end = out + d * 1.5;
    box((inner + end) / 2, 0.05, v, Math.abs(end - inner) - 0.04, 0.06, 2.36, 0xb4bab5);
    box((inner + end) / 2, 0.13, v, Math.abs(end - inner), 0.12, 0.16, dark);
    // Buffer at the end of each rail
    box(end, 0.6, v, 0.7, 1.1, 0.9, yellow);
    box(end - d * 0.5, 0.75, v, 0.4, 0.45, 0.45, dark, null, cylinder);
  }
  // Marks of the bays: the reefers go closer to each other and their racks begin at row 0
  for (const [i, u] of b.bays.entries()) {
    const cold = b.face?.[i] !== undefined,
      from = b.lane + b.dir * (cold ? 5 : -4),
      to = b.lane + b.dir * (5 + 3 * b.rows);
    for (const e of cold ? [-6.2, 6.2] : [-6.5, 6.5])
      strip(u + e, (from + to) / 2, 0.1, Math.abs(to - from), cold ? 0x2f7fd0 : bayColor);
  }
  // Fence around the stacks, with a gate for the maintenance people
  const [v0, v1] = [near - b.dir * 1.6, far + b.dir * 1.6];
  for (const v of [v0, v1]) fence(fenced, v, inner, v);
  if (!b.twin) fence(inner, v0, inner, v1);
  fence(fenced, near + b.dir * 1, fenced, far - b.dir * 1);
  const { places, step } = transferPlaces(b);
  for (const [k, v] of places.entries()) {
    // Number over the fence, that looks to the street
    sign(String(k + 1), fenced + d * 0.12, 2.75, v, 1.3, 1.05, dark, white, Math.PI / 2);
    if (trucks) {
      for (const e of [-1, 1]) strip(b.x + d * 1.2, v + e * 1.65, 15, 0.12, white);
      // Stop for the wheels of the trailer
      box(b.x - d * 6.6, 0.17, v, 0.3, 0.24, 2.5, yellow);
      light(b.x - d * 6.4, v + b.dir * (step / 2 - 0.05), d, k > 0);
    } else {
      frame(b.x, v, long + 0.35, 1.55, 0.18, yellow);
      // Where its wheels go, up to the street
      const [a, c] = [b.x - d * long, street];
      for (const e of [-2.1, 2.1]) strip((a + c) / 2, v + e, Math.abs(c - a), 0.1, white);
      strip(out + d * 0.6, v, 0.4, 5, white);
      for (const e of [-1, 1]) laser(b.x - d * 5.6, v + e * 2.85, -e);
    }
  }
  if (trucks) {
    // Kerbs on both sides of every place, with a booth at the end of each one but the first
    const kerbs = [places[0] - (b.dir * step) / 2, ...places.map((v) => v + (b.dir * step) / 2)];
    for (const [k, v] of kerbs.entries()) {
      box(b.x - d * 0.6, 0.16, v, 13.2, 0.26, 0.55, concrete);
      for (const e of [-1, 1]) box(b.x - d * 0.6 + e * 6.45, 0.17, v, 0.5, 0.3, 0.58, yellow);
      if (k) booth(b.x + d * 4.4, v, d);
      box(b.x + d * 6.9, 0.55, v, 0.26, 1.1, 0.26, yellow, null, cylinder);
    }
  }
  const { x, z } = b.at(b.x, mid);
  addLight(x, z, 26, false, 1);
}
