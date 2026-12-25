// Buildings where people work at a desk: headquarters, terraces and control tower. Each function draws
// one in a plot of w by d metres, with its front to +v and up to h metres tall.
import * as T from "three";
import { noise } from "../../model/noise.js";
import { graphite, ivory, leaf, navy, teal } from "../gates/parts.js";
import { beam, box, cylinder, sign } from "../kit.js";
import { handrail, pipe } from "../makers/parts.js";
import { lamps } from "../stage.js";
import {
  around,
  entry,
  floors,
  forecourt,
  glazing,
  light,
  pane,
  rooftop,
  rooms,
  solar,
  totem,
  wood,
} from "./site.js";

// Storeys that fit under h metres and how tall each one is
const storeys = (h) => {
  const n = Math.max(1, Math.floor((h - 0.7) / 3.5));
  return [n, Math.min(4.2, (h - 0.7) / n)];
};
// Where the building stands in its plot, with the depth that is left for its forecourt
const seat = (d, deep) => {
  const D = Math.min(deep, Math.max(d - 12, d * 0.62));
  return { D, v: -d / 2 + D / 2 + Math.min(3, (d - D) * 0.25) };
};
// Fills what is left between the front of a building at `v` and the edge of the plot
const apron = (w, v, d, key) => forecourt(0, (v + d / 2) / 2, w, d / 2 - v, key);

// Blocks of glass, one on another, each shifted from the one below, over a lobby set back from the
// front
export function headquarters({ w, d, h, key, name }) {
  const { D, v } = seat(d, 27),
    W = w - Math.min(8, w * 0.16),
    [n, high] = storeys(h),
    deep = D - (n > 2 ? 3.4 : 0),
    fin = 0.28;
  // The blocks: two storeys each, three when there are many
  const y0 = high + 0.1,
    lobby = n > 1 ? 1 : 0,
    rest = n - lobby,
    each = rest > 5 ? 3 : 2,
    blocks = Math.ceil(rest / each),
    way = noise("sede", key) < 0.5 ? -1 : 1,
    // Of the first block: how far to a side it goes and its width
    slide = blocks > 1 ? way * Math.min(2.6, W * 0.05) : 0,
    first = W - (blocks > 1 ? Math.min(5.2, W * 0.1) : 0);
  // Lobby, under the first block, and the columns that hold it
  if (lobby) {
    const [lw, ld] = [first - Math.min(9, first * 0.22), deep - Math.min(5, deep * 0.25)];
    box(slide, y0 / 2, v, lw - 0.1, y0, ld - 0.1, 0x3a4a54);
    around(slide, v, lw, ld, (a, b, _, i) =>
      glazing(a, b, 0.2, high - 0.2, `${key} v${i}`, {
        cells: i % 2 ? rooms.office : rooms.lobby,
        bay: 3.6,
        c: 0xd5dbdb,
      }),
    );
    const m = Math.max(1, Math.round((first - 2) / 9));
    for (let k = 0; k <= m; k++)
      for (const e of [-1, 1])
        pipe(
          ivory,
          [slide + (k / m - 0.5) * (first - 2), 0.2, v + e * (deep / 2 - 0.8)],
          [slide + (k / m - 0.5) * (first - 2), high, v + e * (deep / 2 - 0.8)],
          0.24,
        );
  }
  let y = lobby * high,
    top = null;
  for (let k = 0; k < blocks; k++) {
    const count = Math.min(each, rest - k * each),
      out = blocks > 1 || lobby ? [0, 1.7, -0.6][k % 3] : 0,
      bw = first - (k === blocks - 1 && k > 1 ? W * 0.22 : 0),
      u = (k % 2 ? -slide : slide) + (k === blocks - 1 && k > 1 ? -way * W * 0.08 : 0),
      tall = count * high,
      c = k % 2 ? 0x2c4452 : ivory;
    floors(u, v + out, bw, deep, y + 0.1, count, high, `${key} b${k}`, {
      fin,
      out: 0.12,
      slab: k % 2 ? 0x51646f : 0xd9dfde,
      c: k % 2 ? 0x8b9ba3 : graphite,
    });
    // Frame that goes around the block and stands out on the front and the back
    for (const e of [-1, 1]) {
      box(u, y + 0.12 + (e > 0 ? tall : 0), v + out, bw + 1.5, 0.55, deep + 1.7, c);
      for (const f of [-1, 1])
        box(
          u + e * (bw / 2 + 0.3),
          y + tall / 2 + 0.1,
          v + out + f * (deep / 2 - 0.1),
          0.9,
          tall,
          1.9,
          c,
        );
    }
    box(u, y - 0.2, v + out, bw + 1.2, 0.08, deep + 1.4, wood); // seen from below
    // Terrace on what this block leaves free of the one below
    if (top)
      for (const e of [-1, 1]) {
        const edge = top.u + (e * top.w) / 2,
          free = e * (edge - u) - bw / 2;
        if (free < 2.2) continue;
        liftPlanter(edge - e * 1, y + 0.4, top.v, 1, deep - 4);
        const x = edge + e * 0.5;
        handrail(
          [
            [x, y + 0.4, top.v + deep / 2 + 0.6],
            [x, y + 0.4, top.v - deep / 2 - 0.6],
          ],
          0xb9c3c6,
          { toe: false, every: 2.4 },
        );
      }
    if (k || lobby) box(u, y - 0.19, v + out + deep / 2 - 0.6, bw - 1, 0.05, 0.2, lamps);
    top = { u, w: bw, v: v + out, y: y + tall };
    y += tall;
  }
  rooftop(top.u, y + 0.4, top.v, top.w + 1.4, deep + 1.6, key, {});
  const face = v + (lobby ? (deep - Math.min(5, deep * 0.25)) / 2 : deep / 2);
  if (W > 14) {
    entry(slide, face, Math.min(7, W * 0.3), Math.min(3.2, high - 0.5));
    if (lobby && D > 14) box(slide, 0.24, face + 5.5, 9, 0.05, 7, 0xd8d3c4);
  }
  for (const e of [-1, 1]) if (lobby) light(e * W * 0.3, v + deep / 2 + 3, 16, true, 0.6);
  apron(w - 3, v + deep / 2 + 3.4, d, key);
  if (d / 2 - v - deep / 2 > 6) totem(sign, name, Math.min(w / 2 - 4, 13), v + deep / 2 + 4.6);
}

