// Where the people of the terminal go besides their desks: the round control tower, the canteen,
// the infirmary and the training centre. As those of offices.js, each function draws one in a plot
// of w by d metres, with its front to +v and up to h metres tall.
import { noise } from "../../model/noise.js";
import { graphite, ivory, leaf, person, planter, tree } from "../gates/parts.js";
import { beam, box, cylinder, sign, strip } from "../kit.js";
import { handrail, pipe } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { parasol } from "./cabins.js";
import { ring, seat, smallTree, storeys } from "./offices.js";
import { ball, drumGlass, flare, holes, round, vault } from "./shapes.js";
import {
  around,
  asphalt,
  concrete,
  entry,
  forecourt,
  garden,
  glazing,
  lawn,
  light,
  loadBox,
  pane,
  rooftop,
  rooms,
  solar,
  totem,
  within,
  wood,
} from "./site.js";

// Round slab of w by d metres that stands on y
export const disc = (u, y, v, w, high, d, c) => box(u, y + high / 2, v, w, high, d, c, null, round);

// Tower whose shaft narrows as it goes up, with a ribbon of glass that winds around it, over a
// round building under a meadow. `lone` leaves the tower out, as in tower().
export function beacon({ w, d, h, key, name, lone }) {
  const { D, v } = seat(d, 34),
    W = Math.min(w - 5, D * 1.3),
    tall = h >= 14 && !lone,
    n = tall ? (h > 30 ? 2 : 1) : Math.min(3, storeys(h)[0]),
    high = tall ? 3.9 : Math.min(4.2, storeys(h)[1]),
    way = noise("faro", key) < 0.5 ? -1 : 1,
    accent = [0xe2682f, 0x119689, 0x2f6ea3][Math.floor(3 * noise("cinta", key))],
    top = n * high + 0.3;
  for (let k = 0; k < n; k++) {
    const y = k * high + 0.1,
      back = n > 1 && !k ? 3 : 0, // the lobby is set back
      [bw, bd] = [W - back, D - back];
    disc(0, y, v, bw - 0.6, high, bd - 0.6, 0x24323b);
    drumGlass(
      0,
      v,
      bw,
      bd,
      y + 0.3,
      y + high,
      Math.max(12, Math.round((bw + bd) / 2)),
      `${key} ${k}`,
      {
        cells: k || n === 1 ? rooms.office : rooms.lobby,
        c: 0x51646f,
      },
    );
    disc(0, y + high - 0.12, v, W + 1.6, 0.42, D + 1.6, ivory);
    disc(0, y + high - 0.2, v, W + 1, 0.1, D + 1, wood);
    disc(0, y + high - 0.24, v, W + 0.5, 0.05, D + 0.5, lamps);
    disc(0, y + high - 0.26, v, W + 0.1, 0.06, D + 0.1, wood);
  }
  // Meadow on its roof
  disc(0, top, v, W, 0.24, D, lawn);
  const at = tall ? way * W * 0.1 : 0,
    z = v - D * 0.05;
  for (let i = 0; i < 34; i++) {
    const t = 2.4 * i,
      s = noise("mata", key, i),
      q = 0.24 + 0.2 * ((i * 0.618) % 1);
    box(
      Math.sin(t) * W * q,
      top + 0.4 + 0.3 * s,
      v + Math.cos(t) * D * q,
      1 + 1.2 * s,
      0.8 + 0.7 * s,
      1.1 + s,
      [0x4c7a55, 0x8a9a55, 0x64904f, 0xb7a65a][i % 4],
      null,
      leaf,
    ).rotation.y = 6 * s;
  }
  if (tall) {
    const cab = 4.2, // height of its glass
      y0 = h - cab - 3, // floor of the cabin
      r = Math.min(2.9, D * 0.12, h * 0.1), // of the shaft at its top
      s = r / 0.45,
      up = y0 - 2,
      wide = (y) => s * (0.72 - (0.27 * y) / up);
    box(at, up / 2, z, s, up, s, 0xf0f2ef, null, flare).rotation.x = Math.PI;
    disc(at, top + 0.2, z, 2 * wide(top) + 3.4, 0.2, 2 * wide(top) + 3.4, 0xd8d3c4);
    // Ribbon that winds around it, dark by day and with a line of light by night
    const each = 20, // pieces in a turn
      turns = Math.max(0.8, (up - top) / 14),
      m = Math.round(turns * each),
      rise = (up - top - 2.2) / m;
    for (let i = 0; i < m; i++) {
      const t = way * (0.6 + ((i + 0.5) * 2 * Math.PI) / each),
        y = top + 1.4 + (i + 0.5) * rise,
        q = wide(y),
        long = (2 * Math.PI * q) / each,
        band = (o, high3, thick, c) =>
          box(
            at + Math.sin(t) * (q + 0.02),
            y + o,
            z + Math.cos(t) * (q + 0.02),
            Math.hypot(long, rise) + 0.12,
            high3,
            thick,
            c,
          ).rotation.set(0, t, way * Math.atan2(rise, long), "YXZ");
      band(0, 1.5, 0.2, 0x2a5468);
      for (const e of [-1, 1]) band(e * 0.82, 0.18, 0.36, accent);
      band(-0.6, 0.16, 0.28, lamps);
    }
    // Deck for visits half way up
    if (up - top > 15) {
      const y = top + (up - top) * 0.46,
        q = wide(y);
      box(at, y - 0.8, z, (q + 1.4) / 0.72, 1.6, (q + 1.4) / 0.72, 0xf0f2ef, null, flare);
      disc(at, y, z, 2 * q + 5, 0.3, 2 * q + 5, ivory);
      drumGlass(at, z, 2 * q + 2.6, 2 * q + 2.6, y + 0.3, y + 3, 14, `${key} m`, {
        cells: rooms.lobby,
      });
      disc(at, y + 3, z, 2 * q + 4.4, 0.4, 2 * q + 4.4, 0xf0f2ef);
      ring(at, y + 0.3, z, q + 2.3);
    }
    // Cabin: two wide discs with leaning glass between them
    const [low, high2] = [s * 0.72 + 0.1, s * 0.72 + 1.2],
      faces = 16;
    box(at, y0 - 1, z, s, 2, s, 0xf0f2ef, null, flare);
    disc(at, y0, z, 2 * low + 2.6, 0.34, 2 * low + 2.6, ivory);
    disc(at, y0 - 0.12, z, 2 * low + 2.7, 0.2, 2 * low + 2.7, accent);
    ring(at, y0 + 0.36, z, low + 1.15);
    disc(at, y0 + 0.3, z, 2 * low - 0.1, 0.8, 2 * low - 0.1, 0xf0f2ef);
    disc(at, y0 + 0.9, z, low * 1.1, cab - 1, low * 1.1, 0x1b2c38);
    for (let i = 0; i < faces; i++) {
      const [a, b] = [i, i + 1].map((k) => (k * 2 * Math.PI) / faces),
        spot = (t, q) => [at + Math.sin(t) * q, z + Math.cos(t) * q],
        out = high2 - low;
      pane(
        spot(a, low),
        spot(b, low),
        y0 + 1,
        y0 + cab,
        7,
        out * Math.cos(Math.PI / faces),
        out * Math.sin(Math.PI / faces),
      );
      const [p, q] = [spot(a, low + 0.03), spot(a, high2 + 0.03)];
      beam([p[0], y0 + 1, p[1]], [q[0], y0 + cab, q[1]], 0.13, graphite);
    }
    const roof = y0 + cab;
    disc(at, roof - 0.06, z, 2 * high2 + 0.6, 0.08, 2 * high2 + 0.6, lamps);
    disc(at, roof, z, 2 * high2 + 2, 0.44, 2 * high2 + 2, 0xf0f2ef);
    disc(at, roof + 0.44, z, 2 * high2 + 0.4, 0.2, 2 * high2 + 0.4, accent);
    disc(at, roof + 0.64, z, high2 * 1.2, 0.5, high2 * 1.2, 0xb9c3c6);
    // Dome of the radar and its antennas
    box(at, roof + 2.2, z, 2.6, 2.6, 2.6, 0xf4f6f5, null, ball);
    for (const [e, f, k] of [
      [0.62, 0.3, 3.4],
      [-0.6, 0.35, 2.6],
      [0.1, -0.7, 2.9],
    ]) {
      const [p, q] = [at + e * high2, z + f * high2];
      pipe(0xe9eeee, [p, roof + 0.4, q], [p, roof + k, q], 0.05);
      box(p, roof + k, q, 0.22, 0.28, 0.22, k > 3 ? 0xff4031 : 0xe9eeee, null, cylinder);
    }
  }
  const face = v + D / 2;
  if (W > 14) entry(-way * W * 0.12, face - (n > 1 ? 1.8 : 0.5), 4.6, Math.min(3.1, high - 0.4));
  for (const e of [-1, 1]) light(e * W * 0.34, face + 3, 15, true, 0.6);
  garden(0, (face + 3.4 + d / 2) / 2, w - 3, d / 2 - face - 3.4, key);
  if (d / 2 - face > 6) totem(sign, name, Math.min(w / 2 - 4, W * 0.24 + 4) * way, face + 1.6);
}

