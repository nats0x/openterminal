// Buildings with a great hall: workshop, consolidation shed and automatic store. As those of
// offices.js, each function draws one in a plot of w by d metres, with its front to +v.
import * as T from "three";
import { noise } from "../../model/noise.js";
import { bollard, clear, graphite, person } from "../gates/parts.js";
import { beam, box, cylinder, sign, strip } from "../kit.js";
import { ladder } from "../makers/parts.js";
import { lamps } from "../stage.js";
import {
  asphalt,
  concrete,
  dock,
  floors,
  forecourt,
  glazing,
  light,
  loadBox,
  metal,
  number,
  pane,
  rooftop,
  solar,
  totem,
  within,
} from "./site.js";

const crane = 0xf2b51d,
  tyre = 0x14191d;
// Paint and pieces of the ground lie over the paving of the plot, which is 0.2 m thick.
const line = (u, v, w, d, c) => {
  strip(u, v, w, d, c).position.y = 0.235;
};
const ground = (u, v, w, d, c = asphalt) => box(u, 0.205, v, w, 0.03, d, c);
// Wall of upright sheets with their joints, from a to b, [u, v] with the outside in front
function sheets(a, b, y0, y1, c, joint = 0x6f818c, every = 2.4) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.max(1, Math.round(long / every)),
    [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    angle = Math.atan2(-dv, du),
    [u, v] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  box(u, (y0 + y1) / 2, v, long, y1 - y0, 0.24, c).rotation.y = angle;
  for (let k = 1; k < n; k++)
    box(
      a[0] + (du * long * k) / n - dv * 0.13,
      (y0 + y1) / 2,
      a[1] + (dv * long * k) / n + du * 0.13,
      0.07,
      y1 - y0,
      0.05,
      joint,
    ).rotation.y = angle;
}
// Forklift with a crate on its forks, which looks to +v
export function forklift(u, v, angle, loaded = true) {
  within(u, v, angle, () => {
    box(0, 0.85, -0.5, 1.15, 0.7, 1.9, 0xe08a1e);
    box(0, 1, -1.35, 1.15, 0.9, 0.5, graphite);
    for (const e of [-0.5, 0.5])
      for (const f of [-1.15, 0.35]) beam([e, 1.2, f], [e, 2.35, f * 0.8 - 0.1], 0.08, graphite);
    box(0, 2.38, -0.45, 1.15, 0.08, 1.4, graphite);
    box(0, 1.35, -0.6, 0.55, 0.6, 0.5, tyre);
    for (const e of [-0.35, 0.35]) {
      box(e, 1.45, 0.62, 0.1, 2.5, 0.14, graphite);
      box(e, 0.38, 1.25, 0.12, 0.05, 1.1, 0x9aa7ad);
    }
    for (const e of [-0.52, 0.52]) for (const f of [-1.1, 0.3]) wheelAt(e, 0.5, f, 0.3, 0.22);
    if (loaded) {
      box(0, 0.47, 1.3, 1.2, 0.12, 1, 0xa8824f);
      box(0, 1.05, 1.3, 1.1, 1, 0.95, 0xc9a46a);
    }
  });
}
// Upright wheel that rolls along v
const wheelAt = (u, y, v, r, wide) => {
  box(u, y, v, 2 * r, wide, 2 * r, tyre, null, cylinder).rotation.z = Math.PI / 2;
  box(u, y, v, r, wide + 0.04, r, 0xd9dfdf, null, cylinder).rotation.z = Math.PI / 2;
};
// Pallets with their boxes, stacked beside each other
function pallets(u, v, n, key) {
  for (let i = 0; i < n; i++) {
    const s = noise("palé", key, i),
      at = u + (i - (n - 1) / 2) * 1.5;
    box(at, 0.3, v, 1.2, 0.14, 1, 0xa8824f);
    box(
      at,
      0.37 + (0.7 + s) / 2,
      v,
      1.1,
      0.7 + s,
      0.94,
      [0xc9a46a, 0x7f97a5, 0xb98a52, 0xd9dcd6][Math.floor(4 * s)],
    );
  }
}

