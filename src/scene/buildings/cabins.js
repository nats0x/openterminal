// Offices made of boxes that come on a lorry: the ones of containers and the site cabins. As those
// of offices.js, each function draws one in a plot of w by d metres, with its front to +v and up to
// h metres tall.
import { noise } from "../../model/noise.js";
import { graphite, ivory, person, planter, tree } from "../gates/parts.js";
import { beam, box, cylinder, sign } from "../kit.js";
import { handrail, stairs } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { liftPlanter, seat } from "./offices.js";
import { round, spire } from "./shapes.js";
import {
  concrete,
  garden,
  lamppost,
  light,
  pane,
  row,
  solar,
  totem,
  within,
  wood,
} from "./site.js";

const [L, B, H] = [12.2, 2.5, 2.85]; // a container of 40 ft and the height of a floor of them
// Container turned into rooms, on y, along u of a frame at u, v turned by `angle`. `glazed` says
// which of its walls are of glass: the ends at -u and +u and the sides at +v and -v.
export function room(u, y, v, angle, c, key, glazed) {
  within(u, v, angle, () => {
    const mid = y + H / 2,
      [l, b] = [L / 2 - 0.05, B / 2 - 0.02];
    box(0, mid, 0, 2 * l - 0.1, H - 0.2, 2 * b - 0.1, c);
    for (const e of [-1, 1])
      for (const f of [-1, 1]) box(e * (l - 0.09), mid, f * (b - 0.09), 0.2, H - 0.06, 0.2, c);
    for (const t of [0.14, H - 0.12])
      for (const f of [-1, 1]) box(0, y + t, f * (b - 0.03), 2 * l, 0.2, 0.1, c);
    const cell = (k) => Math.floor(5 * noise("caja", key, k)),
      [y0, y1] = [y + 0.3, y + H - 0.28];
    for (const [k, on] of glazed.entries()) {
      if (k < 2) {
        const [e, x] = [k ? 1 : -1, (k ? 1 : -1) * (l + 0.02)];
        for (const t of [0.14, H - 0.12]) box(x, y + t, 0, 0.1, 0.2, 2 * b, c);
        if (on) pane([x, e * (b - 0.2)], [x, -e * (b - 0.2)], y0, y1, cell(k));
        else for (const f of [-0.7, 0, 0.7]) box(x, mid, f, 0.08, H - 0.5, 0.36, c);
        continue;
      }
      const f = k === 2 ? 1 : -1,
        z = f * (b + 0.02);
      if (on)
        for (let i = 0; i < 4; i++) {
          const x = (i - 1.5) * 2.9;
          pane([x - f * 1.35, z], [x + f * 1.35, z], y0, y1, cell(k + i));
        }
      else
        for (let i = 0; i < 11; i++) box((i - 5) * 1.05, mid, z - f * 0.04, 0.5, H - 0.5, 0.07, c);
    }
  });
}
// Table with its parasol, on y
export function parasol(u, y, v, c) {
  box(u, y + 0.72, v, 1.1, 0.06, 1.1, ivory, null, cylinder);
  box(u, y + 1.2, v, 0.07, 2.4, 0.07, graphite, null, cylinder);
  box(u, y + 2.45, v, 2.6, 0.55, 2.6, c, null, spire);
  for (const [a, b] of [
    [0.9, 0],
    [-0.9, 0],
    [0, 0.9],
    [0, -0.9],
  ])
    box(u + a, y + 0.42, v + b, 0.42, 0.08, 0.42, wood);
}

