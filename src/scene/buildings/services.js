// What serves the rest of the terminal: the car park of several floors, the fire station, the fuel
// and hydrogen station and the pumps. As those of offices.js, each function draws one in a plot of
// w by d metres, with its front to +v and up to h metres tall.
import { noise } from "../../model/noise.js";
import { bollard, car, graphite, ivory, person } from "../gates/parts.js";
import { beam, box, cylinder, sign } from "../kit.js";
import { handrail, hazard, ladder, pipe, stairs } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { seat } from "./offices.js";
import { disc } from "./people.js";
import { mesh } from "./plant.js";
import {
  concrete,
  dock,
  floors,
  garden,
  glazing,
  ground,
  lawn,
  lift,
  light,
  line,
  metal,
  number,
  rooftop,
  rooms,
  solar,
  totem,
  within,
} from "./site.js";

// Colour between a and b, with t from 0 to 1
const mix = (a, b, t) =>
  [16, 8, 0].reduce((c, s) => {
    const [p, q] = [(a >> s) & 255, (b >> s) & 255];
    return c + (Math.round(p + (q - p) * t) << s);
  }, 0);

// Decks of cars behind upright slats whose colour changes along the front, with a ramp that winds
// in a drum at one end and a tower of glass for the stairs
export function parkdeck({ w, d, h, key, name }) {
  const { D, v } = seat(d, 34),
    all = w - Math.min(5, w * 0.1),
    drum = all > 42 && D > 20 ? 15 : 0, // diameter of the ramp
    W = all - (drum ? drum + 0.2 : 0),
    way = noise("rampa", key) < 0.5 ? -1 : 1,
    u0 = drum ? (-way * (all - W)) / 2 : 0,
    high = 3.1,
    n = Math.max(1, Math.min(8, Math.floor((h - 1.1) / high))), // decks over the ground
    top = n * high,
    front = v + D / 2,
    tones = [
      [0xf0b429, 0x1f9e8f],
      [0xe2682f, 0xf4d35e],
      [0x2f6ea3, 0x7fd1c7],
      [0x3f8f63, 0xd8e06a],
    ][Math.floor(4 * noise("lamas", key))];
  ground(u0, v, W, D, 0x7b868a);
  for (let k = 1; k <= n; k++) {
    box(u0, k * high, v, W, 0.36, D, 0xd9dedb);
    for (const e of [-1, 1]) {
      box(u0, k * high + 0.42, v + e * (D / 2 + 0.02), W + 0.2, 0.9, 0.16, 0xe9ecea);
      box(u0 + e * (W / 2 + 0.02), k * high + 0.42, v, 0.16, 0.9, D - 6, 0xe9ecea);
    }
    for (let x = -W / 2 + 6; x < W / 2 - 2; x += 9)
      for (const f of [-0.22, 0.22]) box(u0 + x, k * high - 0.22, v + f * D, 3, 0.06, 0.2, lamps);
  }
  const m = Math.max(1, Math.round((W - 1.6) / 8.4));
  for (let i = 0; i <= m; i++)
    for (const f of [-0.5, -0.17, 0.17, 0.5]) {
      const z = v + f * (D - 1.6);
      box(u0 + (i / m - 0.5) * (W - 1.6), top / 2, z, 0.44, top, 0.6, 0xc3c9c6);
    }
  // Cars at the edges of each deck, where they are seen
  const places = Math.floor((W - 3) / 2.8);
  for (let k = 0; k <= n; k++)
    for (const e of [-1, 1])
      for (let i = 0; i < places; i++) {
        if (noise("coche", key, k, e, i) > 0.5 || (e > 0 && !k && i % 9 < 3)) continue;
        placed(u0 + (i - (places - 1) / 2) * 2.8, k * high + 0.18, v + e * (D / 2 - 3.1));
      }
  for (let i = 0; i <= places; i++) {
    const x = u0 + (i - places / 2) * 2.8;
    box(x, top + 0.2, v, 0.12, 0.03, 10.4, 0xffffff);
    for (const e of [-1, 1])
      if (i < places && noise("azotea", key, e, i) < 0.34) placed(x + 1.4, top + 0.18, v + e * 2.7);
  }
  box(u0, top + 0.2, v, places * 2.8, 0.03, 0.12, 0xffffff);
  // Slats: their upper edge goes up and down in a wave
  const wave = 6 * noise("ola", key),
    slat = (x, z, t, turn) => {
      const y1 = top + 1.1 + 0.8 * Math.sin(t * 9 + wave),
        y0 = 2.7 + 0.5 * Math.sin(t * 13 + wave);
      box(x, (y0 + y1) / 2, z, turn ? 0.62 : 0.13, y1 - y0, turn ? 0.13 : 0.62, mix(...tones, t));
    };
  const many = Math.round(W / 1.05),
    sides = Math.round((D - 1) / 1.05);
  for (let i = 0; i <= many; i++)
    for (const e of [-1, 1])
      slat(u0 + (i / many - 0.5) * W, v + e * (D / 2 + 0.48), i / many, false);
  for (let i = 1; i < sides; i++)
    slat(u0 - way * (W / 2 + 0.44), v + (i / sides - 0.5) * D, way > 0 ? 0 : 1, true);
  for (const e of [-1, 1])
    for (const y of [2.9, top + 0.5]) box(u0, y, v + e * (D / 2 + 0.3), W, 0.12, 0.3, 0x8b989e);
  // Roof of solar panels over the cars of the last deck
  if (h - top > 2.6 || h > 12)
    for (const e of [-1, 1]) {
      const z = v + e * (D / 2 - 4),
        y = top + 2.7;
      box(u0, y, z, W - 3, 0.12, 6.8, 0xc3cccd).rotation.x = e * 0.05;
      solar(u0, y - 0.24, z, W - 3.4, 6.4);
      for (let i = 0; i <= m; i++) {
        const x = u0 + (i / m - 0.5) * (W - 4);
        box(x, top + 1.4, z, 0.22, 2.6, 0.22, ivory);
        for (const f of [-1, 1]) beam([x, top + 1.6, z], [x, y - 0.1, z + f * 2.4], 0.12, ivory);
      }
    }
  // Ramp: a slab that turns around its column, with its parapet
  if (drum) {
    const [x, r, parts] = [way * (all / 2 - drum / 2), drum / 2, 18];
    disc(x, 0.1, v, 3.4, top + 1.4, 3.4, 0xd9dedb);
    for (let i = 0; i < n * parts; i++) {
      const t = ((i + 0.5) / parts) * 2 * Math.PI - (way * Math.PI) / 2,
        y = ((i + 0.5) / parts) * high,
        tilt = high / (2 * Math.PI * (r - 2.6)),
        put = (o, up, tall, wide, c) => {
          const q = r - o,
            part = box(
              x + Math.sin(t) * q,
              y + up,
              v + Math.cos(t) * q,
              (2 * Math.PI * (q + wide / 2)) / parts + 0.12,
              tall,
              wide,
              c,
            );
          part.rotation.set(0, t, tilt, "YXZ");
        };
      put(2.9, 0, 0.32, 5, 0xc3c9c6);
      put(0.2, 0.46, 1, 0.2, mix(...tones, way > 0 ? 1 : 0));
    }
    for (let k = 1; k <= n; k++) box(x - way * (r - 0.6), k * high, v, 3, 0.34, 6.4, 0xd9dedb);
    for (let i = 0; i < 9; i++) {
      const t = (i * 2 * Math.PI) / 9 + 0.3;
      pipe(
        ivory,
        [x + Math.sin(t) * (r - 0.5), 0.2, v + Math.cos(t) * (r - 0.5)],
        [x + Math.sin(t) * (r - 0.5), top, v + Math.cos(t) * (r - 0.5)],
        0.18,
      );
    }
    light(x, v, 13, true, 0.7);
  }
  // Stairs and lifts behind glass, with the sign on them
  const at = u0 - way * (W / 2 - 5),
    face = front + 1.3;
  if (W > 18 && d / 2 - front > 4) {
    floors(at, front - 0.6, 6.4, 3.8, 0.1, n + 1, high, `${key} e`, {
      cells: rooms.lobby,
      slab: ivory,
      out: 0.1,
      bay: 2.1,
    });
    if (n > 1) {
      const y = top + high + 1.6;
      sign("P", at, y, front - 0.6, 2.6, 2.4, 0x1f62a8, 0xffffff, 0);
      box(at, y, front - 0.6, 2.8, 2.6, 0.02, 0x1f62a8);
      box(at, top + high + 0.3, front - 0.6, 0.3, 0.6, 0.3, graphite);
    }
  }
  for (let x = -W / 2 + 8; x < W / 2; x += 16) light(u0 + x, front - 1, 14, true, 0.8);
  // Lane in front of it, with the way in and the way out
  const free = d / 2 - face;
  if (free > 6) {
    ground(0, face + 3.4, w - 2, 5.6);
    for (let x = -w / 2 + 4; x < w / 2 - 3; x += 5) line(x, face + 3.4, 2.4, 0.14, 0xe7eeed);
    for (const [e, c] of [
      [-1.9, 0x35b46a],
      [1.9, 0xd8493a],
    ])
      box(u0 + way * W * 0.2 + e, 2.9, front + 0.9, 3, 0.4, 0.12, c);
    garden(0, (face + 6.6 + d / 2) / 2, w - 3, Math.min(20, d / 2 - face - 6.6), key);
    totem(sign, name, at + way * 7.4, face + 0.4);
  }
}
// Parked car with its wheels on y. Over the ground the edge of the deck hides them.
const placed = (u, y, v) => lift(y, () => car(u, v, y < 1));

