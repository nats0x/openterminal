// Offices of glass and steel: the curved tower, the one that flies over its square, the two blocks
// with a footbridge and the one behind a lattice. As those of offices.js, each function draws one
// in a plot of w by d metres, with its front to +v and up to h metres tall.
import { noise } from "../../model/noise.js";
import { graphite, ivory, planter, teal, tree } from "../gates/parts.js";
import { beam, box, cylinder, sign } from "../kit.js";
import { handrail, pipe } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { apron, liftPlanter, seat, smallTree, storeys } from "./offices.js";
import { holes, round } from "./shapes.js";
import {
  around,
  entry,
  floors,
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

const pool = 0x4f93ab;
// Sheet of water with its stone edge
function pond(u, v, w, d) {
  box(u, 0.26, v, w + 0.8, 0.14, d + 0.8, 0x9aa5a4);
  box(u, 0.31, v, w, 0.08, d, pool);
}

// Tower that bends around its square, with floors like the decks of a ship and a crown of fins that
// rises from one end to the other
export function curved({ w, d, h, key, name }) {
  const { D, v } = seat(d, 36),
    W = w - Math.min(6, w * 0.14),
    crown = h > 9 ? Math.min(6.5, h * 0.2) : 0,
    [n, high] = storeys(h - crown),
    way = noise("curva", key) < 0.5 ? -1 : 1,
    deep = Math.min(14, D * 0.62), // of the slab
    // Half of its angle: less in a plot that is not deep enough for the whole curve
    open = Math.min(0.62, 2 * Math.atan(Math.max(0.5, D - deep - 2) / (W / 2))),
    r = (W / 2 - deep * 0.2) / Math.sin(open), // of its middle line
    bays = Math.max(3, Math.round((2 * open * r) / 3.3)),
    back = v - D / 2 + deep / 2 + 0.6, // where the middle of the slab is
    angle = (i) => (i / bays) * 2 * open - open,
    // Point of the slab, `o` metres before its middle line
    at = (t, o) => [Math.sin(t) * (r - o), back + r - Math.cos(t) * (r - o)],
    pale = noise("lamas", key) < 0.5 ? 0xf0f3f2 : 0xe9dfc9,
    lobby = n > 1 ? 1 : 0;
  // Wall between two angles, on the side of the front or of the back
  const wall = (i, side, o, y0, y1, cells) => {
    const [a, b] = [at(angle(i), side * o), at(angle(i + 1), side * o)],
      [p, q] = side > 0 ? [a, b] : [b, a];
    pane(p, q, y0, y1, cells[Math.floor(cells.length * noise("curva", key, side, y0 | 0, i))]);
    box(...mid(a, y0, y1), 0.1, y1 - y0, 0.2, graphite).rotation.y = -angle(i);
  };
  const mid = ([u, z], y0, y1) => [u, (y0 + y1) / 2, z];
  // A piece of slab of each bay, wide enough for the ones beside it
  const slab = (i, y, tall, out, c) => {
    const t = (angle(i) + angle(i + 1)) / 2,
      [u, z] = at(t, 0),
      long = ((2 * open) / bays) * (r + deep / 2 + out) + 0.04;
    box(u, y, z, long, tall, deep + 2 * out, c).rotation.y = -t;
  };
  for (let k = 0; k < n; k++) {
    const low = k < lobby,
      y = k * high + 0.1,
      half = deep / 2 - (low ? 1.7 : 0),
      cells = low ? rooms.lobby : rooms.office;
    for (let i = 0; i < bays; i++) {
      for (const side of [1, -1]) wall(i, side, half, y + 0.2, y + high, cells);
      slab(i, y + high + 0.06, 0.34, 0.85, pale);
      if (low) slab(i, y + high - 0.16, 0.08, 0.6, wood);
    }
    // Its two ends
    for (const e of [-1, 1]) {
      const [a, b] = [half, -half].map((o) => at(e * open, o));
      glazing(...(e > 0 ? [a, b] : [b, a]), y + 0.2, high - 0.2, `${key} e${e}`, { cells });
    }
  }
  if (lobby)
    for (let i = 0; i <= bays; i += 2)
      for (const o of [-1, 1]) {
        const [u, z] = at(angle(i), o * (deep / 2 - 0.4));
        pipe(ivory, [u, 0.2, z], [u, high, z], 0.24);
      }
  // Roof with its machines behind the crown
  const top = n * high + 0.3;
  for (let i = 0; i < bays; i++) slab(i, top + 0.05, 0.1, -0.1, 0xa7afad);
  if (crown) {
    // Height of the crown from one end to the other
    const rise = (s) => 0.9 + (crown - 1.2) * (way > 0 ? s : 1 - s) ** 1.6;
    for (const o of [-1, 1]) {
      const edge = (s) => at((2 * s - 1) * open, o * (deep / 2 + 0.5));
      for (let i = 0; i <= 4 * bays; i++) {
        const s = i / (4 * bays),
          [u, z] = edge(s);
        box(u, top + rise(s) / 2, z, 0.1, rise(s), 0.55, pale).rotation.y = (1 - 2 * s) * open;
      }
      for (let i = 0; i < bays; i++) {
        const [a, b] = [i / bays, (i + 1) / bays],
          [p, q] = [edge(a), edge(b)];
        beam([p[0], top + rise(a), p[1]], [q[0], top + rise(b), q[1]], 0.3, pale);
      }
    }
    for (let i = 2; i < bays - 1; i += 3) {
      const t = angle(i),
        [u, z] = at(t, 0);
      box(
        u,
        top + 1,
        z,
        4.4,
        1.8,
        Math.min(5, deep * 0.4),
        i % 2 ? 0xc7cfd1 : 0xb4bec2,
      ).rotation.y = -t;
      box(u, top + 2, z, 1.7, 0.2, 1.7, graphite, null, cylinder);
    }
  }
  const [, face] = at(0, deep / 2);
  if (W > 20) {
    // Round canopy over the door and the square that the tower embraces
    const reach = Math.min(8, (d / 2 - face) * 0.4);
    box(0, high - 0.35, face + reach * 0.35, reach * 1.9, 0.3, reach * 1.5, pale, null, round);
    box(0, high - 0.52, face + reach * 0.35, reach * 1.7, 0.06, reach * 1.3, lamps, null, round);
    for (const e of [-1, 1])
      pipe(
        ivory,
        [e * reach * 0.6, 0.2, face + reach * 0.7],
        [e * reach * 0.6, high - 0.4, face + reach * 0.7],
        0.14,
      );
    light(0, face + 3, 15, true, 0.8);
  }
  const front = at(open, deep / 2)[1] + 1.2;
  if (front - face > 5 && W > 34) {
    box(0, 0.23, (face + front) / 2 + 1, W * 0.46, 0.06, front - face - 1, 0xd8d3c4, null, round);
    for (const e of [-1, 1]) {
      box(e * W * 0.13, 0.32, front - 2, 5, 0.12, 3, pool, null, round);
      planter(e * W * 0.27, front - 1.6, 5, 2.2, 0.4);
      tree(e * W * 0.27, front - 1.6, 5.4);
    }
  }
  for (const e of [-1, 1]) light(e * W * 0.32, front, 15, true, 0.6);
  garden(0, (front + 3 + d / 2) / 2, w - 3, d / 2 - front - 3, key);
  if (d / 2 - front > 6) totem(sign, name, Math.min(w / 2 - 4, 9), front + 1.4);
}

// A long box of dark steel, with the trusses that hold it behind its glass, that comes out over the
// square on two legs in V. Behind it goes a lower wing, clad in rusted steel.
export function cantilever({ w, d, h, key, name }) {
  const { D, v } = seat(d, 26),
    W = w - Math.min(7, w * 0.15),
    way = noise("voladizo", key) < 0.5 ? -1 : 1,
    [n, high] = storeys(h),
    rust = [0x8f5136, 0x7d4a35, 0x9a6240][Math.floor(3 * noise("óxido", key))],
    back = v - D / 2,
    single = n < 2 || W < 26 || d < 30, // too small to have the box
    base = single ? n : Math.max(1, Math.min(3, Math.round(n * 0.4))),
    wing = single ? D : Math.min(15, D * 0.66);
  // Wing: rusted sheets with tall narrow windows
  const tall = base * high + 0.3,
    m = Math.max(3, Math.round(W / 2.6));
  box(0, tall / 2 + 0.1, back + wing / 2, W, tall, wing - 0.3, rust);
  for (const e of [1, -1]) {
    const z = back + wing / 2 + (e * wing) / 2;
    for (let i = 0; i < m; i++) {
      const x = ((i + 0.5) / m - 0.5) * W;
      for (let k = 0; k < base; k++) {
        const s = noise("rendija", key, e, i, k);
        if (s < 0.24) continue;
        const wide = s < 0.6 ? 0.55 : 0.95,
          y = k * high + 0.55;
        pane(
          [x - e * wide, z + e * 0.02],
          [x + e * wide, z + e * 0.02],
          y,
          y + high - 0.75,
          Math.floor(5 * noise("sala", key, e, i, k)),
        );
      }
      box(x - W / m / 2, tall / 2 + 0.1, z, 0.1, tall, 0.22, 0x6b3d2a);
    }
  }
  for (const e of [-1, 1])
    glazing(
      e > 0 ? [W / 2 + 0.02, back + wing - 1.5] : [-W / 2 - 0.02, back + 1.5],
      e > 0 ? [W / 2 + 0.02, back + 1.5] : [-W / 2 - 0.02, back + wing - 1.5],
      0.5,
      tall - 0.9,
      `${key} e${e}`,
      { bay: 3 },
    );
  rooftop(single ? 0 : (way * W) / 4, tall + 0.1, back + wing / 2, single ? W : W / 2, wing, key, {
    edge: rust,
  });
  const face = back + wing;
  if (single) {
    if (W > 14) entry(0, face, 5, Math.min(3.2, high - 0.4));
    apron(w - 3, face + 3.6, d, key);
    if (d / 2 - face > 6) totem(sign, name, Math.min(w / 2 - 4, 11), face + 4.6);
    return;
  }
  // The box, across the wing
  const at = -way * W * 0.2,
    wide = Math.min(17, W * 0.34),
    free = d / 2 - face, // before the wing
    out = Math.min(17, free * 0.62), // how far it flies
    y0 = tall + 0.3,
    k0 = n - base,
    up = k0 * high,
    long = wing + out + 0.6,
    z = back + long / 2 - 0.4;
  box(at, y0 + up / 2 + 0.2, z, wide - 0.3, up, long - 0.3, 0x24323b);
  for (let k = 0; k < k0; k++) {
    const y = y0 + k * high + 0.4;
    around(at, z, wide, long, (a, b, _, i) =>
      glazing(a, b, y, high - 0.5, `${key} v${k}${i}`, { bay: i % 2 ? 4 : 3, c: 0x51606a }),
    );
    if (k) box(at, y - 0.16, z, wide + 0.4, 0.3, long + 0.3, 0x3a474f);
  }
  // Frame around it, thicker at the end that looks to the square
  for (const e of [-1, 1]) {
    box(at, y0 + 0.2 + (e > 0 ? up + 0.1 : -0.03), z, wide + 1.2, 0.6, long + 1.6, 0x39464e);
    for (const f of [-1, 1])
      box(
        at + (e * (wide + 0.5)) / 2,
        y0 + up / 2 + 0.2,
        z + (f * (long + 0.5)) / 2,
        0.8,
        up,
        1,
        0x39464e,
      );
    // Its truss
    const p = Math.max(2, Math.round(long / Math.max(5, up)));
    for (let i = 0; i < p; i++) {
      const [a, b] = [i, i + 1].map((s) => z - long / 2 + (s * long) / p),
        x = at + e * (wide / 2 + 0.35),
        [lo, hi] = i % 2 ? [y0 + 0.4, y0 + up] : [y0 + up, y0 + 0.4];
      beam([x, lo, a], [x, hi, b], 0.42, 0xd9dedd);
      if (i) box(x, y0 + up / 2 + 0.2, a, 0.3, up, 0.3, 0xd9dedd);
    }
  }
  box(at, y0 - 0.16, z, wide + 0.8, 0.1, long + 1.2, wood); // seen from below
  for (const e of [-1, 0, 1])
    box(at + (e * wide) / 3, y0 - 0.24, face + out / 2, 0.24, 0.08, Math.max(1, out - 2), lamps);
  rooftop(at, y0 + up + 0.5, z, wide, long, `${key} c`, { edge: 0x39464e });
  if (wide < 20) solar(at, y0 + up + 0.6, z + 4.4, wide - 2, long - 12);
  // Legs in V, with their feet on one stone
  if (out > 5) {
    const foot = face + out * 0.62;
    for (const e of [-1, 1]) {
      const x = at + e * (wide / 2 - 2);
      box(x, 0.4, foot, 1.6, 0.6, 1.6, 0x9aa5a4);
      for (const f of [-1, 1])
        pipe(
          ivory,
          [x, 0.6, foot],
          [x + e * 0.6, y0 - 0.2, foot + f * Math.min(3.4, out * 0.26)],
          0.27,
        );
    }
    pond(at, face + out * 0.62, wide * 0.5, Math.min(9, out * 0.6));
    // Bands of darker stone from there to the street
    for (let k = face + out + 2.4; k < d / 2 - 1; k += 2.6)
      box(at, 0.215, k, wide, 0.05, 1.1, 0xaeb5b1);
    light(at, face + out / 2, 16, true, 0.9);
  }
  // Terrace on the wing, at the other side
  const side = at + way * (wide / 2 + 0.8);
  handrail(
    [
      [side + way * 0.3, y0 - 0.2, face - 0.15],
      [(way * W) / 2, y0 - 0.2, face - 0.15],
    ],
    0xc9d2d3,
    { toe: false, every: 2.4 },
  );
  // Lobby under the box, with the door beside it
  const door = at + way * (wide / 2 + 5);
  entry(door, face, 5.4, Math.min(3.2, high - 0.4));
  light(door, face + 4, 13, true, 0.7);
  // Its garden, beside the shadow of the box, and lawns along the side of the plot
  const from = at + way * (wide / 2 + 1.5);
  garden(
    (from + (way * w) / 2) / 2 - way * 0.6,
    (face + 4.4 + d / 2) / 2,
    w / 2 - way * from - 1.4,
    d / 2 - face - 4.6,
    key,
  );
  const left = w / 2 - (wide / 2 - way * at) - 2.6;
  if (left > 3 && free > 12) {
    const x = at - way * (wide / 2 + 1 + left / 2);
    box(x, 0.27, face + free / 2, left, 0.14, free - 4, lawn);
    for (let k = 0; k < Math.floor((free - 6) / 6); k++)
      tree(x, face + 5 + k * 6, 5 + 1.6 * noise("fila", key, k));
  }
  if (free > 8) totem(sign, name, door + way * 7, face + 5.2);
}

// Two blocks, one of pale stone with a window for each room and a lower one of dark glass, with
// footbridges over the garden between them
export function twin({ w, d, h, key, name }) {
  const { D, v } = seat(d, 30),
    W = w - Math.min(7, w * 0.15),
    [n, high] = storeys(h),
    way = noise("pasarela", key) < 0.5 ? -1 : 1,
    single = W < 26,
    gap = single ? 0 : Math.max(6, Math.min(12, W * 0.18)),
    wide = single ? W : (W - gap) / 2,
    low = single ? 0 : Math.max(1, n - Math.max(1, Math.round(n * 0.3))),
    stone = [0xe6dfce, 0xdedbd2, 0xd8cdb8][Math.floor(3 * noise("piedra", key))],
    deep = Math.min(D, single ? D : D * 0.86),
    // The stone one goes back and the glass one comes forward.
    [u0, z0] = [(way * (wide + gap)) / 2, v - (D - deep) / 2],
    [u1, z1] = [-u0, v + (D - deep) / 2],
    top = n * high + 0.3;
  // Block of stone
  box(single ? 0 : u0, top / 2 + 0.1, z0, wide, top, deep, stone);
  around(single ? 0 : u0, z0, wide, deep, (a, b, _, i) =>
    holes(a, b, 0, n, high, `${key} p${i}`, {
      look: (k) => (k || i ? {} : { sill: 0.35, cell: 5 }),
    }),
  );
  rooftop(single ? 0 : u0, top + 0.1, z0, wide, deep, key, { edge: stone });
  const face = z0 + deep / 2;
  if (W > 14) entry(single ? 0 : u0, face, Math.min(6, wide * 0.4), Math.min(3.2, high - 0.4));
  if (!single) {
    // Block of glass
    floors(u1, z1, wide - 0.8, deep - 0.8, 0.1, low, high, `${key} v`, {
      slab: 0x3b4a54,
      c: 0x1f2b33,
      out: 0.25,
      fin: 0.35,
      bay: 2.4,
    });
    rooftop(u1, low * high + 0.5, z1, wide, deep, `${key} t`, { edge: 0x3b4a54 });
    // Footbridges of glass between them, with their lattice
    for (let k = 1; k < low; k += 2) {
      const y = k * high + 0.23,
        z = v + (k % 4 === 1 ? 0.12 : -0.2) * deep,
        [x0, x1] = [-gap / 2 - 0.4, gap / 2 + 0.4];
      box(0, y, z, gap + 0.8, 0.4, 3.4, ivory);
      box(0, y + 3.1, z, gap + 0.8, 0.3, 3.8, ivory);
      box(0, y - 0.24, z, gap, 0.08, 0.3, lamps);
      for (const e of [-1, 1]) {
        const [a, b] = [
          [x0, z + e * 1.6],
          [x1, z + e * 1.6],
        ];
        pane(...(e > 0 ? [a, b] : [b, a]), y + 0.2, y + 2.95, 5);
        const m = Math.max(2, Math.round(gap / 3));
        for (let i = 0; i < m; i++) {
          const [p, q] = [i, i + 1].map((s) => x0 + ((x1 - x0) * s) / m);
          beam(
            [p, y + (i % 2 ? 3 : 0.1), z + e * 1.72],
            [q, y + (i % 2 ? 0.1 : 3), z + e * 1.72],
            0.16,
            teal,
          );
        }
      }
    }
    // The garden that goes through
    box(0, 0.24, v, gap - 2.4, 0.08, D - 2, 0x7f9a5a);
    box(0, 0.29, v, 1.8, 0.06, D + 2, 0xd8d3c4);
    for (let z = v - D / 2 + 3, i = 0; z < v + D / 2 - 1; z += 5.4, i++)
      tree((i % 2 ? 1 : -1) * (gap / 2 - 2.6), z, 4.6 + 1.6 * noise("arce", key, i));
    light(0, v, 13, true, 0.6);
  }
  for (const e of [-1, 1]) light(e * W * 0.3, v + D / 2 + 3, 15, true, 0.55);
  apron(w - 3, v + D / 2 + 3.4, d, key);
  if (d / 2 - v - D / 2 > 6) totem(sign, name, single ? Math.min(w / 2 - 4, 9) : u1, v + D / 2 + 3);
}

// Cube of glass inside a lattice of steel, which leaves a garden open at one of its corners
export function lattice({ w, d, h, key, name }) {
  const { D, v } = seat(d, 34),
    W = Math.min(w - Math.min(8, w * 0.16), Math.max(D * 1.5, w * 0.7)),
    [n, high] = storeys(h - (h > 9 ? 1.4 : 0)),
    way = noise("celosía", key) < 0.5 ? -1 : 1,
    skin = [0xf1f4f3, 0xd9b26a, 0xeef0ea, 0x9fc3c4][Math.floor(4 * noise("piel", key))],
    [iw, id] = [W - 2.4, D - 2.4],
    base = n > 1 ? high + 0.3 : 0, // foot of the lattice
    top = n * high + (n > 1 ? 1.7 : 0.6),
    // Rows and columns of diamonds
    rows = Math.max(1, Math.round((top - base) / 5.2)),
    tall = (top - base) / rows;
  floors(0, v, iw, id, 0.1, n, high, key, { slab: 0xdfe4e3, c: 0x3a4a54, out: 0.1 });
  if (n > 1)
    around(0, v, iw + 0.26, id + 0.26, (a, b, long, i) => {
      // Lobby, brighter than the offices
      if (long > 8)
        glazing(a, b, 0.3, high - 0.4, `${key} l${i}`, {
          cells: rooms.lobby,
          bay: 3.6,
          c: 0xd5dbdb,
        });
    });
  around(0, v, W, D, (a, b, long, i) => {
    const m = Math.max(1, Math.round(long / tall / 0.86)),
      at = (s, y) => [a[0] + ((b[0] - a[0]) * s) / m, y, a[1] + ((b[1] - a[1]) * s) / m],
      // The corner that is open: the end of the front and the start of the side that meet there
      open = (s, k) =>
        n > 3 &&
        rows > 2 &&
        k > 0 &&
        k < rows - 1 &&
        (way > 0
          ? (i === 0 && s >= m - 1) || (i === 1 && s < 1)
          : (i === 0 && s < 1) || (i === 3 && s >= m - 1));
    for (let k = 0; k < rows; k++) {
      const [y0, y1] = [base + k * tall, base + (k + 1) * tall];
      for (let s = 0; s < m; s++) {
        if (open(s, k)) continue;
        beam(at(s, y0), at(s + 1, y1), 0.26, skin);
        beam(at(s + 1, y0), at(s, y1), 0.26, skin);
        // Some of the diamonds, between two rows, are shut by a plate that gives shade.
        if (k < rows - 1 && !open(s, k + 1) && noise("placa", key, i, k, s) < 0.34) {
          const [x, y, z] = at(s + 0.5, y1),
            plate = box(
              x,
              y,
              z,
              (0.36 * (long / m + tall)) / 1.1,
              (0.36 * (long / m + tall)) / 1.1,
              0.06,
              skin,
            );
          plate.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]);
          plate.rotateZ(Math.PI / 4);
        }
      }
    }
    for (const y of [base, top]) beam(at(0, y), at(m, y), 0.4, skin);
    if (n > 1)
      for (let s = 0; s <= m; s += 2) {
        const [x, , z] = at(s, 0);
        if (s < m || !(i % 2)) pipe(skin, [x, 0.2, z], [x, base, z], 0.2);
      }
  });
  for (const [x, z] of [
    [-W / 2, v + D / 2],
    [W / 2, v + D / 2],
    [W / 2, v - D / 2],
    [-W / 2, v - D / 2],
  ])
    box(x, (base + top) / 2, z, 0.4, top - base, 0.4, skin);
  // Garden at the open corner
  if (n > 3 && rows > 2) {
    const [x, z] = [way * (W / 2 - 0.9), v + D / 2 - 0.9],
      y = high * Math.max(1, Math.ceil((base + tall) / high)) + 0.3;
    box(way * (W / 2 - 3), y, v + D / 2 - 3, 6, 0.3, 6, 0xdfe4e3);
    liftPlanter(x - way * 0.6, y + 0.15, z - 0.6, 1.6, 1.6);
    smallTree(x - way * 0.6, y + 0.6, z - 0.6, Math.min(4.4, tall));
  }
  rooftop(0, n * high + 0.4, v, iw, id, key);
  const face = v + id / 2;
  if (W > 14) entry(-way * W * 0.18, face + 0.2, 5, Math.min(3.2, high - 0.4));
  for (const e of [-1, 1]) light(e * W * 0.34, v + D / 2 + 3, 15, true, 0.6);
  apron(w - 3, v + D / 2 + 3.4, d, key);
  if (d / 2 - v - D / 2 > 6) totem(sign, name, way * Math.min(w / 2 - 4, 11), v + D / 2 + 4.6);
}
