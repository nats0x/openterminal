// Where containers are looked into, scanned, kept cold, washed and repaired. As those of
// offices.js, each function draws one in a plot of w by d metres, with its front to +v and up to h
// metres tall.
import { noise } from "../../model/noise.js";
import { bollard, camera, clear, graphite, ivory, person } from "../gates/parts.js";
import { beam, box, cylinder, sign } from "../kit.js";
import { handrail, hazard, pipe, stairs } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { disc } from "./people.js";
import { ramp } from "./shapes.js";
import { forklift, pallets, sheets } from "./sheds.js";
import {
  concrete,
  dock,
  entry,
  floors,
  glazing,
  ground,
  light,
  line,
  loadBox,
  number,
  pane,
  rooftop,
  rooms,
  solar,
  totem,
  within,
  wood,
} from "./site.js";

const yellow = 0xf2b51d,
  rubber = 0x14191d;
// Dock of a truck at the wall z, on a floor at `deck`: its shelter, its door of colour c and its
// bumpers
function gateway(x, z, deck, tall, c, open) {
  for (const e of [-1, 1]) {
    box(x + e * 1.62, deck + tall / 2, z + 0.36, 0.5, tall + 0.3, 0.7, 0x1d252a);
    box(x + e * 1.05, deck - 0.3, z + 0.34, 0.3, 0.7, 0.4, rubber);
  }
  box(x, deck + tall + 0.24, z + 0.36, 3.74, 0.55, 0.7, 0x1d252a);
  if (open) pane([x - 1.35, z + 0.08], [x + 1.35, z + 0.08], deck, deck + tall, 6);
  else
    for (let k = 0; k < 4; k++)
      box(
        x,
        deck + ((k + 0.5) * tall) / 4,
        z + 0.08,
        2.75,
        tall / 4 - 0.05,
        0.12,
        k === 2 ? 0x9fc4d2 : c,
      );
}
// White reefer with its machine at one end, along u
function reefer(u, y, v, way = 1) {
  box(u, y + 1.45, v, 12.1, 2.86, 2.44, 0xf1f4f4);
  for (let k = 0; k < 12; k++)
    for (const e of [-1, 1]) box(u + (k - 5.5), y + 1.45, v + e * 1.23, 0.5, 2.5, 0.04, 0xdfe6e8);
  box(u + way * 6.06, y + 1.45, v, 0.06, 2.7, 2.3, 0xcfd8da);
  box(u + way * 6.1, y + 2, v, 0.08, 1, 1.5, 0x59666d);
  box(u + way * 6.14, y + 2, v, 0.06, 0.8, 0.8, graphite, null, cylinder).rotation.z = Math.PI / 2;
  box(u + way * 6.12, y + 0.7, v - 0.6, 0.06, 0.5, 0.7, 0x42ff9b);
}