const red = 0xb5261f;
// Fire engine that looks to +v, with its ladder over it
function engine(u, v, angle = 0) {
  within(u, v, angle, () => {
    box(0, 1.75, -0.9, 2.44, 2.1, 6, red);
    box(0, 1.7, 3.05, 2.4, 2.2, 1.9, red);
    box(0, 2.25, 3.4, 2.3, 0.95, 1.3, 0x1b2c38);
    box(0, 0.8, 4.1, 2.46, 0.6, 0.3, 0xe9eeee);
    box(0, 1.15, -0.12, 2.5, 0.26, 7.6, 0xf4f0e0);
    for (const e of [-1, 1]) {
      for (let k = 0; k < 3; k++) box(e * 1.23, 2, -3 + k * 1.9, 0.04, 1.2, 1.7, 0xaab4b8); // shutters
      for (const f of [-2.6, 2.7])
        box(e * 0.95, 0.55, f, 1.05, 0.4, 1.05, 0x14191d, null, cylinder).rotation.z = Math.PI / 2;
      beam([e * 0.34, 3, -3.6], [e * 0.34, 3.3, 3.2], 0.1, 0xd3dadb);
    }
    for (let k = 0; k < 11; k++)
      box(0, 3.02 + k * 0.027, -3.3 + k * 0.62, 0.66, 0.05, 0.07, 0xd3dadb);
    box(0, 2.92, 2.9, 1.9, 0.22, 0.4, 0x3aa0ff);
  });
}
// Garages of red doors with their engines, the rooms of the watch beside them and the tower where
// they train
export function firehouse({ w, d, h, key, name }) {
  const { D, v } = seat(d, 22),
    W = w - Math.min(5, w * 0.1),
    way = noise("parque", key) < 0.5 ? -1 : 1,
    tower = h > 10 && W > 34 ? 6.6 : 0,
    n = Math.max(1, Math.min(6, Math.floor((W * (W > 28 ? 0.58 : 0.8) - tower) / 5.6))), // doors
    bay = Math.max(4.6, Math.min(6, (W * 0.6) / n)),
    hall = n * bay,
    tall = Math.min(7.4, h - 0.3),
    door = Math.min(5, tall - 1.2),
    rest = W - hall - tower,
    front = v + D / 2,
    free = d / 2 - front,
    // The hall goes at one end, after the tower.
    u0 = way * (W / 2 - tower - hall / 2),
    u1 = -way * (W / 2 - rest / 2);
  ground(0, (front + d / 2) / 2, w - 1, free, 0x59666d);
  box(u0, tall / 2 + 0.1, v - 0.6, hall, tall, D - 1.2, 0x33434d);
  for (const e of [-1, 1]) box(u0 + e * (hall / 2 - 0.1), tall / 2 + 0.1, v, 0.46, tall, D, red);
  box(u0, tall / 2 + 0.1, v - D / 2 + 0.1, hall, tall, 0.4, red);
  box(u0, (door + tall) / 2 + 0.15, front - 0.1, hall, tall - door, 0.6, red);
  box(u0, tall + 0.2, v, hall + 0.7, 0.36, D + 0.9, ivory);
  box(u0, door + 0.16, front + 0.3, hall, 0.08, 0.1, lamps);
  solar(u0, tall + 0.4, v, hall - 2, D - 4);
  for (let i = 0; i <= n; i++)
    box(u0 + (i - n / 2) * bay, door / 2 + 0.1, front, 0.7, door, 0.7, ivory);
  for (let i = 0; i < n; i++) {
    const x = u0 + (i - (n - 1) / 2) * bay,
      s = noise("dotación", key, i),
      wide = bay - 0.9;
    number(i + 1, x, (door + tall) / 2 + 0.2, front + 0.23, Math.min(1.1, tall - door - 0.4));
    if (free > 9 && s < 0.6) {
      // Open: its door is rolled up and the engine shows its cab, or stands before it
      box(x, door - 0.1, front - 0.2, wide, 0.4, 0.2, 0xd3dadb);
      box(x, 2.6, front - 0.56, wide, 4.6, 0.06, 0x51606a);
      engine(x, front + (s < 0.2 ? 6.4 : 1.8));
      light(x, front + 2, 11, true, 0.8);
    } else {
      const rows = 5;
      for (let k = 0; k < rows; k++)
        box(
          x,
          0.2 + ((k + 0.5) * door) / rows,
          front - 0.1,
          wide,
          door / rows - 0.06,
          0.14,
          k === 2 || k === 3 ? 0x9fc4d2 : 0xc8372e,
        );
      for (const e of [-0.25, 0, 0.25])
        box(x + e * wide, 0.2 + 0.6 * door, front - 0.02, 0.08, 0.4 * door, 0.1, 0xc8372e);
    }
    for (const e of [-1, 1])
      line(
        x + e * (bay / 2 - 0.5),
        front + Math.min(6, free / 2),
        0.16,
        Math.min(11, free - 1),
        0xf0c245,
      );
  }
  // Rooms of the watch, of brick with ribbons of glass
  if (rest > 6) {
    const k0 = h > 7.4 ? 2 : 1,
      deep = D - 3,
      z = v - 1.2;
    floors(u1, z, rest - 1, deep, 0.1, k0, 3.6, `${key} g`, {
      slab: 0x8d3a33,
      body: 0x33434d,
      c: ivory,
      out: 0.3,
    });
    for (const y of k0 > 1 ? [0.75, 4.35] : [0.75])
      box(u1, y, z, rest - 0.7, 0.9, deep + 0.3, 0x9a4a40);
    rooftop(u1, k0 * 3.6 + 0.4, z, rest - 0.4, deep + 0.6, key, { edge: 0x8d3a33 });
    box(u1, 1.4, z + deep / 2 + 0.2, 1.8, 2.5, 0.12, graphite);
    box(u1, 2.9, z + deep / 2 + 0.9, 3.4, 0.16, 1.8, ivory);
    light(u1, z + deep / 2 + 3, 12, true, 0.7);
    if (free > 5) totem(sign, name, u1, front + 1.4);
  } else if (free > 5) totem(sign, name, 0, d / 2 - 1);
  // Tower: floors of concrete open to the front, with their stairs, a hose that dries and the siren
  if (tower) {
    const x = way * (W / 2 - tower / 2),
      z = front - tower / 2 - 0.4,
      m = Math.max(2, Math.floor((Math.min(h, 22) - 0.6) / 3.3)),
      each = (Math.min(h, 22) - 0.6) / m,
      half = tower / 2 - 0.4,
      y1 = m * each;
    for (const e of [-1, 1])
      for (const f of [-1, 1]) box(x + e * half, y1 / 2, z + f * half, 0.56, y1, 0.56, 0xd5d9d4);
    box(x, y1 / 2, z - half, tower - 1, y1, 0.24, red);
    for (let k = 1; k <= m; k++) {
      box(x, k * each, z, tower, 0.3, tower, 0xd5d9d4);
      if (k === m) continue;
      handrail(
        [
          [x - half, k * each + 0.15, z + half + 0.2],
          [x + half, k * each + 0.15, z + half + 0.2],
          [x + half, k * each + 0.15, z - half],
        ],
        0xe2a02e,
        { toe: false, every: 1.8 },
      );
      const s = k % 2 ? 1 : -1;
      if (each > 2)
        stairs(
          [x - s * 1.9, (k - 1) * each + 0.2, z - 1],
          [x + s * 1.9, k * each + 0.1, z - 1],
          0.9,
          0x8b989e,
          false,
        );
      box(x + way * (half - 0.2), k * each + 1.5, z - 0.8, 0.12, 2, 1.1, 0x33434d);
    }
    box(x, y1 + 0.35, z, tower + 0.8, 0.3, tower + 0.8, red);
    box(x, y1 - 0.4, z + half, tower - 2, 0.08, 0.12, lamps);
    pipe(0xe9eeee, [x, y1 + 0.4, z], [x, y1 + 2.6, z], 0.07);
    for (const e of [-1, 1])
      box(x + e * 0.5, y1 + 2, z, 0.8, 0.5, 0.5, 0xd3dadb, null, cylinder).rotation.z = Math.PI / 2;
    for (const e of [-0.5, 0, 0.5])
      pipe(0xd9c48a, [x + e, y1 - 0.4, z + half + 0.34], [x + e, y1 * 0.34, z + half + 0.4], 0.07);
    light(x, z + 3, 11, true, 0.7);
  }
  if (free < 14) return;
  // Hatched ground that has to be left free, a smoke chamber to train in, a hydrant and the watch
  // at practice
  const z = d / 2 - 6;
  for (let k = 0; k < Math.floor(hall / 2.4); k++)
    line(u0 + (k + 0.5) * 2.4 - hall / 2, front + 13.4, 0.2, 2.6, 0xf0c245).rotation.y = 0.7;
  for (const e of [-1, 1]) line(u0, front + 13.4 + e * 1.4, hall, 0.2, 0xf0c245);
  if (free > 22) {
    const at = u0 + way * (hall / 2 + tower - 7.4);
    for (const [e, y, c] of [
      [0, 1.55, 0x3d454b],
      [1.6, 4.2, 0x8a3a2c],
    ]) {
      box(at - way * e, y, z, 12.1, 2.6, 2.44, c);
      for (let k = 0; k < 10; k++)
        box(at - way * e + (k - 4.5) * 1.18, y, z + 1.24, 0.6, 2.2, 0.06, c);
    }
    box(at + way * 3, 1.4, z + 1.3, 1.2, 2.1, 0.06, 0x14191d);
    stairs([at + way * 5.2, 0.2, z - 1.9], [at + way * 0.6, 2.9, z - 1.9], 0.9, 0x8b989e);
    for (let k = 0; k < 6; k++)
      box(at - way * (9 + k * 1.6), 0.5, z + 1.6, 0.4, 0.6, 0.4, 0xf07a1c, null, cylinder);
    for (const [e, f] of [
      [9.6, -0.8],
      [10.9, 0.1],
      [8.3, 0.3],
    ])
      person(at - way * e, 0.24, z + f, 2.6 + e, 0xc9b03a);
    box(at - way * 13, 0.75, z - 2, 0.36, 1.1, 0.36, red, null, cylinder);
    // Lawn before the rooms of the watch, with their cars
    if (rest > 14)
      within(u1, front + 5 + (d / 2 - front - 5) / 2, 0, () =>
        garden(0, 0, rest - 1, d / 2 - front - 5, key),
      );
  }
}