// Dining hall under white vaults, open to a terrace, and the changing rooms beside it, clad in
// tiles of many blues
export function canteen({ w, d, h, key, name }) {
  const { D, v } = seat(d, 23),
    W = w - Math.min(4, w * 0.1),
    wing = W > 34 ? Math.min(20, W * 0.28) : 0,
    way = noise("comedor", key) < 0.5 ? -1 : 1,
    hall = W - (wing ? wing + 1.4 : 0),
    u0 = wing ? (-way * (W - hall)) / 2 : 0,
    n = Math.max(1, Math.round(hall / 9)),
    bay = hall / n,
    rise = Math.min(3.8, h * 0.4, bay * 0.46),
    eave = Math.min(3.6, h - rise - 0.3),
    [back, front] = [v - D / 2, v + D / 2],
    shell = 0xf1f3f0;
  box(u0, eave / 2 + 0.1, v, hall - 0.3, eave, D - 0.4, 0x2b3238);
  for (const e of [-1, 1])
    box(u0 + e * (hall / 2 - 0.1), eave / 2 + 0.1, v, 0.3, eave, D - 0.2, shell);
  box(u0, eave / 2 + 0.1, back + 0.1, hall, eave, 0.3, shell);
  for (let i = 0; i < n; i++) {
    const u = u0 + (i - (n - 1) / 2) * bay;
    box(u, eave + rise / 2 + 0.1, v, bay, rise, D, shell, null, vault);
    glazing(
      [u - bay / 2 + 0.3, front],
      [u + bay / 2 - 0.3, front],
      0.25,
      eave - 0.2,
      `${key} ${i}`,
      {
        cells: rooms.lobby,
        bay: 2.2,
        c: 0xd9dfdf,
      },
    );
    // Glass that fills the arch, and the edge of the vault that flies over it
    box(u, eave + rise * 0.46 + 0.1, front, bay * 0.92, rise * 0.92, 0.12, 0x2b3238, null, vault);
    const m = 6,
      arc = (s) => rise * Math.sqrt(Math.max(0, 1 - (2 * s) ** 2));
    for (let k = 0; k < m; k++) {
      const [a, b] = [k / m - 0.5, (k + 1) / m - 0.5],
        tall = arc(Math.max(Math.abs(a), Math.abs(b))) - 0.34;
      if (tall < 0.4) continue;
      pane([u + a * bay, front + 0.1], [u + b * bay, front + 0.1], eave + 0.16, eave + tall, 5);
      box(u + a * bay, eave + arc(a) / 2, front + 0.12, 0.08, arc(a), 0.1, 0xd9dfdf);
    }
    const p = (k) => [
      Math.cos((k * Math.PI) / 12) * (bay / 2),
      Math.sin((k * Math.PI) / 12) * rise,
    ];
    for (let k = 0; k < 12; k++) {
      const [[a, b], [e, f]] = [p(k), p(k + 1)],
        m2 = box(
          u + (a + e) / 2,
          eave + (b + f) / 2 + 0.16,
          front + 0.7,
          Math.hypot(e - a, f - b) + 0.06,
          0.16,
          1.5,
          shell,
        );
      m2.rotation.z = Math.atan2(f - b, e - a);
    }
    for (const e of i ? [1] : [-1, 1])
      pipe(
        shell,
        [u + (e * bay) / 2, 0.2, front + 1.2],
        [u + (e * bay) / 2, eave + 0.2, front + 1.2],
        0.13,
      );
    box(u, eave + 0.02, front + 0.9, bay * 0.8, 0.05, 0.1, lamps);
    light(u, front + 4, 11, true, 0.8);
    // Skylights along its top
    if (D > 14)
      for (const f of [-0.24, 0.04]) {
        box(u, eave + rise + 0.12, v + f * D, 1.8, 0.24, 2.6, 0x9fd0e0);
        box(u, eave + rise + 0.06, v + f * D, 2.1, 0.2, 2.9, 0xb9c3c6);
      }
  }
  // Kitchen behind, with its hoods
  if (D > 13 && hall > 16) {
    const [kw, z] = [Math.min(15, hall * 0.5), back + 3];
    box(u0, eave / 2 + 0.9, z, kw, eave + 1.6, 6.4, 0xc9cfcd);
    box(u0, eave + 1.75, z, kw + 0.5, 0.2, 6.9, 0x8b989e);
    for (let k = 0; k < 3; k++) {
      const x = u0 + (k - 1) * kw * 0.27;
      pipe(0xc3cccd, [x, eave + 1.7, z], [x, Math.min(h + 1, eave + 4.4), z], 0.34);
      box(x, Math.min(h + 1, eave + 4.4) + 0.24, z, 1, 0.16, 1, graphite, null, cylinder);
    }
    box(u0 + kw * 0.3, eave + 2.2, z - 1.8, 3, 0.8, 1.6, 0xd3dadb);
  }
  // Changing rooms: tiles in blues and whites, with a line of high windows and two doors
  if (wing) {
    const x = (way * (W - wing)) / 2,
      tall = Math.min(4.6, h - 0.3),
      deep = D * 0.86,
      z = back + deep / 2,
      tone = [0x2f7fb0, 0x5aa9cf, 0xe6eef0, 0x1f5f8c, 0x8fc6dc];
    box(x, tall / 2 + 0.1, z, wing - 0.2, tall, deep - 0.2, 0x3f8fbd);
    around(x, z, wing, deep, (a, b, long, i) => {
      if (i === 2) return;
      const m = Math.round(long / 1.5),
        k0 = Math.max(2, Math.round(tall / 1.15)),
        turn = Math.atan2(a[1] - b[1], b[0] - a[0]);
      for (let k = 0; k < k0; k++)
        for (let j = 0; j < m; j++) {
          const s = (j + 0.5) / m;
          box(
            a[0] + (b[0] - a[0]) * s,
            0.1 + ((k + 0.5) * tall) / k0,
            a[1] + (b[1] - a[1]) * s,
            long / m - 0.07,
            tall / k0 - 0.07,
            0.12,
            tone[Math.floor(5 * noise("azulejo", key, i, j, k))],
          ).rotation.y = turn;
        }
    });
    box(x, tall + 0.2, z, wing + 0.5, 0.3, deep + 0.5, ivory);
    pane(
      [x - wing / 2 + 1, z + deep / 2 + 0.08],
      [x + wing / 2 - 1, z + deep / 2 + 0.08],
      tall - 1.2,
      tall - 0.5,
      5,
    );
    for (const [e, c] of [
      [-1, 0xe2a02e],
      [1, 0x1f5f8c],
    ]) {
      const p = x + e * wing * 0.24;
      box(p, 1.3, z + deep / 2 + 0.08, 1.5, 2.3, 0.1, 0xf4f6f5);
      box(p, 1.25, z + deep / 2 + 0.13, 1.2, 2.1, 0.06, c);
      box(p, 2.62, z + deep / 2 + 0.7, 2.6, 0.12, 1.5, ivory);
      box(p, 2.54, z + deep / 2 + 0.7, 1.6, 0.05, 0.14, lamps);
    }
    solar(x, tall + 0.3, z, wing - 1.6, deep - 2);
    light(x, z + deep / 2 + 3, 12, true, 0.6);
  }
  // Terrace of boards with its tables, under strings of lights
  const free = d / 2 - front - 1.8;
  if (free < 5) return;
  const deep = Math.min(8.6, free - 0.6),
    z = front + 1.9 + deep / 2;
  box(u0, 0.24, z, hall, 0.08, deep, 0xb98f5f);
  const m = Math.floor(hall / 4.6),
    j0 = deep > 7 ? 2 : 1;
  for (let j = 0; j < j0; j++)
    for (let i = 0; i < m; i++) {
      const s = noise("mesa", key, i, j);
      if (s < 0.16) continue;
      parasol(
        u0 + (i - (m - 1) / 2) * 4.6 + (j ? 1.2 : 0),
        0.24,
        z + (j - (j0 - 1) / 2) * 3.8,
        [0xe2a02e, 0xf4f1ea, 0xd9643a][Math.floor(3 * s)],
      );
    }
  for (const [a, f, c] of [
    [0.22, 1.2, 0x2f6ea3],
    [-0.16, -2, 0xe2a02e],
    [0.4, -0.4, 0x3f8f63],
  ])
    person(u0 + a * hall, 0.26, z + f * 0.6, 5 * a, c);
  if (hall > 20) {
    const posts = Math.max(2, Math.round(hall / 12)),
      edge = z + deep / 2 - 0.3;
    for (let i = 0; i <= posts; i++) {
      const x = u0 + (i / posts - 0.5) * (hall - 1);
      box(x, 1.9, edge, 0.12, 3.6, 0.12, graphite);
      if (i === posts) continue;
      const long = (hall - 1) / posts;
      for (let k = 0; k < 8; k++) {
        const y = (s) => 3.6 - 2.4 * s * (1 - s);
        beam(
          [x + (long * k) / 8, y(k / 8), edge],
          [x + (long * (k + 1)) / 8, y((k + 1) / 8), edge],
          0.03,
          graphite,
        );
        box(
          x + (long * (k + 0.5)) / 8,
          y((k + 0.5) / 8) - 0.1,
          edge,
          0.14,
          0.14,
          0.14,
          lamps,
          null,
          leaf,
        );
      }
    }
  }
  garden(0, (z + deep / 2 + 0.6 + d / 2) / 2, w - 3, d / 2 - z - deep / 2 - 0.6, key);
  if (wing) totem(sign, name, (way * (W - wing)) / 2, front + 3);
}