// Border post: a hall with docks of three colours, one for each kind of goods, under a roof folded
// like paper, with cold rooms at one end and the laboratory at the other
export function border({ w, d, h, key, name }) {
  const trucks = d >= 36,
    way = noise("frontera", key) < 0.5 ? -1 : 1,
    lab = w > 46 ? 15 : 0,
    W = w - 4 - lab,
    D = trucks ? Math.min(30, d - 24) : d * 0.6,
    v = -d / 2 + D / 2 + 1.4,
    u0 = lab ? (way * lab) / 2 : 0,
    front = v + D / 2,
    free = d / 2 - front,
    tall = Math.min(h - 1.6, 7.4),
    teal = 0x1d7d84,
    deck = Math.min(1.3, tall * 0.2),
    kinds = [0x3f8f63, 0xe2a02e, 0x2f7fb8]; // plants, feed and food
  ground(0, (front + d / 2) / 2, w - 1, free);
  box(u0, tall / 2 + 0.1, v, W, tall, D, 0xeef1ef);
  sheets(
    [u0 + W / 2, v - D / 2],
    [u0 - W / 2, v - D / 2],
    1.2,
    tall - 0.2,
    0xeef1ef,
    0xc3cccd,
    3.6,
  );
  for (const e of [-1, 1]) {
    const x = u0 + (e * W) / 2;
    sheets(
      e < 0 ? [x, v - D / 2] : [x, front],
      e < 0 ? [x, front] : [x, v - D / 2],
      1.2,
      tall - 0.2,
      0xeef1ef,
      0xc3cccd,
      3.6,
    );
  }
  box(u0, deck / 2 + 0.1, v, W + 0.3, deck, D + 0.3, 0x9aa5a6);
  // Docks in three groups, each with its band of colour
  const n = Math.max(3, Math.floor((W - 3) / 4.9)),
    step = (W - 2) / n,
    door = Math.min(3, tall - deck - 1.4),
    lane = Math.min(16, free - 2);
  for (let i = 0; i < n; i++) {
    const x = u0 + (i - (n - 1) / 2) * step,
      group = Math.min(2, Math.floor((3 * i) / n)),
      s = noise("muelle", key, i),
      busy = trucks && s < 0.44;
    gateway(x, front, deck, door, 0xf2f4f3, !busy && s > 0.8);
    box(x, deck + door + 0.95, front + 0.1, step, 0.8, 0.2, kinds[group]);
    number(i + 1, x, deck + door + 0.95, front + 0.22, 0.6);
    if (free > 8)
      for (const e of [-1, 1]) line(x + e * 1.8, front + 0.8 + lane / 2, 0.14, lane, kinds[group]);
    if (busy) {
      dock(x, front + 7.6);
      loadBox(x, 2.76, front + 7.6, `${key} ${i}`, Math.PI / 2);
      if (s < 0.2) person(x + 2.4, 0.24, front + 13.6, -1.4, 0xf4f6f5);
    }
  }
  // Roof folded in ridges, which comes out over the docks on posts in V
  const over = Math.min(9, free * 0.5),
    folds = Math.max(2, Math.round(W / 8)),
    fold = (W + 1.6) / folds,
    rise = Math.min(2.3, h - tall - 0.2),
    deep = D + over + 1,
    z = v - D / 2 - 0.5 + deep / 2;
  for (let i = 0; i < folds; i++)
    for (const e of [-1, 1]) {
      const x = u0 - (W + 1.6) / 2 + (i + 0.5) * fold,
        slope = Math.atan2(rise, fold / 2),
        long = Math.hypot(rise, fold / 2) + 0.12,
        plate = (up, thick, dz, c, d = 0.18) => {
          box(x + (e * fold) / 4, tall + rise / 2 + up, z + dz, long, thick, d, c).rotation.z =
            -e * slope;
        };
      // They cross at the ridges, and no two of them end on the same plane.
      plate(0.26, 0.2, 0, e > 0 ? 0xf4f6f5 : 0xe4eae9, e > 0 ? deep : deep - 0.05);
      plate(0.1, 0.1, 0, wood, deep - 0.1);
      plate(0.2, 0.5, deep / 2, teal);
    }
  if (over > 4)
    for (let i = 0; i <= folds; i++) {
      const x = u0 - (W + 1.6) / 2 + i * fold;
      if (i < folds)
        box(x + fold / 2, tall + rise - 0.3, front + over * 0.5, 0.3, 0.08, over * 0.7, lamps);
      if (i % 2 || i === folds) continue;
      const at = Math.max(u0 - W / 2 + 0.6, x);
      // Its posts stand between two lanes.
      const foot = u0 - W / 2 + 1 + Math.round((at - u0 + W / 2 - 1) / step) * step;
      for (const e of [-1, 1])
        beam(
          [foot, 0.3, front + over - 1],
          [foot + e * 0.9, tall + 0.3, front + over - 1],
          0.3,
          ivory,
        );
      box(foot, 0.7, front + over - 1, 0.8, 1, 0.8, yellow, null, cylinder);
    }
  for (let x = -W / 2 + 8; x < W / 2; x += 16) light(u0 + x, front + 6, 16, false, 0.85);
  // Cold rooms behind their fans, at the end of the hall
  for (let k = 0; k < Math.min(3, Math.floor(D / 8)); k++) {
    const x = u0 + way * (W / 2 + 0.75);
    if (Math.abs(x) > w / 2 - 0.9) break;
    box(x, 2.6, v - D / 2 + 4 + k * 7, 1.2, 2, 3.4, 0xc7cfd1);
    for (const f of [-0.8, 0.8])
      box(
        x + way * 0.62,
        2.6,
        v - D / 2 + 4 + k * 7 + f,
        1.3,
        0.06,
        1.3,
        graphite,
        null,
        cylinder,
      ).rotation.z = Math.PI / 2;
  }
  // Laboratory: a cube of glass and teal that comes before the hall
  if (lab) {
    const at = -way * (w / 2 - lab / 2 - 1.4),
      k0 = h > 8 ? 2 : 1,
      ld = Math.min(D, 22),
      lz = front - ld / 2 + 2;
    floors(at, lz, lab - 1.6, ld, 0.1, k0, 3.8, `${key} lab`, {
      slab: teal,
      fin: 0.4,
      c: 0x51646f,
      bay: 2.6,
    });
    rooftop(at, k0 * 3.8 + 0.4, lz, lab - 1, ld + 0.6, key, { edge: teal, panels: false });
    entry(at, lz + ld / 2, 4.6, 3.1);
    if (free > 12) totem(sign, name, at, front + 9);
    person(at + 3.4, 0.2, lz + ld / 2 + 4, 0.6, 0xf4f6f5);
  } else if (free > 5) totem(sign, name, 0, d / 2 - 1);
  if (trucks) {
    pallets(u0 + way * (W / 2 - 5), d / 2 - 2, 4, key);
    forklift(u0 + way * (W / 2 - 11), d / 2 - 2.6, 1.2);
  }
}