// Workshop of machines: a hall with a roof of north lights, tall doors, some of them open, and a
// bridge crane over what is being repaired
export function workshop({ w, d, h, key, name }) {
  const annexe = w > 44 ? 11 : 0, // offices at one end
    W = w - 5 - annexe,
    D = Math.min(28, d - Math.max(4, Math.min(16, d * 0.34))),
    v = -d / 2 + D / 2 + 1.5,
    u = annexe / 2,
    front = v + D / 2,
    n = Math.max(2, Math.round(W / 9.5)),
    bay = W / n,
    saw = Math.min(2.2, h * 0.16), // height of the lights of the roof
    eave = h - saw,
    door = Math.min(11, eave - 1.6),
    [x0, x1] = [u - W / 2, u + W / 2];
  ground(0, (front + d / 2) / 2, w - 1, d / 2 - front, 0x8d989a);
  ground(u, v, W, D, 0xaeb6b4);
  // Walls, with a plinth of concrete
  sheets([x1, v - D / 2], [x0, v - D / 2], 0.2, eave, metal);
  sheets([x0, v - D / 2], [x0, front], 0.2, eave, metal);
  sheets([x1, front], [x1, v - D / 2], 0.2, eave, metal);
  for (const e of [-1, 1]) box(u + e * (W / 2 + 0.02), 0.8, v, 0.34, 1.2, D + 0.3, concrete);
  box(u, 0.8, v - D / 2, W + 0.3, 1.2, 0.34, concrete);
  // Front: posts, lintel with a line of glass, and the doors
  box(u, (door + eave) / 2 + 0.1, front, W, eave - door, 0.3, 0xdfe4e3);
  box(u, eave - 0.2, front + 0.1, W + 0.6, 0.5, 0.4, crane);
  box(u, eave - 0.5, front + 0.24, W, 0.09, 0.08, lamps);
  if (eave - door > 1.4)
    for (let i = 0; i < n; i++)
      pane(
        [x0 + bay * i + 0.6, front + 0.17],
        [x0 + bay * (i + 1) - 0.6, front + 0.17],
        door + 0.35,
        eave - 0.6,
        6,
      );
  for (let i = 0; i <= n; i++) {
    const x = x0 + bay * i;
    box(x, eave / 2, front, 1, eave, 0.56, 0xdfe4e3);
    box(x, 1, front + 0.3, 1.02, 1.6, 0.04, crane);
    for (const y of [0.55, 1.05, 1.55]) box(x, y, front + 0.33, 1.02, 0.22, 0.02, graphite);
    if (i < n) for (const e of [1, bay - 1]) bollard(x + e, front + 1.4);
  }
  const open = Array.from(
    { length: n },
    (_, i) => (i + Math.floor(3 * noise("puerta", key))) % 3 !== 1,
  );
  for (let i = 0; i < n; i++) {
    const x = x0 + bay * (i + 0.5),
      wide = bay - 1,
      // How far down the door is
      low = open[i] ? door - 0.7 : noise("persiana", key, i) < 0.3 ? door * 0.55 : 0.2,
      m = Math.max(1, Math.round((door - low) / 0.85));
    for (let k = 0; k < m; k++) {
      const step = (door - low) / m;
      box(
        x,
        low + (k + 0.5) * step,
        front - 0.05,
        wide,
        step - 0.06,
        0.12,
        k === 2 && !open[i] ? 0x9fd0e0 : 0x3f6f8c,
      );
    }
    number(i + 1, x, door + (eave - door > 1.4 ? 0.02 : 0.4), front + 0.2, 0.7);
    if (open[i]) {
      line(x - wide / 2 + 0.6, front + 2, 0.14, 8, crane);
      line(x + wide / 2 - 0.6, front + 2, 0.14, 8, crane);
      repair(x, v, bay, D, eave, (i + Math.floor(5 * noise("obra", key))) % 4);
      light(x, v + D * 0.2, 13, true, 0.75);
    } else box(x, eave / 2, v + D / 2 - 1.2, bay - 0.3, eave - 0.6, 0.1, 0x33434d); // dark behind
  }
  // Inside: frames, the rails of the crane and the crane itself
  for (let i = 0; i <= n; i++) {
    const x = x0 + bay * i;
    box(x, eave - 0.45, v, 0.3, 0.7, D - 0.4, 0xc7cfd1);
    if (i && i < n) box(x, eave / 2, v - D / 2 + 0.6, 0.36, eave, 0.5, 0xc7cfd1);
  }
  const high = Math.min(eave - 2.4, door + 0.2);
  if (high > 6) {
    for (const e of [-1, 1]) box(u, high, v + e * (D / 2 - 1.3), W - 0.6, 0.6, 0.34, crane);
    for (let i = 0; i < n; i++) {
      if (!open[i]) continue;
      const x = x0 + bay * (i + 0.36);
      for (const e of [-0.8, 0.8]) box(x + e, high + 0.7, v, 0.44, 0.9, D - 2.4, crane);
      box(x, high + 1.3, v + D * 0.14, 2.3, 0.7, 1.7, graphite);
      for (const e of [-0.2, 0.2])
        beam([x + e, high + 1, v + D * 0.14], [x + e, high - 2.2, v + D * 0.14], 0.05, tyre);
      box(x, high - 2.4, v + D * 0.14, 0.6, 0.5, 0.4, 0xd84232);
      break;
    }
  }
  // Roof: a ridge for each north light, glass to the back and metal to the front
  const teeth = Math.max(2, Math.round(W / 6.4)),
    long = W / teeth;
  box(u, eave + 0.06, v, W + 0.6, 0.12, D + 0.6, 0x55646d);
  for (let i = 0; i < teeth; i++) {
    const x = x0 + long * i;
    beamPlate(x + 0.05, eave + saw, x + long, eave + 0.16, v, D + 0.4, i % 2 ? 0xc9d1d2 : 0xd5dbdb);
    box(x + 0.05, eave + saw / 2 + 0.08, v, 0.1, saw, D + 0.2, 0x8fc0d0);
    const m = Math.round(D / 3);
    for (let k = 0; k <= m; k++)
      box(x - 0.02, eave + saw / 2 + 0.08, v + (k / m - 0.5) * D, 0.1, saw, 0.12, graphite);
    box(x, eave + saw + 0.1, v, 0.3, 0.12, D + 0.5, graphite);
    for (const e of [-1, 1])
      gable(x + 0.05, x + long, eave + 0.1, eave + saw, v + e * (D / 2 + 0.05));
  }
  // Offices of the workshop at the end, two storeys if there is room
  if (annexe) {
    const at = -w / 2 + annexe / 2 + 1.6,
      m = h > 7.6 ? 2 : 1;
    floors(at, v + 1, annexe - 1.4, D - 2, 0.1, m, 3.6, `${key} of`, { slab: 0xdfe4e3 });
    rooftop(at, m * 3.6 + 0.4, v + 1, annexe - 0.8, D - 1.4, `${key} t`, { panels: false });
    box(at, 1.4, v + D / 2 + 0.06, 1.8, 2.5, 0.12, graphite);
    box(at, 2.8, v + D / 2 + 0.7, 3, 0.14, 1.6, crane);
    light(at, v + D / 2 + 3, 11, true, 0.6);
  }
  // Outside: what waits to be repaired
  const free = d / 2 - front;
  if (free > 8) {
    const z = front + free - 3;
    spreader(x1 - 9, z);
    for (let k = 0; k < 4; k++) tyres(x0 + 2.4 + k * 2, z, 2 + ((k * 7) % 3));
    if (W > 40) loadBox(u - 2, 1.54, z, `${key} c`);
    forklift(u + W * 0.18, front + free * 0.45, 2.4);
    person(u + W * 0.18 + 2.6, 0.2, front + free * 0.45, -1.2);
  }
  if (name && free > 5)
    totem(sign, name, annexe ? -w / 2 + 5.4 : 0, front + Math.min(4.6, free * 0.6));
  // Bottles of gas in their cage
  within(x1 + 0.4, v - D * 0.2, Math.PI / 2, () => {
    for (let k = 0; k < 6; k++)
      box(-1.4 + k * 0.56, 1, 0.5, 0.3, 1.6, 0.3, k % 3 ? 0x3a7a4f : 0xb8432f, null, cylinder);
    box(0, 2, 0.5, 3.6, 0.08, 1, graphite);
    box(0, 0.9, 1, 3.6, 0.06, 0.06, graphite);
  });
}
// Plate of a sloping roof from u0, y0 to u1, y1, `d` deep along v
function beamPlate(u0, y0, u1, y1, v, d, c) {
  const long = Math.hypot(u1 - u0, y1 - y0);
  box((u0 + u1) / 2, (y0 + y1) / 2, v, long, 0.14, d, c).rotation.z = Math.atan2(y1 - y0, u1 - u0);
}
// Closed end of a north light
const wedge = new T.ExtrudeGeometry(
  new T.Shape(
    [
      [-0.5, 0.5],
      [-0.5, -0.5],
      [0.5, -0.5],
    ].map((p) => new T.Vector2(...p)),
  ),
  { depth: 1, bevelEnabled: false },
).translate(0, 0, -0.5);
const gable = (u0, u1, y0, y1, v) =>
  box((u0 + u1) / 2, (y0 + y1) / 2, v, u1 - u0, y1 - y0, 0.1, metal, null, wedge);
