import { t } from "../i18n/index.js";
import { onStreet } from "./around.js";
import { palettes, crate as shell } from "./containers.js";
import { beam, box, cylinder, strip, yellow } from "./kit.js";
import { beltPlots, build, green, lots } from "./plots.js";
import { greens, paints } from "./scatter.js";
import { label } from "./signage.js";

// Buildings and yards of the port area, laid out so that every plot is in use.
const grey = 0x697882,
  dark = 0x203544,
  pale = 0xe4e8e6,
  navy = 0x17303f,
  teal = 0x248285,
  verm = 0xda502c,
  road = 0x55636c,
  lawn = 0x8ba05e;
let n = 0;
// Whole number under k, in the same order on every load. One more call changes all that follows.
function next(k) {
  n = (n * 7 + 5) % 9973;
  return n % k;
}

// From 6 to 9 m tall. None stands on a street of the staff.
function tree(x, z, kind = next(9) ? "round" : "pine") {
  const [h, color] = [6 + next(5) * 0.7, greens[next(greens.length)]];
  if (!onStreet(x, z, 1)) green.put(kind, x, 0, z, h, color);
}
// Centred on x, z and 1 m tall
function hedge(x, z, w, d) {
  box(x, 0.55, z, w, 1, d, 0x4c7a55);
}
// Parked along Z or, with `along`, along X. Its colour comes from next().
function car(x, z, along = false) {
  green.put("car", x, 0.02, z, 1, paints[next(paints.length)], { turn: along ? Math.PI / 2 : 0 });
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
// Container of a carrier, from 0 to 7, along X or, when turned, along Z. It is scenery: it has no
// number and stays out of `storage`, so nobody can find it or click on it.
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
// Reach stacker along X, with its boom towards `turn`, 1 or -1
function stacker(x, z, turn = 1) {
  box(x, 2, z, 7.4, 1.6, 3.4, 0xe08a1e);
  for (const u of [-2.4, 2.4])
    for (const v of [-1.6, 1.6])
      box(x + u, 1, z + v, 2, 0.9, 2, 0x14191d, null, cylinder).rotation.x = Math.PI / 2;
  box(x - turn * 1.2, 3.8, z, 2, 2.1, 1.9, 0x1b2c38);
  beam([x - turn * 3.4, 3.4, z], [x + turn * 6, 7.8, z], 0.8, 0xe08a1e);
  box(x + turn * 6.2, 6.6, z, 1.1, 0.5, 11.8, yellow);
}
// Building w metres long in X, d in Z and h tall, with skylights. `wall` and `top` are colours.
function hall(x, z, w, h, d, wall, top) {
  box(x, h / 2, z, w, h, d, wall);
  box(x, 0.7, z, w + 0.2, 1.4, d + 0.2, grey);
  box(x, h + 0.35, z, w + 1, 0.7, d + 1, top);
  for (let u = -w / 2 + 5; u < w / 2 - 3; u += 8)
    box(x + u, h + 0.78, z, 2.4, 0.16, d - 5, 0xcfe0e4);
  box(x + w / 2 - 6, h + 1.6, z + d / 4 - 0.1, 4, 1.8, 3, 0x9aa4a5);
}
// Roller doors of w by h metres on the wall at z, which faces +Z when d is 1 and -Z when it is -1.
// `list` has their distances from x.
function doors(x, z, list, w, h, d) {
  for (const u of list) {
    box(x + u, h / 2 + 0.05, z, w, h, 0.24, 0xeef1ef);
    for (let y = 0.7; y < h; y += 0.9) box(x + u, y, z + d * 0.13, w - 0.3, 0.07, 0.04, grey);
    for (const e of [-1, 1])
      box(x + u + e * (w / 2 + 0.35), 0.6, z + d * 0.5, 0.25, 1.2, 0.25, yellow);
  }
}
const kinds = {
  // Workshop, fuel point and spare parts
  workshop(x, a, b) {
    const z = a + 24;
    hall(x, z, 56, 13, 32, 0xc3ccce, verm);
    doors(x, z + 16.1, [-20, -10, 0, 10, 20], 7.6, 8.4, 1);
    label(t("TALLER"), "wrench", x, 11, z + 16.2, 17, 2.3, { back: navy, accent: verm });
    for (const u of [-25, -15, -5, 5, 15, 25]) strip(x + u, z + 28, 0.2, 18, yellow);
    stacker(x - 10, z + 27);
    lorry(x + 10, z + 27, 1, false);
    // What has no room on a shallow plot
    if (b - a < 78) return;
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
  empties(x, a, b) {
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
  inspection(x, a, b) {
    const z = a + 20;
    hall(x, z, 58, 9.5, 24, pale, 0x3a6f94);
    doors(x, z + 12.1, [-24, -17, -10, 10, 17, 24], 4.4, 4.8, 1);
    box(x, 2.4, z + 12.2, 9, 4.8, 0.3, dark);
    box(x, 5.4, z + 14, 12, 0.4, 4, 0x3a6f94);
    label(t("INSPECCIÓN FRONTERIZA"), "search", x, 7.7, z + 12.2, 25, 2.2, { accent: 0x3a6f94 });
    for (const u of b - a > 78 ? [-24, -10, 17] : [-24]) lorry(x + u, z + 22, 1);
    // Drive-through scanner
    const s = b - 26;
    carPark(x + 14, b - 20, 36);
    if (b - a < 78) return;
    box(x - 14, 0.08, s, 7, 0.06, 34, road);
    for (const e of [-1, 1]) box(x - 14 + e * 4.6, 3.4, s, 2, 6.8, 12, 0xdfe5e6);
    box(x - 14, 7.2, s, 12, 1, 12.1, 0x3a6f94);
    lorry(x - 14, s - 1, -1);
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
  stop(x, a, b) {
    const mid = (a + b) / 2;
    for (const [z, d] of [
      [a + 15, 1],
      [b - 15, -1],
    ])
      for (let k = -7; k <= 7; k++) {
        strip(x + k * 4.4, z, 0.2, 21);
        // The way in goes between the lorries of the front.
        if (d < 0 && (k === -1 || k === 0)) continue;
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
  substation(x, a, b) {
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
  fire(x, a, b) {
    const z = a + 18;
    hall(x - 6, z, 40, 8.5, 20, 0xb9382c, pale);
    doors(x - 6, z + 10.1, [-14, -5, 4, 13], 6.4, 5.6, 1);
    label(t("BOMBEROS DEL PUERTO"), "flame", x - 6, 7.1, z + 10.2, 22, 1.9, { accent: 0xb9382c });
    box(x + 22, 8, z, 7, 16, 7, pale);
    box(x + 22, 16.4, z, 7.8, 0.8, 7.8, 0xb9382c);
    const deep = b - a > 78;
    for (const u of deep ? [-5, 4] : [-5]) {
      box(x - 6 + u, 1.9, z + 18, 2.6, 2.6, 8.4, 0xc8281f);
      box(x - 6 + u, 2.3, z + 21, 2.65, 1, 2, 0x193848);
      box(x - 6 + u, 3.5, z + 17, 0.8, 0.4, 7, pale);
      box(x - 6 + u, 0.5, z + 18, 2.5, 0.9, 7, 0x14191d);
    }
    const [h, wide] = deep ? [b - 24, 32] : [b - 13, 23],
      at = deep ? x : x + 8;
    box(at, 0.15, h, wide, 0.2, wide, pale, null, cylinder);
    box(at, 0.18, h, wide - 2, 0.2, wide - 2, 0x4d6470, null, cylinder);
    for (const u of [-3.4, 3.4]) box(at + u, 0.3, h, 1.3, 0.06, 11, pale);
    box(at, 0.3, h, 6, 0.06, 1.3, pale);
    for (const v of [-10, 0, 10]) tree(x + 27, h + v);
  },
};
// One 70 m plot of the service belt, between z = a (fence) and z = b (yard), with its ways in
export function plot({ kind, x, a, b, gates }) {
  box(x, 0.03, (a + b) / 2, 69.96, 0.08, b - a - 0.04, 0x9aa4a6);
  for (const d of [-1, 1]) box(x + d * 34, 0.12, (a + b) / 2, 2, 0.24, b - a, lawn);
  for (let z = a + 5; z < b - 3; z += 9) tree(x + 34, z);
  let from = x - 33;
  for (const g of [...gates.toSorted((p, q) => p.x - q.x), null]) {
    const to = g ? g.x - g.wide / 2 - 1.2 : x + 33;
    if (to - from > 1) hedge((from + to) / 2, b - 1.2, to - from, 1.4);
    if (!g) break;
    box(g.x, 0.045, b - g.deep / 2, g.wide, 0.09, g.deep, road);
    from = g.x + g.wide / 2 + 1.2;
  }
  if (kinds[kind]) kinds[kind](x, a + 1, b - 3);
  else build(() => beltPlots[kind](a + 1, b - 3), { x, z: 0 });
}
// Ground left over between the plots, the zones and the tracks
export function lot({ kind, x, a, b, box: [x0, , x1], gate }) {
  build(() => lots[kind](x1 - x0, a, b, gate === undefined ? 0 : gate - x), { x, z: 0 });
}
// Gardens and staff parking between an office building and the yard, from z = a to b. `cars` is the
// middle of that parking, or null, and `d` the side of the street that goes to it.
export function gardens(x, a, b, cars, d) {
  // Planters on the paved apron around the building.
  for (const e of [-1, 1]) {
    box(x + e * 17, 0.45, a - 7, 21, 0.3, 8, lawn);
    box(x + e * 26.5, 0.45, a - 29, 5, 0.3, 34, lawn);
    for (const u of [10, 17, 24]) tree(x + e * u, a - 7);
    for (const v of [-42, -34, -26, -18]) tree(x + e * 26.5, a + v);
    box(x + e * 5, 0.8, a - 7, 0.7, 0.5, 6, 0x8a6a4a);
  }
  if (b - a < 6) return;
  // The parking takes the side of the yard.
  if (cars) {
    box(x + d * 1.6, 0.05, cars, 59.2, 0.1, 17, road);
    for (const e of [-1, 1]) for (const v of [-5.6, 5.6]) carPark(x + e * 14.5, cars + v, 25);
  }
  const end = cars ? cars - 8.5 : b;
  box(x, 0.06, (a + end) / 2, 60, 0.12, end - a, lawn);
  box(x, 0.14, (a + end) / 2, 5, 0.08, end - a + 0.04, 0xc9cec6);
  for (const e of [-1, 1]) {
    for (let z = a + 4; z < end - 2; z += 8) tree(x + e * 5.5, z);
    hedge(x + e * 18, a + 1.5, 22, 1.2);
    for (const u of [12, 18, 24]) tree(x + e * u, a + 6);
  }
}
// Rows of trees on both sides of the plaza of each gate, along its avenue and clear of its signs. A gate
// with pre-gates has them only by the plaza. busy(x, z) tells where their roads, the tracks and the plots are.
export function groves(gates, fence, front, busy) {
  // Whether x, z is off the ground that a gate opens on, and the gate that x is nearer to
  const off = (x, z, g) => {
      const t = Math.min(1, Math.max(0, (z - g.portal + 124) / 64));
      return Math.abs(x - g.x) > 8 + (g.width / 2 - 8) * t + 9;
    },
    own = (x) => gates.toSorted((p, q) => Math.abs(x - p.x) - Math.abs(x - q.x))[0];
  for (const g of gates)
    for (const d of [-1, 1])
      for (let u = 19, r = 0; u < g.width / 2 + 40; u += 11, r++) {
        const x = g.x + d * u;
        if (own(x) !== g) continue;
        for (let z = front + 16; z < fence - 14; z += 10)
          if (
            (!g.way || z > fence - 76) &&
            // Along the avenue there is a row already.
            (r || z > g.portal - 134) &&
            !busy(x, z) &&
            gates.every((o) => off(x, z, o))
          )
            tree(x, z, r % 3 === 1 ? "cypress" : "round");
      }
}