// Scanner of whole trucks: a ring of white steel that rolls on rails between two walls of thick
// concrete, whose ends come down to the ground, and the room from which it is run
export function scanner({ w, d, h, key, name }) {
  const way = noise("rayos", key) < 0.5 ? -1 : 1,
    room = w > 34 ? Math.min(16, w * 0.24) : 0,
    lanes = w > 62 ? 2 : 1,
    pitch = 21,
    tall = Math.min(h - 1, 8.4),
    long = Math.min(d * 0.52, 30),
    u0 = room ? (way * (room + 1)) / 2 : 0,
    orange = 0xe2682f;
  ground(0, 0, w - 0.8, d - 0.8, 0x6d7a80);
  for (let l = 0; l < lanes; l++) {
    const x = u0 + (l - (lanes - 1) / 2) * pitch,
      wall = 5.1; // from the lane to the middle of each wall
    for (const e of [-1, 1]) {
      box(x + e * wall, tall / 2 + 0.1, 0, 1.7, tall - 0.2, long * 0.56, 0xc9cdc6);
      // Joints of its blocks, and the ends that come down
      for (let k = 1; k < 6; k++)
        box(
          x + e * (wall + 0.86),
          tall / 2,
          (k / 6 - 0.5) * long * 0.56,
          0.05,
          tall - 0.6,
          0.1,
          0xa3a9a3,
        );
      for (const y of [0.36, 0.7])
        box(x + e * (wall + 0.86), tall * y, 0, 0.05, 0.1, long * 0.56, 0xa3a9a3);
      for (const f of [-1, 1]) {
        const end = box(
          x + e * wall,
          tall * 0.36 + 0.1,
          f * long * 0.39,
          long * 0.22,
          tall * 0.72,
          1.7,
          0xc9cdc6,
          null,
          ramp,
        );
        end.rotation.y = f > 0 ? -Math.PI / 2 : Math.PI / 2;
        hazard(
          x + e * wall,
          tall * 0.72 + 0.7,
          f * (long * 0.28 + 0.05),
          1.6,
          1,
          f > 0 ? 0 : Math.PI,
          0.04,
        );
      }
      box(x + e * (wall - 0.9), 1.4, 0, 0.06, 0.5, long * 0.54, orange);
      line(x + e * 3.5, 0, 0.22, long * 0.9, 0x8b989e); // rails
      for (const f of [-1, 1]) box(x + e * 3.5, 0.5, f * long * 0.45, 0.4, 0.6, 0.5, orange);
    }
    // The ring: two legs, its beam and the head that throws the rays
    const z = (noise("anillo", key, l) - 0.5) * long * 0.3,
      top = Math.min(tall - 0.4, 6.6);
    for (const e of [-1, 1]) {
      box(x + e * 3.4, top / 2 + 0.3, z, 0.9, top - 0.4, 3, 0xf4f6f5);
      box(x + e * 2.93, top / 2 + 0.2, z, 0.05, top - 1.4, 0.36, 0x7fdcff);
      box(x + e * 3.4, 0.5, z, 1, 0.6, 3.6, graphite);
      box(x + e * 3.87, top / 2 + 0.6, z, 0.05, top * 0.5, 1.8, orange);
    }
    box(x, top + 0.4, z, 7.8, 1.1, 3, 0xf4f6f5);
    box(x, top + 0.4, z + 1.52, 6, 0.4, 0.04, orange);
    box(x, top - 0.18, z, 5.8, 0.06, 0.36, 0x7fdcff);
    box(x + 1.4, top + 1.3, z, 2.4, 0.8, 2, 0xc7cfd1);
    line(x, z, 5.8, 0.14, 0xff5a3c);
    // Lights, cameras and barriers at both ends
    for (const f of [-1, 1]) {
      const q = f * (long / 2 + 1.6);
      for (const e of [-1, 1]) {
        box(x + e * 3.6, 1.7, q, 0.16, 3, 0.16, graphite);
        box(x + e * 3.6, 3.3, q, 0.34, 0.5, 0.34, orange, null, cylinder);
        bollard(x + e * 2.7, q + f * 0.8);
      }
      box(x, 1.1, q, 5.4, 0.16, 0.12, 0xf4f6f5);
      for (let k = 0; k < 4; k++) box(x - 2 + k * 1.33, 1.1, q, 0.6, 0.18, 0.14, 0xd8372c);
      box(x - 3.6, 4, q, 0.6, 1.1, 0.3, 0x15191c);
      box(
        x - 3.6,
        4 + (f > 0 ? 0.24 : -0.24),
        q + f * 0.17,
        0.36,
        0.36,
        0.04,
        f > 0 ? 0xff4031 : 0x42ff9b,
      );
      camera(x + 3.6, 3.9, q, [0, -f]);
      line(x - 2.4, f * (d / 4 + long / 4), 0.14, d / 2 - long / 2 - 2);
      line(x + 2.4, f * (d / 4 + long / 4), 0.14, d / 2 - long / 2 - 2);
    }
    number(l + 1, x, top + 1.5, z + 1.1, 0.9);
    light(x, 0, 14, false, 0.9);
    light(x, d / 2 - 5, 13, false, 0.6);
    // The truck inside, and the next one
    if (d > 27) {
      dock(x, z * 0.3 - 1);
      loadBox(x, 2.76, z * 0.3 - 1, `${key} ${l}`, Math.PI / 2);
    }
  }
  // Room of the images, over its own columns so that it sees the lanes
  if (!room) {
    if (name && d > 16) totem(sign, name, 0, d / 2 - 0.9);
    return;
  }
  const at = -way * (w / 2 - room / 2 - 1.6),
    two = h > 7.6,
    deep = Math.min(d * 0.5, 20),
    y0 = two ? 3.6 : 0.1;
  if (two) {
    box(at, 1.8, -deep * 0.2, room - 4, 3.4, deep * 0.5, 0xc9cdc6);
    for (const e of [-1, 1])
      for (const f of [-1, 1])
        pipe(
          ivory,
          [at + e * (room / 2 - 1.4), 0.2, f * (deep / 2 - 1)],
          [at + e * (room / 2 - 1.4), y0, f * (deep / 2 - 1)],
          0.24,
        );
    stairs([at, 0.2, deep / 2 + 4], [at, y0 + 0.2, deep / 2 + 0.6], 1.2, 0x8b989e);
    handrail(
      [
        [at - room / 2 + 1, y0 + 0.24, deep / 2 + 0.5],
        [at - 0.8, y0 + 0.24, deep / 2 + 0.5],
      ],
      0xb9c3c6,
      { toe: false },
    );
  }
  floors(at, 0, room - 1.4, deep, y0, 1, 3.8, key, {
    cells: rooms.control,
    slab: 0xf4f6f5,
    c: 0x51646f,
    out: 0.6,
  });
  box(at, y0 + 3.86, 0, room, 0.3, deep + 1.4, orange);
  rooftop(at, y0 + 4.02, 0, room - 0.6, deep + 0.8, key, { edge: 0xf4f6f5 });
  light(at, deep / 2 + 4, 13, true, 0.7);
  if (name) totem(sign, name, at, Math.min(d / 2 - 1, deep / 2 + 7));
  if (d > 40) {
    person(at + 2.4, 0.2, deep / 2 + 6, 0.6, orange);
    loadBox(at, 1.54, -d / 2 + 5, `${key} aparte`);
  }
}