// What stands inside an open bay: the wheels of a shuttle, an engine, a tractor or a spreader
function repair(u, v, bay, D, eave, i) {
  const z = v + D * 0.16;
  for (const f of [-0.25, 0.1, 0.4]) box(u, eave - 1, v + D * f, bay * 0.6, 0.1, 0.4, lamps);
  // Bench and cabinets along the back wall
  box(u, 1.1, v - D / 2 + 1.1, bay * 0.7, 0.1, 1, 0x7f5a3c);
  for (let k = 0; k < 4; k++)
    box(
      u + (k - 1.5) * bay * 0.18,
      1.25,
      v - D / 2 + 0.7,
      bay * 0.16,
      2,
      0.6,
      k % 2 ? 0xb8432f : 0x2f6f9a,
    );
  if (i === 0) {
    // Leg of a shuttle on its stands, without one of its wheels
    box(u, 1.75, z, 1, 0.9, 9, 0xe8561f);
    for (const f of [-3.4, 0, 3.4]) {
      if (f) wheelAt(u, 0.98, z + f, 0.75, 0.5);
      else box(u, 0.75, z, 0.5, 1.1, 0.5, crane);
      box(u, 1.4, z + f, 0.7, 0.8, 0.7, graphite);
    }
    for (const f of [-2, 2]) box(u, 4.4, z + f, 0.8, 4.6, 0.8, 0xe8561f);
    tyres(u + bay * 0.28, z + 2, 2);
  } else if (i === 1) {
    // Tractor with its cab tilted
    box(u, 0.95, z, 1.1, 0.35, 5.4, graphite);
    for (const f of [-1.9, 1.7]) for (const e of [-1, 1]) wheelAt(u + e, 0.72, z + f, 0.52, 0.42);
    const cab = box(u, 2.6, z + 2.6, 2.3, 2.1, 1.9, 0xf1f3f1);
    cab.rotation.x = 0.5;
    box(u, 1.5, z + 1.3, 1, 0.9, 1.4, 0x7b8a92);
  } else if (i === 2) {
    // Trolley with its drums
    box(u, 1, z, 3.8, 0.4, 5.4, 0xe8561f);
    for (const f of [-1.4, 1.4])
      box(u, 1.75, z + f, 1.1, 2.8, 1.1, 0x9aa7ad, null, cylinder).rotation.z = Math.PI / 2;
    box(u - 1.2, 1.6, z, 0.9, 0.9, 1, 0x2f6f9a);
    for (const f of [-2, 2]) box(u, 0.5, z + f, 3, 0.6, 0.4, crane);
  } else within(u, z, Math.PI / 2, () => spreader(0, 0));
  person(u + bay * 0.22, 0.2, z - 1.5, -1.4, 0x2f6f9a);
  if (i % 2) person(u - bay * 0.26, 0.2, z + 2.2, 1.8, 0xf0a020);
}
// Spreader on two trestles, along u
function spreader(u, v) {
  for (const e of [-1, 1]) {
    box(u + e * 3.4, 0.6, v, 0.3, 0.8, 2.6, graphite);
    box(u, 1.35, v + e * 0.55, 9.6, 0.42, 0.34, crane);
    box(u + e * 5.4, 1.3, v, 0.42, 0.42, 2.44, crane);
    box(u + e * 4.9, 1.32, v, 1.2, 0.26, 0.4, crane);
    for (const f of [-1.05, 1.05]) box(u + e * 5.45, 0.96, v + f, 0.3, 0.3, 0.26, graphite);
  }
  box(u, 1.7, v, 2.6, 0.7, 1.4, graphite);
}
const tyres = (u, v, n) => {
  for (let k = 0; k < n; k++) {
    box(u, 0.46 + k * 0.52, v, 1.6, 0.48, 1.6, tyre, null, cylinder);
    box(u, 0.72 + k * 0.52, v, 0.8, 0.02, 0.8, 0x3a444a, null, cylinder);
  }
};

