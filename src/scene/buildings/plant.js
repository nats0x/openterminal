// Plants that are more machine than building: substation, inspection and the depot where the AGV
// charge. As those of offices.js, each function draws one in a plot of w by d metres, with its front
// to +v.
import { noise } from "../../model/noise.js";
import { bollard, camera, clear, graphite, ivory, person, planter, truss } from "../gates/parts.js";
import { beam, box, cylinder, sign, strip } from "../kit.js";
import { hazard, pipe } from "../makers/parts.js";
import { lamps } from "../stage.js";
import {
  asphalt,
  charging,
  concrete,
  dock,
  entry,
  floors,
  light,
  loadBox,
  number,
  rooftop,
  solar,
  totem,
  world,
} from "./site.js";

const yellow = 0xf2b51d,
  wire = 0x4a565e,
  brown = 0x7a4a34, // glaze of the insulators
  green = 0x5b8f6a;
const line = (u, v, w, d, c = 0xe7eeed) => {
  const m = strip(u, v, w, d, c);
  m.position.y = 0.235;
  return m;
};
const ground = (u, v, w, d, c = asphalt) => box(u, 0.205, v, w, 0.03, d, c);
// Insulator of plates, `long` metres up from y, or down from it when negative
function insulator(u, y, v, long, r = 0.17) {
  const n = Math.max(3, Math.round(Math.abs(long) / 0.2));
  box(u, y + long / 2, v, r, Math.abs(long), r, brown, null, cylinder);
  for (let k = 0; k < n; k++)
    box(u, y + ((k + 0.5) * long) / n, v, r * 2.3, 0.07, r * 2.3, brown, null, cylinder);
}
// Cable that hangs between a and b
function cable(a, b, sag = 0.5, r = 0.035) {
  const at = (k) => a.map((p, i) => p + (b[i] - p) * k - (i === 1 ? 4 * sag * k * (1 - k) : 0));
  for (let k = 0; k < 4; k++) pipe(wire, at(k / 4), at((k + 1) / 4), r);
}
// Fence of mesh along the edge of a plot of w by d, open `gap` metres in the middle of the front
function mesh(w, d, gap) {
  const run = (a, b) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 1) return;
    const n = Math.max(1, Math.round(long / 3));
    for (let k = 0; k <= n; k++)
      box(
        a[0] + ((b[0] - a[0]) * k) / n,
        1.3,
        a[1] + ((b[1] - a[1]) * k) / n,
        0.09,
        2.3,
        0.09,
        graphite,
      );
    for (let y = 0.5; y < 2.5; y += 0.38) beam([a[0], y, a[1]], [b[0], y, b[1]], 0.04, 0x93a1a7);
  };
  const [x, z] = [w / 2 - 0.5, d / 2 - 0.5];
  run([-x, -z], [x, -z]);
  run([-x, -z], [-x, z]);
  run([x, -z], [x, z]);
  run([-x, z], [-gap / 2, z]);
  run([gap / 2, z], [x, z]);
}