// Cold store: a great white box without windows, with ribbons of ice blue across it, its machines
// and pipes on the roof, docks under a canopy and reefers that wait plugged in
export function coldstore({ w, d, h, key, name }) {
  const trucks = d >= 40,
    way = noise("frío", key) < 0.5 ? -1 : 1,
    plugs = w > 60 && d > 34 ? 14.4 : 0, // for the reefers beside it
    W = w - 4 - plugs,
    dockd = trucks ? 9 : 0, // depth of the lower hall of the docks
    D = trucks ? Math.min(48, d - 22 - dockd) : d * 0.66,
    v = -d / 2 + D / 2 + 1.2,
    u0 = plugs ? (-way * plugs) / 2 : 0,
    white = 0xf2f5f5,
    ice = [0x8fcbe0, 0x9ad4cf, 0x8db7e6][Math.floor(3 * noise("hielo", key))],
    low = Math.min(h * 0.5, 6.4),
    face = v + D / 2, // of the tall box
    front = face + dockd,
    free = d / 2 - front;
  ground(0, 0, w - 0.8, d - 0.8);
  box(u0, h / 2 + 0.1, v, W - 0.4, h - 0.2, D - 0.4, white);
  const [x0, x1, z0] = [u0 - W / 2 + 0.2, u0 + W / 2 - 0.2, v - D / 2 + 0.2];
  sheets([x0, face - 0.2], [x1, face - 0.2], 0.2, h - 0.2, white, 0xd3dcde, 4);
  sheets([x1, z0], [x0, z0], 0.2, h - 0.2, white, 0xd3dcde, 4);
  sheets([x0, z0], [x0, face - 0.2], 0.2, h - 0.2, white, 0xd3dcde, 4);
  sheets([x1, face - 0.2], [x1, z0], 0.2, h - 0.2, white, 0xd3dcde, 4);
  // Ribbons that lean, of several widths, cut by the plinth and by the kerb of the roof
  const lean = 0.42,
    tall = h - 0.9,
    run = (a, b, i) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
        turn = Math.atan2(-dv, du);
      for (
        let s = 5 + 5 * noise("cinta", key, i), k = 0;
        s < long - tall * Math.tan(lean) - 4 && k < 40;
        k++
      ) {
        const wide = [0.7, 1.9, 1.1][(k + i) % 3],
          m = s + (tall * Math.tan(lean)) / 2;
        const o = box(
          a[0] + du * m - dv * 0.16,
          tall / 2 + 0.5,
          a[1] + dv * m + du * 0.16,
          wide,
          tall / Math.cos(lean) - wide * Math.tan(lean),
          0.1,
          k % 3 === 1 ? ice : 0x3f7f9f,
        );
        o.rotation.set(0, turn, -lean, "YXZ");
        s += [2.2, 3.6, 7 + 9 * noise("hueco", key, i, k)][k % 3];
      }
    };
  run([x0, face - 0.1], [x1, face - 0.1], 0);
  run([x1, z0 - 0.1], [x0, z0 - 0.1], 1);
  run([x0 - 0.1, z0], [x0 - 0.1, face], 2);
  run([x1 + 0.1, face], [x1 + 0.1, z0], 3);
  box(u0, 0.5, v, W + 0.3, 0.8, D + 0.3, concrete);
  box(u0, h - 0.1, v, W + 0.5, 0.5, D + 0.5, 0x3f7f9f);
  box(u0, h - 0.42, v, W + 0.36, 0.1, D + 0.36, lamps);
  // Roof: condensers in lines with their pipes
  const top = h + 0.16;
  box(u0, top, v, W - 0.6, 0.06, D - 0.6, 0xc9d1d2);
  const rowsN = Math.max(1, Math.min(3, Math.floor(D / 13))),
    each = Math.max(1, Math.floor((W - 8) / 7));
  for (let r = 0; r < rowsN; r++) {
    const z = v + (r - (rowsN - 1) / 2) * 12;
    for (let i = 0; i < each; i++) {
      const x = u0 + (i - (each - 1) / 2) * 7;
      if (noise("equipo", key, r, i) < 0.2) continue;
      box(x, top + 1.35, z, 4.6, 1.5, 2.3, 0xd3dadb);
      for (const e of [-1, 1]) {
        box(x + e * 1.1, top + 2.15, z, 1.8, 0.16, 1.8, graphite, null, cylinder);
        box(x + e * 1.9, top + 0.3, z, 0.16, 0.6, 2, 0x8b989e);
      }
    }
    for (const [f, c] of [
      [1.7, 0xe2a02e],
      [2.1, 0xd3dadb],
    ])
      pipe(c, [u0 - W / 2 + 2, top + 0.7, z + f], [u0 + W / 2 - 2, top + 0.7, z + f], 0.14);
  }
  for (const f of [-0.3, 0.3])
    pipe(
      0xd3dadb,
      [u0 + way * (W / 2 - 2), top + 0.7, v + f - D / 2 + 3],
      [u0 + way * (W / 2 - 2), top + 0.7, v + f + D / 2 - 3],
      0.16,
    );
  // Lower hall with the docks under a long canopy
  if (trucks) {
    const deck = 1.25,
      z = face + dockd / 2,
      n = Math.max(2, Math.floor((W - 4) / 4.9)),
      step = (W - 2) / n,
      door = Math.min(3, low - 2.2);
    box(u0, low / 2 + 0.1, z, W, low - 0.2, dockd, 0xdfe7e9);
    box(u0, deck / 2 + 0.1, z, W + 0.34, deck, dockd + 0.3, 0x9aa5a6);
    box(u0, low + 0.1, z + 0.2, W + 0.4, 0.36, dockd + 0.6, 0x3f7f9f);
    solar(u0, low + 0.3, z, W - 2, dockd - 2);
    for (let i = 0; i < n; i++) {
      const x = u0 + (i - (n - 1) / 2) * step,
        s = noise("muelle", key, i),
        busy = free > 13 && s < 0.5;
      gateway(x, front, deck, door, white, !busy && s > 0.84);
      number(i + 1, x, deck + door + 0.85, front + 0.1, 0.6);
      for (const e of [-1, 1]) if (free > 12) line(x + e * 1.8, front + 6.6, 0.14, 11, 0xe7eeed);
      if (busy) {
        dock(x, front + 7.6);
        within(x, front + 7.6, Math.PI / 2, () => reefer(0, 1.45, 0, -1));
      }
    }
    box(u0, low - 0.6, front + 1.9, W, 0.18, 3.8, 0xf2f4f3);
    box(u0, low - 0.6, front + 3.8, W + 0.04, 0.36, 0.14, ice);
    box(u0, low - 0.76, front + 3.7, W - 0.5, 0.07, 0.1, lamps);
    for (let x = -W / 2 + 7; x < W / 2; x += 15) light(u0 + x, front + 6, 15, false, 0.8);
  }
  if (free > 5) totem(sign, name, u0 - way * (W / 2 - 4), d / 2 - 1);
  // Room of the machines and the reefers at their sockets
  if (plugs) {
    const x = way * (w / 2 - plugs / 2 - 0.6),
      back = -d / 2 + 1.4;
    box(x, 2.6, back + 4, plugs - 3, 5, 8, 0xc9d1d2);
    box(x, 5.2, back + 4, plugs - 2.4, 0.3, 8.6, 0x3f7f9f);
    for (const e of [-1, 1]) {
      pipe(0xd3dadb, [x + e * 2, 5, back + 4], [x + e * 2, 7.6, back + 4], 0.36);
      box(x + e * 2, 7.7, back + 4, 1.1, 0.16, 1.1, graphite, null, cylinder);
      box(x + e * 3, 1.4, back + 8.06, 1.8, 2.4, 0.1, 0x3f7f9f);
    }
    for (const [f, c] of [
      [0, 0xe2a02e],
      [0.5, 0xd3dadb],
    ])
      pipe(
        c,
        [x - way * (plugs / 2 - 1), 4.2, back + 2 + f],
        [u0 + way * (W / 2 + 0.1), 4.2, back + 2 + f],
        0.16,
      );
    const n = Math.max(0, Math.floor((d - 19) / 3.6));
    for (let i = 0; i < n; i++) {
      const z = back + 11.6 + i * 3.6,
        s = noise("enchufe", key, i);
      box(x - way * 6.7, 1.1, z + 1.5, 0.3, 1.8, 0.5, 0x3f7f9f);
      if (s < 0.2) continue;
      reefer(x + way * 0.2, 0.3, z, -way);
      if (s > 0.6) reefer(x + way * 0.2, 3.22, z, -way);
    }
    light(x, 2, 15, false, 0.8);
  }
}