// Consolidation shed: a long hall with a dock for each truck, all of them with their number, shelter
// and light. The offices go at one end, on a corner that is taller.
export function cfs({ w, d, h, key, name }) {
  const trucks = d >= 34,
    office = w > 40 ? 12 : 0,
    W = w - 4 - office,
    D = trucks ? Math.min(46, d - 21) : d * 0.66,
    v = -d / 2 + D / 2 + 1.2,
    u = -office / 2,
    front = v + D / 2,
    high = Math.min(h, 12.5), // the hall. The offices reach h.
    blue = 0x2074bb,
    deck = Math.min(1.35, h * 0.22),
    lane = Math.min(16, d / 2 - front - 1.6); // painted for each truck
  ground(0, (front + d / 2) / 2, w - 1, d / 2 - front);
  box(u, high / 2, v, W, high, D, 0xdfe5e6);
  sheets(
    [u - W / 2, front + 0.02],
    [u + W / 2, front + 0.02],
    high * 0.62,
    high - 0.2,
    0xe9eeef,
    0xbfc9cc,
  );
  for (const e of [-1, 1])
    sheets(
      e < 0 ? [u - W / 2, v - D / 2] : [u + W / 2, front],
      e < 0 ? [u - W / 2, front] : [u + W / 2, v - D / 2],
      1.4,
      high - 0.2,
      0xdfe5e6,
      0xbfc9cc,
    );
  sheets([u + W / 2, v - D / 2], [u - W / 2, v - D / 2], 1.4, high - 0.2, 0xdfe5e6, 0xbfc9cc);
  // Band of colour under the roof, and the plinth
  box(u, high - 0.7, v, W + 0.5, 0.9, D + 0.5, blue);
  box(u, high - 0.05, v, W + 0.7, 0.3, D + 0.7, 0xf2f4f3);
  box(u, deck / 2 + 0.1, v, W + 0.2, deck, D + 0.2, 0x9aa5a6);
  // Docks
  const n = Math.max(2, Math.floor((W - 2) / 4.7)),
    step = (W - 1) / n,
    tall = Math.min(3.1, high * 0.5);
  for (let i = 0; i < n; i++) {
    const x = u + (i - (n - 1) / 2) * step,
      s = noise("muelle", key, i),
      busy = trucks && s < 0.5,
      open = !busy && s > 0.86;
    // Black shelter with its yellow marks, door and bumpers
    for (const e of [-1, 1]) {
      box(x + e * 1.62, deck + tall / 2, front + 0.4, 0.5, tall + 0.3, 0.7, 0x1d252a);
      box(x + e * 1.62, deck + tall / 2, front + 0.77, 0.14, tall * 0.8, 0.02, crane);
      box(x + e * 1.05, deck - 0.3, front + 0.34, 0.3, 0.7, 0.4, tyre);
    }
    box(x, deck + tall + 0.24, front + 0.4, 3.74, 0.55, 0.7, 0x1d252a);
    if (open) {
      pane([x - 1.35, front + 0.13], [x + 1.35, front + 0.13], deck, deck + tall, 6);
      box(x, deck + tall - 0.3, front + 0.2, 2.8, 0.5, 0.1, 0xb9c4c8);
    } else
      for (let k = 0; k < 4; k++)
        box(
          x,
          deck + ((k + 0.5) * tall) / 4,
          front + 0.16,
          2.75,
          tall / 4 - 0.05,
          0.1,
          k === 2 ? 0x8fb2be : 0xf2f4f3,
        );
    box(x, deck - 0.02, front + 0.5, 2.1, 0.08, 0.9, crane);
    number(i + 1, x, deck + tall + 1.1, front + 0.18, 0.78);
    // Signal: red while it loads
    box(x + 2.15, deck + 1.4, front + 0.3, 0.24, 0.56, 0.2, 0x15191c);
    box(
      x + 2.15,
      deck + 1.4 + (busy ? 0.13 : -0.13),
      front + 0.41,
      0.16,
      0.18,
      0.02,
      busy ? 0xff4031 : 0x42ff9b,
    );
    for (const e of [-1, 1]) line(x + e * 1.75, front + 0.6 + lane / 2, 0.13, lane, 0xf0c245);
    if (busy) {
      const z = front + 7.6;
      dock(x, z);
      loadBox(x, 2.76, z, `${key} ${i}`, Math.PI / 2);
    } else if (trucks && s > 0.62 && s < 0.72)
      loadBox(x, 1.55, front + 7.2, `${key} ${i}`, Math.PI / 2);
  }
  // Long canopy over the docks, held from above
  const y = deck + tall + 1.7;
  if (y + 0.6 < high - 1.2) {
    box(u, y, front + 2, W, 0.16, 4, 0xf2f4f3);
    box(u, y - 0.05, front + 4, W, 0.34, 0.14, blue);
    box(u, y - 0.26, front + 4, W - 0.4, 0.09, 0.1, lamps);
    const m = Math.max(1, Math.round(W / 9.4));
    for (let k = 0; k <= m; k++) {
      const x = u + (k / m - 0.5) * (W - 0.4);
      beam([x, high - 1.2, front + 0.1], [x, y + 0.1, front + 3.8], 0.1, graphite);
      box(x, y - 0.1, front + 2, 0.14, 0.12, 3.8, graphite);
    }
    for (let k = 0; k < m; k++)
      box(u + ((k + 0.5) / m - 0.5) * W, y - 0.12, front + 2.2, 3.4, 0.05, 0.22, lamps);
  }
  for (let x = -W / 2 + 7; x < W / 2; x += 15) light(u + x, front + 7, 15, false, 0.75);
  // Roof: rows of domes and solar panels, with a walkway between them
  for (const e of [-1, 1]) {
    const m = Math.floor((W - 6) / 7);
    for (let k = 0; k < m; k++) {
      const x = u + (k - (m - 1) / 2) * 7;
      box(x, high + 0.25, v + e * D * 0.34, 2.6, 0.4, 1.5, 0xc9d1d2);
      box(x, high + 0.5, v + e * D * 0.34, 2.3, 0.14, 1.2, 0x9fc4d2);
    }
  }
  if (D > 14) solar(u, high + 0.12, v, W - 8, D * 0.5);
  for (const e of [-0.3, 0.1, 0.38]) {
    box(u + W * e, high + 0.6, v - D * 0.44, 1.5, 0.9, 1.5, 0xb9c4c8, null, cylinder);
    box(u + W * e, high + 1.15, v - D * 0.44, 1.9, 0.2, 1.9, 0x8f9da4, null, cylinder);
  }
  ladder(u + W / 2 - 1, 0.2, v - D / 2 - 0.3, high, Math.PI);
  // Corner of offices
  if (office) {
    const at = w / 2 - office / 2 - 1.6,
      m = Math.max(1, Math.floor((Math.min(h, 15) - 0.6) / 3.5)),
      deep = Math.min(D, 26);
    floors(at, front - deep / 2 + 1.2, office - 1.4, deep, 0.1, m, 3.5, `${key} of`, {
      slab: blue,
      fin: 0.3,
    });
    rooftop(at, m * 3.5 + 0.4, front - deep / 2 + 1.2, office - 0.8, deep + 0.6, `${key} t`, {
      panels: false,
    });
    box(at, 2.95, front + 2.4, 5, 0.18, 2.6, graphite);
    pane([at - 1.6, front + 1.26], [at + 1.6, front + 1.26], 0.2, 2.8, 5);
    light(at, front + 4, 11, true, 0.6);
    if (name && m > 1)
      sign(
        name,
        at,
        3.62 * m - 0.3 > 5 ? 3.65 : 3.3,
        front + 1.66,
        office - 2.4,
        0.9,
        blue,
        0xffffff,
        0,
      );
  }
  // Life on the apron
  const x = u - W / 2 + 6;
  if (d / 2 - front > 4) {
    pallets(x, d / 2 - 1.6, 4, key);
    forklift(x + 6, d / 2 - 2.4, -Math.PI / 2);
    person(x + 9.4, 0.2, d / 2 - 2, 2.6);
  }
}

