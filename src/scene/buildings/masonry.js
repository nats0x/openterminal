// Offices of brick, of fired clay and of earth: the old one of the port, the one around a garden
// and the one under a meadow. As those of offices.js, each function draws one in a plot of w by d
// metres, with its front to +v and up to h metres tall.
import { noise } from "../../model/noise.js";
import { graphite, ivory, leaf, tree } from "../gates/parts.js";
import { beam, box, cylinder, sign } from "../kit.js";
import { handrail, pipe } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { liftPlanter, seat, smallTree, storeys } from "./offices.js";
import { gable, holes, pitched, ramp, round, spire, vault } from "./shapes.js";
import {
  around,
  entry,
  floors,
  forecourt,
  garden,
  glazing,
  lawn,
  light,
  pane,
  rooftop,
  rooms,
  solar,
  totem,
  wood,
} from "./site.js";

const stone = 0xdcd3bf,
  copper = 0x6fa892;
// Old building of the port, of brick and pale stone, with roofs of slate and a clock on its tower,
// which `lone` leaves out, as in tower()
export function brick({ w, d, h, key, name, lone }) {
  const { D, v } = seat(d, 19),
    W = w - Math.min(8, w * 0.16),
    red = [0x9c5745, 0x8d4b3d, 0xa8684e][Math.floor(3 * noise("ladrillo", key))],
    slate = noise("pizarra", key) < 0.5 ? 0x4b555c : 0x5f5450,
    way = noise("reloj", key) < 0.5 ? -1 : 1,
    tall = h > 13 && W > 24, // there is room for a tower
    rise = Math.min(5.6, D * 0.34, h * 0.32), // of the roof
    body = Math.min(tall ? h * 0.68 : h, 21) - rise,
    n = Math.max(1, Math.floor(body / 3.7)),
    high = Math.min(4.6, body / n),
    eave = n * high + 0.4,
    mid = W > 22 ? Math.min(14, W * 0.26) : 0, // width of the part that stands out in the middle
    out = 1.8,
    front = v + D / 2;
  // Walls, with their plinth, a line of stone at each floor and a cornice
  const bands = (u, z, bw, bd) => {
    box(u, eave / 2 + 0.1, z, bw, eave, bd, red);
    box(u, 0.55, z, bw + 0.3, 0.9, bd + 0.3, 0xb7ab95);
    for (let k = 1; k < n; k++) box(u, k * high + 0.12, z, bw + 0.16, 0.24, bd + 0.16, stone);
    box(u, eave - 0.05, z, bw + 0.8, 0.4, bd + 0.8, stone);
    box(u, eave - 0.4, z, bw + 0.4, 0.3, bd + 0.4, stone);
  };
  bands(0, v, W, D);
  const look = (k) => ({ sill: k ? 0.9 : 1.1, arch: k === 0 || k === n - 1 });
  around(0, v, W, D, (a, b, _, i) =>
    holes(a, b, 0.1, n, high, `${key} ${i}`, {
      ...{ bay: 3.1, wide: 1.4, c: stone },
      look: (k, j, m) =>
        i === 0 && Math.abs((j + 0.5) / m - 0.5) * W < mid / 2 + 0.6 ? null : look(k),
    }),
  );
  // Corners of stone
  for (const e of [-1, 1])
    for (const f of [-1, 1])
      for (let y = 1.4; y < eave - 0.8; y += 1.2)
        box(e * (W / 2 - 0.35), y, v + f * (D / 2 - 0.35), 0.9, 0.55, 0.9, stone);
  // Roof of slate between two gables that rise over it, with its chimneys and its dormers
  pitched(0, eave + 0.1, v, W - 0.4, rise, D + 0.9, slate);
  for (const e of [-1, 1]) {
    const m = box(
      e * (W / 2 - 0.2),
      eave + rise / 2 + 0.2,
      v,
      D + 0.5,
      rise + 0.4,
      0.5,
      red,
      null,
      gable,
    );
    m.rotation.y = Math.PI / 2;
    const rim = box(
      e * (W / 2 - 0.2),
      eave + rise / 2 + 0.5,
      v,
      D + 0.9,
      rise + 0.4,
      0.3,
      stone,
      null,
      gable,
    );
    rim.rotation.y = Math.PI / 2;
    box(e * W * 0.3, eave + rise + 0.2, v - D * 0.1, 1.5, 2.6, 1, red);
    box(e * W * 0.3, eave + rise + 1.55, v - D * 0.1, 1.8, 0.2, 1.3, stone);
    for (const f of [-0.35, 0.35])
      box(
        e * W * 0.3 + f,
        eave + rise + 1.95,
        v - D * 0.1,
        0.4,
        0.7,
        0.4,
        0xb0664c,
        null,
        cylinder,
      );
  }
  const m = Math.max(0, Math.floor(W / 7.5));
  if (rise > 2.6)
    for (let i = 0; i < m; i++) {
      const x = ((i + 0.5) / m - 0.5) * W;
      if (Math.abs(x) < mid / 2 + 1.6 || Math.abs(x) > W / 2 - 3) continue;
      for (const e of [-1, 1]) {
        const z = v + e * (D / 2 - 1.6);
        box(x, eave + 1.15, z - e * 0.8, 1.9, 1.8, 2.4, ivory);
        pitched(x, eave + 2.05, z - e * 0.8, 2.5, 0.9, 3, slate, true);
        const [p, q] = [x - e * 0.62, x + e * 0.62];
        pane([p, z + e * 0.42], [q, z + e * 0.42], eave + 0.5, eave + 1.85, i % 5);
      }
    }
  // The part that stands out, with the door under an arch
  if (mid) {
    const z = v + out / 2;
    bands(0, z, mid, D + out);
    pitched(0, eave + 0.1, z, mid + 0.7, rise * 0.92, D + out + 0.4, slate, true);
    for (const e of [-1, 1]) {
      const f = v + (e * D) / 2 + (e > 0 ? out : 0);
      box(0, eave + rise * 0.46 + 0.2, f, mid, rise * 0.92, 0.5, red, null, gable);
      box(0, eave + rise * 0.3 + 0.2, f + e * 0.28, 2.2, 0.12, 2.2, stone, null, round).rotation.x =
        Math.PI / 2;
      box(
        0,
        eave + rise * 0.3 + 0.2,
        f + e * 0.32,
        1.7,
        0.12,
        1.7,
        0x9fc4d2,
        null,
        round,
      ).rotation.x = Math.PI / 2;
    }
    const side = mid / 2 - 0.1,
      face = front + out;
    for (const e of [-1, 1])
      holes(
        e > 0 ? [2.5, face] : [-side, face],
        e > 0 ? [side, face] : [-2.5, face],
        0.1,
        n,
        high,
        `${key} m${e}`,
        { bay: 3.4, wide: 1.5, c: stone, look },
      );
    for (let k = 1; k < n; k++)
      holes([-2.3, face], [2.3, face], 0.1 + k * high, 1, high, `${key} c${k}`, {
        ...{ bay: 5, wide: 2.6, c: stone, look: () => look(k) },
      });
    const door = Math.min(3, high - 1.2);
    box(0, door / 2 + 0.3, face + 0.1, 4.4, door + 0.6, 0.5, stone);
    box(0, door + 1.1, face + 0.1, 4.4, 1.6, 0.5, stone, null, vault);
    pane([-1.4, face + 0.37], [1.4, face + 0.37], 0.5, door + 0.3, 5);
    for (const e of [-0.9, 0, 0.9])
      box(e * 1.5, door / 2 + 0.4, face + 0.4, 0.12, door, 0.1, 0x3c2a20);
    for (let k = 0; k < 3; k++)
      box(0, 0.24 + 0.08 * k, face + 1.6 - 0.4 * k, 6.5 - k, 0.16, 1.4, 0xb7ab95);
  } else if (W > 14) entry(0, front, 4, Math.min(3, high - 0.4));
  // Tower of the clock
  if (tall && !lone) {
    const s = Math.min(6.2, W * 0.13 + 1.4),
      x = way * (W / 2 - s * 0.9),
      z = front - s / 2 + 0.7,
      cap = Math.min(6, h * 0.2),
      top = h - cap,
      y = top - Math.min(3.6, h * 0.14); // floor of the bell
    box(x, y / 2, z, s, y, s, red);
    for (const e of [-1, 1])
      for (const f of [-1, 1]) {
        box(x + e * (s / 2 - 0.3), y / 2, z + f * (s / 2 - 0.3), 0.9, y, 0.9, stone);
        box(x + e * (s / 2 - 0.5), (y + top) / 2, z + f * (s / 2 - 0.5), 1, top - y, 1, stone);
      }
    for (const t of [y, top]) box(x, t, z, s + 0.9, 0.5, s + 0.9, stone);
    box(x, (y + top) / 2, z, s * 0.42, top - y, s * 0.42, 0x3a4248, null, cylinder);
    box(x, top + cap / 2 + 0.2, z, s + 0.5, cap, s + 0.5, copper, null, spire);
    pipe(0xc9b26a, [x, top + cap, z], [x, top + cap + 1.8, z], 0.06);
    // A face of the clock on each side, at twenty to eleven
    const r = s * 0.62;
    for (let i = 0; i < 4; i++) {
      const [nu, nv] = [Math.sin((i * Math.PI) / 2), Math.cos((i * Math.PI) / 2)],
        on = (o, a, c) => [x + nu * (s / 2 + o) + nv * a, c, z + nv * (s / 2 + o) - nu * a],
        disc = (o, size, c) => {
          const [p, q, t] = on(o, 0, y - r * 0.8);
          box(p, q, t, size, 0.1, size, c, null, round).rotation.set(
            Math.PI / 2,
            0,
            -(i * Math.PI) / 2,
            "YXZ",
          );
        };
      disc(0.02, r + 0.5, stone);
      disc(0.09, r, lamps);
      const c = y - r * 0.8;
      beam(on(0.18, 0, c), on(0.18, r * 0.36, c + r * 0.2), 0.12, graphite);
      beam(on(0.18, 0, c), on(0.18, -r * 0.2, c + r * 0.14), 0.15, graphite);
    }
    for (let k = 0; k < 3; k++)
      pane(
        [x - 0.5, z + s / 2 + 0.04],
        [x + 0.5, z + s / 2 + 0.04],
        2 + k * y * 0.22,
        4 + k * y * 0.22,
        5,
      );
  }
  const face = front + (mid ? out : 0);
  for (const e of [-1, 1]) light(e * W * 0.3, face + 4, 15, true, 0.6);
  // Square of cobbles with a mast, and an old anchor on its stone
  const free = d / 2 - face;
  if (free > 12) {
    box(0, 0.24, face + 5.4, Math.min(W, 26), 0.06, 9, 0xa59c8c);
    pipe(ivory, [-9.5, 0.2, face + 6], [-9.5, 11, face + 6], 0.09);
    box(-8, 10, face + 6, 2.8, 1.6, 0.06, 0x2f6f9a);
    anchor(9.5, face + 6);
    garden(0, (face + 10.4 + d / 2) / 2, w - 3, d / 2 - face - 10.4, key);
    if (name) totem(sign, name, 0, face + 9);
  } else forecourt(0, (face + 3 + d / 2) / 2, w - 3, d / 2 - face - 3, key);
}
// Anchor that leans on a low stone
function anchor(u, v) {
  const c = 0x2f3a42;
  box(u, 0.5, v, 4.4, 0.7, 2.4, 0xb7ab95);
  beam([u - 0.6, 0.9, v], [u + 0.5, 4.2, v], 0.34, c);
  beam([u - 1.1, 3.6, v - 0.1], [u + 1.9, 2.9, v + 0.1], 0.24, 0x6b4a34);
  for (const e of [-1, 1]) {
    beam([u - 0.6, 0.95, v], [u - 0.6 + e * 1.5, 1.8 - e * 0.35, v], 0.34, c);
    beam([u - 0.6 + e * 1.5, 1.8 - e * 0.35, v], [u - 0.6 + e * 1.3, 2.5 - e * 0.3, v], 0.5, c);
  }
}