// Each floor steps back from the one below and leaves a garden on its roof. A tall hall of glass cuts
// them through.
export function terraces({ w, d, h, key, name }) {
  const { D, v } = seat(d, 32),
    W = w - Math.min(8, w * 0.16),
    [n, high] = storeys(h),
    // How much each floor steps back, so that the last one keeps a third of the depth
    step = n > 1 ? Math.min(4, (D * 0.62) / (n - 1)) : 0,
    back = v - D / 2,
    way = noise("terrazas", key) < 0.5 ? -1 : 1,
    side = n > 1 ? Math.min(4.2, (W * 0.34) / (n - 1)) : 0,
    hall = Math.min(8, W * 0.18), // width of the hall
    at = -way * W * 0.16;
  for (let k = 0; k < n; k++) {
    const deep = D - k * step,
      wide = W - k * side,
      u = (-way * (W - wide)) / 2,
      mid = back + deep / 2,
      y = k * high + 0.1;
    floors(u, mid, wide - 1.4, deep - 1.4, y, 1, high, `${key} ${k}`, {
      out: 0,
      slab: 0xdfe3de,
      c: 0x3a4a54,
    });
    // Slab of the floor above with its wooden edge, and the planters on it
    const top = y + high;
    box(u, top + 0.12, mid, wide, 0.42, deep, 0xf0f2ee);
    box(u, top - 0.13, mid, wide - 0.5, 0.1, deep - 0.5, wood);
    if (k === n - 1) {
      rooftop(u, top + 0.3, mid, wide, deep, key);
      continue;
    }
    const front = back + deep,
      m = Math.max(1, Math.round(wide / 9));
    if (step < 1.8) continue;
    for (let i = 0; i < m; i++) {
      const x = u + ((i + 0.5) / m - 0.5) * wide;
      if (Math.abs(x - at) < hall / 2 + wide / m / 2) continue;
      liftPlanter(x, top + 0.28, front - 0.85, wide / m - 0.5, 1.2);
      if (noise("bancal", key, k, i) < 0.55 && step > 2.6)
        smallTree(x + 1, top + 0.8, front - 0.9, 2.2 + noise("copa", key, k, i));
    }
    handrail(
      [
        [u - wide / 2 + 0.15, top + 0.33, front - 0.12],
        [u + wide / 2 - 0.15, top + 0.33, front - 0.12],
      ],
      0xc9d2d3,
      { toe: false, every: 2.4 },
    );
    // Garden at the end that the floor above leaves free
    if (side > 2.4) {
      const x = u + (way * (wide - side)) / 2;
      liftPlanter(x + way * 0.5, top + 0.28, mid - step / 2, side - 1.6, deep - step - 2);
      const edge = u + way * (wide / 2 - 0.12);
      handrail(
        [
          [edge, top + 0.33, front - 0.15],
          [edge, top + 0.33, back + 0.3],
        ],
        0xc9d2d3,
        { toe: false, every: 2.4 },
      );
    }
  }
  // The hall, whose glass leans back with the floors
  if (n > 1 && hall > 3.4) {
    const y1 = n * high + 0.4,
      z0 = v + D / 2 + 0.5,
      z1 = back + D - (n - 1) * step + 0.4,
      m = Math.max(2, Math.round(y1 / 2.4));
    for (let i = 0; i < m; i++) {
      const [a, b] = [i / m, (i + 1) / m],
        z = z0 + (z1 - z0) * a;
      for (const f of [-1, 1])
        pane(
          [at + (f * hall) / 4 - hall / 4, z],
          [at + (f * hall) / 4 + hall / 4, z],
          0.2 + y1 * a,
          0.2 + y1 * b,
          i < 2 ? 5 : [2, 5, 1][i % 3],
          (z1 - z0) * (b - a),
        );
      beam(
        [at - hall / 2, 0.2 + y1 * a, z + 0.05],
        [at + hall / 2, 0.2 + y1 * a, z + 0.05],
        0.12,
        ivory,
      );
    }
    for (const e of [-1, 0, 1])
      beam(
        [at + (e * hall) / 2, 0.2, z0 + 0.04],
        [at + (e * hall) / 2, 0.2 + y1, z1 + 0.04],
        e ? 0.3 : 0.12,
        ivory,
      );
    // Its two sides
    for (const e of [-1, 1])
      for (let k = 0; k < n; k++) {
        const y = k * high,
          deep = ((z0 - z1) * (n - k)) / n;
        box(
          at + e * (hall / 2 - 0.08),
          y + high / 2 + 0.1,
          z1 + deep / 2 - 0.4,
          0.1,
          high,
          Math.max(0.2, deep - 1),
          0x7d9aa6,
        );
      }
    light(at, z0 - 2, 14, true, 0.6);
    entry(at, z0, Math.min(5, hall - 1), Math.min(3, high - 0.5));
  } else if (W > 14) entry(at, v + D / 2 - 0.7, 4, Math.min(3, high - 0.4));
  for (const e of [-1, 1]) light(e * W * 0.36, v + D / 2 + 3, 15, true, 0.55);
  apron(w - 3, v + D / 2 + 3.8, d, key);
  if (d / 2 - v - D / 2 > 6)
    totem(
      sign,
      name,
      Math.max(-w / 2 + 4, Math.min(w / 2 - 4, at + hall / 2 + 7)),
      v + D / 2 + 4.6,
    );
}
const liftPlanter = (x, y, z, w, d) => {
  if (w < 0.8 || d < 0.8) return;
  box(x, y + 0.25, z, w, 0.5, d, 0xb9b3a4);
  const [a, b] = [Math.max(1, Math.round(w / 1.6)), Math.max(1, Math.round(d / 1.6))];
  for (let i = 0; i < a; i++)
    for (let j = 0; j < b; j++) {
      const s = 0.8 + 0.6 * noise("jardinera", x.toFixed(1), y.toFixed(1), i, j);
      box(
        x + ((i + 0.5) / a - 0.5) * w,
        y + 0.55,
        z + ((j + 0.5) / b - 0.5) * d,
        s * 1.3,
        s,
        s * 1.2,
        [0x4c7a55, 0x64904f, 0x3c6b55, 0x7f9a50][Math.floor(4 * ((s * 7) % 1))],
        null,
        leaf,
      ).rotation.y = 7 * s;
    }
};
const smallTree = (x, y, z, h) => {
  box(x, y + h * 0.3, z, 0.1, h * 0.6, 0.1, 0x665145, null, cylinder);
  box(x, y + h * 0.75, z, h * 0.62, h * 0.6, h * 0.62, 0x4d8156, null, leaf);
};