const blue = 0x2f7fb8;
// Fuel for the machines of the yard under two wings of steel, and hydrogen with its tank, its
// bottles, its compressors and the wall that keeps them apart
export function fuel({ w, d, h, key, name }) {
  const gas = w > 40 ? Math.min(40, w * 0.46) : 0, // width of the hydrogen
    way = noise("surtidor", key) < 0.5 ? -1 : 1,
    W = w - 3 - gas,
    u0 = gas ? (-way * (w - 3 - W)) / 2 : 0,
    long = Math.min(24, d * 0.52), // of the roof along the lanes
    v = Math.min(d / 2 - long / 2 - 1.4, d * 0.06),
    low = Math.min(5.6, h - 1.2),
    n = Math.max(1, Math.round((W - 3) / 9)), // islands
    step = W / n;
  ground(0, 0, w - 0.8, d - 0.8, 0x6d7a80);
  // Two wings that rise to both sides from a gutter in the middle
  const wing = long / 2 + 0.6;
  for (const e of [-1, 1]) {
    const plate = (up, tall, c, cut = 0) => {
      box(u0, low + 0.6 + up, v + (e * wing) / 2, W - 1 - cut, tall, wing - cut / 2, c).rotation.x =
        -e * 0.13;
    };
    plate(0.14, 0.24, 0xf1f4f3);
    plate(-0.05, 0.12, 0x8fc6dc, 0.8);
    const edge = low + 0.6 + (wing / 2) * Math.sin(0.13) * 2 * 0.5;
    box(u0, edge + 0.72, v + e * wing * 0.985, W - 0.8, 0.7, 0.16, e > 0 ? blue : 0xf1f4f3);
    for (let i = 0; i < n; i++)
      box(
        u0 + (i - (n - 1) / 2) * step,
        low + 0.7,
        v + e * wing * 0.5,
        step * 0.5,
        0.06,
        0.3,
        lamps,
      );
  }
  box(u0, low + 0.4, v, W - 0.6, 0.5, 0.9, 0x8b989e);
  for (let i = 0; i < n; i++) {
    const x = u0 + (i - (n - 1) / 2) * step,
      s = noise("isla", key, i);
    box(x, 0.3, v, 1.5, 0.2, long * 0.62, 0xbcc4be);
    for (const e of [-1, 1]) {
      const z = v + e * long * 0.18;
      for (const f of [-1, 1]) beam([x, 0.4, z], [x + f * 0.9, low + 0.3, z], 0.26, ivory);
      // Dispenser with its screen and its hoses
      box(x, 1.35, z + e * 1.7, 0.9, 1.9, 1.5, i % 2 ? blue : 0xe9eeee);
      box(x, 2.36, z + e * 1.7, 1, 0.18, 1.6, graphite);
      for (const f of [-1, 1]) {
        box(x + f * 0.46, 1.8, z + e * 1.7, 0.03, 0.4, 0.6, 0x9fe3ff);
        pipe(0x14191d, [x + f * 0.5, 2, z + e * 1.2], [x + f * 0.56, 0.7, z + e * 1.1], 0.05);
      }
      bollard(x, v + e * (long * 0.31 + 0.5));
      number(2 * i + (e > 0 ? 2 : 1), x, 3.1, z + e * 1.7 + 0.1, 0.6);
    }
    light(x, v, 15, false, 0.65);
    // Trucks at the pumps, with their cabs to the street
    if (d > 26 && s < 0.6 && step > 6.6) dock(x + 2.9, v - 1);
  }
  // Tanks under the ground, with their covers and their vents
  if (d > 24) {
    const z = Math.max(-d / 2 + 3, v - long / 2 - 5);
    box(u0, 0.26, z, Math.min(W - 2, 16), 0.12, 4, concrete);
    for (let k = -1; k <= 1; k++) disc(u0 + k * 4.4, 0.32, z, 1.6, 0.06, 1.6, 0x59666d);
    for (const e of [-0.4, 0, 0.4])
      pipe(0xd3dadb, [u0 - W * 0.42 + e, 0.2, z], [u0 - W * 0.42 + e, 4.6, z], 0.06);
  }
  if (name) totem(sign, name, u0 + way * W * 0.3, d / 2 - 0.9);
  if (!gas) return;
  // Hydrogen, behind a wall of concrete that stops a fire
  const x0 = way * (w / 2 - gas / 2 - 1),
    wall = Math.min(4.4, h),
    back = -d / 2 + 1.2;
  box(x0, 0.22, 0, gas - 1, 0.06, d - 2, 0xaaa69a);
  box(x0 - way * (gas / 2 - 0.6), wall / 2 + 0.1, -d * 0.1, 0.5, wall, d * 0.72, 0xc7cbc4);
  box(x0, wall / 2 + 0.1, back, gas - 0.96, wall, 0.5, 0xc7cbc4);
  for (let k = 0; k < 5; k++)
    box(x0 + (k - 2) * gas * 0.19, wall / 2, back + 0.28, 0.12, wall - 0.2, 0.1, 0xaeb4ad);
  // Tank of liquid, tall and white, on its legs, with its ladder
  const tall = Math.min(h - 0.4, 13),
    tx = x0 + way * (gas / 2 - 4),
    tz = back + 4.4;
  if (tall > 5) {
    box(tx, tall / 2 + 0.8, tz, 3.6, tall - 2, 3.6, 0xf4f6f5, null, cylinder);
    disc(tx, tall - 0.3, tz, 3.3, 0.5, 3.3, 0xe3e8e7);
    disc(tx, tall + 0.15, tz, 2.4, 0.3, 2.4, 0xd3dadb);
    for (const y of [0.32, 0.66]) disc(tx, tall * y, tz, 3.7, 0.5, 3.7, blue);
    for (const e of [-1, 1])
      for (const f of [-1, 1]) box(tx + e * 1.2, 1, tz + f * 1.2, 0.3, 1.8, 0.3, 0x8b989e);
    ladder(tx, 0.4, tz + 1.9, tall - 0.4, 0, 0xaab4b8, true);
    pipe(
      0xd3dadb,
      [tx + way * 1.4, 0.4, tz - 2.2],
      [tx + way * 1.4, Math.min(h + 2, tall + 3), tz - 2.2],
      0.08,
    ); // vent
  }
  // Vaporisers: frames of fins beside it
  for (let k = 0; k < 2; k++) {
    const x = tx - way * (4.6 + k * 2.6);
    for (let i = 0; i < 6; i++)
      for (const f of [0, 1])
        box(x + (i - 2.5) * 0.34, 2, tz - 1 + f * 1.6, 0.06, 3.2, 1.2, 0xe9f1f4);
    for (const y of [0.5, 3.6]) box(x, y, tz - 0.2, 2.1, 0.1, 2.9, 0xaab4b8);
    pipe(0xd3dadb, [x, 0.6, tz - 0.2], [x - way * 2.6, 0.6, tz - 0.2], 0.09);
  }
  // Racks of bottles in rows, as many as fit
  const long2 = Math.min(12.4, gas - 9),
    rx = x0 + way * (gas / 2 - 3.4 - long2 / 2),
    first = back + 11,
    racks = Math.max(1, Math.min(4, Math.floor((d / 2 - 8 - first) / 4)));
  for (let r = 0; r < racks; r++) {
    const z = first + r * 4;
    if (z > d / 2 - 3) break;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const [y, q] = [0.75 + j * 0.72, z + (i - 1.5) * 0.66];
        box(rx, y, q, 0.6, long2, 0.6, r % 2 ? 0xe9eeee : 0xcfe0e8, null, cylinder).rotation.z =
          Math.PI / 2;
        box(rx - way * long2 * 0.46, y, q, 0.62, 0.5, 0.62, blue, null, cylinder).rotation.z =
          Math.PI / 2;
      }
    for (const f of [-0.5, 0, 0.5]) {
      for (const g of [-1.5, 1.5]) box(rx + f * (long2 - 1), 1.8, z + g, 0.16, 3.3, 0.16, blue);
      for (const y of [0.32, 3.4]) box(rx + f * (long2 - 1), y, z, 0.16, 0.14, 3.1, blue);
    }
    pipe(
      0xe2a02e,
      [rx - way * (long2 / 2 + 0.2), 0.75, z],
      [rx - way * (long2 / 2 + 1.4), 0.75, z],
      0.09,
    );
  }
  // Pipe that joins them, on its posts
  const hx = rx - way * (long2 / 2 + 1.4);
  pipe(0xe2a02e, [hx, 0.75, tz], [hx, 0.75, first + (racks - 1) * 4], 0.11);
  // Electrolysers and compressors: cabinets in a line beside the wall, with the bridge of their
  // pipes
  const ex = x0 - way * (gas / 2 - 3.6),
    many = Math.max(1, Math.min(3, Math.floor((d - 12) / 11)));
  for (let k = 0; k < many; k++) {
    const z = back + 7 + k * 11;
    within(ex, z, Math.PI / 2, () => {
      box(0, 1.65, 0, 9, 2.7, 2.6, 0xf1f4f3);
      for (const e of [-1, 1]) {
        box(0, 2.66, e * 1.32, 9, 0.34, 0.04, blue);
        for (let i = 0; i < 6; i++)
          box((i - 2.5) * 1.45, 1.3, e * 1.32, 1.2, 1.6, 0.05, i % 3 === k ? 0x8fc6dc : 0xd3dadb);
        box(e * 2.4, 3.1, 0, 1.7, 0.2, 1.7, graphite, null, cylinder);
      }
      box(0, 3.3, 0, 1.6, 0.6, 1.8, 0xc7cfd1);
    });
    hazard(ex + way * 1.36, 1.5, z + 3.6, 0.8, 0.8, (way * Math.PI) / 2, 0.03);
  }
  const by = Math.min(4.6, h - 0.4),
    bz = [back + 3, back + 7 + (many - 1) * 11 + 4];
  for (const [f, c] of [
    [0, 0xe2a02e],
    [0.4, 0xd3dadb],
    [0.8, blue],
  ])
    pipe(c, [ex + way * (2.4 + f), by, bz[0]], [ex + way * (2.4 + f), by, bz[1]], 0.1);
  for (let z = bz[0]; z < bz[1]; z += 5) {
    box(ex + way * 2.2, by / 2, z, 0.16, by, 0.16, 0x8b989e);
    box(ex + way * 2.8, by - 0.14, z, 1.4, 0.12, 0.16, 0x8b989e);
  }
  // Pump of hydrogen under a small roof, at the street
  if (d > 30) {
    const z = d / 2 - 5;
    box(rx, 1.4, z, 1, 2.2, 1.6, 0x8fc6dc);
    box(rx, 2.6, z, 1.1, 0.2, 1.7, blue);
    box(rx, Math.min(4.8, h), z, 7, 0.26, 4.6, 0xf1f4f3);
    box(rx, Math.min(4.8, h) - 0.18, z, 4, 0.06, 0.3, lamps);
    for (const e of [-1, 1])
      box(rx + e * 1.4, Math.min(4.8, h) / 2, z, 0.24, Math.min(4.8, h), 0.24, 0x8b989e);
    for (const e of [-1, 1]) bollard(rx + e * 2.2, z + 1.6);
    light(rx, z + 2, 12, false, 0.8);
    person(rx - 2.6, 0.2, z + 0.4, 1.4, 0x2f6ea3);
  }
  light(tx, tz + 4, 13, false, 0.8);
}