// Containers of many colours stacked across one another, with glass at their ends and terraces on
// them
export function stacked({ w, d, h, key, name }) {
  const { D, v } = seat(d, 26),
    W = w - Math.min(5, w * 0.12),
    paints = [0x1f7f86, 0xd9772b, 0xe4e1d6, 0x2d4c66, 0xd6ab36, 0xa63d33, 0x6f8b57],
    colour = (...k) => paints[Math.floor(7 * noise("color", key, ...k))],
    many = Math.max(1, Math.min(6, Math.floor(W / (L + 2)))),
    step = many > 1 ? (W - L) / (many - 1) : 0,
    rows = Math.max(2, Math.min(5, Math.floor(D / B) - 1)),
    n = Math.max(1, Math.min(5, Math.floor((h - 0.4) / H))),
    deep = rows * B,
    back = v - D / 2 + 1,
    front = back + deep,
    y = (k) => 0.25 + k * H;
  for (let i = 0; i < many; i++) {
    const u = many > 1 ? (i - (many - 1) / 2) * step : 0,
      // How many floors this one has: the tallest is not always in the same place.
      tall = Math.max(1, n - ((i + Math.floor(3 * noise("alto", key))) % 3)),
      way = noise("vuela", key, i) < 0.5 ? -1 : 1;
    box(u, 0.16, back + deep / 2, L + 1, 0.2, deep + 1, concrete);
    for (let j = 0; j < rows; j++)
      room(u, y(0), back + (j + 0.5) * B, 0, colour(i, 0, j), `${key} ${i} 0 ${j}`, [
        ...[true, true, j === rows - 1, false],
      ]);
    let floor = { u, v: back + deep / 2, w: L, d: deep };
    for (let k = 1; k < tall; k++) {
      const across = k % 2 === 1,
        m = across ? (k > 2 ? 2 : 3) : Math.max(2, rows - 2);
      for (let j = 0; j < m; j++) {
        const off = (j - (m - 1) / 2) * B,
          id = `${key} ${i} ${k} ${j}`;
        if (across) {
          // Over the front by a third of its length, when the plot leaves that room
          const z = Math.min(front - L / 2 + 3.4, d / 2 - L / 2 - 0.6),
            x = floor.u + way * (floor.w / 2 - (m * B) / 2 - 0.3) + off;
          room(x, y(k), z, Math.PI / 2, colour(i, k, j), id, [true, true, false, false]);
          if (j === (m - 1) / 2 || m === 2) floor.next = { u: x - off, v: z, w: m * B, d: L };
        } else {
          const x = Math.max(
            -w / 2 + L / 2 + 0.4,
            Math.min(w / 2 - L / 2 - 0.4, floor.u - way * 2.4),
          );
          room(x, y(k), back + deep / 2 + off - 1, 0, colour(i, k, j), id, [
            ...[true, true, j === m - 1, false],
          ]);
          floor.next = { u: x, v: back + deep / 2 - 1, w: L, d: m * B };
        }
      }
      // Terrace on what is left of the floor below
      const up = y(k),
        { next } = floor,
        side = -way,
        edge = floor.u + side * (floor.w / 2 - 0.1),
        free = side * (edge - next.u) - next.w / 2;
      if (across && free > 2.6) {
        const [z0, z1] = [floor.v - floor.d / 2 + 0.15, floor.v + floor.d / 2 - 0.15],
          mid = edge - (side * free) / 2;
        box(mid, up + 0.05, floor.v, free - 0.1, 0.1, floor.d - 0.2, 0xb98f5f);
        handrail(
          [
            [edge - side * (free - 0.2), up + 0.1, z1],
            [edge, up + 0.1, z1],
            [edge, up + 0.1, z0],
          ],
          0xc9d2d3,
          { toe: false, every: 2.2 },
        );
        liftPlanter(edge - side * 0.6, up + 0.1, floor.v, 0.8, floor.d - 2.4);
        if (free > 4) parasol(mid, up + 0.1, z1 - 2.2, colour(i, k, "sombrilla"));
      }
      floor = next;
    }
    // Roof of the top floor
    const top = y(tall);
    box(floor.u, top + 0.06, floor.v, floor.w - 0.2, 0.12, floor.d - 0.2, 0x9aa3a3);
    if (i % 2) solar(floor.u, top + 0.1, floor.v, floor.w - 0.4, floor.d - 1);
    else
      for (const f of [-1, 1])
        box(floor.u, top + 0.6, floor.v + f * floor.d * 0.24, 1.7, 1, 1.4, 0xc7cfd1);
    // Stairs of steel up its back, from the ground to each terrace
    if (tall > 1 && D > 12)
      for (let k = 1; k < Math.min(3, tall); k++) {
        const x = u - way * (L / 2 + 0.75);
        if (Math.abs(x) > w / 2 - 0.6 || (many > 1 && step < L + 1.8)) break;
        const [a, b] = [front - 1.4, front - 6.2];
        stairs([x, y(k - 1), k % 2 ? a : b], [x, y(k) + 0.1, k % 2 ? b : a], 0.95, 0x8b989e);
      }
    light(u, front + 3, 14, true, 0.75);
  }
  // Square between them and the street
  const free = d / 2 - front;
  if (free > 9) {
    box(0, 0.23, front + 3.25, W * 0.7, 0.06, 5.5, 0xb98f5f);
    for (let k = -2; k <= 2; k += 1)
      if (Math.abs(k * 6) < W * 0.32) parasol(k * 6, 0.2, front + 4.2, colour("mesa", k));
    person(2.6, 0.2, front + 5, 0.4, 0x2f6f9a);
    garden(0, (front + 6.6 + d / 2) / 2, w - 3, d / 2 - front - 6.6, key);
    totem(sign, name, Math.min(w / 2 - 4, W * 0.35 + 4), front + 3.4);
  }
}

