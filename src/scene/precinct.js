import * as T from "three";
import { t } from "../i18n/index.js";
import { palettes, crate as shell } from "./containers.js";
import { beam, box, cylinder, strip, yellow } from "./kit.js";
import { label } from "./signage.js";

// Buildings and yards of the port area, laid out so that every plot is in use.
const grey = 0x697882,
  dark = 0x203544,
  pale = 0xe4e8e6,
  navy = 0x17303f,
  teal = 0x248285,
  verm = 0xda502c,
  road = 0x55636c,
  lawn = 0x7f9a72;
const crown = new T.IcosahedronGeometry(0.5, 0);
let n = 0;
function next(k) {
  n = (n * 7 + 5) % 9973;
  return n % k;
}

function tree(x, z) {
  const h = 5 + next(4) * 0.7;
  box(x, h * 0.25, z, 0.35, h * 0.5, 0.35, 0x665145, null, cylinder);
  box(
    x,
    h * 0.72,
    z,
    h * 0.62,
    h * 0.8,
    h * 0.62,
    [0x3c7259, 0x2f6a4f, 0x5f8349][next(3)],
    null,
    crown,
  );
}
function hedge(x, z, w, d) {
  box(x, 0.55, z, w, 1, d, 0x4c7a55);
}
function car(x, z, along = false) {
  const c = [0xd9dfe2, 0x7d1f22, 0x25405c, 0x30363b, 0x8b9296, 0xf0f1ee][next(6)],
    [w, d] = along ? [4.3, 1.8] : [1.8, 4.3];
  box(x, 0.72, z, w, 0.75, d, c);
  box(x, 1.32, z, along ? 2.2 : 1.6, 0.6, along ? 1.6 : 2.2, 0x1b2c38);
  box(x, 0.35, z, w * (along ? 0.8 : 1.02), 0.6, d * (along ? 1.02 : 0.8), 0x14191d);
}
// A row of parking spaces centred on x.
function carPark(x, z, w, fill = 0.7) {
  const k = Math.floor(w / 3);
  for (let i = 0; i <= k; i++) {
    const u = x + (i - k / 2) * 3;
    strip(u, z, 0.12, 5.4);
    if (i < k && next(100) < fill * 100) car(u + 1.5, z);
  }
}
function crate(x, y, z, c, turned) {
  box(x, y, z, 12.1, 2.6, 2.44, palettes[c], null, shell).rotation.y = turned ? Math.PI / 2 : 0;
}
// Parked lorry along Z with its cab towards d.
function lorry(x, z, d, loaded = true) {
  box(x, 1.2, z, 2.5, 0.35, 12.6, grey);
  if (loaded) crate(x, 2.72, z, next(8), true);
  box(x, 0.55, z - d * 4.2, 2.4, 1, 3.6, 0x14191d);
  box(
    x,
    2.15,
    z + d * 8.1,
    2.45,
    2.9,
    2.5,
    [0xe6eced, 0xd84232, 0x18989d, 0x2074bb, 0xf5b123][next(5)],
  );
  box(x, 2.75, z + d * 8.3, 2.5, 1, 2.2, 0x193848);
  box(x, 0.55, z + d * 7.4, 2.4, 1, 3.4, 0x14191d);
}
function stacker(x, z, turn = 1) {
  box(x, 2, z, 7.4, 1.6, 3.4, 0xe08a1e);
  for (const u of [-2.4, 2.4])
    for (const v of [-1.6, 1.6])
      box(x + u, 1, z + v, 2, 0.9, 2, 0x14191d, null, cylinder).rotation.x = Math.PI / 2;
  box(x - turn * 1.2, 3.8, z, 2, 2.1, 1.9, 0x1b2c38);
  beam([x - turn * 3.4, 3.4, z], [x + turn * 6, 7.8, z], 0.8, 0xe08a1e);
  box(x + turn * 6.2, 6.6, z, 1.1, 0.5, 11.8, yellow);
}
function hall(x, z, w, h, d, wall, top) {
  box(x, h / 2, z, w, h, d, wall);
  box(x, 0.7, z, w + 0.2, 1.4, d + 0.2, grey);
  box(x, h + 0.35, z, w + 1, 0.7, d + 1, top);
  for (let u = -w / 2 + 5; u < w / 2 - 3; u += 8)
    box(x + u, h + 0.78, z, 2.4, 0.16, d - 5, 0xcfe0e4);
  box(x + w / 2 - 6, h + 1.6, z + d / 4, 4, 1.8, 3, 0x9aa4a5);
}
function doors(x, z, list, w, h, d) {
  for (const u of list) {
    box(x + u, h / 2 + 0.05, z, w, h, 0.24, 0xeef1ef);
    for (let y = 0.7; y < h; y += 0.9) box(x + u, y, z + d * 0.13, w - 0.3, 0.07, 0.04, grey);
    for (const e of [-1, 1])
      box(x + u + e * (w / 2 + 0.35), 0.6, z + d * 0.5, 0.25, 1.2, 0.25, yellow);
  }
}
const kinds = [
  // Workshop, fuel point and spare parts
  (x, a, b) => {
    const z = a + 24;
    hall(x, z, 56, 13, 32, 0xc3ccce, verm);
    doors(x, z + 16.1, [-20, -10, 0, 10, 20], 7.6, 8.4, 1);
    label(t("TALLER"), "wrench", x, 11, z + 16.2, 17, 2.3, { back: navy, accent: verm });
    for (const u of [-25, -15, -5, 5, 15, 25]) strip(x + u, z + 28, 0.2, 18, yellow);
    stacker(x - 10, z + 27);
    lorry(x + 10, z + 27, 1, false);
    for (let k = 0; k < 4; k++) crate(x - 24 + k * 13, 1.38, b - 12, k * 2, false);
    crate(x - 24, 4, b - 12, 5, false);
    for (let k = 0; k < 6; k++)
      box(
        x + 28 + (k % 2) * 2.2,
        0.9,
        b - 14 + Math.floor(k / 2) * 2.2,
        1.9,
        1.6,
        1.9,
        0x14191d,
        null,
        cylinder,
      );
    // Fuel point
    box(x - 8, 5.6, b - 27, 22, 0.7, 9, pale);
    box(x - 8, 5.6, b - 27, 22.3, 0.3, 9.3, verm);
    for (const u of [-8, 8]) {
      box(x - 8 + u, 2.7, b - 27, 0.5, 5.4, 0.5, grey);
      box(x - 8 + u * 0.55, 1.1, b - 27, 1, 2, 0.8, verm);
    }
    box(x + 17, 1.9, b - 27, 3.2, 11, 3.2, pale, null, cylinder).rotation.z = Math.PI / 2;
  },
  // Depot of empty containers
  (x, a, b) => {
    const rows = Math.max(1, Math.floor((b - a - 24) / 21));
    for (let r = 0; r < rows; r++) {
      const z = a + 17 + r * 21;
      if (r) box(x, 0.09, z - 10.5, 66, 0.05, 6, road);
      for (let c = 0; c < 5; c++)
        for (let q = 0; q < 4; q++) {
          const levels = 2 + next(4),
            v = z - 4 + q * 2.6;
          // Room for the light masts of the plot.
          if (c % 4 === 0 && Math.abs(v - (a + b) / 2) < 3) continue;
          for (let k = 0; k < levels; k++)
            crate(
              x - 26 + c * 13,
              1.38 + k * 2.62,
              z - 4 + q * 2.6,
              (c * 3 + r + (next(5) ? 0 : 1)) % 8,
              false,
            );
        }
    }
    stacker(x - 12, b - 16);
    box(x + 22, 1.9, b - 12, 14, 3.6, 6, pale);
    box(x + 22, 3.9, b - 12, 14.6, 0.4, 6.6, teal);
    for (const u of [-4, 0, 4]) box(x + 22 + u, 2.2, b - 8.95, 2.2, 1.3, 0.1, dark);
    for (const u of [-6.6, 6.6]) box(x - 20 + u, 2, b - 6, 0.25, 4, 0.25, grey);
    label(t("DEPÓSITO DE VACÍOS"), "box", x - 20, 4.4, b - 6, 18, 2.2, {});
  },
  // Border inspection hall and scanner
  (x, a, b) => {
    const z = a + 20;
    hall(x, z, 58, 9.5, 24, pale, 0x3a6f94);
    doors(x, z + 12.1, [-24, -17, -10, 10, 17, 24], 4.4, 4.8, 1);
    box(x, 2.4, z + 12.2, 9, 4.8, 0.3, dark);
    box(x, 5.4, z + 14, 12, 0.4, 4, 0x3a6f94);
    label(t("INSPECCIÓN FRONTERIZA"), "search", x, 7.7, z + 12.2, 25, 2.2, { accent: 0x3a6f94 });
    for (const u of [-24, -10, 17]) lorry(x + u, z + 22, 1);
    // Drive-through scanner
    const s = b - 26;
    box(x - 14, 0.08, s, 7, 0.06, 34, road);
    for (const e of [-1, 1]) box(x - 14 + e * 4.6, 3.4, s, 2, 6.8, 12, 0xdfe5e6);
    box(x - 14, 7.2, s, 12, 1, 12, 0x3a6f94);
    lorry(x - 14, s - 1, -1);
    carPark(x + 14, b - 20, 36);
    box(x + 14, 0.1, b - 27, 36, 0.3, 2.6, lawn);
    for (let u = -14; u <= 14; u += 7) tree(x + 14 + u, b - 27);
    carPark(x + 14, b - 34, 36, 0.5);
    lorry(x - 26, s + 3, -1);
    for (const u of [-20, -30]) strip(x + u, s, 0.2, 36, yellow);
    // Units held for inspection
    if (b - a > 110)
      for (let k = 0; k < 8; k++)
        crate(x - 20 + (k % 4) * 13.5, 1.38, (a + b) / 2 + (k < 4 ? 3 : 8), (k * 3) % 8, false);
  },
  // Truck park with its rest area
  (x, a, b) => {
    const mid = (a + b) / 2;
    for (const [z, d] of [
      [a + 15, 1],
      [b - 15, -1],
    ])
      for (let k = -7; k <= 7; k++) {
        strip(x + k * 4.4, z, 0.2, 21);
        if (k < 7 && next(100) < 72) lorry(x + k * 4.4 + 2.2, z - d, d, next(3) > 0);
      }
    for (let u = -28; u <= 28; u += 9)
      if (Math.abs(Math.abs(u) - 24) > 3) strip(x + u, mid + 8, 4, 0.18);
    box(x, 0.15, mid, 40, 0.3, 8, lawn);
    box(x, 2, mid, 16, 3.9, 6, pale);
    box(x, 4.1, mid, 17, 0.4, 7, teal);
    for (const u of [-14, -11, 11, 14]) tree(x + u, mid);
    label(t("ÁREA DE DESCANSO"), "truck", x, 2.9, mid + 3.1, 13, 1.5, {});
  },
  // Substation, washing bay and water tanks
  (x, a, b) => {
    const z = a + 16;
    box(x - 12, 0.1, z, 44, 0.2, 20, 0xb9b6a8);
    for (let k = -2; k <= 2; k++)
      for (const v of [-4.5, 4.5]) {
        box(x - 12 + k * 8, 1.8, z + v, 4.6, 3.4, 4, 0x8fa3a8);
        for (const u of [-1.2, 0, 1.2])
          box(x - 12 + k * 8 + u, 4.2, z + v, 0.35, 1.6, 0.35, 0x7a4a34, null, cylinder);
      }
    for (const v of [-4.5, 4.5]) box(x - 12, 6.2, z + v, 42, 0.12, 0.12, grey);
    for (const u of [-33.6, 9.6])
      for (const v of [-9.6, 9.6]) box(x + u, 3.2, z + v, 0.3, 6.4, 0.3, grey);
    for (const v of [-9.8, 9.8])
      for (const h of [0.7, 1.5, 2.2]) box(x - 12, h, z + v, 44, 0.06, 0.06, grey);
    for (const v of [-5.5, 5.5]) {
      box(x + 23, 4, z + v, 9, 8, 9, pale, null, cylinder);
      box(x + 23, 8.2, z + v, 9.4, 0.5, 9.4, teal, null, cylinder);
    }
    const w = b - 22;
    box(x, 0.08, w, 48, 0.06, 40, road);
    hall(x, w - 2, 44, 7, 16, 0xdde3e2, teal);
    for (const u of [-15, -5, 5, 15]) {
      box(x + u, 2.8, w + 6.1, 6.6, 5.4, 0.2, dark);
      box(x + u, 2.8, w - 10.1, 6.6, 5.4, 0.2, dark);
    }
    label(t("LAVADO"), "drop", x, 6.6, w + 6.6, 13, 1.7, { accent: teal });
    lorry(x - 5, w - 20, 1);
    lorry(x + 15, w + 13, 1, false);
  },
  // Fire station with its helipad
  (x, a, b) => {
    const z = a + 18;
    hall(x - 6, z, 40, 8.5, 20, 0xb9382c, pale);
    doors(x - 6, z + 10.1, [-14, -5, 4, 13], 6.4, 5.6, 1);
    label(t("BOMBEROS DEL PUERTO"), "flame", x - 6, 7.1, z + 10.2, 22, 1.9, { accent: 0xb9382c });
    box(x + 22, 8, z, 7, 16, 7, pale);
    box(x + 22, 16.4, z, 7.8, 0.8, 7.8, 0xb9382c);
    for (const u of [-14, 4]) {
      box(x - 6 + u, 1.9, z + 18, 2.6, 2.6, 8.4, 0xc8281f);
      box(x - 6 + u, 2.3, z + 21, 2.65, 1, 2, 0x193848);
      box(x - 6 + u, 3.5, z + 17, 0.8, 0.4, 7, pale);
      box(x - 6 + u, 0.5, z + 18, 2.5, 0.9, 7, 0x14191d);
    }
    const h = b - 24;
    box(x, 0.15, h, 32, 0.2, 32, pale, null, cylinder);
    box(x, 0.18, h, 30, 0.2, 30, 0x4d6470, null, cylinder);
    for (const u of [-3.4, 3.4]) box(x + u, 0.3, h, 1.3, 0.06, 11, pale);
    box(x, 0.3, h, 6, 0.06, 1.3, pale);
    for (const u of [-26, 26]) for (const v of [-10, 0, 10]) tree(x + u, h + v);
  },
];
// One 70 m plot of the service belt, between z = a (fence) and z = b (yard).
export function plot(kind, x, a, b) {
  box(x, 0.03, (a + b) / 2, 70, 0.08, b - a, 0x9aa4a6);
  for (const d of [-1, 1]) box(x + d * 34, 0.12, (a + b) / 2, 2, 0.24, b - a, lawn);
  for (let z = a + 5; z < b - 3; z += 9) tree(x + 34, z);
  hedge(x, b - 1.2, 66, 1.4);
  kinds[kind % kinds.length](x, a + 1, b - 3);
}
// Whatever is left beyond the last plot: planted, never bare concrete.
export function verge(x0, x1, a, b) {
  const w = x1 - x0;
  if (w < 5) return;
  box((x0 + x1) / 2, 0.06, (a + b) / 2, w, 0.12, b - a, lawn);
  for (let x = x0 + 4; x < x1 - 2; x += 9)
    for (let z = a + 5; z < b - 3; z += 10) if (next(10) < 7) tree(x + next(4), z + next(4));
}
// Gardens and staff parking between an office building and the yard.
export function gardens(x, a, b) {
  // Planters on the paved apron around the building.
  for (const e of [-1, 1]) {
    box(x + e * 17, 0.45, a - 7, 21, 0.3, 8, lawn);
    box(x + e * 26.5, 0.45, a - 29, 5, 0.3, 34, lawn);
    for (const u of [10, 17, 24]) tree(x + e * u, a - 7);
    for (const v of [-42, -34, -26, -18]) tree(x + e * 26.5, a + v);
    box(x + e * 5, 0.8, a - 7, 0.7, 0.5, 6, 0x8a6a4a);
  }
  const d = b - a;
  if (d < 14) return;
  box(x, 0.06, (a + b) / 2, 60, 0.12, d, lawn);
  box(x, 0.14, (a + b) / 2, 5, 0.08, d, 0xc9cec6);
  for (const e of [-1, 1]) {
    for (let z = a + 4; z < b - 2; z += 8) tree(x + e * 5.5, z);
    if (d > 26) {
      box(x + e * 18.5, 0.15, b - 10, 21, 0.1, 17, road);
      carPark(x + e * 18.5, b - 15, 20);
      carPark(x + e * 18.5, b - 5, 20);
    }
    hedge(x + e * 18, a + 1.5, 22, 1.2);
    for (const u of [12, 18, 24]) tree(x + e * u, a + 6);
  }
}
// Groves on both sides of the gate plaza, clear of the carriageway and its signs.
export function groves(gx, half, portal, fence, front) {
  for (const d of [-1, 1])
    for (let z = front + 14; z < fence - 14; z += 9)
      for (let u = half + 40; u > 14; u -= 9) {
        const t = Math.min(1, Math.max(0, (z - portal + 124) / 64));
        if (u < 8 + (half - 8) * t + 9 || next(10) < 4) continue;
        tree(gx + d * (u + next(4)), z + next(4));
      }
}
// Warehouse or tank farm on the frontage road. The doors face the road (-Z).
const names = [
  t("LOGÍSTICA MARÍTIMA"),
  t("FRÍO PORTUARIO"),
  t("ALMACÉN GENERAL"),
  t("CONSOLIDACIÓN"),
];
export function depot(i, x, y, w, depth, lamps) {
  const face = y - depth / 2,
    d = face - 8;
  if (i % 3 === 2) {
    for (const u of [-15, 8])
      for (const v of [-8, 12]) {
        box(x + u, 6, y + v, 17, 12, 17, 0xe6e6db, null, cylinder);
        box(x + u, 12.3, y + v, 17.4, 0.7, 17.4, grey, null, cylinder);
        box(x + u, 9.5, y + v, 17.2, 1.1, 17.2, verm, null, cylinder);
        beam([x + u + 8.8, 0, y + v - 3], [x + u + 8.8, 12.4, y + v + 3], 0.5, pale);
      }
    // Bund wall, pipe rack and loading arms
    for (const v of [-18.5, 22]) box(x - 3, 0.8, y + v, 44, 1.6, 0.5, 0xc0c5c1);
    for (const u of [-25, 19]) box(x + u, 0.8, y + 1.7, 0.5, 1.6, 41, 0xc0c5c1);
    for (const h of [0.8, 1.6, 2.4])
      box(x - 3, h, y + 2, 1, 0.45, 38, [teal, verm, pale][Math.round(h / 0.8) - 1]);
    box(x + 10, 5.2, face - 9, 18, 0.5, 9, pale);
    for (const u of [2, 18]) box(x + u, 2.5, face - 9, 0.4, 5, 0.4, grey);
    box(x - 16, 2.2, face - 8, 14, 4.2, 7, pale);
    box(x - 16, 4.5, face - 8, 14.6, 0.4, 7.6, verm);
    label(t("COMBUSTIBLES"), "drop", x - 16, 3.3, face - 11.6, 12, 1.4, {
      accent: verm,
      turn: Math.PI,
    });
    return;
  }
  const tint = i % 2 ? teal : 0x3a5f7a;
  box(x, 5.5, y, w, 11, depth, [0xc9d1d2, 0xb7c4c9, 0xd6d3c8][i % 3]);
  box(x, 11.3, y, w + 1, 0.8, depth + 1, i % 2 ? teal : 0x6f8290);
  for (const e of [-1, 1]) box(x, 9.9, y + e * (depth / 2 + 0.1), w, 0.5, 0.3, tint);
  for (let u = -w / 2 + 3; u < w / 2; u += 6)
    for (const e of [-1, 1]) box(x + u, 5.4, y + e * (depth / 2 + 0.08), 0.35, 10.8, 0.3, 0xaab5b8);
  let k = 0;
  for (let u = -w / 2 + 6; u < w / 2 - 3; u += 7.5, k++) {
    box(x + u, 2.6, face - 0.2, 4.4, 5, 0.3, grey);
    box(x + u, 6.2, face - 1, 5, 0.25, 2.2, dark);
    box(x + u, 5.97, face - 0.5, 1.2, 0.25, 0.3, lamps);
    for (const e of [-1.9, 1.9]) box(x + u + e, 0.6, face - 0.8, 0.35, 1.1, 1, yellow);
    strip(x + u - 3.75, d, 0.16, 14);
    // Trailers backed onto the docks
    if ((k + i) % 3) {
      box(x + u, 1.2, d, 2.5, 0.35, 12.6, grey);
      crate(x + u, 2.7, d, next(8), true);
      box(x + u, 0.55, d + 4, 2.4, 1, 3.6, 0x14191d);
    }
    for (let q = -14; q <= 14; q += 7) box(x + u, 11.78, y + q, 5.2, 0.16, 3.6, 0x35526b);
  }
  label(names[(i - Math.floor(i / 3)) % 4], "box", x, 8.1, face - 0.3, 24, 2.2, {
    accent: tint,
    turn: Math.PI,
  });
  // Staff parking behind
  carPark(x, y + depth / 2 + 3.2, w - 6, 0.55);
}
// Plots between the frontage road and the shore.
export function shoreside(i, x, z) {
  const kind = i ? 1 + ((i - 1) % 3) : 0;
  if (kind === 0) {
    // Harbour master's tower
    box(x, 0.06, z, 56, 0.14, 38, 0xa9b0ae);
    box(x - 4, 4.2, z - 4, 34, 8.4, 14, pale);
    for (const y of [2.6, 6.2]) box(x - 4, y, z - 4, 34.2, 1.7, 14.2, 0x295469);
    box(x - 4, 8.7, z - 4, 35, 0.6, 15, navy);
    box(x + 18, 17, z - 4, 7, 34, 7, pale);
    box(x + 18, 16, z - 0.42, 1.6, 30, 0.2, 0x295469);
    box(x + 18, 34.6, z - 4, 13, 1, 13, navy, null, cylinder);
    box(x + 18, 37, z - 4, 13.4, 4, 13.4, 0x295469, null, cylinder);
    box(x + 18, 39.4, z - 4, 15, 0.9, 15, pale, null, cylinder);
    box(x + 18, 43, z - 4, 0.3, 7, 0.3, grey);
    box(x + 18, 42, z - 4, 5, 0.6, 0.5, pale);
    label(t("AUTORIDAD PORTUARIA"), "anchor", x - 4, 10.4, z + 2.6, 24, 2.3, { accent: 0x2b6ca3 });
    for (const u of [-24, -21, -18]) {
      box(x + u, 5, z + 9, 0.16, 10, 0.16, pale);
      box(x + u + 1.3, 8.9, z + 9, 2.4, 1.6, 0.05, [0xc8281f, 0x1f4ea1, 0xf2b61c][(u + 24) / 3]);
    }
    carPark(x + 3, z + 13, 39);
  } else if (kind === 1 || kind === 3) {
    // Solar field
    for (let v = -12; v <= 12; v += 6)
      for (let u = -24; u <= 24; u += 6) {
        box(x + u, 1.7, z + v, 5.6, 0.12, 3.6, 0x24486b).rotation.x = 0.42;
        box(x + u, 0.8, z + v, 0.2, 1.6, 0.2, grey);
      }
    for (const u of [-29, 29]) for (const v of [-12, -4, 4, 12]) tree(x + u, z + v);
  } else {
    // Sports ground and trees
    box(x, 0.06, z, 46, 0.14, 28, 0x5f9455);
    for (const v of [-13, 13]) box(x, 0.15, z + v, 42, 0.04, 0.2, pale);
    for (const u of [-21, 0, 21]) box(x + u, 0.15, z, 0.2, 0.04, 26, pale);
    for (const e of [-1, 1]) {
      for (const v of [-2.5, 2.5]) box(x + e * 21, 1.1, z + v, 0.12, 2.2, 0.12, pale);
      box(x + e * 21, 2.2, z, 0.12, 0.12, 5, pale);
      for (const v of [-12, -6, 0, 6, 12]) tree(x + e * 27, z + v);
    }
  }
}