// Round tanks of water against fires, the house of their pumps and the red pipes that go from one
// to the other, inside a fence
export function pumps({ w, d, h, key, name }) {
  const way = noise("bombas", key) < 0.5 ? -1 : 1,
    size = Math.min(14, d * 0.5, w * 0.3), // of each tank
    tall = Math.min(h - 0.4, 10),
    n = w > 3.4 * size ? 2 : 1,
    back = -d / 2 + size / 2 + 2,
    first = way * (w / 2 - size / 2 - 2),
    paint = [0xe6ecec, 0xbcd3dc, 0xdfe3d2][Math.floor(3 * noise("depósito", key))];
  mesh(w, d, 6);
  box(0, 0.22, 0, w - 1.6, 0.06, d - 1.6, 0xaaa69a);
  for (let i = 0; i < n; i++) {
    const x = first - way * i * (size + 2.4);
    disc(x, 0.2, back, size + 1.2, 0.4, size + 1.2, concrete);
    disc(x, 0.6, back, size, tall - 0.6, size, paint);
    for (let y = 2.4; y < tall - 0.6; y += 1.9)
      disc(x, y, back, size + 0.16, 0.12, size + 0.16, 0x9fb0b6);
    disc(x, tall, back, size + 0.3, 0.2, size + 0.3, 0xc3cccd);
    disc(x, tall + 0.2, back, size * 0.5, 0.24, size * 0.5, 0xb4bec1);
    disc(x, tall * 0.6, back, size + 0.1, 0.9, size + 0.1, red);
    number(i + 1, x, tall * 0.6 + 2, back + size / 2 + 0.05, 1.5);
    ladder(
      x - way * 2,
      0.6,
      back + Math.sqrt(size ** 2 / 4 - 4) + 0.24,
      tall - 0.2,
      0,
      0xaab4b8,
      true,
    );
    const p = Array.from({ length: 13 }, (_, k) => {
      const t = (k * Math.PI) / 6;
      return [
        x + Math.sin(t) * (size / 2 - 0.2),
        tall + 0.2,
        back + Math.cos(t) * (size / 2 - 0.2),
      ];
    });
    handrail(p, 0xc9d2d3, { toe: false, every: 2.6 });
    // Its valve, on the header
    const z = back + size / 2;
    pipe(red, [x + way * 1.6, 0.9, z - 0.3], [x + way * 1.6, 0.9, z + 2.6], 0.24);
    box(x + way * 1.6, 0.9, z + 1.2, 0.8, 0.8, 0.5, graphite, null, cylinder).rotation.x =
      Math.PI / 2;
    pipe(graphite, [x + way * 1.6, 1.1, z + 1.2], [x + way * 1.6, 1.8, z + 1.2], 0.05);
    disc(x + way * 1.6, 1.8, z + 1.2, 0.7, 0.08, 0.7, 0xe2a02e);
    light(x, z + 2, 12, false, 0.6);
  }
  // House of the pumps, with its louvres and its red doors
  const taken = n * (size + 2.4),
    hw = Math.min(20, w - taken - 5),
    hd = Math.min(12, d * 0.42),
    hh = Math.min(5.4, h),
    x = -way * (w / 2 - hw / 2 - 2.2),
    z = -d / 2 + hd / 2 + 2.4,
    header = back + size / 2 + 2.6;
  if (hw > 5) {
    box(x, hh / 2 + 0.1, z, hw, hh, hd, 0xd5d9d4);
    box(x, 0.6, z, hw + 0.2, 0.9, hd + 0.2, concrete);
    box(x, hh + 0.2, z, hw + 0.9, 0.36, hd + 0.9, red);
    const m = Math.max(1, Math.floor(hw / 4.4)),
      face = z + hd / 2;
    for (let i = 0; i < m; i++) {
      const u = x + (i - (m - 1) / 2) * (hw / m);
      if (i % 2) {
        box(u, 1.5, face + 0.05, 2.2, 2.6, 0.12, red);
        box(u, 1.5, face + 0.12, 0.06, 2.6, 0.03, graphite);
        box(u, 3.1, face + 0.2, 0.6, 0.1, 0.24, lamps);
      } else
        for (let k = 0; k < 6; k++)
          box(u, 1 + k * 0.42, face + 0.1, 2.4, 0.12, 0.24, metal).rotation.x = 0.5;
    }
    glazing(
      [x - hw / 2 + 0.8, face + 0.03],
      [x + hw / 2 - 0.8, face + 0.03],
      hh - 1.3,
      0.9,
      `${key} s`,
      { cells: rooms.hall, bay: 2.4, c: 0x59666d },
    );
    for (const e of [-0.28, 0.1]) {
      pipe(0xc3cccd, [x + e * hw, hh, z - 1], [x + e * hw, hh + 2.2, z - 1], 0.24);
      box(x + e * hw, hh + 2.3, z - 1, 0.8, 0.14, 0.8, graphite, null, cylinder);
    }
    light(x, face + 3, 12, false, 0.7);
  }
  // Header with its branches, and the monitors that throw the water
  if (d > 20) {
    const [a, b] = [x, first + way * 1.6],
      hz = Math.min(header, d / 2 - 4);
    pipe(red, [a, 0.9, hz], [b, 0.9, hz], 0.28);
    if (hw > 5)
      for (const e of [-0.2, 0.2])
        pipe(red, [x + e * hw, 0.9, z + hd / 2], [x + e * hw, 0.9, hz], 0.2);
    for (let u = Math.min(a, b) + 2; u < Math.max(a, b); u += 4.4)
      box(u, 0.45, hz, 0.4, 0.6, 0.7, concrete);
    for (const e of [0.3, 0.7]) {
      const u = a + (b - a) * e;
      pipe(red, [u, 0.9, hz], [u, 1.9, hz], 0.13);
      beam([u, 1.95, hz], [u + 0.4, 2.5, hz + 1.1], 0.2, 0xe2a02e);
    }
    // Lawn with hydrants in what is left
    const room = d / 2 - hz - 2.4;
    if (room > 3)
      for (const e of [-1, 1]) {
        const wide = w / 2 - 5.6;
        box(e * (4 + wide / 2), 0.27, hz + 1.2 + room / 2, wide, 0.12, room, lawn);
        box(e * (4 + wide * 0.7), 0.8, hz + 1.4 + room / 2, 0.36, 1, 0.36, red, null, cylinder);
      }
  }
  if (name && d > 16) totem(sign, name, Math.min(w / 2 - 4, 7.4), d / 2 - 1.6);
}