const mint = 0x2f9e6b;
// Ambulance that looks to +v
function ambulance(u, v, angle) {
  within(u, v, angle, () => {
    box(0, 1.5, -0.6, 2.1, 2.1, 4.3, 0xf6f7f5);
    box(0, 1.05, 2.05, 2.05, 1.2, 1.5, 0xf6f7f5);
    box(0, 1.9, 1.75, 1.9, 0.75, 0.9, 0x1b2c38);
    for (const y of [1.05, 1.32]) box(0, y, -0.1, 2.14, 0.16, 5.2, y > 1.2 ? 0xe8d23a : mint);
    box(0, 2.62, 1.1, 1.6, 0.2, 0.4, 0x3aa0ff);
    for (const e of [-1, 1]) {
      box(e * 1.07, 1.95, -1.2, 0.04, 0.8, 0.26, mint);
      box(e * 1.07, 1.95, -1.2, 0.04, 0.26, 0.8, mint);
      for (const f of [-1.7, 1.9])
        box(e * 0.95, 0.42, f, 0.78, 0.26, 0.78, 0x14191d, null, cylinder).rotation.z = Math.PI / 2;
    }
  });
}
// Low white building with a round end, a tall sign with a green cross, a porch for the ambulances
// and, where it fits, a place for a helicopter
export function clinic({ w, d, h, key, name }) {
  const { D, v } = seat(d, 17),
    W = w - Math.min(5, w * 0.12),
    way = noise("cruz", key) < 0.5 ? -1 : 1,
    n = Math.min(2, storeys(h)[0]),
    high = Math.min(3.9, storeys(h)[1]),
    top = n * high + 0.3,
    curl = W > D * 1.5, // it has a round end
    long = curl ? W - D / 2 : W,
    u0 = curl ? (-way * D) / 4 : 0,
    end = u0 + (way * long) / 2, // where the round part begins
    [_back, front] = [v - D / 2, v + D / 2],
    white = 0xf4f6f4;
  box(u0, top / 2 + 0.1, v, long - 0.2, top, D - 0.2, white);
  // Windows in ribbons between upright fins of three greens
  const walls = (a, b, i) => {
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]),
      turn = Math.atan2(a[1] - b[1], b[0] - a[0]),
      m = Math.max(1, Math.round(size / 1.1));
    for (let k = 0; k < n; k++)
      glazing(a, b, k * high + 1, high - 1.5, `${key} ${i}${k}`, { bay: 2.2, c: white });
    for (let j = 0; j <= m; j++) {
      const s = noise("lama", key, i, j);
      if (s < 0.45) continue;
      box(
        a[0] + ((b[0] - a[0]) * j) / m,
        top / 2 + 0.2,
        a[1] + ((b[1] - a[1]) * j) / m,
        0.22,
        top - 0.6,
        0.5,
        s < 0.62 ? mint : s < 0.8 ? 0x7cc4a2 : 0xcfe6da,
      ).rotation.y = turn;
    }
  };
  around(u0, v, long, D, (a, b, _, i) => {
    if (curl && i === (way > 0 ? 1 : 3)) return;
    walls(a, b, i);
  });
  if (curl) {
    disc(end, 0.1, v, D - 0.4, top - 0.5, D - 0.4, 0x24323b);
    for (let k = 0; k < n; k++)
      drumGlass(
        end,
        v,
        D,
        D,
        k * high + 0.35,
        (k + 1) * high,
        Math.round(D * 1.1),
        `${key} c${k}`,
        {
          cells: k ? rooms.office : rooms.lobby,
          c: 0xb9c3c6,
        },
      );
    for (let k = 1; k <= n; k++) disc(end, k * high - 0.05, v, D + 1.4, 0.4, D + 1.4, white);
  }
  for (let k = 1; k <= n; k++) box(u0, k * high + 0.15, v, long + 0.6, 0.4, D + 1.4, white);
  if (curl) rooftop(u0 - way * 1.5, top + 0.1, v, long - 3, D + 0.8, key, { edge: white });
  else rooftop(u0, top + 0.1, v, long, D, key, { edge: white });
  // Blade with the cross, white on its edge at night
  const tall = Math.min(h + 1.5, top + 4.5),
    x = end - way * (curl ? 3.4 : 2),
    face = front + 1.2;
  if (W > 14 && d / 2 - front > 4) {
    box(x, tall / 2 + 0.1, face, 3.2, tall, 0.5, white);
    const y = tall - 1.9;
    for (const [p, q, o, c] of [
      [2.5, 0.96, 0.27, lamps],
      [0.96, 2.5, 0.27, lamps],
      [2.3, 0.76, 0.33, mint],
      [0.76, 2.3, 0.33, mint],
    ])
      for (const e of [-1, 1]) box(x, y, face + e * o, p, q, 0.06, c);
    const door = x - way * 5.2;
    entry(door, front, 5, Math.min(3.1, high - 0.3));
    totem(sign, name, x + way * 0.2, front + 4.4);
  }
  // Porch of the ambulances, at the other end
  const free = d / 2 - front,
    p = u0 - way * (long / 2 - 6);
  if (free > 9 && W > 30) {
    box(p, 0.22, front + 4.6, 11, 0.06, 9, asphalt);
    box(p, 4.1, front + 4.4, 11.6, 0.4, 8.4, white);
    box(p, 4.1, front + 8.62, 11.7, 0.5, 0.14, mint);
    box(p, 3.86, front + 4.4, 7, 0.06, 0.24, lamps);
    for (const e of [-1, 1])
      pipe(white, [p + e * 5.2, 0.2, front + 7.8], [p + e * 5.2, 4, front + 7.8], 0.2);
    ambulance(p - 2.4, front + 4.4, 0);
    if (noise("urgencia", key) < 0.7) ambulance(p + 2.4, front + 5, Math.PI);
    person(p, 0.2, front + 2, 0.4, mint);
    light(p, front + 5, 13, false, 0.9);
  }
  // Heliport: a disc with its H and its lights
  const room = free - 10.4,
    q = Math.min(17, room - 1, w * 0.4);
  if (q > 12) {
    const [a, b] = [-way * (w / 2 - q / 2 - 1.6), d / 2 - q / 2 - 0.8];
    disc(a, 0.2, b, q, 0.08, q, asphalt);
    disc(a, 0.24, b, q - 1.2, 0.06, q - 1.2, white);
    disc(a, 0.26, b, q - 1.9, 0.06, q - 1.9, 0x4a5a66);
    const s = q * 0.13;
    for (const e of [-1, 1]) strip(a + e * s, b, 0.7, 4 * s, 0xf6f7f5).position.y = 0.34;
    strip(a, b, 2 * s, 0.7, 0xf6f7f5).position.y = 0.34;
    for (let k = 0; k < 12; k++)
      box(
        a + Math.sin((k * Math.PI) / 6) * (q / 2 - 0.3),
        0.36,
        b + Math.cos((k * Math.PI) / 6) * (q / 2 - 0.3),
        0.3,
        0.16,
        0.3,
        lamps,
        null,
        cylinder,
      );
    light(a, b, 12, false, 0.6);
    const [g, c] = [
      a + way * (q / 2 + 1.4 + (w / 2 - 1.6 - way * a - q / 2 - 1.4) / 2),
      w / 2 - 1.6 - way * a - q / 2 - 1.4,
    ];
    garden(g, b, c, q + 1.6, key);
  } else garden(0, (front + 9.6 + d / 2) / 2, w - 3, d / 2 - front - 9.6, key);
}