// Power transformer on its plinth, with its radiators, its tank of oil and its bushings, which look up.
// It is 6 m wide and 4 deep.
function transformer(u, v) {
  box(u, 0.4, v, 7.4, 0.5, 5.6, concrete);
  box(u, 0.68, v, 6.8, 0.06, 5, 0x6e7a7e); // gravel of the pit
  box(u, 2.1, v, 4.2, 2.7, 2.1, green);
  box(u, 3.5, v, 4.4, 0.16, 2.3, 0x4c7a5a);
  for (const k of [-1.4, -0.5, 0.5, 1.4])
    for (const e of [-1, 1]) box(u + k, 2.1, v + e * 1.08, 0.1, 2.6, 0.1, 0x4c7a5a);
  for (const e of [-1, 1]) {
    for (let k = 0; k < 9; k++)
      box(u + e * 2.75, 2.05, v + (k - 4) * 0.24, 0.9, 2.2, 0.09, 0x6fa07c);
    for (const y of [1.05, 3.05]) pipe(0x4c7a5a, [u + e * 2.1, y, v], [u + e * 2.75, y, v], 0.09);
    for (const f of [-0.6, 0.6]) {
      const fan = box(u + e * 3.28, 1.5, v + f, 0.9, 0.08, 0.9, graphite, null, cylinder);
      fan.rotation.z = Math.PI / 2;
    }
  }
  pipe(0x6fa07c, [u - 1.5, 4.25, v - 0.7], [u + 1.1, 4.25, v - 0.7], 0.4);
  for (const e of [-1.1, 0.7]) box(u + e, 3.75, v - 0.7, 0.12, 0.6, 0.5, 0x4c7a5a);
  for (const e of [-1.2, 0, 1.2]) {
    insulator(u + e, 3.58, v + 0.5, 1.5);
    box(u + e, 5.2, v + 0.5, 0.12, 0.34, 0.12, 0xc9d1d1, null, cylinder);
  }
  for (const e of [-0.7, 0, 0.7]) insulator(u + e, 3.58, v - 0.1, 0.6, 0.12);
  box(u + 1.4, 1.8, v + 1.24, 0.9, 1.3, 0.36, 0xd9dfdf);
  hazard(u - 1.2, 2.2, v + 1.16, 0.7, 0.7, 0, 0.03);
}
// Substation: transformers between walls that stop a fire, a gantry with the lines that feed them, the
// switches of the yard and the building of the cells
export function substation({ w, d, h, key, name }) {
  const house = Math.min(20, Math.max(8, w * 0.24)),
    tall = Math.min(h, 6.2),
    deep = Math.min(d - 5, 15),
    at = -w / 2 + house / 2 + 2,
    x0 = at + house / 2 + 2,
    x1 = w / 2 - 1.6,
    n = Math.max(1, Math.floor((x1 - x0) / 9.4)),
    step = (x1 - x0) / n,
    z = Math.min(d / 2 - 5.6, 3.6), // middle of the transformers
    gantry = Math.min(h, 10.5);
  mesh(w, d, 7);
  box((x0 + x1) / 2, 0.2, -1, x1 - x0, 0.06, d - 5, 0x9aa19c); // gravel
  ground(0, d / 2 - 1.6, w - 1.4, 2.4);
  // Cells
  const v = -d / 2 + deep / 2 + 2;
  box(at, tall / 2 + 0.2, v, house, tall - 0.2, deep, 0xd5d9d4);
  box(at, 0.7, v, house + 0.2, 1, deep + 0.2, concrete);
  box(at, tall + 0.1, v, house + 0.9, 0.34, deep + 0.9, green);
  const doors = Math.max(1, Math.floor(house / 4));
  for (let k = 0; k < doors; k++) {
    const x = at + (k - (doors - 1) / 2) * 3.8;
    box(x, 1.65, v + deep / 2 + 0.05, 2, 2.6, 0.12, 0x4c6b7c);
    box(x, 1.65, v + deep / 2 + 0.12, 0.06, 2.6, 0.03, graphite);
    hazard(x - 0.5, 2, v + deep / 2 + 0.13, 0.5, 0.5, 0, 0.03);
    for (let i = 0; i < 4; i++)
      box(x, tall - 1.3 + i * 0.2, v + deep / 2 + 0.06, 2, 0.1, 0.1, 0x8b989e);
    box(x, 3.15, v + deep / 2 + 0.2, 0.6, 0.1, 0.24, lamps);
  }
  rooftop(at, tall + 0.26, v, house, deep, key, { edge: green, panels: false });
  light(at, v + deep / 2 + 3, 12, false, 0.7);
  // Bays
  for (let k = 0; k <= n; k++) {
    const x = x0 + k * step;
    box(x, 2.7, z, 0.36, 5, 6.6, 0xc7cbc4);
    box(x, 5.24, z, 0.5, 0.12, 6.8, concrete);
  }
  for (let k = 0; k < n; k++) {
    const x = x0 + (k + 0.5) * step;
    transformer(x, z);
    number(k + 1, x - step / 2 + 0.7, 4.4, z + 3.32, 0.6);
    light(x, z + 2, 11, false, 0.75);
    const back = z - 7;
    if (back - 2 < -d / 2) continue;
    // Switches behind each one: three posts with their arms
    for (const e of [-1.9, 0, 1.9]) {
      for (const f of [0, 2.2]) {
        box(x + e, 1.3, back + f, 0.2, 2.2, 0.2, 0xaab4b8);
        insulator(x + e, 2.4, back + f, 1.1);
      }
      pipe(0xc9d1d1, [x + e, 3.55, back], [x + e, 3.55, back + 2.2], 0.05);
      if (gantry > 6.5) {
        cable([x + e, gantry - 1.5, back - 2.4], [x + e, 3.6, back], 0.1);
        insulator(x + e, gantry - 0.5, back - 2.4, -1);
      }
      cable([x + e, 3.6, back + 2.2], [x + e * 0.63, 5.35, z + 0.5], 0.25);
    }
    box(x + 3, 1, back + 1, 0.9, 1.7, 0.6, 0xd9dfdf);
  }
  // Gantry of lattice over the switches, with its three bars
  const g = z - 9.4;
  if (g - 0.6 > -d / 2 && gantry > 6.5) {
    truss(x0, x1, gantry, g, 0.8, 0.8, 0xb4bec1, 0.1);
    for (let k = 0; k <= n; k++) {
      const x = x0 + k * step;
      for (const e of [-0.4, 0.4])
        for (const f of [-0.4, 0.4])
          beam([x + e * 1.6, 0.2, g + f * 1.6], [x + e, gantry, g + f], 0.12, 0xb4bec1);
      for (let y = 1.6; y < gantry - 1; y += 1.7) {
        const o = 0.64 - (0.24 * y) / gantry;
        for (const f of [-1, 1])
          beam([x - o, y, g + f * o], [x + o, y + 1.4, g + f * o], 0.06, 0xb4bec1);
      }
      pipe(0xc9d1d1, [x, gantry, g], [x, gantry + 2.2, g], 0.05);
    }
  }
  if (name && d > 16) totem(sign, name, Math.min(w / 2 - 4, 8), d / 2 - 1.6);
}