// Four wings of fired clay around a garden, which is seen from the street through a tall gate
export function courtyard({ w, d, h, key, name }) {
  const { D, v } = seat(d, 46),
    W = w - Math.min(8, w * 0.16),
    [most, high] = storeys(h),
    n = Math.min(most, Math.max(1, Math.round(Math.min(W, D) / 9))),
    t = Math.max(5, Math.min(10.5, Math.min(W, D) * 0.27)), // of each wing
    [cw, cd] = [W - 2 * t, D - 2 * t],
    open = cw > 9 && cd > 6, // it has a garden
    clay = [0xb96f52, 0xc48a63, 0xa9614a][Math.floor(3 * noise("barro", key))],
    gate = open ? Math.min(8, cw * 0.4) : 0,
    lintel = n > 2 ? 2 : n > 1 ? 1 : 0, // floor from which the front goes on over the gate
    way = noise("torreón", key) < 0.5 ? -1 : 1,
    top = n * high + 0.2;
  // Volume with its glass outside and inside: a, b, c, e as [u0, v0, u1, v1] and its floors
  const wing = ([u0, v0, u1, v1], k0, k1) => {
    const [y0, y1] = [k0 * high + 0.1, k1 * high + 0.2];
    box((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2, u1 - u0, y1 - y0, v1 - v0, 0x3b3532);
  };
  // Wall with its floors of glass behind upright bars of clay
  const wall = (a, b, k0, k1, id) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      m = Math.max(1, Math.round(long / 3.1)),
      [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
      turn = Math.atan2(-dv, du),
      at = (s, o = 0) => [a[0] + du * long * s - dv * o, a[1] + dv * long * s + du * o],
      [y0, y1] = [k0 * high + 0.2, k1 * high + 0.2];
    for (let k = k0; k < k1; k++) {
      for (let j = 0; j < m; j++)
        pane(
          at(j / m, 0.02),
          at((j + 1) / m, 0.02),
          k * high + 0.5,
          (k + 1) * high + 0.1,
          Math.floor(5 * noise("sala", key, id, k, j)),
        );
      const [p, q] = at(0.5, 0.16);
      box(p, k * high + 0.35, q, long + 0.3, 0.5, 0.42, clay).rotation.y = turn;
    }
    for (let j = 0; j <= 2 * m; j++) {
      const [p, q] = at(j / (2 * m), 0.3);
      box(p, (y0 + y1) / 2, q, j % 2 ? 0.16 : 0.34, y1 - y0, 0.5, clay).rotation.y = turn;
    }
    const [p, q] = at(0.5, 0.16);
    box(p, y1 + 0.25, q, long + 0.7, 0.6, 0.6, clay).rotation.y = turn;
  };
  const [x0, x1, z0, z1] = [-W / 2, W / 2, v - D / 2, v + D / 2];
  if (!open) wing([x0, z0, x1, z1], 0, n);
  else {
    wing([x0, z0, x1, z0 + t], 0, n);
    for (const e of [-1, 1]) {
      const [p, q] = [e * (W / 2 - t), (e * W) / 2].sort((a, b) => a - b);
      wing([p, z0 + t, q, z1], 0, n);
      const [r, s] = [(e * gate) / 2, e * (W / 2 - t)].sort((a, b) => a - b);
      wing([r, z1 - t, s, z1], 0, n);
    }
    if (n > lintel && lintel) wing([-gate / 2, z1 - t, gate / 2, z1], lintel, n);
  }
  around(0, v, W, D, (a, b, _, i) => {
    if (i || !open) return wall(a, b, 0, n, i);
    wall(a, [-gate / 2, z1], 0, n, "izq");
    wall([gate / 2, z1], b, 0, n, "der");
    if (n > lintel && lintel) wall([-gate / 2, z1], [gate / 2, z1], lintel, n, "puerta");
  });
  const roof = (u, z, rw, rd, id) => {
    box(u, top + 0.24, z, rw, 0.1, rd, 0xa7afad);
    const [m, k] = [rw - 2.4, rd - 2.4];
    if (id && noise("placas", key, id) < 0.8) solar(u, top + 0.3, z, m, k);
  };
  if (!open) rooftop(0, top + 0.3, v, W, D, key, { edge: clay });
  else {
    rooftop(0, top + 0.3, z0 + t / 2, W, t, key, { edge: clay });
    for (const e of [-1, 1]) roof(e * (W / 2 - t / 2), v + t / 2, t, D - t, e);
    if (n > lintel && lintel) roof(0, z1 - t / 2, cw, t, 0);
    else
      for (const e of [-1, 1])
        roof((e * (gate / 2 + cw / 2)) / 2, z1 - t / 2, (cw - gate) / 2, t, 0);
    // A room over one of the corners, all of glass
    if (most > n && W > 30) {
      const u = way * (W / 2 - t / 2);
      floors(u, z1 - t / 2, t - 1.6, t - 1.6, top + 0.3, 1, high, `${key} mirador`, {
        slab: clay,
        c: 0x5a4a42,
        out: 0.8,
      });
    }
    // Inside: walls of glass with a gallery, lawn, trees and a sheet of water
    around(0, v, cw - 0.1, cd - 0.1, (a, b, _, i) => {
      for (let k = 0; k < n; k++) {
        // The one of the front is open at the gate.
        if (i === 0 && k < lintel) {
          glazing([-gate / 2, a[1]], a, k * high + 0.3, high - 0.3, `${key} i${k}a`, {
            c: 0xe9e4da,
          });
          glazing(b, [gate / 2, a[1]], k * high + 0.3, high - 0.3, `${key} i${k}b`, {
            c: 0xe9e4da,
          });
        } else glazing(b, a, k * high + 0.3, high - 0.3, `${key} i${i}${k}`, { c: 0xe9e4da });
      }
    });
    for (let k = 1; k <= n; k++)
      for (const [u, z, a, b] of [
        [0, v - cd / 2 + 0.5, cw, 1],
        [-cw / 2 + 0.5, v, 1, cd],
        [cw / 2 - 0.5, v, 1, cd],
      ])
        box(u, k * high + 0.1, z, a, 0.3, b, 0xf0ebdf);
    box(0, 0.26, v, cw - 2.4, 0.12, cd - 2.4, lawn);
    box(0, 0.3, v + 1, 3, 0.12, cd + 1, 0xd8cdb6);
    box(0, 0.29, z1 - t / 2, gate, 0.1, t + 1, 0xd8cdb6);
    if (cw > 16) box(way * cw * 0.27, 0.34, v, Math.min(5, cw * 0.18), 0.1, cd * 0.55, 0x4f93ab);
    const many = Math.max(1, Math.round((cw * cd) / 70));
    for (let i = 0; i < many; i++) {
      const [a, b] = [noise("patio", key, i), noise(i, "patio", key)],
        x = (a < 0.5 ? -1 : 1) * (2.4 + (cw / 2 - 4.6) * ((2 * a) % 1));
      if (cw > 16 && x * way > 0 && Math.abs(x) > cw * 0.17 && Math.abs(x) < cw * 0.38) continue;
      tree(x, v + (b - 0.5) * (cd - 5), Math.min(high * n * 0.9, 5 + 3 * b));
    }
    // The gate goes through between walls of clay, under a ceiling of wood
    const under = (lintel || n) * high;
    for (const e of [-1, 1])
      box(e * (gate / 2 - 0.06), under / 2 + 0.1, z1 - t / 2, 0.2, under, t - 0.2, clay);
    if (lintel) {
      box(0, under - 0.02, z1 - t / 2, gate, 0.1, t, wood);
      box(0, under - 0.1, z1 - t / 2, 0.24, 0.06, t - 2, lamps);
    }
    light(0, v, Math.min(16, cw * 0.6), true, 0.8);
    light(0, z1 + 2, 12, true, 0.7);
  }
  if (!open && W > 14) entry(0, z1 + 0.5, 4, Math.min(3, high - 0.4));
  for (const e of [-1, 1]) light(e * W * 0.36, z1 + 3, 14, true, 0.55);
  garden(0, (z1 + 2 + d / 2) / 2, w - 3, d / 2 - z1 - 2, key);
  if (d / 2 - z1 > 6) totem(sign, name, Math.min(w / 2 - 4, gate / 2 + 6), z1 + 1.7);
}

// Low building under a meadow that begins on the ground behind it and ends over a wall of glass
export function meadow({ w, d, h, key, name }) {
  const { D, v } = seat(d, 42),
    W = w - Math.min(6, w * 0.12),
    top = Math.min(h - 0.4, 5 + D * 0.13, 10.4),
    n = Math.max(1, Math.round((top - 0.8) / 4.2)),
    high = (top - 0.8) / n,
    way = noise("prado", key) < 0.5 ? -1 : 1,
    turf = [0x6f8f4c, 0x7d9a52, 0x628548][Math.floor(3 * noise("hierba", key))],
    [z0, z1] = [v - D / 2, v + D / 2],
    slope = Math.atan2(top - 0.5, D),
    // Height of the meadow at a v
    over = (z) => 0.5 + ((z - z0) / D) * (top - 0.5),
    eave = Math.min(3.4, D * 0.2),
    glass = z1 - eave;
  // Piece that lies on the meadow, w along u and d up the slope, `up` metres over it
  const lie = (u, z, pw, pd, tall, c, up = tall / 2, shape = undefined) => {
    const m = box(u, over(z) + up, z, pw, tall, pd, c, null, shape);
    m.rotation.x = -slope;
    return m;
  };
  lie(0, v, W, D / Math.cos(slope), 0.5, turf, -0.25);
  for (const e of [-1, 1]) {
    const m = box(
      e * (W / 2 - 0.35),
      top / 2 - 0.1,
      v,
      D - 0.4,
      top - 0.6,
      0.8,
      0xb8a98c,
      null,
      ramp,
    );
    m.rotation.y = Math.PI / 2;
    lie(e * (W / 2 - 0.3), v, 0.7, D / Math.cos(slope), 0.36, 0xd9d0bc);
  }
  // Front: glass behind columns of wood, under a deep eave
  box(0, top / 2 - 0.4, glass - 0.4, W - 1.4, top - 1.4, 0.6, 0x2b3238);
  for (let k = 0; k < n; k++) {
    glazing(
      [-W / 2 + 0.8, glass],
      [W / 2 - 0.8, glass],
      k * high + 0.3,
      high - 0.35,
      `${key} ${k}`,
      {
        cells: k ? rooms.office : rooms.lobby,
        ...{ bay: 3.4, c: 0x7a5a3c },
      },
    );
    if (k) box(0, k * high + 0.2, glass + 0.2, W - 1.4, 0.34, 0.9, 0xf0ebdf);
  }
  box(0, top - 0.45, z1 - eave / 2, W - 0.06, 0.1, eave, wood);
  box(0, top - 0.1, z1 + 0.05, W + 0.2, 0.9, 0.4, 0xa9794a);
  box(0, top - 0.62, z1 - 0.3, W - 1, 0.07, 0.16, lamps);
  const m = Math.max(2, Math.round(W / 6.8));
  for (let k = 0; k <= m; k++) {
    const x = (k / m - 0.5) * (W - 1.6);
    box(x, top / 2 - 0.2, z1 - 0.7, 0.42, top - 0.5, 0.42, 0xa9794a);
    if (n > 1 || top > 4.6)
      for (const f of [-1, 1])
        if (Math.abs(x + f * 1.5) < W / 2)
          beam([x, top - 2.2, z1 - 0.7], [x + f * 1.5, top - 0.5, z1 - 0.7], 0.24, 0xa9794a);
  }
  // On the meadow: a path of boards to a terrace over the glass, round skylights, shrubs and some
  // trees
  const lane = way * (W / 2 - Math.min(5, W * 0.16));
  if (D > 14 && W > 18) {
    for (let z = z0 + 1; z < z1 - 5; z += 0.62) lie(lane, z, 2.2, 0.5, 0.16, 0xb98f5f);
    box(lane * 0.62, top + 0.12, z1 - 2.7, Math.min(W * 0.5, 18), 0.24, 4.4, 0xb98f5f);
    const long = Math.min(W * 0.5, 18);
    handrail(
      [
        [lane * 0.62 - long / 2, top + 0.24, z1 - 0.7],
        [lane * 0.62 + long / 2, top + 0.24, z1 - 0.7],
      ],
      0xd9dedd,
      { toe: false, every: 2 },
    );
    for (const e of [-1, 1]) {
      box(lane * 0.62 + e * long * 0.24, top + 0.62, z1 - 3, 2.4, 0.1, 0.6, wood);
      box(lane * 0.62 + e * long * 0.24, top + 0.42, z1 - 3, 2, 0.34, 0.4, graphite);
      liftPlanter(lane * 0.62 + e * (long / 2 - 0.7), top + 0.2, z1 - 2.8, 1, 3.6);
    }
  }
  const many = Math.max(2, Math.round((W * D) / 210));
  for (let i = 0; i < many; i++) {
    const [a, b] = [((i * 0.618 + noise("lucernario", key)) % 1) - 0.5, (i + 0.6) / (many + 0.4)],
      x = a * (W - 7) - way * 1.6,
      z = z0 + 5 + b * (D - 14);
    if (z > z1 - 6 || Math.abs(x - lane) < 3.4) continue;
    lie(x, z, 3, 3, 1, 0xe9eeed, 0.3, round);
    lie(x, z, 2.5, 2.5, 0.1, 0x9fd0e0, 0.84, round);
    lie(x, z, 1.7, 1.7, 0.1, lamps, 0.87, round);
  }
  const shrubs = Math.min(90, Math.round((W * D) / 22));
  for (let i = 0; i < shrubs; i++) {
    const [a, b, c] = [1, 2, 3].map((k) => noise("mata", key, i, k)),
      [x, z, s] = [(a - 0.5) * (W - 3), z0 + 2 + b * (D - 8), 0.6 + c];
    if (Math.abs(x - lane) < 1.8) continue;
    if (c > 0.82 && z > z0 + D * 0.2) smallTree(x, over(z) - 0.1, z, 2.6 + 2 * a);
    else
      box(
        x,
        over(z) + s * 0.25,
        z,
        s * 1.4,
        s * 0.8,
        s * 1.3,
        [0x4c7a55, 0x8a9a55, 0x64904f, 0xb7a65a][Math.floor(4 * a)],
        null,
        leaf,
      ).rotation.y = 6 * b;
  }
  if (W > 14) {
    box(-lane * 0.4, 0.13, glass + 2.6, 5, 0.18, 5, 0xd8cdb6);
    entry(-lane * 0.4, glass, 4.6, Math.min(3.1, high - 0.3));
  }
  for (const e of [-1, 0, 1]) light(e * W * 0.34, z1 + 1, 15, true, 0.7);
  garden(0, (z1 + 1.6 + d / 2) / 2, w - 3, d / 2 - z1 - 1.6, key);
  if (d / 2 - z1 > 6)
    totem(sign, name, Math.max(-w / 2 + 4, Math.min(w / 2 - 4, -lane * 0.4 + 7)), z1 + 1.6);
}