// Container that is being repaired on its trestles, with a panel out and the sparks of a welder
function patient(u, v, c, key) {
  for (const e of [-1, 1]) box(u + e * 4.4, 0.55, v, 0.3, 0.8, 2.6, yellow);
  box(u, 2.25, v, 12.1, 2.56, 2.44, c);
  const gap = Math.floor(6 * noise("hueco", key));
  for (let k = 0; k < 10; k++) {
    const x = u + (k - 4.5) * 1.18;
    box(x, 2.25, v + 1.24, 0.6, 2.2, 0.08, k === gap + 1 || k === gap + 2 ? 0x9a4a34 : c);
  }
  box(u + (gap - 3) * 1.18, 2.25, v + 1.27, 2, 1.7, 0.05, 0x2b3238);
  person(u + (gap - 3) * 1.18 + 0.6, 0.24, v + 2.45, Math.PI, 0x2f6ea3);
  box(u + (gap - 3) * 1.18, 1.7, v + 1.5, 0.12, 0.12, 0.12, lamps);
}
// Tunnels where containers are washed, with their brushes and their mist, a shed open to the front
// where they are repaired, the ones that wait and the tanks that clean the water
export function wash({ w, d, h, key, name }) {
  const way = noise("agua", key) < 0.5 ? -1 : 1,
    tunnels = w > 60 ? 3 : w > 30 ? 2 : 1,
    pitch = 6.8,
    T = tunnels * pitch, // width of them all
    tall = Math.min(h - 0.4, 6.8),
    long = Math.min(18, d * 0.42),
    aqua = 0x1f8fb0,
    u0 = -way * (w / 2 - T / 2 - 2),
    z0 = Math.min(d / 2 - long / 2 - 8, 0),
    front = z0 + long / 2;
  ground(0, 0, w - 0.8, d - 0.8, 0x74828a);
  for (let i = 0; i <= tunnels; i++) {
    const x = u0 + (i - tunnels / 2) * pitch;
    // Walls of clear sheets between blue frames
    for (let k = 0; k <= 4; k++)
      box(x, tall / 2 + 0.1, z0 + (k / 4 - 0.5) * long, 0.4, tall, 0.4, aqua);
    box(x, 0.8, z0, 0.3, 1.3, long, 0xd5dbdb);
    box(x, tall * 0.56, z0, 0.1, tall - 2.4, long, clear);
  }
  for (let k = 0; k <= 4; k++)
    box(u0, tall + 0.1, z0 + (k / 4 - 0.5) * long, T + 0.4, 0.5, 0.4, aqua);
  box(u0, tall + 0.42, z0, T + 1, 0.16, long + 1.2, 0xf1f4f3);
  for (const e of [-1, 1]) box(u0, tall + 0.4, z0 + e * (long / 2 + 0.6), T + 1.1, 0.8, 0.16, aqua);
  solar(u0, tall + 0.5, z0, T - 1, long - 2);
  for (let i = 0; i < tunnels; i++) {
    const x = u0 + (i - (tunnels - 1) / 2) * pitch;
    number(i + 1, x, tall + 0.42, front + 0.7, 0.66);
    box(x, 0.25, z0, 3.6, 0.04, long - 1, 0x5fa9bf); // water on the floor
    for (const f of [-0.34, 0, 0.34]) {
      box(x, tall - 0.3, z0 + f * long, 2.6, 0.06, 0.2, lamps);
      // Arch of nozzles and the mist it throws
      for (const e of [-1, 1]) {
        pipe(
          0xd3dadb,
          [x + e * 2.4, 0.4, z0 + f * long + 1],
          [x + e * 2.4, tall - 0.9, z0 + f * long + 1],
          0.07,
        );
        if (f <= 0) box(x + e * 1.9, tall * 0.46, z0 + f * long + 1, 0.9, tall * 0.66, 0.5, clear);
      }
      pipe(
        0xd3dadb,
        [x - 2.4, tall - 0.9, z0 + f * long + 1],
        [x + 2.4, tall - 0.9, z0 + f * long + 1],
        0.07,
      );
    }
    // Brushes at the way out
    for (const e of [-1, 1]) {
      box(
        x + e * 1.95,
        tall * 0.48,
        front - 1.2,
        1.15,
        tall - 2,
        1.15,
        i % 2 ? 0xe2682f : 0x2f6ea3,
        null,
        cylinder,
      );
      box(x + e * 1.95, tall * 0.48, front - 1.2, 0.2, tall - 1, 0.2, graphite, null, cylinder);
    }
    for (const e of [-1, 1])
      for (const f of [-1, 1]) bollard(x + e * 2.7, z0 + f * (long / 2 + 1.4));
    for (const e of [-1, 1]) line(x + e * 1.9, (front + 1.6 + d / 2) / 2, 0.14, d / 2 - front - 3);
    const s = noise("lavado", key, i);
    if (d > 40 && s < 0.75) {
      const z = s < 0.4 ? z0 - 1 : front + 8;
      dock(x, Math.min(z, d / 2 - 11));
      loadBox(x, 2.76, Math.min(z, d / 2 - 11), `${key} ${i}`, Math.PI / 2);
    }
    light(x, front + 3, 12, false, 0.7);
  }
  // Tanks that clean the water, behind the tunnels
  const room = z0 - long / 2 + d / 2;
  if (room > 6) {
    const size = Math.min(4.4, room - 2.6);
    for (let i = 0; i < Math.min(4, Math.floor(T / (size + 0.8))); i++) {
      const x = u0 - T / 2 + size / 2 + i * (size + 0.8),
        up = Math.min(h - 0.6, 5.4 - i * 0.7);
      disc(x, 0.2, -d / 2 + size / 2 + 1.2, size, up, size, i % 2 ? 0x8fc6dc : 0xe9f1f4);
      disc(x, up + 0.2, -d / 2 + size / 2 + 1.2, size + 0.2, 0.16, size + 0.2, aqua);
      pipe(aqua, [x, 0.8, -d / 2 + size + 1], [x, 0.8, z0 - long / 2], 0.14);
    }
  }
  // Shed where they are repaired: columns, a roof that leans and three bays
  const S = w - T - 7,
    sx = way * (w / 2 - S / 2 - 1.6);
  if (S > 15) {
    const deep = Math.min(d * 0.44, 26),
      sz = -d / 2 + deep / 2 + 1.6,
      bays = Math.max(1, Math.floor(S / 14.4)),
      bw = S / bays,
      up = Math.min(h - 0.6, 8.6),
      face = sz + deep / 2;
    box(sx, up * 0.42, sz - deep / 2 + 0.2, S, up * 0.84, 0.3, 0x51707f);
    for (const e of [-1, 1])
      box(sx + e * (S / 2 - 0.1), up * 0.42, sz - deep * 0.2, 0.3, up * 0.84, deep * 0.6, 0x51707f);
    box(sx, 0.24, sz, S - 0.6, 0.06, deep, 0xb4bbb8);
    const slope = Math.atan2(up * 0.16, deep);
    box(
      sx,
      up * 0.92 + 0.2,
      sz + 0.4,
      S + 0.8,
      0.22,
      (deep + 2) / Math.cos(slope),
      0xe4eae9,
    ).rotation.x = -slope;
    // Strips of light and fans on it
    const over = (z) => up * 0.92 + 0.2 + (z - sz - 0.4) * Math.tan(slope);
    for (let i = 0; i < bays; i++)
      for (const f of [-0.25, 0.25]) {
        const x = sx + (i - (bays - 1) / 2 + f) * bw;
        box(x, over(sz) + 0.13, sz, 1.6, 0.1, deep * 0.74, 0x9fc4d2).rotation.x = -slope;
        if (f > 0) {
          box(
            x - bw / 4,
            over(sz - deep / 4) + 0.5,
            sz - deep / 4,
            1.5,
            0.9,
            1.5,
            0xb9c4c8,
            null,
            cylinder,
          );
          box(
            x - bw / 4,
            over(sz - deep / 4) + 1,
            sz - deep / 4,
            1.9,
            0.2,
            1.9,
            0x8f9da4,
            null,
            cylinder,
          );
        }
      }
    box(sx, up + 0.2, face + 1.4, S + 0.9, 0.7, 0.2, yellow);
    box(sx, up - 0.2, face + 1.34, S, 0.08, 0.1, lamps);
    for (let i = 0; i <= bays; i++) {
      const x = sx + (i / bays - 0.5) * (S - 0.6);
      for (const f of [0.5, 0])
        box(x, up * (0.44 + f * 0.08), sz + f * deep, 0.44, up * (0.88 + f * 0.16), 0.5, 0xd5dbdb);
      beam([x, up * 0.84, sz - deep / 2], [x, up * 0.99, face + 1], 0.34, 0xd5dbdb);
    }
    const paints = [0x2d6a8f, 0xa8442f, 0xd9772b, 0x4d7f58, 0x7b8a92, 0xe4e1d6];
    for (let i = 0; i < bays; i++) {
      const x = sx + (i - (bays - 1) / 2) * bw,
        rows2 = Math.max(1, Math.min(3, Math.floor((deep - 3) / 6.4)));
      for (let r = 0; r < rows2; r++)
        if (bw > 13.4 && noise("taller", key, i, r) < 0.86)
          patient(
            x,
            face - 2.6 - r * 6.4,
            paints[Math.floor(6 * noise("chapa", key, i, r))],
            `${key} ${i} ${r}`,
          );
      for (const f of [0.2, -0.24]) box(x, up * 0.88, sz + f * deep, bw * 0.5, 0.1, 0.4, lamps);
      light(x, face + 1, 13, true, 0.8);
      number(i + 1, x, up + 0.2, face + 1.52, 0.56);
    }
    // Racks with doors and panels against the back wall
    for (let i = 0; i < Math.floor(S / 5); i++) {
      const x = sx - S / 2 + 3 + i * 5;
      for (let k = 0; k < 4; k++)
        box(x + k * 0.5, 1.5, sz - deep / 2 + 1.1, 0.12, 2.4, 1.4, paints[(i + k) % 6]);
      box(x + 0.75, 0.4, sz - deep / 2 + 1.1, 2.4, 0.2, 1.6, graphite);
    }
    // The ones that wait outside, two high, and the forklift that brings them
    const free = d / 2 - face - 2;
    if (free > 12) {
      const n = Math.max(1, Math.floor((S - 6) / 13.4)),
        lines = Math.max(1, Math.floor((free - 9) / 3.2));
      for (let i = 0; i < n; i++)
        for (let l = 0; l < Math.min(3, lines); l++) {
          const s = noise("espera", key, i, l),
            x = sx + way * (S / 2 - 7 - i * 13.4),
            z = d / 2 - 2.4 - l * 2.8;
          loadBox(x, 1.54, z, `${key} e${i}${l}`);
          if (s < 0.7) loadBox(x, 4.2, z, `${key} f${i}${l}`);
        }
      forklift(sx - way * (S / 2 - 5), d / 2 - 6, 2.2);
      person(sx - way * (S / 2 - 8), 0.24, d / 2 - 7.4, -1.8);
    }
  }
  if (name && d > 18) totem(sign, name, u0, d / 2 - 0.9);
  glazing(
    [u0 + way * (T / 2 + 0.6), front - 6],
    [u0 + way * (T / 2 + 3.4), front - 6],
    0.4,
    2.4,
    `${key} c`,
    { cells: rooms.control },
  );
  box(u0 + way * (T / 2 + 2), 1.6, front - 7.4, 2.8, 2.8, 2.7, ivory);
  box(u0 + way * (T / 2 + 2), 3.1, front - 7.2, 3.4, 0.2, 3.4, aqua);
}