// Inspection: lanes under a wide roof with their booths, a tunnel that scans the whole truck behind
// thick walls, docks to empty a container and the offices of those who inspect
export function customs({ w, d, h, key, name }) {
  const office = Math.min(20, w * 0.26),
    at = -w / 2 + office / 2 + 1.6,
    tunnel = w > 44 ? 13 : 0,
    x0 = at + office / 2 + 1.5,
    x1 = w / 2 - tunnel - 2,
    n = Math.max(2, Math.floor((x1 - x0) / 6.6)),
    step = (x1 - x0) / n,
    roof = Math.min(h - 0.8, 7.6),
    long = Math.min(d * 0.52, 26), // of the roof along the lanes
    m = Math.max(1, Math.min(3, Math.floor((h - 0.6) / 3.6))),
    deep = Math.min(d - 9, 24);
  ground(0, 0, w - 0.8, d - 0.8);
  // Offices
  const v = -d / 2 + deep / 2 + 3;
  floors(at, v, office, deep, 0.1, m, 3.6, `${key} of`, { slab: 0xe3e6e2, fin: 0.35, c: 0x51646f });
  rooftop(at, m * 3.6 + 0.4, v, office + 0.6, deep + 0.6, key);
  entry(at, v + deep / 2, 4.4, 3);
  if (d / 2 - v - deep / 2 > 8) planter(at, d / 2 - 2.2, office - 1, 2.6, 0.5);
  if (name) totem(sign, name, at, d / 2 - (d / 2 - v - deep / 2 > 8 ? 4.6 : 1.4));
  // Roof on columns, with a deep edge and light under it
  const mid = (x0 + x1) / 2;
  box(mid, roof + 0.4, 0, x1 - x0 + 2, 0.7, long, 0xf0f2ee);
  box(mid, roof + 0.02, 0, x1 - x0 + 1.4, 0.08, long - 0.6, 0xb88a5c);
  for (const e of [-1, 1]) {
    box(mid, roof + 0.4, (e * long) / 2, x1 - x0 + 2.2, 0.95, 0.2, 0x7d2f33);
    box(mid, roof - 0.13, (e * long) / 2, x1 - x0 + 2, 0.1, 0.12, lamps);
    box(mid + e * ((x1 - x0) / 2 + 1), roof + 0.4, 0, 0.2, 0.95, long, 0x7d2f33);
  }
  solar(mid, roof + 0.76, 0, x1 - x0 - 1, long - 3);
  for (let k = 0; k <= n; k++) {
    const x = x0 + k * step;
    for (const e of [-1, 1]) {
      const f = e * (long / 2 - 3);
      pipe(ivory, [x, 0.2, f], [x, roof, f], 0.22);
      for (const g of [-1.6, 1.6]) beam([x, roof - 1.8, f], [x, roof, f + g], 0.14, ivory);
      box(x, 0.8, f, 0.62, 1.2, 0.62, yellow, null, cylinder);
    }
    if (k === n) continue;
    // Lane: its booth is on the island at its left, seen from the cab
    const lane = x + step / 2,
      busy = noise("inspección", key, k);
    for (const f of [-long / 3.4, 0, long / 3.4]) box(lane, roof - 0.06, f, 0.24, 0.06, 3.2, lamps);
    number(k + 1, lane, roof + 0.4, long / 2 + 0.12, 0.8);
    for (const e of [-1, 1]) line(lane + e * (step / 2 - 0.7), 0, 0.14, d - 3);
    light(lane, 0, 14, false, 0.75);
    if (k) {
      box(x, 0.3, 0, 1.2, 0.2, long * 0.5, 0xbcc4be);
      if (k % 2) {
        box(x, 0.9, 1.5, 1.1, 1, 2.4, ivory);
        box(x, 1.95, 1.5, 1.04, 1.1, 2.34, clear);
        box(x, 2.6, 1.5, 1.7, 0.16, 3, 0x7d2f33);
        person(x, 0.4, 1.5, -Math.PI / 2, 0x2f4a6a);
      } else {
        box(x, 1, 1.5, 0.5, 1.4, 0.8, graphite);
        box(x - 0.26, 1.5, 1.5, 0.03, 0.3, 0.44, 0x9fe3ff);
      }
      for (const f of [-1, 1]) bollard(x, f * (long * 0.25 - 0.4));
    }
    if (d >= 28 && busy < 0.55) {
      const z = (busy - 0.27) * (d - 24);
      dock(lane, z);
      if (busy > 0.12) loadBox(lane, 2.76, z, `${key} ${k}`, Math.PI / 2);
      else person(lane + 2, 0.2, z + 4, -1.5, yellow);
    }
  }
  // Scanner: the truck goes through between two walls
  if (tunnel) {
    const x = w / 2 - tunnel / 2 - 1,
      top = Math.min(h, 7.2),
      l = Math.min(d * 0.5, 20);
    for (const e of [-1, 1]) {
      box(x + e * 4.6, top / 2 + 0.1, 0, 1.5, top - 0.2, l, 0xc7cbc4);
      for (let k = 1; k < 5; k++)
        box(x + e * 5.37, top / 2, (k / 5 - 0.5) * l, 0.04, top - 0.6, 0.1, 0xa3a9a3);
      box(x + e * 3.83, 1.3, 0, 0.06, 0.5, l - 0.6, yellow);
      for (const f of [-1, 1])
        hazard(x + e * 4.6, 1.6, f * (l / 2 + 0.05), 1.4, 2.6, f > 0 ? 0 : Math.PI, 0.04);
    }
    // Head of the scanner, astride the lane
    box(x, top + 0.1, 0, 11.2, 0.6, 6.4, 0x2f4a6a);
    box(x, top - 0.7, 0, 7.6, 1, 3, ivory);
    for (const e of [-1, 1]) box(x + e * 3.5, top / 2 - 0.4, 0, 0.7, top - 1.4, 2.6, ivory);
    for (const e of [-1, 1]) box(x + e * 3.13, top / 2 - 0.4, 0, 0.04, top - 2.2, 0.3, 0x9fe3ff);
    line(x, 0, 6, 0.12, 0xff5a3c);
    for (const f of [-1, 1]) {
      box(x, top + 0.9, f * 2.6, 3, 0.9, 0.3, graphite);
      box(x - 0.9, top + 0.9, f * 2.77, 0.6, 0.6, 0.04, f > 0 ? 0xff4031 : 0x42ff9b);
      camera(x + 1, top + 1, f * 3, [0, f]);
      for (const e of [-1, 1]) {
        box(x + e * 3.5, 1.6, f * (l / 2 + 1.2), 0.14, 3, 0.14, graphite);
        box(x + e * 3.5, 3, f * (l / 2 + 1.2), 0.3, 0.5, 0.3, 0xf07a1c, null, cylinder);
      }
    }
    box(x + 2.6, top + 0.75, 0, 3, 0.8, 2.4, 0xc7cfd1);
    for (const e of [-1, 1]) line(x + e * 1.9, 0, 0.14, d - 3);
    light(x, 0, 12, false, 0.8);
    if (d >= 28 && noise("escáner", key) < 0.7) {
      dock(x, d / 2 - 11);
      loadBox(x, 2.76, d / 2 - 11, `${key} e`, Math.PI / 2);
    }
  }
}