// Cabins of white panels in two or three floors, with galleries and stairs of steel, on a ground of
// gravel
export function modules({ w, d, h, key, name }) {
  const wide = 2.95, // of each cabin, whose door looks to the gallery
    high = 2.9,
    long = Math.min(7.4, d - 4), // depth of a line of them
    accent = [0x2f6ea3, 0xd9772b, 0x3f8f63, 0xb23c34][Math.floor(4 * noise("esquinas", key))],
    n = Math.max(1, Math.min(3, Math.floor((h - 0.5) / high))),
    lines = d > 2 * long + 26 ? 2 : 1,
    m = Math.max(2, Math.floor((w - 7) / wide)),
    W = m * wide;
  box(0, 0.23, 0, w - 0.6, 0.06, d - 0.6, 0xaaa69a);
  for (let l = 0; l < lines; l++) {
    const v = -d / 2 + 1.6 + long / 2 + l * (long + 8),
      face = v + long / 2,
      top = 0.35 + n * high;
    for (let k = 0; k < n; k++) {
      const y = 0.35 + k * high;
      for (let i = 0; i < m; i++) {
        const u = (i - (m - 1) / 2) * wide,
          s = noise("cabina", key, l, k, i);
        box(u, y + high / 2, v, wide - 0.08, high - 0.1, long, s < 0.12 ? 0xd3dadb : 0xecefee);
        for (const f of [-1, 1])
          box(u - wide / 2, y + high / 2, v + (f * long) / 2, 0.2, high, 0.2, accent);
        // Door with its light, or window with its shutter
        if (i % 3 === 1) {
          box(u, y + 1.12, face + 0.05, 0.95, 2.05, 0.08, s < 0.5 ? 0x5d6f7a : accent);
          box(u, y + 2.4, face + 0.1, 0.5, 0.12, 0.16, lamps);
        } else {
          pane(
            [u - 0.85, face + 0.05],
            [u + 0.85, face + 0.05],
            y + 0.95,
            y + 2.15,
            Math.floor(5 * s),
          );
          box(u, y + 2.27, face + 0.08, 1.9, 0.26, 0.18, 0xd3dadb);
          if (s > 0.8) box(u, y + 1.9, face + 0.09, 1.7, 0.5, 0.05, 0xd3dadb);
        }
        const back = v - long / 2 - 0.05;
        if (i % 2)
          pane(
            [u + 0.7, back],
            [u - 0.7, back],
            y + 1,
            y + 2.1,
            Math.floor(5 * noise("atrás", key, l, k, i)),
          );
        else if (s < 0.6) {
          box(u, y + 2.1, back - 0.16, 0.9, 0.62, 0.34, 0xd9dfe0);
          box(u, y + 2.1, back - 0.35, 0.5, 0.5, 0.04, graphite, null, cylinder).rotation.x =
            Math.PI / 2;
        }
      }
      box(W / 2 - wide / 2, y + high / 2, v, 0.2, high, 0.2, accent);
      for (const f of [-1, 1]) {
        box(-wide / 2 + wide / 2, y + 0.06, v + (f * long) / 2, W, 0.16, 0.16, accent);
        box(W / 2, y + high / 2, v + (f * long) / 2, 0.2, high, 0.2, accent);
      }
      // Gallery of the upper floors, on its posts
      if (k) {
        box(0, y - 0.02, face + 0.85, W + 2.6, 0.1, 1.6, 0x8b989e);
        handrail(
          [
            [-W / 2 - 1.3, y + 0.03, face + 1.6],
            [W / 2 + 1.3, y + 0.03, face + 1.6],
          ],
          0xaab4b8,
          { toe: false, every: 2.6 },
        );
      }
    }
    if (n > 1) {
      for (let i = 0; i <= Math.round(W / 6); i++)
        box(
          (i / Math.round(W / 6) - 0.5) * (W + 2),
          top / 2,
          face + 1.6,
          0.12,
          top,
          0.12,
          0x8b989e,
        );
      box(0, top + 0.08, face + 0.9, W + 2.6, 0.1, 1.9, 0xc3cccd);
      for (let k = 1; k < n; k++)
        for (const e of [-1, 1])
          stairs(
            [e * (W / 2 + 1.2), 0.35 + (k - 1) * high, k % 2 ? v - long * 0.2 : face + 0.9],
            [e * (W / 2 + 1.2), 0.33 + k * high, k % 2 ? face + 0.4 : v - long * 0.2],
            1,
            0x8b989e,
          );
    }
    // Roof: a kerb, some machines and a mast
    box(0, top + 0.1, v, W + 0.3, 0.2, long + 0.3, 0xc3cccd);
    box(0, top + 0.21, v, W - 0.1, 0.03, long - 0.1, 0xb0b8b6);
    for (let u = -W / 2 + 4; u < W / 2 - 2; u += 7.5) {
      const s = noise("techo", key, l, u);
      if (s < 0.6) box(u, top + 0.6, v - long * 0.18, 1.5, 0.8, 1, 0xd3dadb);
      else solar(u + 1, top + 0.2, v, 6, long - 1.4);
    }
    box(-W / 2 + 1.4, top + 2.4, v - long * 0.3, 0.1, 4.6, 0.1, 0xb9c3c6);
    box(
      -W / 2 + 1.4,
      top + 4.2,
      v - long * 0.3 + 0.2,
      0.9,
      0.9,
      0.12,
      0xe9eeee,
      null,
      round,
    ).rotation.x = Math.PI / 2;
    for (let u = -W / 2 + 6; u < W / 2; u += 13) light(u, face + 3, 12, false, 0.45);
  }
  // Yard before them: paths of slabs, toilets, a store, a generator and the bins
  const face = -d / 2 + 1.6 + long + (lines - 1) * (long + 8) + 1.8,
    free = d / 2 - face;
  if (free < 5) return;
  box(0, 0.27, face + 1.1, W + 3, 0.08, 1.8, 0xc9cdc6);
  if (free > 8) {
    for (let k = 0; k < Math.min(4, Math.floor(w / 14)); k++) {
      const u = -w / 2 + 2 + k * 1.5;
      box(u, 1.3, face + 4.4, 1.15, 2.2, 1.15, k % 2 ? 0x3f8f8a : 0x2f6ea3);
      box(u, 2.48, face + 4.4, 1.25, 0.2, 1.25, ivory);
      box(u, 1.25, face + 5, 0.7, 1.8, 0.04, 0xdfe5e6);
    }
    for (let k = 0; k < 4; k++)
      box(
        w / 2 - 2 - k * 1.3,
        0.78,
        face + 4.4,
        1.05,
        1.1,
        0.9,
        [0x3f8f63, 0xd6ab36, 0x2f6ea3, 0x6b7a82][k],
      );
    if (w > 34) {
      within(w / 2 - 12.5, face + 4.6, 0, () => {
        box(0, 1.5, 0, 6.06, 2.5, 2.4, 0xd9a02e);
        for (let i = 0; i < 7; i++) box((i - 3) * 0.8, 1.5, 1.21, 0.4, 2.1, 0.08, 0xd9a02e);
        box(-2.2, 1.4, 1.26, 0.9, 1.4, 0.06, graphite);
      });
      beam([w / 2 - 15.5, 0.3, face + 4.2], [W / 2 - 2, 0.3, face - 1.6], 0.12, 0x14191d);
    }
    // Notice board and people coming to work
    box(-3.4, 1.6, face + 3, 3.2, 1.5, 0.12, 0xf0f2ee);
    for (const [i, c] of [0x2f6ea3, 0xd6ab36, 0xb23c34, 0x3f8f63].entries())
      box(-4.4 + i * 0.68, 1.6 - 0.1 * (i % 2), face + 3.08, 0.5, 0.8, 0.03, c);
    for (const e of [-1, 1]) box(-3.4 + e * 1.5, 0.9, face + 3, 0.12, 1.4, 0.08, graphite);
    person(1.6, 0.25, face + 3.4, 2.4);
    person(2.5, 0.25, face + 2.7, -2);
  }
  if (free > 19) {
    row(0, d / 2, w - 3, key);
    for (const e of [-1, 1])
      for (const f of [0.12, 0.34]) {
        planter(e * w * f, face + 7.6, 3.4, 1.6, 0.45);
        tree(e * w * f, face + 7.6, 4.2 + noise("acacia", key, e, f));
      }
  }
  lamppost(-W * 0.3, face + 6.4);
  if (free > 6) totem(sign, name, 6.5, face + 3.6);
}