// Tower with its cabin of leaning glass over a low building of operations. `lone` leaves the tower out,
// as only one looks over each row of buildings.
export function tower({ w, d, h, key, name, lone }) {
  const { D, v } = seat(d, 26),
    W = w - Math.min(8, w * 0.16),
    tall = h >= 13 && !lone,
    cab = Math.min(4, h * 0.2), // height of the glass of the cabin
    r = Math.min(4.2, D * 0.26, h * 0.13 + 1.6), // radius of the shaft
    base = tall ? Math.min(2, Math.max(1, Math.floor(h / 13))) : Math.min(3, storeys(h)[0]),
    high = tall ? 3.8 : Math.min(4.2, storeys(h)[1]),
    at = tall ? -W / 2 + Math.max(r + 3, W * 0.24) : 0,
    z = v + D / 2 - r - 2.2;
  // Operations: rooms of screens below and offices above
  const deep = tall ? D - 3 : D,
    mid = v - (D - deep) / 2;
  floors(0, mid, W, deep, 0.1, base, high, key, {
    cells: tall ? [7, 0, 3, 1, 7, 4] : rooms.office,
    slab: 0xdfe4e3,
    out: 0.5,
    fin: 0.4,
    c: 0x51646f,
  });
  const roof = base * high + 0.4;
  rooftop(W * (tall ? 0.16 : 0), roof, mid, W * (tall ? 0.66 : 1), deep, key);
  if (tall && W > 24)
    box(-W / 2 + W * 0.085, roof + 0.03, mid, W * 0.16, 0.06, deep - 0.5, 0xa7afad);
  if (tall) {
    const y0 = h - cab - 2.4; // floor of the cabin
    const drum = (y, wide, high, c) => box(at, y, z, 2 * wide, high, 2 * wide, c, null, round);
    drum(y0 / 2, r, y0, 0xdde2e0);
    // Joints of the concrete, the strip of glass of the stairs and its fins
    for (let y = 3.6; y < y0 - 2; y += 3.6) drum(y, r + 0.03, 0.09, 0xb4bcba);
    for (const e of [-1, 1]) box(at + e * 1.15, y0 / 2, z + r * 0.92, 0.3, y0 - 0.4, 0.9, teal);
    for (let y = 0.4; y < y0 - 1; y += 2.4)
      pane([at - 1, z + r + 0.02], [at + 1, z + r + 0.02], y, Math.min(y + 2.3, y0 - 0.3), 5);
    // The rooms under the cabin, with a gallery around them
    box(at, y0 - 1.5, z, 2 * r * 1.12, 2.4, 2 * r * 1.12, navy, null, flare);
    drum(y0 - 0.1, r * 1.62, 0.32, ivory);
    ring(at, y0 + 0.06, z, r * 1.56);
    // Cabin of twelve faces that lean outwards
    const [low, up] = [r * 1.22, r * 1.42];
    for (let i = 0; i < 12; i++) {
      const [a, b] = [(i / 12) * 2 * Math.PI, ((i + 1) / 12) * 2 * Math.PI],
        on = (t, q) => [at + Math.sin(t) * q, z + Math.cos(t) * q],
        half = Math.sin(Math.PI / 12);
      pane(
        on(a, low),
        on(b, low),
        y0 + 0.9,
        y0 + cab,
        7,
        (up - low) * Math.cos(Math.PI / 12),
        (up - low) * half,
      );
      const [p, q] = [on(a, low + 0.03), on(a, up + 0.03)];
      beam([p[0], y0 + 0.1, p[1]], [q[0], y0 + cab, q[1]], 0.16, graphite);
    }
    drum(y0 + 0.5, low + 0.05, 0.84, ivory);
    drum(y0 + cab / 2 + 0.4, low * 0.55, cab - 0.9, 0x1b2c38);
    drum(y0 + cab + 0.2, up + 0.75, 0.42, ivory);
    drum(y0 + cab - 0.04, up + 0.3, 0.06, lamps);
    drum(y0 + cab + 0.62, up * 0.72, 0.5, 0xb9c3c6);
    // Radar, antennas and the red light
    const y = y0 + cab + 0.86;
    pipe(0xc9d1d1, [at, y, z], [at, y + 1.1, z], 0.16);
    box(at, y + 1.25, z, 3.4, 0.36, 0.3, 0xf2f4f3).rotation.y = 0.6;
    for (const [e, f, m] of [
      [0.5, 0.3, 2.6],
      [-0.55, 0.2, 1.9],
      [0.1, -0.6, 2.2],
    ]) {
      pipe(0xe9eeee, [at + e * up, y - 0.2, z + f * up], [at + e * up, y + m, z + f * up], 0.05);
      box(
        at + e * up,
        y + m,
        z + f * up,
        0.2,
        0.26,
        0.2,
        m > 2.5 ? 0xff4031 : 0xe9eeee,
        null,
        cylinder,
      );
    }
    box(at - 0.5 * up, y + 0.4, z - 0.5 * up, 1.1, 1.1, 1.1, 0xf2f4f3, null, ball);
  }
  const door = tall ? Math.min(W / 2 - 4, at + r + 8) : 0;
  if (W > 14) entry(door, mid + deep / 2, 4.6, Math.min(3, high - 0.4));
  for (const e of [-1, 1]) light(e * W * 0.33, v + D / 2 + 3, 15, true, 0.55);
  apron(w - 3, v + D / 2 + 3.4, d, key);
  if (d / 2 - v - D / 2 > 6) totem(sign, name, Math.min(w / 2 - 4, door + 7), v + D / 2 + 4.6);
}
const round = new T.CylinderGeometry(0.5, 0.5, 1, 24),
  flare = new T.CylinderGeometry(0.72, 0.45, 1, 24),
  ball = new T.SphereGeometry(0.5, 14, 10);