// Depot of the AGV: rows of chargers under a roof of solar panels, a hall of glass where a robot
// changes the batteries and the cabinets that store the energy
export function battery({ w, d, h, key, name }) {
  const hall = w > 40 ? Math.min(20, w * 0.28) : 0,
    x0 = -w / 2 + 1.6,
    x1 = w / 2 - hall - 2.4,
    n = Math.max(2, Math.floor((x1 - x0) / 5.4)),
    step = (x1 - x0) / n,
    long = 17.5, // of a place
    roof = Math.min(6.6, h - 0.8),
    v = d / 2 - long / 2 - Math.min(3, (d - long) * 0.3),
    back = v - long / 2 - 1.6; // where the chargers stand
  ground(0, 0, w - 0.8, d - 0.8, 0x7f8b90);
  for (let k = 0; k <= n; k++) {
    const x = x0 + k * step;
    line(x, v, 0.16, long, 0x35b46a);
    if (k === n) continue;
    const mid = x + step / 2,
      s = noise("plaza", key, k);
    line(mid, v - long / 2 + 0.3, step - 0.7, 0.4, yellow);
    // Plate on the ground and the charger behind it, with its cable
    box(mid, 0.26, v - 5, 1.5, 0.08, 2.2, 0x35b46a);
    box(mid, 1.45, back, 1.5, 2.5, 1, ivory);
    box(mid, 0.4, back, 1.7, 0.4, 1.2, concrete);
    box(mid, 2.6, back + 0.51, 1.2, 0.16, 0.04, s < 0.7 ? 0x42ff9b : 0x9aa7ad);
    box(mid - 0.3, 1.9, back + 0.52, 0.5, 0.4, 0.04, 0x9fe3ff);
    box(mid + 0.4, 1.5, back + 0.52, 0.24, 0.5, 0.08, graphite);
    number(k + 1, mid, roof + 0.36, v + long / 2 + 0.1, 0.66);
    if (s < 0.7) {
      charging.push({ ...world(mid, v), angle: world(mid, v).angle + Math.PI / 2 });
      cable([mid + 0.4, 1.5, back + 0.6], [mid + 0.4, 1.5, back + 2.1], 0.5, 0.05);
    }
  }
  // Roof that leans to the front, on posts between every two places
  const lines = Math.max(1, Math.round((x1 - x0) / (2 * step)));
  for (let k = 0; k <= lines; k++) {
    const x = x0 + ((x1 - x0) * k) / lines;
    for (const f of [-1, 1]) {
      const z = v + f * (long / 2 - 2.6);
      pipe(ivory, [x, 0.2, z], [x, roof - 0.1, z], 0.17);
      beam([x, roof - 1.7, z], [x, roof - 0.1, z + f * 1.7], 0.13, ivory);
      box(x, 0.8, z, 0.5, 1.1, 0.5, yellow, null, cylinder);
    }
    box(x, roof, v, 0.26, 0.4, long, ivory);
  }
  box((x0 + x1) / 2, roof + 0.3, v, x1 - x0 + 1, 0.16, long, 0xdfe5e6);
  for (const e of [-1, 1])
    box((x0 + x1) / 2, roof + 0.3, v + (e * long) / 2, x1 - x0 + 1.2, 0.74, 0.16, 0x35b46a);
  box((x0 + x1) / 2, roof - 0.12, v + long / 2, x1 - x0 + 1, 0.1, 0.12, lamps);
  solar((x0 + x1) / 2, roof + 0.36, v, x1 - x0 - 0.6, long - 2);
  for (let k = 0; k < lines; k++) {
    const x = x0 + ((x1 - x0) * (k + 0.5)) / lines;
    for (const f of [-5, 1, 6]) box(x, roof - 0.3, v + f, 0.2, 0.06, 3, lamps);
    light(x, v, 13, false, 0.7);
  }
  // Cabinets of batteries behind, with their fans, and their transformer
  const free = back - 0.9 + d / 2;
  if (free > 5) {
    const m = Math.floor((x1 - x0 - 6) / 7.4),
      z = -d / 2 + Math.min(4, free / 2);
    for (let k = 0; k < m; k++) {
      const x = x0 + 3.8 + k * 7.4;
      box(x, 0.35, z, 6.5, 0.3, 2.9, concrete);
      box(x, 1.85, z, 6.06, 2.6, 2.44, 0xf2f4f3);
      box(x, 2.9, z + 1.23, 6.06, 0.24, 0.03, 0x35b46a);
      for (let i = 0; i < 6; i++) {
        box(x + (i - 2.5) * 0.98, 1.6, z + 1.24, 0.9, 2, 0.03, i % 3 === 2 ? 0x9aa7ad : 0xdfe5e6);
        if (i % 2) box(x + (i - 2.5) * 0.98, 3.22, z, 0.8, 0.14, 0.8, graphite, null, cylinder);
      }
    }
    if (free > 7.5) transformer(x1 - 2.6, z + 0.6);
  }
  if (!hall) return;
  // Hall where the batteries are changed
  const at = w / 2 - hall / 2 - 1.2,
    tall = Math.min(h, 9.5),
    deep = Math.min(d - 5, 30),
    z = d / 2 - deep / 2 - 3,
    face = z + deep / 2;
  box(at, tall / 2 + 0.1, z - deep / 2 + 0.2, hall - 1, tall - 0.2, 0.3, 0xdfe5e6);
  for (const e of [-1, 1]) {
    const x = at + e * (hall / 2 - 0.6);
    box(x, tall / 2 + 0.1, z - deep * 0.2, 0.3, tall - 0.2, deep * 0.6, 0xdfe5e6);
    box(x, tall / 2, z + deep * 0.3, 0.08, tall - 0.4, deep * 0.4, clear);
    for (const f of [0.1, 0.3, 0.5]) box(x, tall / 2, z + deep * f, 0.24, tall, 0.24, ivory);
  }
  box(at, 0.24, z, hall - 1.2, 0.06, deep, 0xc9cfcd);
  box(at, tall + 0.1, z, hall + 0.6, 0.4, deep + 1.6, 0xf2f4f3);
  box(at, tall + 0.1, z + deep / 2 + 0.8, hall + 0.7, 0.6, 0.14, 0x35b46a);
  box(at, tall - 0.25, z + deep / 2 + 0.8, hall + 0.5, 0.1, 0.1, lamps);
  solar(at, tall + 0.32, z, hall - 1.6, deep - 2);
  // Glass over an open door as wide as an AGV
  const door = 5.4,
    high = Math.min(4.4, tall - 1);
  box(at, (tall + high) / 2, face, hall - 1.2, tall - high - 0.2, 0.08, clear);
  for (const e of [-1, 1]) {
    const wide = (hall - 1.2 - door) / 2;
    box(at + e * (door / 2 + wide / 2), high / 2 + 0.1, face, wide, high, 0.08, clear);
    box(at + e * (door / 2), high / 2, face, 0.3, high, 0.3, yellow);
    box(at + e * (hall / 2 - 0.6), tall / 2, face, 0.3, tall, 0.3, ivory);
    bollard(at + e * (door / 2 + 0.5), face + 1.2);
  }
  box(at, high + 0.1, face, hall - 1.2, 0.3, 0.24, ivory);
  for (let x = -hall / 2 + 3; x < hall / 2 - 1; x += 2.6)
    box(at + x, (tall + high) / 2, face, 0.1, tall - high, 0.14, ivory);
  // Racks of batteries on both sides, green while they charge, and the robot between them
  for (const e of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const f = z - deep * 0.3 + k * 3.1,
        x = at + e * (hall / 2 - 2.3);
      for (let y = 0; y < Math.floor((tall - 1.4) / 1.55); y++) {
        box(x, 0.5 + y * 1.55, f, 2.4, 0.12, 2.9, 0x2c5f94);
        const s = noise("batería", key, e, k, y);
        if (s < 0.12) continue;
        box(x, 1.18 + y * 1.55, f, 2.1, 1.1, 2.5, 0x3a4650);
        box(x - e * 1.07, 1.4 + y * 1.55, f, 0.03, 0.16, 1.6, s < 0.7 ? 0x42ff9b : yellow);
      }
      for (const g of [-1.5, 1.5])
        box(x - e * 1.15, tall / 2 - 0.4, f + g, 0.12, tall - 1, 0.12, 0x2c5f94);
    }
  box(at, 0.32, z - deep * 0.12, 0.3, 0.1, deep * 0.62, graphite);
  box(at, 0.6, z - deep * 0.18, 2.2, 0.5, 2.4, yellow);
  box(at, tall / 2, z - deep * 0.18 - 0.9, 0.5, tall - 1.2, 0.5, yellow);
  box(at + 0.3, tall * 0.42, z - deep * 0.18 + 0.1, 2.2, 0.4, 2, graphite);
  box(at + 0.3, tall * 0.42 + 0.75, z - deep * 0.18 + 0.1, 2, 1.1, 2.2, 0x3a4650);
  for (const f of [-0.3, 0, 0.3]) box(at, tall - 0.2, z + deep * f, hall * 0.6, 0.08, 0.3, lamps);
  charging.push({ ...world(at, face - 6.6), angle: world(at, 0).angle + Math.PI / 2 });
  light(at, z + 4, 15, false, 0.9);
  if (name) totem(sign, name, at - hall * 0.28, d / 2 - 1);
}