// Automatic store: a tall block of racks, clad in panels whose colour fades upwards, with a slot of
// glass that shows a crane at work, and a lower hall where the loads come and go
export function store({ w, d, h, key, name }) {
  const D = Math.min(46, d - Math.max(2.5, Math.min(22, d * 0.4))),
    v = -d / 2 + D / 2 + 1.2,
    front = v + D / 2,
    pick = w > 34 ? Math.min(34, w * 0.36) : 0,
    W = w - 3 - pick,
    u = -pick / 2,
    n = Math.max(3, Math.round(W / 3)),
    m = Math.max(2, Math.round((h - 1) / 2.8)),
    [pw, ph] = [W / n, (h - 0.6) / m],
    tones = [0x1d3d52, 0x2a536b, 0x3f7089, 0x6a96aa, 0x9dbcc8, 0xcfdfe4],
    slot = W > 14 ? Math.round(n * 0.62) : -1, // first panel of the glass, two wide
    [a, b] = [u - W / 2 + slot * pw, u - W / 2 + (slot + 2) * pw],
    free = d / 2 - front;
  if (pick) ground(w / 2 - pick / 2 - 0.5, front + free / 2, pick, free);
  forecourt(u, front + free / 2 + 0.4, W - 1, free - 1, key);
  const colour = (i, k, f) =>
    tones[
      Math.max(
        0,
        Math.min(5, Math.floor(((k + 0.5) / m) * 6 + 2.2 * (noise("panel", key, f, i, k) - 0.5))),
      )
    ];
  // Body, open behind the slot
  if (slot < 0) box(u, h / 2, v, W, h - 0.4, D, 0x24323b);
  else {
    for (const [p, q] of [
      [u - W / 2, a],
      [b, u + W / 2],
    ])
      box((p + q) / 2, h / 2, v, q - p, h - 0.4, D, 0x24323b);
    box((a + b) / 2, h / 2, v - 5, b - a, h - 0.4, D - 10, 0x24323b);
    inside((a + b) / 2, front, b - a, h, key);
  }
  for (let k = 0; k < m; k++) {
    const y = 0.4 + (k + 0.5) * ph;
    for (let i = 0; i < n; i++) {
      const x = u - W / 2 + (i + 0.5) * pw;
      if (i !== slot && i !== slot + 1)
        box(x, y, front + 0.08, pw - 0.07, ph - 0.07, 0.2, colour(i, k, 0));
      box(x, y, v - D / 2 - 0.08, pw - 0.07, ph - 0.07, 0.2, colour(i, k, 1));
    }
    const s = Math.max(2, Math.round(D / 3));
    for (let i = 0; i < s; i++)
      for (const e of [-1, 1])
        box(
          u + e * (W / 2 + 0.08),
          y,
          v + ((i + 0.5) / s - 0.5) * D,
          0.2,
          ph - 0.07,
          D / s - 0.07,
          colour(i, k, 2 + e),
        );
  }
  box(u, 0.5, v, W + 0.5, 0.7, D + 0.5, concrete);
  box(u, h - 0.05, v, W + 0.6, 0.36, D + 0.6, 0xe9eeee);
  box(u, h - 0.28, front + 0.24, W, 0.1, 0.08, lamps);
  solar(u, h + 0.12, v + 1.5, W - 3, D - 9);
  for (let x = -W / 2 + 4; x < W / 2 - 2; x += 9) {
    box(u + x, h + 0.7, v - D / 2 + 2.6, 2.6, 1.1, 2, 0xc7cfd1);
    box(u + x, h + 1.3, v - D / 2 + 2.6, 1.4, 0.12, 1.4, graphite, null, cylinder);
  }
  ladder(u - W / 2 - 0.3, 0.2, v - D * 0.3, h, -Math.PI / 2);
  if (pick) {
    // Hall of the orders: glass over the docks, with a bridge of conveyors to the store
    const x = w / 2 - pick / 2 - 1.5,
      low = Math.min(h * 0.62, 9),
      deep = Math.min(D, 30),
      z = front - deep / 2,
      wide = pick - 1;
    box(x, low / 2, z, wide, low, deep, 0xe6ebea);
    box(x, low - 0.1, z, wide + 0.6, 0.5, deep + 0.7, 0x1d3d52);
    if (low > 6.4)
      glazing(
        [x - wide / 2 + 0.6, front + 0.05],
        [x + wide / 2 - 0.6, front + 0.05],
        low - 2.6,
        1.9,
        `${key} p`,
        { bay: 3.2 },
      );
    rooftop(x, low + 0.12, z, wide, deep, `${key} t`);
    const docks = Math.max(1, Math.floor((wide - 5) / 4.7)),
      deck = Math.min(1.3, h * 0.2);
    for (let i = 0; i < docks; i++) {
      const at = x + wide / 2 - 3 - i * 4.7;
      for (const e of [-1, 1])
        box(at + e * 1.6, deck + 1.35, front + 0.38, 0.46, 2.8, 0.7, 0x1d252a);
      box(at, deck + 2.86, front + 0.38, 3.66, 0.44, 0.7, 0x1d252a);
      box(at, deck + 1.35, front + 0.08, 2.74, 2.7, 0.14, 0xf2f4f3);
      box(at, deck - 0.03, front + 0.5, 2.1, 0.08, 0.9, crane);
      box(at, deck / 2 + 0.2, front + 0.3, 3, deck - 0.2, 0.4, 0x9aa5a6);
      number(i + 1, at, deck + 3.45, front + 0.12, 0.6);
      for (const e of [-1, 1]) if (free > 12) line(at + e * 1.75, front + 6, 0.13, 10, 0xf0c245);
      if (d / 2 - front > 18 && (i + Math.floor(4 * noise("camión", key))) % 2) {
        dock(at, front + 7.6);
        loadBox(at, 2.76, front + 7.6, `${key} ${i}`, Math.PI / 2);
      }
    }
    // Door for people
    pane([x - wide / 2 + 0.9, front + 0.06], [x - wide / 2 + 3.6, front + 0.06], 0.2, 3, 5);
    box(x - wide / 2 + 2.2, 3.2, front + 0.9, 3.6, 0.16, 1.9, graphite);
    light(x, front + 5, 16, true, 0.7);
    if (h > 11) {
      const y = low + 1.9;
      box(x - wide * 0.3, y, z - deep * 0.18, wide * 0.5 + 1, 2.6, 3.4, 0x6a96aa);
      for (const e of [-1, 1])
        box(
          x - wide * 0.3,
          y + 0.1,
          z - deep * 0.18 + e * 1.72,
          wide * 0.5 - 0.4,
          1.1,
          0.06,
          0x9fc4d2,
        );
    }
  }
  // Line of light at the foot of the panels
  for (let x = -W / 2 + 6; x < W / 2; x += 13) light(u + x, front + 1.5, 9, false, 0.8);
  if (name && d / 2 - front > 5)
    totem(
      sign,
      name,
      Math.max(-w / 2 + 4, u - W * 0.2),
      front + Math.min(4, (d / 2 - front) * 0.6),
    );
}
// Racks with their loads behind a sheet of glass `w` wide, whose middle is u, v, with the mast of the
// crane that serves them
function inside(u, v, w, h, key) {
  const n = Math.max(2, Math.floor((h - 1) / 1.9));
  box(u, h / 2, v - 9.8, w, h - 0.6, 0.1, 0x4a6472);
  for (let k = 0; k <= n; k++)
    for (const f of [-3.2, -8.4]) {
      const y = 0.5 + (k * (h - 1.4)) / n;
      box(u, y, v + f, w - 0.1, 0.16, 1.3, 0xd9742c);
      if (k === n) continue;
      for (let i = 0; i < 4; i++) {
        const s = noise("hueco", key, k, f, i);
        if (s < 0.2) continue;
        box(
          u + ((i + 0.5) / 4 - 0.5) * w,
          y + 0.1 + (0.8 + 0.6 * s) / 2,
          v + f,
          w / 4 - 0.3,
          0.8 + 0.6 * s,
          1.1,
          [0xc9a46a, 0x8fa6b0, 0xb98a52, 0xd9dcd6, 0x6f8fa3][Math.floor(5 * s)],
        );
      }
    }
  for (const e of [-1, 0, 1])
    for (const f of [-2.6, -3.8])
      box(u + e * (w / 2 - 0.08), h / 2, v + f, 0.14, h - 1, 0.12, 0x2c5f94);
  box(u + w * 0.12, h / 2, v - 5.8, 0.5, h - 1.2, 0.6, crane);
  box(u + w * 0.12, h * 0.56, v - 5.4, 1.5, 0.5, 1.3, graphite);
  box(u + w * 0.12, h * 0.56 + 0.85, v - 5.4, 1.1, 1, 1, 0xc9a46a);
  for (const y of [0.3, 0.7]) box(u, h * y, v - 1.2, 0.12, 0.12, 0.2, lamps);
  for (const e of [-1, 1]) box(u + e * (w / 2 - 0.2), h / 2, v - 0.5, 0.1, h - 1.4, 0.14, lamps);
  box(u, h / 2 + 0.1, v - 0.05, w, h - 0.8, 0.06, clear);
  for (const e of [-1, 0, 1]) box(u + (e * w) / 2, h / 2, v + 0.08, 0.2, h - 0.6, 0.26, 0xe9eeee);
  for (let y = 3; y < h - 1; y += 3.2) box(u, y, v + 0.06, w, 0.12, 0.16, 0xe9eeee);
  light(u, v + 2, 10, false, 0.7);
}