// Handrail around a gallery of radius r
function ring(x, y, z, r) {
  const p = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * 2 * Math.PI;
    return [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
  });
  handrail(p, 0xc9d2d3, { toe: false, every: 1.8 });
}
// For the smallest plots: a pavilion of glass and coloured metal under a roof that flies over it
export function pavilion({ w, d, h, key, accent }) {
  const [W, D] = [w - Math.min(2.4, w * 0.2), d - Math.min(2.4, d * 0.2)],
    [n, high] = h < 4.5 ? [1, h - 0.5] : storeys(h);
  box(0, (n * high) / 2 + 0.2, 0, W, n * high, D, ivory);
  for (let k = 0; k < n; k++) {
    const y = k * high + 0.35;
    around(0, 0, W, D, (a, b, long, i) => {
      if (i === 0)
        glazing(
          [a[0] + 0.5, a[1] + 0.03],
          [b[0] - 0.5, b[1] + 0.03],
          y,
          high - 0.7,
          `${key} ${k}`,
          { bay: 2.2 },
        );
      else if (long > 5) {
        // A narrow window on the other walls
        const [u, v] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
        pane(
          [u - du * 1.4 - dv * 0.04, v - dv * 1.4 + du * 0.04],
          [u + du * 1.4 - dv * 0.04, v + dv * 1.4 + du * 0.04],
          y + 0.6,
          y + high - 1,
          3,
        );
      }
    });
    if (k) box(0, y - 0.22, D / 2 + 0.1, W, 0.3, 0.24, accent);
  }
  const top = n * high + 0.3;
  box(0, top + 0.06, 0.3, W + 1, 0.26, D + 1.4, graphite);
  box(0, top - 0.1, 0.3, W + 0.8, 0.06, D + 1.2, wood);
  for (const e of [-1, 1]) box(e * (W / 2 - 0.2), top / 2, D / 2 + 0.06, 0.34, top, 0.16, accent);
  box(
    W * 0.12,
    top + 0.55,
    -D * 0.12,
    Math.min(2.4, W * 0.4),
    0.7,
    Math.min(1.5, D * 0.4),
    0xc7cfd1,
  );
  if (W > 9 && D > 6) solar(-W * 0.2, top + 0.15, D * 0.12, W * 0.45, D * 0.5);
  box(0, top - 0.16, D / 2 + 0.6, W * 0.7, 0.05, 0.12, lamps);
  light(0, D / 2 + 1, Math.min(10, W), true, 0.55);
}