// Classrooms in a long bar of colours, an auditorium that rises towards the street, the dome of the
// simulator and a crane to practise with
export function academy({ w, d, h, key, name }) {
  const { D, v } = seat(d, 14),
    W = w - Math.min(6, w * 0.12),
    [n, high] = storeys(Math.min(h, 16)),
    way = noise("aulas", key) < 0.5 ? -1 : 1,
    paints = [0xe2a02e, 0xd9643a, 0x2f9e8f, 0x2f6ea3, 0xf4f1ea],
    [_back, front] = [v - D / 2, v + D / 2],
    top = n * high + 0.3,
    free = d / 2 - front;
  box(0, top / 2 + 0.1, v, W, top, D, 0xe9e6dc);
  // Each window has a panel of colour beside it, and no floor has them in the same places.
  around(0, v, W, D, (a, b, long, i) => {
    holes(a, b, 0, n, high, `${key} ${i}`, { bay: 4.2, wide: 2.3, c: 0x51606a });
    const m = Math.max(1, Math.round((long - 0.8) / 4.2)),
      turn = Math.atan2(a[1] - b[1], b[0] - a[0]),
      wide = Math.min(0.8, long / m / 2 - 1.33); // clear of the panel of the next window
    for (let k = 0; k < n; k++)
      for (let j = 0; j < m; j++) {
        const s = noise("panel", key, i, j, k),
          t = ((j + 0.5) / m) * long + (s < 0.5 ? -1 : 1) * (1.32 + wide / 2),
          [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
        box(
          a[0] + du * t - dv * 0.08,
          (k + 0.5) * high + 0.24,
          a[1] + dv * t + du * 0.08,
          wide,
          high - 0.9,
          0.14,
          paints[Math.floor(5 * ((s * 9) % 1))],
        ).rotation.y = turn;
      }
    const [p, q] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let k = 1; k < n; k++)
      box(p, k * high + 0.12, q, long + 0.2, 0.22, 0.2, 0xffffff).rotation.y = turn;
  });
  rooftop(0, top + 0.1, v, W, D, key);
  if (W > 14 && free > 4 && (free < 12 || W < 40)) entry(0, front, 4.6, Math.min(3.1, high - 0.4));
  if (free < 12 || W < 40) return forecourt(0, (front + 3 + d / 2) / 2, w - 3, free - 3, key);
  // Auditorium: a box that rests on its back edge and rises over the entrance
  const bw = Math.min(15, W * 0.24),
    long = Math.min(17, free * 0.62),
    tilt = 0.2,
    tall = Math.min(5.4, h - 0.6 - long * Math.sin(tilt)),
    u = -way * W * 0.24;
  if (tall > 2.6) {
    const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)],
      y = 0.4 + (tall / 2) * cos + (long / 2) * sin,
      z = front - 1 + (long / 2) * cos,
      // Point of the box, `a` metres over its middle and `b` before it
      on = (a, b) => [y + a * cos + b * sin, z - a * sin + b * cos],
      part = (e, a, b, sw, sh, sd, c) => {
        const [p, q] = on(a, b);
        box(u + e, p, q, sw, sh, sd, c).rotation.x = -tilt;
      };
    part(0, 0, 0, bw, tall, long, paints[1]);
    for (let k = 1; k < 9; k++)
      for (const e of [-1, 1])
        part((e * bw) / 2, 0, (k / 9 - 0.5) * long, 0.12, tall, 0.12, 0xb34f2c);
    for (const e of [-1, 1]) {
      part(0, e * (tall / 2 + 0.05), 0.2, bw + 0.5, 0.3, long + 0.9, ivory);
      part(e * (bw / 2 + 0.1), 0, long / 2 + 0.2, 0.3, tall, 0.7, ivory);
    }
    // Its glass, over the street
    const [y0, z0] = on(-tall / 2 + 0.2, long / 2 + 0.05),
      [y1, z1] = on(tall / 2 - 0.2, long / 2 + 0.05),
      m = Math.max(3, Math.round(bw / 2.4));
    for (let k = 0; k < m; k++) {
      const [a, b] = [k / m - 0.5, (k + 1) / m - 0.5].map((s) => u + s * (bw - 0.3));
      pane([a, z0], [b, z0], y0, y1, 5, z1 - z0);
      beam([a, y0, z0 + 0.05], [a, y1, z1 + 0.05], 0.12, ivory);
    }
    for (const e of [-1, 1]) {
      const [p, q] = on(-tall / 2, long * 0.34);
      for (const f of [-1, 1])
        pipe(ivory, [u + e * bw * 0.32, 0.2, q], [u + e * bw * 0.32 + f * 1.5, p, q], 0.2);
      box(u + e * bw * 0.32, 0.3, q, 1.2, 0.3, 1.2, concrete);
    }
    light(u, z + long * 0.3, 14, true, 0.8);
  }
  const door = u + way * (bw / 2 + 5);
  entry(door, front, 5.4, Math.min(3.1, high - 0.4));
  totem(sign, name, door + way * 6, front + 4.4);
  // Dome of the simulator, on a ring of glass
  const size = Math.min(12, W * 0.18, 2 * (h - 1)),
    [x, z] = [way * (W / 2 - size / 2 - 1), front + size / 2 + 0.6];
  disc(x, 0.1, z, size + 1.6, 0.5, size + 1.6, concrete);
  box(x, size * 0.3 + 0.4, z, size, size, size, 0xf4f6f5, null, ball);
  for (const y of [0.32, 0.56]) {
    const q = 2 * Math.sqrt(0.25 - (y - 0.5 + 0.2) ** 2) * size;
    disc(x, size * (y - 0.2) + 0.36, z, q + 0.08, 0.08, q + 0.08, 0xb4bec1);
  }
  box(x - way * 0.2, 1.4, front + 0.5, 3, 2.4, 3, 0x51606a);
  drumGlass(x, z, size + 0.9, size + 0.9, 0.6, Math.min(2.6, size * 0.24), 18, `${key} s`, {
    cells: rooms.control,
  });
  light(x, z + size / 2, 12, false, 0.7);
  // Yard to practise: a small gantry crane over three boxes
  const deep = free - size - 3;
  if (deep > 11) {
    const [a, b] = [way * (w / 2 - 10), d / 2 - Math.min(deep / 2, 7) - 0.6],
      top2 = Math.min(9.4, h),
      crane = 0x2a6f9e;
    box(a, 0.22, b, 18, 0.05, 11.6, asphalt);
    for (const e of [-1, 1]) {
      for (const f of [-1, 1]) {
        beam([a + e * 8.2, 0.9, b + f * 3], [a + e * 8.2, top2 - 0.4, b + f * 1.1], 0.44, crane);
        box(a + e * 8.2, 0.62, b + f * 3, 0.5, 0.84, 1.5, graphite);
      }
      box(a + e * 8.2, 1.2, b, 0.4, 0.5, 6.4, crane);
      box(a, top2, b + e * 1.1, 17.4, 0.7, 0.44, crane);
    }
    box(a - 1.6, top2 + 0.7, b, 2.4, 0.8, 2.6, graphite);
    box(a - 1.6, top2 - 1.6, b + 1.9, 1.5, 1.7, 1.5, 0x9fc4d2);
    for (const e of [-1, 1])
      for (const f of [-1, 1])
        beam([a - 1.6 + e, top2, b + f * 0.6], [a - 1.6 + 2 * e, 6.2, b + f], 0.05, graphite);
    if (top2 > 8) loadBox(a - 1.6, 4.9, b, `${key} izada`);
    loadBox(a + 0.4, 1.54, b, `${key} suelo`);
    person(a - 7, 0.24, b + 4.4, 0.6);
    person(a - 5.8, 0.24, b + 4.8, -0.8, 0x2f9e8f);
    light(a, b, 13, false, 0.8);
    const wide = w - 24;
    garden(
      -way * (w / 2 - 1.6 - wide / 2),
      (front + long + 1 + d / 2) / 2,
      wide,
      d / 2 - front - long - 1,
      key,
    );
  } else {
    planter(door, front + 7.4, 4, 2, 0.45);
    tree(door, front + 7.4, 5);
  }
  if (free > 26) smallTree(door - way * 2, 0.2, front + 9, 4.4);
  handrail(
    [
      [door - 5, 0.2, front + 5.4],
      [door - 5, 0.2, front + 9],
    ],
    0xb9c3c6,
    { toe: false },
  );
}
