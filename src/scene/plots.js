import { t } from "../i18n/index.js";
import { trawler, yacht } from "./boats.js";
import { palettes, crate as shell } from "./containers.js";
import { box } from "./kit.js";
import { addLight } from "./light.js";
import { mason, oval, rect } from "./mason.js";
import { greens, paints, scatter } from "./scatter.js";
import { label } from "./signage.js";
import { lamps, scene } from "./stage.js";

// What stands on each plot of the port area: along the frontage road, by the shore and inside the
// fence. Each kind is drawn around 0, 0 with its front, the side of the road, towards +Z. Those of
// the belt go from Z = a, by the fence, to Z = b.

// Buildings, and trees and cars, of all the port area until harbour() closes them
export const works = mason(scene);
export const green = scatter(scene);

const m = works,
  pale = 0xeceeec,
  steel = 0x66747e,
  dark = 0x24323b,
  yellow = 0xf2b632,
  verm = 0xda502c,
  teal = 0x248285,
  navy = 0x17303f,
  asphalt = 0x55636c,
  lawn = 0x8ba05e,
  concrete = 0xc4c6c0;
let turned = 0, // radians that the plot being drawn is turned
  seed = 911;
// As random() of kit.js, with its own seed
const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  },
  pick = (list) => list[Math.floor(rand() * list.length)];

const floor = (x, z, w, d, y, color) =>
    m.face(
      [x - w / 2, y, z + d / 2],
      [x + w / 2, y, z + d / 2],
      [x + w / 2, y, z - d / 2],
      [x - w / 2, y, z - d / 2],
      color,
    ),
  line = (x, z, w, d, color = 0xe7eeed) => floor(x, z, w, d, 0.15, color),
  tree = (x, z, h = 6 + rand() * 3, kind = rand() < 0.15 ? "pine" : "round") => {
    const [u, v] = m.spot(x, z);
    green.put(kind, u, 0, v, h, pick(greens));
  },
  // Car at rest along Z, or along X with `turn` at a right angle
  car = (x, z, turn = 0, y = 0.05, color = pick(paints)) => {
    const [u, v] = m.spot(x, z);
    green.put("car", u, y, v, 1, color, { turn: turned + turn + (rand() < 0.5 ? Math.PI : 0) });
  },
  // Container of a carrier, from 0 to 7, along X or, when `along`, along Z. It is scenery: it has no
  // number and nobody can find it.
  crate = (x, y, z, c, along) => {
    const [u, v] = m.spot(x, z);
    box(u, y, v, 12.1, 2.6, 2.44, palettes[c], null, shell).rotation.y = along ? Math.PI / 2 : 0;
  },
  board = (text, icon, x, y, z, w, h, accent = teal) => {
    const [u, v] = m.spot(x, z);
    label(text, icon, u, y, v, w, h, { accent, turn: turned });
  },
  light = (x, z, r = 30) => {
    const [u, v] = m.spot(x, z);
    addLight(u, v, r, false, 0.75);
  },
  // Mast with two lamps
  mast = (x, z, h = 13) => {
    const [u, v] = m.spot(x, z);
    m.rod([x, 0, z], [x, h, z], 0.16, steel, { n: 5 });
    m.block(x, h, z, 2.6, 0.24, 0.5, steel);
    for (const e of [-0.9, 0.9]) box(u + e, h - 0.1, v, 0.8, 0.16, 0.6, lamps);
    addLight(u, v, 46, false, 0.8, [u, h - 0.1, v]);
  };
// Row of parking spaces across, centred on x
function carPark(x, z, w, fill = 0.7) {
  const k = Math.floor(w / 2.8);
  for (let i = 0; i <= k; i++) {
    const u = x + (i - k / 2) * 2.8;
    line(u, z, 0.12, 5);
    if (i < k && rand() < fill) car(u + 1.4, z);
  }
}
// Lorry at rest along Z with its cab towards d. Without a load it is a bare chassis; `body` is a box
// of that colour, or null for a container.
function lorry(x, z, d = 1, body = null, loaded = true) {
  const cab = pick([0xe6eced, 0xd84232, 0x18989d, 0x2074bb, 0xf5b123]);
  m.block(x, 1, z, 2.4, 0.35, 12.6, 0x3a444a);
  if (loaded && body === null) crate(x, 2.7, z, Math.floor(rand() * 8), true);
  else if (loaded) m.block(x, 1.35, z, 2.5, 2.8, 12.4, body);
  m.prism(rect(2.45, 2.4, x, z + d * 8.1), 0.8, 3.6, {
    to: rect(2.4, 2, x, z + d * 7.9),
    color: cab,
    cap: cab,
  });
  m.block(x, 2.2, z + d * 8.25, 2.5, 0.9, 1.9, 0x193848);
  for (const v of [-5, -3.7, 6.2, 8.3]) m.block(x, 0.05, z + d * v, 2.44, 1, 1, 0x14191d);
}
// Low building for people with a band of windows on every storey
const offices = (x, z, w, d, h, color = pale, roof = 0xb9bdba) =>
  m.prism(rect(w, d, x, z), 0.1, h, {
    style: "ribbon",
    color,
    bay: 3,
    floor: 3.4,
    share: 0.4,
    rim: 0.7,
    cap: roof,
  });
// Row of dock doors w metres wide on the wall at z, which faces +Z
const docks = (x, z, w, h = 6.4) =>
  m.prism(rect(w, 0.3, x, z), 0, h, {
    style: "docks",
    bay: 6,
    floor: h,
    color: 0xe5e8e7,
    cap: 0x4a575e,
  });
// Skylights, and solar panels on the other half
function rooftop(x, z, w, d, y) {
  for (let u = -w / 2 + 5; u < w / 2 - 3; u += 7) {
    if (u < 0)
      for (const v of [-0.3, 0, 0.3]) m.block(x + u, y, z + v * d, 5.4, 0.2, d * 0.24, 0x2b4a68);
    else m.block(x + u, y, z, 2.2, 0.3, d * 0.78, 0xdcebee);
  }
}
const cone = (x, z, d, y0, y1, color, top = 0.05) =>
  m.prism(oval(d, d, 14, x, z), y0, y1, {
    to: oval(d * top, d * top, 14, x, z),
    color,
    cap: null,
    smooth: true,
  });
const tank = (x, z, d, h, color = pale, ring = verm, n = 18) => {
  m.prism(oval(d, d, n, x, z), 0, h, { color, smooth: true, cap: null });
  if (ring !== null)
    m.prism(oval(d + 0.12, d + 0.12, n, x, z), h * 0.72, h * 0.84, {
      color: ring,
      smooth: true,
      cap: null,
    });
  m.prism(oval(d + 0.3, d + 0.3, n, x, z), h, h + 0.35, { color: steel, smooth: true, cap: null });
  cone(x, z, d, h + 0.3, h + 0.3 + d * 0.07, 0xd6dad8, 0.02);
};
// Covered belt on trestles between two points [x, y, z]
function belt(a, b, color = 0x7d8f98) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]),
    n = Math.max(1, Math.round(l / 12));
  m.rod(a, b, 1.35, color);
  for (let i = 1; i < n; i++) {
    const [x, y, z] = a.map((v, k) => v + ((b[k] - v) * i) / n);
    if (y > 3)
      for (const e of [-1, 1])
        m.rod([x + e * 1.4, 0, z + e], [x, y - 0.6, z], 0.17, steel, { n: 3 });
  }
}
const heap = (x, z, w, d, h, color) =>
  m.prism(oval(w, d, 11, x, z), 0.1, h, {
    to: oval(w * 0.08, d * 0.12, 11, x, z),
    color,
    smooth: true,
    cap: color,
  });
// Reach stacker or loader, seen from far
const loader = (x, z, color = 0xe08a1e, d = 1) => {
  m.block(x, 0.9, z, 5.6, 1.7, 3, color);
  m.block(x - d * 0.8, 2.6, z, 1.9, 1.6, 1.9, 0x1b2c38);
  m.rod([x - d * 2.4, 3, z], [x + d * 4.6, 6, z], 0.4, color);
  for (const u of [-1.9, 1.9])
    for (const v of [-1.4, 1.4]) m.block(x + u, 0.05, z + v, 1.6, 1.6, 0.7, 0x14191d);
};
// Fence of a yard, as a few rails on posts
const fence = (x, z, w, d) => {
  const [a, b] = [Math.max(w, 0.08), Math.max(d, 0.08)];
  for (const y of [0.7, 1.5, 2.2]) m.block(x, y, z, a, 0.07, b, steel);
};

// ---- Along the frontage road, 54 m wide. The plot begins at Z = 34.5, behind the pavement, and its ways
// in are in `entries` of outskirts.js. Lorries wait clear of them, with an aisle along the front.

// Asphalt along the front of a plot, from Z = z to its edge
const apron = (z, w = 60) => floor(0, (z + 34.5) / 2, w, 34.5 - z, 0.12, asphalt);
const names = [t("LOGÍSTICA MARÍTIMA"), t("ALMACÉN GENERAL"), t("CONSOLIDACIÓN")];
let named = 0;
export const roadPlots = {
  // Warehouse with a row of docks, whose colours and roof change from one to the next
  docks() {
    const i = named++,
      color = [0xdbe1e2, 0xd9d4c6, 0xc3d0d4][i % 3],
      tint = [0x2c6f8f, 0xb9512e, 0x3c7a5a][i % 3];
    apron(12);
    m.prism(rect(54, 34, 0, -5), 0, 10.6, { style: "sheet", color, bay: 4, cap: null });
    m.prism(rect(54.4, 34.4, 0, -5), 9, 9.9, { color: tint, cap: null });
    if (i % 2) for (const v of [-13.5, 3.5]) m.gable(0, 10.6, v, 55, 2.6, 17.4, 0x9fabaf, color);
    else {
      m.prism(rect(55, 35, 0, -5), 10.6, 11.3, { color: tint, cap: 0xb7bebe });
      rooftop(0, -5, 54, 34, 11.3);
    }
    docks(-4, 12.2, 44);
    m.block(-4, 6.5, 13.2, 44, 0.25, 2.4, dark);
    offices(23, 9, 9, 9, 8.6, 0xf2f3f1);
    board(names[i % 3], "box", -4, 8.1, 12.3, 24, 2.1, tint);
    for (let k = 0; k < 7; k++)
      if ((k + i) % 3)
        lorry(-23 + k * 6.3, 19.4, 1, k % 2 ? null : pick([0xe9eceb, 0x2f5d8a, 0xb23c2e]));
  },
  // Fuel depot: tanks inside their bund, pipes and a loading bay
  tanks() {
    apron(19);
    for (const [x, z, d, h] of [
      [-16, -9, 18, 13],
      [4, -9, 18, 13],
      [-18, 10, 12, 9],
      [-4, 10, 12, 9],
      [19, -13, 8, 11],
      [19, -3, 8, 11],
    ]) {
      tank(x, z, d, h);
      for (let k = 0; k < 5; k++) {
        const a = 0.4 + k * 0.32,
          r = d / 2 + 0.6;
        m.rod(
          [x + Math.cos(a) * r, (k * h) / 5, z + Math.sin(a) * r],
          [x + Math.cos(a + 0.32) * r, ((k + 1) * h) / 5, z + Math.sin(a + 0.32) * r],
          0.3,
          steel,
          { n: 3 },
        );
      }
    }
    for (const [x, z, w, d] of [
      [-2, -20, 50, 0.5],
      [-2, 18, 50, 0.5],
      [-27, -1, 0.5, 38],
      [25, -1, 0.5, 38],
    ])
      m.block(x, 0, z, w, 1.5, d, 0xc0c5c1);
    for (const [k, c] of [teal, verm, 0xd9b13a].entries()) {
      m.rod([-6 + k * 0.9, 1.2, -18], [-6 + k * 0.9, 1.2, 21], 0.25, c, { n: 5 });
      m.rod([-6 + k * 0.9, 1.2, 21], [15, 1.2 + k * 0.1, 21 + k * 0.6], 0.25, c, { n: 5 });
    }
    m.block(13, 5.2, 24.5, 20, 0.7, 9, pale);
    m.block(13, 5.9, 24.5, 20.4, 0.25, 9.4, verm);
    for (const u of [5, 13, 21]) {
      m.block(u, 0, 24.5, 0.5, 5.2, 0.5, steel);
      m.rod([u, 4.6, 24.5], [u + 1.9, 3.8, 24.5], 0.14, verm, { n: 4 });
    }
    m.prism(oval(2.4, 2.4, 10, 9, 24.4), 1.1, 3.4, { color: 0xdfe3e4, smooth: true });
    offices(-17, 25, 15, 7, 4.2);
    board(t("COMBUSTIBLES"), "drop", -17, 5.3, 28.6, 13, 1.5, verm);
  },
  // Cold store: a tall white box with its cooling plant on the roof
  cold() {
    apron(13);
    m.prism(rect(46, 28, 3, -9), 0, 19, {
      style: "sheet",
      color: 0xf5f8f9,
      bay: 8,
      floor: 19,
      rim: 0.8,
      cap: 0xcfd8da,
    });
    for (const y of [14.6, 16.2])
      m.prism(rect(46.3, 28.3, 3, -9), y, y + (y < 15 ? 1 : 0.35), { color: 0x2f7fd0, cap: null });
    m.prism(rect(40, 8, 5, 9), 0, 7.4, { style: "sheet", color: 0xdfe8ec, bay: 5, cap: 0xb8c3c6 });
    docks(5, 13.2, 36, 6);
    for (let k = 0; k < 4; k++) {
      m.block(-10 + k * 9, 18.2, -9, 6.4, 2.6, 5, 0xaeb9bc);
      for (const u of [-1.6, 1.6])
        m.prism(oval(2.2, 2.2, 8, -10 + k * 9 + u, -9), 20.8, 21.4, {
          color: dark,
          smooth: true,
          cap: 0x4a565c,
        });
    }
    m.rod([-12, 18, -1], [24, 18.8, -1], 0.35, 0xc9d3d6, { n: 5 });
    offices(-24, 0, 9, 20, 11, 0xdfe8ec);
    board(t("FRÍO PORTUARIO"), "box", 5, 11.4, 5.2, 25, 2.4, 0x2f7fd0);
    for (const [k, u] of [-9, -3, 9, 15, 21].entries()) if (k !== 2) lorry(u, 20.4, 1, 0xf2f5f5);
    carPark(-24.5, 13.4, 9, 0.8);
  },
  // Grain silos with their head house and the gallery on top
  silos() {
    apron(1.5);
    for (let i = 0; i < 5; i++)
      for (const z of [-13, -3.4]) {
        const x = -19 + i * 9.6;
        m.prism(oval(9.4, 9.4, 14, x, z), 0, 23, {
          style: "concrete",
          color: 0xe9e4d6,
          bay: 5,
          floor: 4,
          smooth: true,
          cap: 0xd5d0c2,
        });
      }
    m.block(0, 23, -8.2, 49, 3.4, 5, 0xd2ccbc, { style: "flats", bay: 4 });
    m.prism(rect(9, 13, 26, -8), 0, 34, {
      style: "concrete",
      color: 0xe2dccb,
      bay: 4.5,
      floor: 4,
      cap: 0xb9b4a6,
      rim: 0.8,
    });
    m.block(26, 33, -8, 5, 4, 6, 0xcfc8b8);
    belt([26, 12, 0], [6, 9, 17]);
    m.prism(rect(12, 11, 4, 17), 5.2, 12, {
      style: "sheet",
      color: 0xc7a45a,
      bay: 3,
      cap: 0xa8894a,
    });
    for (const u of [-1.4, 9.4])
      for (const v of [12.2, 21.8]) m.block(u, 0, v, 0.8, 5.3, 0.8, steel);
    lorry(4, 16, 1, 0xc9b887);
    lorry(-7.5, 20, 1, 0xc9b887);
    offices(-20, 14, 14, 9, 7.4);
    board(t("CEREALES"), "box", 4, 10, 22.7, 11, 1.6, 0xa8792c);
    carPark(-20, 23, 14);
  },
  // New cars waiting for their ship, with the transporter that brings them
  cars() {
    floor(0, -2, 56, 44, 0.12, asphalt);
    apron(20);
    const tones = [0xf0f1ee, 0xd9dfe2, 0x30363b, 0x8d2422, 0x25405c];
    for (let r = 0; r < 7; r++)
      for (let k = 0; k < 17; k++) {
        if (r === 3 || rand() < 0.06) continue;
        car(-25.5 + k * 2.55, -20.5 + r * 5.6, 0, 0.12, tones[(r + Math.floor(k / 6)) % 5]);
      }
    offices(23, 8, 8, 22, 7.4);
    board(t("TERMINAL DE VEHÍCULOS"), "truck", -6, 5.6, 24, 21, 2, 0x2b6ca3);
    for (const u of [-14, 2]) m.block(u, 0, 23.8, 0.35, 5, 0.35, steel);
    // Transporter on two decks
    m.block(-6, 1.2, 28.4, 17, 0.3, 2.6, 0x3a444a);
    m.block(-6, 3.4, 28.4, 17, 0.25, 2.6, 0x3a444a);
    for (const u of [-14, -9, -3, 2])
      for (const v of [27.18, 29.62]) m.block(u, 1.2, v, 0.2, 3.4, 0.2, 0xd84232);
    for (let k = 0; k < 3; k++)
      for (const y of [1.5, 3.65]) car(-11.6 + k * 5.4, 28.4, Math.PI / 2, y);
    m.block(4.6, 0.7, 28.4, 2.6, 2.9, 2.5, 0xd84232);
    for (const [x, z] of [
      [-26, 2],
      [18, -14],
    ])
      mast(x, z, 15);
  },
  // Two old brick stores with barrel roofs, now a workshop
  brick() {
    apron(17.5);
    for (const [x, c] of [
      [-14.5, 0xb7664a],
      [13.5, 0xa85a42],
    ]) {
      m.prism(rect(26, 40, x, -3), 0, 9, {
        style: "brick",
        color: c,
        bay: 5,
        floor: 9,
        share: 0.5,
        cap: null,
      });
      m.vault(x, 9, -3, 40.6, 6.4, 27, 0x8f9c9f, c, 9, true);
      m.block(x, 0, 17.2, 7, 6.4, 0.5, 0x3d5a50);
      m.block(x, 13.6, -3, 3, 2.4, 34, 0xc9dadd, { style: "curtain" });
    }
    m.prism(rect(5, 5, -0.5, 10), 0, 20, {
      style: "brick",
      color: 0x9d533b,
      bay: 5,
      floor: 6,
      cap: null,
    });
    m.prism(rect(6, 6, -0.5, 10), 20, 23.6, {
      to: rect(0.4, 0.4, -0.5, 10),
      color: 0x4c5a60,
      cap: null,
    });
    for (const x of [-24, -20.6, -8.6, 7.4, 20.6])
      m.block(x, 0.1, 22 + rand() * 4, 2.6, 1.1 + rand(), 2.6, 0x9c7a52);
    lorry(0, 25, 1, 0x3f6f62);
    for (const x of [-26, 26]) tree(x, 24, 8);
  },
  // Parcel hub: a low spine with vans on both sides
  hub() {
    // Around the building, to the vans at the back
    apron(12);
    floor(-28, -5.5, 6, 35, 0.12, asphalt);
    floor(0, -21.5, 60, 6, 0.12, asphalt);
    m.prism(rect(48, 15, 0, -4), 0, 7.6, {
      style: "docks",
      color: 0xf4f4f1,
      bay: 4,
      floor: 7.6,
      cap: null,
    });
    m.prism(rect(52, 24, 0, -4), 7.6, 8.5, { color: 0xe9812b, cap: 0xc6ccca });
    rooftop(0, -4, 46, 13, 8.5);
    for (let k = 0; k < 11; k++)
      for (const z of [-16, 8.6]) {
        if (rand() < 0.2) continue;
        const x = -22 + k * 4.3;
        m.block(x, 0.35, z, 2, 2.2, 5.6, pick([0xf2f3f0, 0xe9812b, 0xf2f3f0, 0x3a5f7a]));
        m.block(x, 1.5, z + (z < 0 ? -2.5 : 2.5), 1.9, 0.7, 0.8, 0x1b2c38);
      }
    m.prism(oval(13, 13, 14, 21, 21), 0, 11, {
      style: "curtain",
      smooth: true,
      bay: 2.6,
      share: 0.6,
      rim: 0.8,
    });
    board(t("PAQUETERÍA"), "box", -8, 6.4, 8.3, 16, 1.7, 0xe9812b);
    for (let k = 0; k < 3; k++) lorry(-21.5 + k * 7, 21, 1, 0xe9812b);
  },
  // Dry bulk: a ribbed dome, a long shed and the belts between them
  bulk() {
    apron(16.5);
    m.prism(oval(33, 33, 20, -11, -4), 0, 3, {
      style: "concrete",
      color: concrete,
      smooth: true,
      cap: null,
    });
    m.dome(-11, 3, -4, 32.6, 17, 0xe7ebea, {}, 20, 5);
    m.prism(rect(3.4, 3.4, -11, -4), 19.4, 23, { color: 0x8fa0a8, style: "sheet" });
    m.prism(rect(17, 38, 19, -3), 0, 4.6, { style: "concrete", color: concrete, cap: null });
    m.gable(19, 4.6, -3, 18, 9.4, 39, 0x94a5ab, 0xa5b2b6, true);
    belt([-11, 21.4, -4], [19, 14.6, -9]);
    belt([-11, 21, -3], [-7, 11, 21]);
    m.prism(rect(9, 9, -7, 22), 5, 12.6, { style: "sheet", color: 0x6f8f9b, bay: 3 });
    for (const u of [-10.6, -3.4])
      for (const v of [18.4, 25.6]) m.block(u, 0, v, 0.6, 5, 0.6, steel);
    lorry(-7, 21, 1, 0xb9a27a);
    board(t("GRANELES"), "box", 19, 6.6, 16.8, 13, 1.7, 0x7a6a3f);
    m.block(19, 0, 16.1, 7, 5.4, 0.3, dark);
    offices(-23, 24, 9, 8, 4.4);
    heap(7.5, 22, 7, 6, 2.8, 0xb9a27a);
  },
  // Business centre in glass, with its garden in front
  offices() {
    apron(23.5);
    m.prism(rect(44, 15, 0, -12), 0, 21, {
      style: "curtain",
      color: 0xa9c4cf,
      bay: 3,
      share: 0.4,
      rim: 1,
      cap: 0x6f9159,
    });
    m.prism(rect(15, 22, -14, 6), 0, 14, {
      style: "grid",
      color: pale,
      bay: 3.4,
      share: 0.4,
      rim: 1,
      cap: 0x9aa4a4,
    });
    m.prism(oval(14, 14, 16, 15, 3), 0, 9, {
      style: "curtain",
      color: pale,
      smooth: true,
      bay: 2.6,
      share: 0.8,
      cap: 0xc4cac9,
    });
    m.block(4, 0, -4.2, 12, 5, 2, pale);
    floor(6, 14.5, 36, 17, 0.12, lawn);
    floor(4, 11, 3, 25, 0.16, 0xd3cfc3);
    for (let k = 0; k < 7; k++) tree(-10 + k * 5.4, 9 + (k % 2) * 11, 7);
    carPark(7, 26.6, 40);
  },
  // Sawn timber in stacks under open sheds
  timber() {
    apron(25);
    for (const z of [-15, 3]) {
      for (const x of [-25, -8.4, 8.4, 25])
        for (const v of [-6, 6]) m.block(x, 0, z + v, 0.5, 7, 0.5, 0x6b5140);
      m.gable(0, 7, z, 54, 2.8, 15, z < 0 ? 0x8c4a3a : 0x9aa7aa, 0x9f8a6c);
    }
    for (let i = 0; i < 9; i++)
      for (const z of [-17.6, -12.4, 0.4, 5.6]) {
        if (rand() < 0.14) continue;
        const h = 1.6 + Math.floor(rand() * 4) * 1.1;
        m.block(-23 + i * 5.7, 0.2, z, 4.9, h, 3.4, pick([0xc99f63, 0xd8b57c, 0xb98a52, 0xe0c48f]));
      }
    // Logs in piles
    for (const [x, z] of [
      [-18, 19],
      [2, 20],
    ])
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 6 - r; k++)
          m.rod(
            [x - 6, 0.8 + r * 1.35, z - 4 + r * 0.8 + k * 1.55],
            [x + 6, 0.8 + r * 1.35, z - 4 + r * 0.8 + k * 1.55],
            0.78,
            0x8f6d4a,
            { n: 6, ends: 0xd9b98a },
          );
    loader(12, 15.4, 0x3d7a4e);
    lorry(25, 20, 1, 0xc99f63);
    m.block(-25, 0.1, 27.5, 6, 2.8, 3.6, 0xe7e2d2, { style: "flats" });
  },
  // Tank containers in stacks, with their washing shed
  isotanks() {
    apron(25.5);
    for (let i = 0; i < 6; i++)
      for (const z of [-19, -15.8, -12.6, -3, 0.2, 3.4]) {
        const high = 1 + Math.floor(rand() * 2),
          x = -23 + i * 7;
        for (let k = 0; k < high; k++) {
          const y = 0.2 + k * 2.65,
            c = pick([0xe4e8e8, 0xe4e8e8, 0xcfd5d3, 0x3f7f9c, 0xd9a441]);
          m.rod([x - 2.6, y + 1.3, z], [x + 2.6, y + 1.3, z], 1.15, c, { n: 7, ends: c });
          for (const e of [-1, 1]) {
            m.prism(rect(0.2, 2.44, x + e * 3, z), y, y + 2.5, { color: 0x50616b, cap: null });
            m.block(x, y + (e < 0 ? 0 : 2.4), z + e * 1.1, 6, 0.14, 0.14, 0x50616b, { cap: null });
          }
        }
      }
    m.prism(rect(12, 24, 21, -8), 0, 8.6, { style: "sheet", color: 0xcfe0e2, bay: 3, cap: null });
    m.vault(21, 8.6, -8, 24.4, 3.2, 12.6, teal, 0xcfe0e2, 7, true);
    for (const u of [18, 24]) m.block(u, 0, 4.2, 4.4, 6, 0.3, dark);
    tank(20, 15, 6, 8, pale, teal, 12);
    tank(26, 15, 4.4, 8, pale, teal, 12);
    loader(-6, 12, 0xe08a1e);
    offices(-20, 21, 14, 8, 7.4);
    lorry(4.5, 20, 1, null, false);
    board(t("CISTERNAS"), "drop", 21, 7.3, 4.4, 10, 1.4, teal);
  },
  // Stop for lorries, with fuel, a café and a big sign on a post
  stop() {
    floor(0, 5, 60, 59, 0.1, asphalt);
    for (let k = 0; k < 11; k++) {
      line(-26 + k * 4.6, -12, 0.2, 19);
      if (k < 10 && rand() < 0.75)
        lorry(
          -23.7 + k * 4.6,
          -13,
          1,
          rand() < 0.5 ? null : pick([0xe9eceb, 0x2f5d8a, 0xb23c2e, 0x3f7f6d]),
        );
    }
    m.prism(rect(22, 11, -14, 14), 4.9, 5.9, { color: 0xf4f4f0, cap: 0xd9dcd9 });
    m.prism(rect(22.3, 11.3, -14, 14), 5.1, 5.6, { color: 0x2f8f6b, cap: null, shine: [0.8, 0.8] });
    light(-14, 14, 26);
    for (const u of [-21, -14, -7]) {
      m.block(u, 0, 14, 0.6, 5, 0.6, pale);
      m.block(u, 0.15, 11.6, 1, 1.9, 0.8, 0x2f8f6b);
      m.block(u, 0.15, 16.4, 1, 1.9, 0.8, 0x2f8f6b);
    }
    m.prism(rect(21, 11, 14.2, 14), 0, 4.6, {
      style: "shops",
      bay: 4,
      floor: 4.6,
      share: 1,
      cap: 0xb4684a,
      color: pale,
    });
    m.block(14.2, 4.6, 14, 22, 0.6, 12.4, 0x8d3f2c);
    m.rod([27, 0, 26], [27, 17, 26], 0.5, steel, { n: 6 });
    m.block(27, 12, 26, 1, 6.4, 5.4, 0x2f8f6b, { shine: [0.5, 0.5] });
    for (let k = 0; k < 4; k++) car(8 + k * 3.4, 24, 0);
  },
};

// ---- By the shore. The water is at Z = -34, below a wall, and the plot ends at Z = 21.5, where the
// pavement of the road begins.

const shore = -34;
// Quay wall w metres wide, with its bollards and fenders
function wharf(x, w) {
  m.block(x, -5, shore + 1, w, 5.12, 6, concrete, { style: "concrete", bay: 6, floor: 5 });
  for (let u = -w / 2 + 3; u < w / 2; u += 7) {
    m.block(x + u, 0.1, shore - 1, 0.6, 0.6, 0.6, dark);
    m.block(x + u + 3, -2.4, shore - 2.2, 0.7, 2.2, 0.5, dark);
  }
}
// Floating pier of l metres out to the water
function pier(x, l) {
  m.block(x, -2.35, shore - l / 2 - 1, 2.6, 0.7, l, 0xb9a68a);
  for (let v = 6; v < l; v += 12)
    m.rod([x + 1.5, -5, shore - v], [x + 1.5, 0.6, shore - v], 0.25, 0xe8ebe9, { n: 5 });
  m.face(
    [x + 1, -1.65, shore - 6],
    [x - 1, -1.65, shore - 6],
    [x - 1, 0.1, shore + 0.6],
    [x + 1, 0.1, shore + 0.6],
    0x9aa3a5,
    {},
  );
  m.face(
    [x - 1, -1.65, shore - 6],
    [x + 1, -1.65, shore - 6],
    [x + 1, 0.1, shore + 0.6],
    [x - 1, 0.1, shore + 0.6],
    0x9aa3a5,
    {},
  );
}
// `boats` is false when the water has to stay free. Those that open on the water say how wide, as
// `wall`, so that no rocks lie there.
export const shorePlots = {
  authority: {
    draw() {
      floor(0, -1.2, 58, 45.4, 0.12, 0xb9bfbd);
      m.prism(oval(40, 17, 20, -6, -6, 3), 0, 12.4, {
        style: "ribbon",
        color: pale,
        smooth: true,
        bay: 3.2,
        floor: 4,
        share: 0.45,
        cap: 0xa7b0b0,
        rim: 0.8,
      });
      m.prism(oval(43, 20, 20, -6, -6, 3), 12.4, 13.1, {
        color: navy,
        smooth: true,
        cap: 0xc9cecc,
      });
      // Control tower: the shaft narrows and opens again under the cab
      const at = (d) => oval(d, d, 14, 21, -8);
      m.prism(at(9), 0, 22, {
        to: at(6),
        color: 0xf4f5f3,
        smooth: true,
        cap: null,
        style: "concrete",
        bay: 5,
        floor: 4,
        shine: [0.3, 0.1],
      });
      m.prism(at(6), 22, 31, {
        to: at(12.6),
        color: 0xf4f5f3,
        smooth: true,
        cap: null,
        shine: [0.1, 0.35],
      });
      m.prism(at(12.6), 31, 32, { color: navy, smooth: true, cap: navy });
      m.prism(at(11.6), 32, 36.6, {
        to: at(13.6),
        style: "curtain",
        smooth: true,
        bay: 2,
        floor: 4.6,
        share: 0.5,
        cap: null,
      });
      m.prism(at(15), 36.6, 37.6, { color: pale, smooth: true, cap: 0xd7dbd9 });
      m.rod([21, 37.6, -8], [21, 46, -8], 0.22, steel, { thin: 0.08 });
      m.block(21, 41, -8, 5, 0.5, 0.5, pale);
      m.block(21, 46, -8, 0.6, 0.6, 0.6, 0xe0301e, { shine: [1.6, 1.6] });
      m.dome(17.6, 37.6, -5, 2.4, 2.2, 0xf7f8f7, {}, 10, 3);
      board(t("AUTORIDAD PORTUARIA"), "anchor", -6, 14.6, 4, 24, 2.3, 0x2b6ca3);
      m.block(-6, 4.2, 4.6, 12, 0.4, 5, navy);
      for (const [i, c] of [0xc8281f, 0x1f4ea1, 0xf2b61c].entries()) {
        m.rod([-26 + i * 3, 0, 11], [-26 + i * 3, 10, 11], 0.08, pale, { n: 4 });
        m.block(-24.7 + i * 3, 8, 11, 2.4, 1.6, 0.05, c);
      }
      carPark(4, 13, 36);
      for (const x of [-27, -21, -15, 15, 27]) tree(x, -22, 8);
    },
  },
  // Slipway with a hull on its cradle, a boat hoist, a shed and boats on props
  boatyard: {
    wall: 40,
    draw(boats) {
      floor(0, -3.7, 58, 50.4, 0.1, 0xaab0ac);
      wharf(12, 28);
      m.face(
        [-19, -4.4, shore - 14],
        [-5, -4.4, shore - 14],
        [-5, 0.13, shore + 14],
        [-19, 0.13, shore + 14],
        0x99a09d,
      );
      m.face(
        [-5, -4.4, shore - 14],
        [-19, -4.4, shore - 14],
        [-19, 0.13, shore + 14],
        [-5, 0.13, shore + 14],
        0x99a09d,
      );
      m.prism(rect(25, 17, -15, 6), 0, 14, { style: "sheet", color: 0x5f8fae, bay: 4, cap: null });
      m.gable(-15, 14, 6, 26, 3.4, 18, 0xd5dbdb, 0x5f8fae, true);
      m.prism(rect(12, 0.4, -15, -2.7), 0, 11.6, { color: 0x24323b, cap: null });
      // Hoist with a boat in its slings
      for (const u of [3.4, 11.6])
        for (const v of [-24, -14]) m.block(u, 0, v, 0.8, 9.6, 0.8, 0x2f6fb0);
      for (const u of [3.4, 11.6]) m.block(u, 9.4, -19, 0.9, 1, 11.4, 0x2f6fb0);
      m.block(7.5, 9.8, -24, 9, 0.9, 0.9, 0x2f6fb0);
      for (const v of [-22, -16])
        for (const u of [5.4, 9.6]) m.rod([u, 9.6, v], [u, 3.4, v], 0.08, dark, { n: 3 });
      m.at(7.5, -19, Math.PI / 2, () => yacht(m, 12, { y: 4.7, color: 0x9c3b34 }));
      m.at(-12, shore + 9, Math.PI / 2, () => trawler(m, 20, { y: 3.2, color: 0x2f6f62 }));
      for (let k = 0; k < 4; k++)
        m.at(20 + (k % 2) * 6, -20 + Math.floor(k / 2) * 14, Math.PI / 2, () => {
          yacht(m, 9 + k, { y: 2.9, sails: k % 2 === 0, color: pick([0xf6f7f5, 0x24425f]) });
          for (const u of [-2.5, 2]) m.block(u, 0, 0, 0.3, 1.7, 2.2, 0xb7863c);
        });
      if (boats) m.at(14, shore - 5, 0, () => trawler(m, 19, { color: 0xb23c2e }));
      board(t("VARADERO"), "wrench", -15, 12.4, 15, 13, 1.7, 0x2f6fb0);
      carPark(15.5, 14, 18, 0.6);
    },
  },
  solar: {
    draw() {
      floor(0, 2.2, 60, 38.6, 0.1, 0xa9ab97);
      for (let v = -14; v <= 14; v += 7)
        for (const x of [-15.5, 0, 15.5]) {
          for (let k = 0; k < 4; k++)
            m.face(
              [x - 7.2 + k * 3.65, 0.9, v + 2.4],
              [x - 3.75 + k * 3.65, 0.9, v + 2.4],
              [x - 3.75 + k * 3.65, 2.8, v - 1.9],
              [x - 7.2 + k * 3.65, 2.8, v - 1.9],
              0x274a74,
            );
          m.face(
            [x + 7.2, 0.8, v + 2.4],
            [x - 7.2, 0.8, v + 2.4],
            [x - 7.2, 2.7, v - 1.9],
            [x + 7.2, 2.7, v - 1.9],
            0x99a3a6,
          );
          for (const u of [-5, 5]) m.block(x + u, 0, v, 0.18, 1.9, 0.18, steel);
        }
      m.block(27, 0, 12, 4, 3, 7, 0xdfe5e4);
      for (const v of [-14, -6, 2]) tree(28, v);
    },
  },
  // Fish market on its own quay, with the boats that sell there
  market: {
    wall: 58,
    draw(boats) {
      floor(0, -4.2, 58, 51.4, 0.1, 0xb4b7b0);
      wharf(0, 58);
      m.prism(rect(46, 17, -4, -11), 0, 6.4, {
        style: "shutters",
        color: 0xf1e6cd,
        bay: 4.4,
        floor: 6.4,
        share: 0.7,
        cap: null,
      });
      for (let k = 0; k < 4; k++)
        m.vault(-21.2 + k * 11.5, 6.4, -11, 17.6, 3.2, 11.4, 0x3f7f8c, 0xe9dcc0, 7, true);
      m.block(-4, 4.6, -21.4, 46.1, 0.35, 4.6, 0x3f7f8c);
      for (let k = 0; k < 5; k++) m.block(-24 + k * 10, 0, -23.4, 0.3, 4.6, 0.3, steel);
      // Ice tower and boxes of fish
      m.prism(rect(7, 7, 24, -10), 0, 15, { style: "concrete", color: 0xdfe7e8, bay: 3.5 });
      m.block(24, 12, -10, 7.4, 1.6, 7.4, 0x2f7fd0);
      for (let k = 0; k < 14; k++)
        m.block(
          -26 + k * 3.7,
          0.1,
          -26.5 + (k % 3) * 0.8,
          1.8,
          0.7 + (k % 4) * 0.45,
          1.3,
          [0x2f7fd0, 0xe08a1e, 0xf0f1ee][k % 3],
        );
      board(t("LONJA"), "anchor", -4, 5.2, -2.3, 10, 1.7, 0x2f7fd0);
      for (const [k, u] of [-19, -12.5, -6].entries())
        lorry(u, 7.4, 1, [0xf2f5f5, 0x3f7f8c, 0xf2f5f5][k]);
      carPark(16.5, 12, 24, 0.8);
      if (!boats) return;
      for (const [u, l, c] of [
        [-17, 22, 0x2f5d8a],
        [8, 17, 0xb23c2e],
      ])
        m.at(u, shore - 6, 0, () => trawler(m, l, { color: c }));
      m.at(-14, shore - 12.5, 0, () => trawler(m, 18, { color: 0x2f7a5c }));
    },
  },
  // Football pitch with a small stand, and a court beside it
  sports: {
    draw() {
      for (let k = 0; k < 6; k++)
        floor(-23.7 + k * 7, -6, 7, 30, 0.12, k % 2 ? 0x5f9455 : 0x6ba35f);
      for (const [x, z, w, d] of [
        [-6, 8, 40, 0.2],
        [-6, -20, 40, 0.2],
        [-26, -6, 0.2, 28],
        [14, -6, 0.2, 28],
        [-6, -6, 0.2, 28],
        [-21, -6, 0.2, 13],
        [9, -6, 0.2, 13],
      ])
        line(x, z, w, d);
      for (const e of [-26.2, 14.2]) {
        for (const v of [-8.5, -3.5]) m.block(e, 0, v, 0.12, 2.2, 0.12, pale);
        m.block(e, 2.2, -6, 0.12, 0.12, 5.1, pale);
      }
      for (let k = 0; k < 4; k++)
        m.block(-6, 0, 11 + k * 0.9, 26, 0.6 + k * 0.5, 0.9, [0x2f6fb0, 0xdfe3e2][k % 2]);
      floor(23.5, -6, 11, 24, 0.14, 0xb8563f);
      for (const v of [-17.6, 5.6]) line(23.5, v, 10, 0.16);
      for (const v of [-6]) line(23.5, v, 10, 0.16);
      for (const [x, z] of [
        [-27, 10.5],
        [9.4, 9.8],
        [16, -23],
      ])
        mast(x, z, 14);
      for (let k = 0; k < 8; k++) tree(-27 + k * 6, -25, 7);
      floor(19.4, 15.8, 21.2, 11.4, 0.12, asphalt);
      carPark(16.6, 13, 14, 0.8);
    },
  },
  // Sand and gravel in heaps, with a belt that loads the barges
  gravel: {
    wall: 44,
    draw(boats) {
      floor(0, -3.7, 58, 50.4, 0.1, 0xa39a86);
      wharf(0, 44);
      for (const [x, z, w, d, h, c] of [
        [-17, -2, 22, 19, 9, 0xc9b27e],
        [2, 4, 17, 15, 7, 0x8d8a83],
        [18, -4, 18, 15, 7.6, 0xb8ab97],
        [-12, 13, 13, 9, 4.6, 0x6b6a68],
      ])
        heap(x, z, w, d, h, c);
      for (const x of [-6.6, 9.4]) m.block(x, 0, -3, 0.9, 3.6, 20, concrete, { style: "concrete" });
      belt([-17, 11.4, -2], [8, 13, -24]);
      belt([18, 10, -4], [8, 13, -24], 0x8fa2a9);
      m.prism(rect(6, 6, 8, -24), 9, 15.4, { style: "sheet", color: 0xd9a441, bay: 2 });
      for (const u of [5.4, 10.6])
        for (const v of [-26.6, -21.4]) m.rod([u, 0, v], [u, 9, v], 0.3, steel);
      m.rod([8, 13, -26], [8, 9.4, shore - 9], 0.9, 0xd9a441);
      loader(-3, 14, yellow, -1);
      m.block(-24.6, 0.1, 17.5, 7, 3, 3, 0xe7e2d2, { style: "flats" });
      lorry(22, 11.4, 1, 0xb8ab97);
      if (!boats) return;
      m.prism(rect(42, 11, 2, shore - 9, 2), -3, -0.9, { color: 0x5a3f36, cap: 0x7a5b4c });
      for (const u of [-10, 2, 14]) heap(u, shore - 9, 10, 7.6, 1.8, 0xc9b27e);
      m.block(20, -0.9, shore - 9, 3.4, 4.6, 6, pale, { style: "ribbon", floor: 2.4 });
    },
  },
  // Sailing club with its terrace, dinghies on the hard and a pier
  sailing: {
    wall: 34,
    draw(boats) {
      floor(0, -4.2, 58, 51.4, 0.1, 0xcabfa6);
      wharf(4, 34);
      m.prism(rect(23, 11, -13, -8), 0, 4.4, {
        style: "curtain",
        bay: 3,
        floor: 4.4,
        share: 1,
        cap: null,
      });
      m.prism(rect(28, 16, -13, -9), 4.4, 5, { color: 0xf6f6f2, cap: 0xc9b38c });
      m.prism(rect(14, 8, -15, -7), 5, 8.6, { style: "curtain", share: 1, bay: 3, cap: null });
      m.prism(
        [
          [-24, 0],
          [-5, 0],
          [-5, -15],
          [-24, -15],
        ],
        8.6,
        9.2,
        { color: 0xf6f6f2, top: (x) => (x + 24) * 0.13, cap: 0xe6e8e5 },
      );
      m.rod([-2, 0, -17], [-2, 17, -17], 0.16, 0xf0f2f0);
      m.rod([-6, 11.6, -17], [2, 11.6, -17], 0.1, 0xf0f2f0);
      for (let k = 0; k < 10; k++) {
        const x = 4 + (k % 5) * 5,
          z = -20 + Math.floor(k / 5) * 9;
        m.at(x, z, Math.PI / 2 + 0.2, () =>
          yacht(m, 5.4, { y: 2, sails: true, color: pick([0xf6f7f5, 0x3f7f9c, 0xd9a441]) }),
        );
      }
      board(t("CLUB NÁUTICO"), "anchor", -13, 6.4, -0.8, 14, 1.6, 0x2b6ca3);
      for (const x of [-27, -20, 22, 27]) tree(x, 4, 8.5, "palm");
      carPark(4, 13.2, 44, 0.5);
      if (!boats) return;
      pier(10, 34);
      for (let k = 0; k < 6; k++)
        for (const d of [-1, 1])
          if (rand() < 0.86)
            m.at(10 + d * 6.6, shore - 8 - k * 4.8, d > 0 ? 0 : Math.PI, () =>
              yacht(m, 8 + rand() * 3, { sails: rand() < 0.75 }),
            );
    },
  },
  // Water works: round clarifiers with their bridges, long basins and the pump house
  water: {
    draw() {
      floor(0, -1.2, 58, 45.4, 0.1, 0x93a583);
      for (const [x, z, d] of [
        [-18, -12, 17],
        [1, -12, 17],
        [-18, 6, 13],
      ]) {
        m.prism(oval(d, d, 20, x, z), 0, 1.7, {
          color: concrete,
          smooth: true,
          cap: 0x4d8a86,
          rim: 0.5,
        });
        m.block(x, 1.7, z, d, 0.25, 1, steel);
        for (const e of [-0.5, 0.5]) m.block(x, 2.6, z + e, d, 0.07, 0.07, pale);
        m.prism(oval(2.2, 2.2, 8, x, z), 1, 2.8, { color: 0x6f8f9b, smooth: true });
      }
      for (let k = 0; k < 3; k++) {
        m.prism(rect(5.4, 24, 16 + k * 6, -8), 0, 1.6, {
          color: concrete,
          cap: 0x3f7a86,
          rim: 0.4,
        });
        for (let v = -18; v < 4; v += 5) m.block(16 + k * 6, 1.4, v, 5, 0.2, 0.4, pale);
      }
      m.prism(rect(17, 9, 2, 10), 0, 6.4, {
        style: "flats",
        color: 0xe4ddca,
        bay: 4,
        floor: 6.4,
        cap: 0x7d8f98,
        rim: 0.7,
      });
      m.prism(oval(7, 7, 14, 20, 11), 0, 9, { color: 0x7f9f97, smooth: true, cap: null });
      m.dome(20, 9, 11, 7, 2.6, 0xdfe5e2, {}, 14, 3);
      for (const x of [-28, -20, -12, -4]) tree(x, 15, 7);
    },
  },
  // Where the trucks that come too early wait: two rows of lorries face to face, a lane between them
  // and a house for the drivers
  waiting: {
    draw() {
      floor(0, -3.7, 58, 50.4, 0.1, asphalt);
      for (const [x, z, d, n] of [
        [0, -18.5, 1, 11],
        [-4.8, 9.5, -1, 5],
      ]) {
        const at = (k) => x + (k - (n - 1) / 2) * 4.8;
        for (let k = 0; k <= n; k++) line(at(k - 0.5), z + d * 1.6, 0.18, 17.6);
        for (let k = 0; k < n; k++)
          if (rand() < 0.72)
            lorry(at(k), z, d, rand() < 0.6 ? null : pick([0xe9eceb, 0x2f5d8a, 0xb23c2e]));
      }
      for (const [x, d] of [
        [-22, -1],
        [22, 1],
      ])
        for (const z of [2, 13]) line(x + d * 3.6, z, 0.18, 8);
      m.prism(rect(8, 9, 12.6, 9.5), 0, 3.6, {
        style: "shops",
        bay: 3,
        floor: 3.6,
        share: 1,
        cap: 0xb9bdba,
        color: pale,
      });
      board(t("ESPERA DE CAMIONES"), "truck", 0, 5.4, 20.6, 15, 1.7, 0x2b6ca3);
      for (const u of [-6.4, 6.4]) m.block(u, 0, 20.4, 0.3, 4.8, 0.3, steel);
      for (const x of [-27.6, 27.6]) mast(x, -8);
    },
  },
  // Lookout by the water: lawns, a winding path, a pergola and an old crane kept as a monument
  garden: {
    draw() {
      floor(0, -3.7, 58, 50.4, 0.1, lawn);
      floor(-12, 16, 34, 11, 0.12, asphalt);
      carPark(-13, 13.4, 28, 0.6);
      for (let k = 0; k < 9; k++)
        m.block(-26 + k * 6.4, 0.06, -10 + 5 * Math.sin(k * 0.9), 7, 0.12, 3, 0xd6ccb4, {
          angle: -0.45 * Math.cos(k * 0.9),
        });
      m.prism(oval(13, 13, 16, 14, -14), 0.1, 0.5, {
        color: 0xd6ccb4,
        smooth: true,
        cap: 0xc9bfa6,
      });
      const old = 0x3f6f62;
      for (const [u, v] of [
        [-2.6, -2.6],
        [2.6, -2.6],
        [2.6, 2.6],
        [-2.6, 2.6],
      ])
        m.rod([14 + u, 0.4, -14 + v], [14 + u * 0.5, 9, -14 + v * 0.5], 0.35, old);
      m.block(14, 9, -14, 4.6, 4, 5.4, old);
      m.gable(14, 13, -14, 5.2, 1.6, 6, 0x5b4437, old);
      for (const v of [-1.2, 1.2]) m.rod([15, 11, -14 + v], [29, 21, -14 + v * 0.3], 0.3, old);
      m.rod([13, 14, -14], [29, 21, -14], 0.09, dark, { n: 3 });
      m.rod([28.6, 20.6, -14], [28.6, 8, -14], 0.07, dark, { n: 3 });
      for (let k = 0; k < 6; k++) {
        for (const v of [4, 8]) m.block(-20 + k * 4, 0, v, 0.3, 3, 0.3, 0xe9e4d6);
        m.block(-20 + k * 4, 3, 6, 0.3, 0.3, 6, 0x8a6a4a);
      }
      for (let k = 0; k < 16; k++) {
        const [x, z] = [rand() * 54 - 27, rand() * 38 - 25];
        if (Math.hypot(x - 16, z + 14) < 11 || (z > 1 && x < 7)) continue;
        tree(x, z, 6 + rand() * 4, pick(["round", "pine", "round", "cypress"]));
      }
    },
  },
};

// ---- Inside the fence, 70 m wide from Z = a to b. The front looks at the terminal, and its ways in are
// in `beltEntries` of outskirts.js.

export const beltPlots = {
  // Cars in a multi-storey store with its ramp, and rows of them outside
  vehicles(a, b) {
    m.prism(rect(48, 26, -8, a + 17), 0, 16, {
      style: "decks",
      color: 0xdfe2df,
      bay: 5,
      floor: 4,
      rim: 1,
      cap: 0x7b8488,
      share: 0.6,
    });
    for (let k = 0; k < 14; k++)
      for (const v of [-7, 6]) if (rand() < 0.8) car(-29 + k * 3.2, a + 17 + v, 0, 15.1);
    for (let k = 0; k < 4; k++)
      m.prism(oval(17, 17, 16, 25, a + 17), k * 4, k * 4 + 1.2, {
        color: concrete,
        smooth: true,
        cap: 0x7b8488,
      });
    m.prism(oval(6, 6, 12, 25, a + 17), 0, 17, { color: 0x2b6ca3, smooth: true });
    board(t("TERMINAL DE VEHÍCULOS"), "truck", -8, 14, a + 30.2, 25, 2.4, 0x2b6ca3);
    const tones = [0xf0f1ee, 0xd9dfe2, 0x30363b, 0x8d2422, 0x25405c, 0xb98a2e];
    for (let z = a + 38, r = 0; z < b - 4; z += 5.6, r++)
      if (r % 3 !== 2)
        for (let k = 0; k < 24; k++)
          if (Math.abs(k * 2.6 - 56) > 4.6)
            car(-31 + k * 2.6, z, 0, 0.06, tones[(r + Math.floor(k / 7)) % 6]);
  },
  // Heavy pieces for wind farms: blades, tower sections, nacelles and a crawler crane
  project(a, b) {
    for (let k = 0; k < 6; k++) {
      const z = a + 6 + k * 4.4;
      m.rod([-30, 2.2, z], [-24, 2.3, z], 1.05, 0xf5f6f4, { n: 7, thin: 1.7, ends: 0x5a666c });
      m.rod([-24, 2.3, z], [30, 1.4, z], 1.7, 0xf5f6f4, { n: 7, thin: 0.25 });
      for (const x of [-27, 8]) m.block(x, 0.05, z, 1.2, 1.2, 3, 0xe08a1e);
    }
    const mid = a + 38;
    for (let k = 0; k < 5; k++) {
      m.rod([-30 + k * 1.2, 2.5, mid + k * 5], [-8 + k * 1.2, 2.5, mid + k * 5], 2.2, 0xe9ecea, {
        n: 12,
        ends: 0x5a666c,
      });
      if (mid + k * 5 > b - 9) break;
    }
    for (const x of [2, 13])
      m.prism(rect(8.6, 4.4, x, mid + 2, 0.8), 0.6, 4.8, { color: 0xf5f6f4, cap: 0xdfe3e2 });
    // Crane on tracks with its lattice boom
    const [x, z] = [22, Math.min(mid + 16, b - 12)],
      boom = 0xd84232;
    for (const e of [-2.8, 2.8]) m.block(x, 0.05, z + e, 8, 1.4, 1.3, dark);
    m.block(x + 1, 1.5, z, 8, 2.8, 3.4, boom);
    m.block(x - 2.05, 1.7, z + 2, 2, 2.4, 1.4, 0x9fc4d0);
    for (const v of [-0.8, 0.8])
      for (const u of [-0.7, 0.7])
        m.rod([x - 3 + u, 3.6, z + v], [x - 21 + u * 0.4, 44, z + v * 0.4], 0.14, boom, { n: 3 });
    for (let k = 0; k < 12; k++) {
      const at = (q, v) => [x - 3 - 18 * q, 3.6 + 40.4 * q, z + v * (1 - 0.6 * q)];
      m.rod(at(k / 12, k % 2 ? 0.8 : -0.8), at((k + 1) / 12, k % 2 ? -0.8 : 0.8), 0.08, boom, {
        n: 3,
      });
    }
    m.rod([x + 4, 4.4, z], [x - 21, 44, z], 0.07, dark, { n: 3 });
    m.rod([x - 21, 44, z], [x - 21, 9, z], 0.07, dark, { n: 3 });
    m.block(x - 21, 8, z, 0.9, 1.2, 0.9, yellow);
  },
  // Cement and clinker: two domes joined by belts, and the silos that load the lorries
  domes(a, b) {
    for (const [x, d] of [
      [-18, 27],
      [12, 32],
    ]) {
      m.prism(oval(d, d, 20, x, a + 18), 0, 4, {
        style: "concrete",
        color: concrete,
        smooth: true,
        cap: null,
      });
      m.dome(x, 4, a + 18, d - 0.4, d * 0.46, 0xe9ebe8, {}, 20, 5);
      m.prism(rect(3, 3, x, a + 18), 3 + d * 0.45, 6 + d * 0.5, {
        style: "sheet",
        color: 0x8fa0a8,
      });
    }
    belt([-18, 18, a + 18], [12, 20.6, a + 18]);
    const z = Math.min(a + 45, b - 13);
    for (const x of [-14, -4, 6]) {
      m.prism(oval(7.4, 7.4, 14, x, z), 6, 24, { color: 0xdfe3e1, smooth: true, cap: null });
      cone(x, z, 7.4, 24, 26, 0xb9c2c2);
      m.prism(oval(2, 2, 10, x, z), 3.8, 6, {
        to: oval(7.4, 7.4, 10, x, z),
        color: 0xb9c2c2,
        cap: null,
      });
      for (const [u, v] of [
        [-3, -3],
        [3, -3],
        [3, 3],
        [-3, 3],
      ])
        m.block(x + u, 0, z + v, 0.5, 7, 0.5, steel);
    }
    belt([12, 20.6, a + 20], [6, 26.6, z]);
    m.block(-4, 26, z, 24, 1.8, 2.4, 0x7d8f98);
    lorry(-4, z + 1, 1, 0xd9dcda);
    lorry(18, z - 1, 1, 0xd9dcda);
    offices(26, z, 9, 14, 7.4);
    board(t("GRANELES"), "box", -4, 21, z + 4, 13, 1.8, 0x7a6a3f);
  },
  // Laboratory of the port: three glass blocks joined by a corridor
  laboratory(a, b) {
    for (const [i, x] of [-21, 0, 21].entries()) {
      const h = [11, 18, 14.6][i];
      m.prism(rect(15, 24, x, a + 17), 0, h, {
        style: ["grid", "curtain", "ribbon"][i],
        color: [pale, 0xa9c4cf, 0xe6d9bd][i],
        bay: 3,
        share: 0.5,
        rim: 0.9,
        cap: [0x9aa4a4, 0x6f9159, 0x9aa4a4][i],
      });
      m.block(x + 2, h - 0.9, a + 14, 6, 3.2, 6, 0xaeb7b8);
      for (const v of [0, 3])
        m.prism(oval(1.2, 1.2, 8, x - 4, a + 20 + v), h - 0.9, h + 3.6, {
          color: 0xc9d0d0,
          smooth: true,
          cap: dark,
        });
    }
    m.block(0, 4, a + 24, 40, 3.4, 3.4, 0x9fb2ba, { style: "curtain", share: 0.9 });
    board(t("LABORATORIO"), "search", 0, 15.6, a + 29.2, 13, 1.8, 0x3a6f94);
    floor(0, a + 40, 60, 14, 0.12, lawn);
    for (let k = 0; k < 9; k++) tree(-27 + k * 6.7, a + 37 + (k % 2) * 6, 7);
    floor(0, a + 40, 3, 14, 0.14, 0xd3cfc3);
    for (let z = a + 53; z < b - 3; z += 11) for (const x of [-16.5, 16.5]) carPark(x, z, 26, 0.65);
  },
  // Steel: coils in rows, plates and beams under a gantry crane
  steel(a, b) {
    const legs = 0x2f6fb0,
      [z0, z1] = [a + 7, Math.min(b - 21, a + 52)];
    for (const x of [-29, 21]) floor(x, (z0 + z1) / 2, 1, z1 - z0, 0.14, concrete);
    const z = z0 + (z1 - z0) * 0.62;
    for (const x of [-29, 21]) {
      for (const v of [-4, 4]) m.rod([x, 0.2, z + v], [x, 13, z + v * 0.3], 0.5, legs);
      m.block(x, 0.2, z, 0.9, 1, 9.4, legs);
    }
    for (const v of [-1.4, 1.4]) m.block(-1, 13, z + v, 58, 1.8, 0.8, legs);
    m.block(-8, 14.4, z, 3.4, 1.6, 3.7, yellow);
    m.rod([-8, 13, z], [-8, 5.4, z], 0.1, dark, { n: 3 });
    for (let r = 0; z0 + r * 3.4 < z1 - 2; r++)
      for (let k = 0; k < 9; k++) {
        const x = -25.4 + k * 2.6,
          v = z0 + 2 + r * 3.4;
        if (rand() < 0.1) continue;
        m.rod([x, 1.15, v - 0.8], [x, 1.15, v + 0.8], 1.08, pick([0x8d979c, 0xa5aeb2, 0x7f7a74]), {
          n: 8,
          ends: 0xaab3b6,
        });
      }
    // Sheets, clear of the lorry that waits
    for (let k = 0; k < 6 && z0 + 5 + k * 6 < b - 22; k++)
      m.block(
        7,
        0.2,
        z0 + 3 + k * 6,
        15,
        0.5 + (k % 3) * 0.6,
        4,
        [0x7a5a48, 0x8d979c, 0x6b7a84][k % 3],
      );
    m.prism(rect(9, 30, 29, a + 22), 0, 9, { style: "sheet", color: 0xb9c6ca, bay: 3, cap: null });
    m.gable(29, 9, a + 22, 9.8, 2.2, 31, 0x6f8290, 0xb9c6ca, true);
    lorry(-10, b - 12, 1, 0x7a5a48);
    lorry(4, b - 12, 1, null, false);
  },
  // Batteries in white cabins, transformers and the tanks of hydrogen
  battery(a, b) {
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) {
        const [x, z] = [-26 + k * 10, a + 7 + r * 8];
        m.block(x, 0.25, z, 8.4, 2.8, 2.6, 0xf2f5f4);
        m.block(x, 0.9, z + 1.32, 7.6, 1.5, 0.06, 0x3f8f6b);
        for (const u of [-2.6, 0, 2.6]) m.block(x + u, 3, z, 1.6, 0.4, 1.8, 0x9aa7aa);
      }
    fence(-11, a + 3, 46, 0);
    fence(-11, a + 36, 46, 0);
    for (let k = 0; k < 3; k++) {
      m.block(22, 0.1, a + 8 + k * 10, 6, 4, 4.4, 0x8fa3a8);
      for (const v of [-1.3, 0, 1.3])
        m.prism(oval(0.6, 0.6, 6, 22, a + 8 + k * 10 + v), 4, 6.2, { color: 0x7a4a34 });
      m.rod([22, 6.4, a + 8 + k * 10], [29, 9, a + 8 + k * 10], 0.06, dark, { n: 3 });
    }
    m.block(29, 0, a + 18, 0.5, 10, 0.5, steel);
    m.block(29, 9, a + 18, 0.4, 0.4, 24, steel);
    const z = Math.min(a + 46, b - 11);
    for (const x of [-22, -11]) {
      m.dome(x, 6.4, z, 9.4, 4.7, 0xf4f6f5, {}, 14, 4);
      m.prism(oval(3.6, 3.6, 14, x, z), 1.7, 6.4, {
        to: oval(9.4, 9.4, 14, x, z),
        color: 0xe4e9e8,
        smooth: true,
        cap: null,
      });
      for (let k = 0; k < 6; k++) {
        const t = (k * Math.PI) / 3;
        m.rod(
          [x + 4.4 * Math.cos(t), 0, z + 4.4 * Math.sin(t)],
          [x + 4.4 * Math.cos(t), 6, z + 4.4 * Math.sin(t)],
          0.25,
          steel,
        );
      }
    }
    for (let k = 0; k < 6; k++)
      m.rod(
        [4, 1.4 + (k % 2) * 2.4, z - 4 + Math.floor(k / 2) * 3],
        [17, 1.4 + (k % 2) * 2.4, z - 4 + Math.floor(k / 2) * 3],
        1.1,
        0xf4f6f5,
        { n: 8, ends: 0xdfe6e4 },
      );
    offices(26, z, 9, 11, 7.4, 0xdfeae4);
    for (let k = 0; k < 7; k++) if (b - 5 > z + 6 && k !== 3) tree(-30 + k * 9, b - 5, 6);
  },
};
// ---- Ground left over inside the fence, w metres wide around 0 from Z = a to b, with its way in at
// `gate` on the side of b

// Trailer at rest along Z without its tractor. `load` is a colour, or undefined for a
// bare chassis.
function trailer(x, z, load) {
  m.block(x, 1, z, 2.4, 0.35, 12.6, 0x3a444a, { cap: 0x4d585e });
  if (load !== undefined) m.block(x, 1.35, z, 2.5, 2.7, 12.4, load);
  m.block(x, 0.05, z - 4.2, 2.44, 1, 3.4, 0x14191d, { cap: null });
}
// Trees in a row along X, `step` metres apart, but for those by the way in
function row(x0, x1, z, step, kind, gate = 1e4, h = 7) {
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    if (Math.abs(x - gate) > 7) tree(x, z, h, kind);
  }
}
// Hedge along X from x0 to x1, open at the way in
function hedge(x0, x1, z, gate = 1e4) {
  for (const [p, q] of [
    [x0, Math.min(x1, gate - 5)],
    [Math.max(x0, gate + 5), x1],
  ])
    if (q - p > 1) m.block((p + q) / 2, 0, z, q - p, 1, 1.2, 0x4c7a55, { cap: 0x5a8a5f });
}
export const lots = {
  // Trailers waiting for a tractor, back to back or on both sides of an aisle
  trailers(w, a, b, gate) {
    floor(0, (a + b) / 2, w, b - a, 0.1, asphalt);
    const n = Math.floor((w - 12) / 4),
      bays = Math.max(1, Math.floor((b - a) / 44)),
      deep = (b - a) / bays;
    for (let j = 0; j < bays; j++)
      for (const e of [-1, 1]) {
        const z = a + (j + 0.5) * deep + e * (deep / 2 - 7.8);
        for (let k = 0; k <= n; k++) {
          const x = (k - n / 2) * 4,
            // The way in goes through all the rows but the last one.
            free = (v) => (j || e > 0) && Math.abs(v - gate) < 5.6;
          if (!free(x)) line(x, z, 0.16, 13.6);
          if (k === n || free(x + 2) || rand() < 0.42) continue;
          trailer(
            x + 2,
            z,
            rand() < 0.2
              ? undefined
              : pick([0xe9eceb, 0x2f5d8a, 0xb23c2e, 0xd9dfe2, 0x2f6f62, 0xd9742c]),
          );
        }
      }
    for (let x = 30 - w / 2; x < w / 2 - 20; x += 60) mast(x, (a + b) / 2 + 0.01, 14);
  },
  // Solar field behind a fence, with its cabin by the gate
  solar(w, a, b, gate) {
    floor(0, (a + b) / 2, w, b - a, 0.06, 0x9aa585);
    const n = Math.floor((w - 8) / 15.5),
      rows = Math.floor((b - a - 14) / 7);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 15.5,
          z = a + 7 + j * 7;
        m.face(
          [x - 7.3, 0.9, z + 2.2],
          [x + 7.3, 0.9, z + 2.2],
          [x + 7.3, 2.7, z - 1.8],
          [x - 7.3, 2.7, z - 1.8],
          (i + j) % 2 ? 0x274a74 : 0x2b507c,
        );
        for (const u of [-5, 5]) m.block(x + u, 0, z, 0.16, 1.8, 0.16, steel, { cap: null });
      }
    floor(0, b - 4.4, w - 4, 4, 0.12, 0xb7b7a6);
    m.block(gate + 9.5, 0, b - 8.6, 7, 2.9, 3, 0xdfe5e4);
    for (const x of [1 - w / 2, w / 2 - 1]) fence(x, (a + b) / 2, 0, b - a - 2);
    fence(0, a + 1, w - 2, 0);
    for (const [p, q] of [
      [1 - w / 2, gate - 4],
      [gate + 4, w / 2 - 1],
    ])
      fence((p + q) / 2, b - 1, q - p, 0);
  },
  // Basin for the rain of the whole terminal, between banks, with reeds and its pumps
  pond(w, a, b, gate) {
    floor(0, (a + b) / 2, w, b - a, 0.06, lawn);
    const [W, D] = [w - 16, b - a - 18],
      z = a + 5 + D / 2,
      ring = (by) => rect(W - 2 * by, D - 2 * by, 0, z, Math.max(2, 9 - by)),
      [top, low] = [ring(4), ring(7)];
    m.prism(ring(0), 0.05, 1.5, { to: top, color: 0x8ba05e, cap: null });
    for (const [i, p] of top.entries()) {
      const k = (i + 1) % top.length;
      m.face(
        [low[i][0], 0.5, low[i][1]],
        [p[0], 1.5, p[1]],
        [top[k][0], 1.5, top[k][1]],
        [low[k][0], 0.5, low[k][1]],
        0xa9aa98,
      );
    }
    m.lid(low, () => 0.62, 0x3f7f86);
    for (let k = 0; k < w / 6; k++)
      green.put(
        "bush",
        ...m
          .spot((rand() - 0.5) * (W - 24), z - D / 2 + 8.5)
          .flatMap((v, i) => (i ? [0.4, v] : [v])),
        1.3 + rand(),
        0x7b8f4c,
      );
    // Service track and the pumps on the bank
    floor(0, b - 5, w - 4, 4, 0.12, 0xb7b7a6);
    m.block(gate + 9, 0, b - 9.6, 6, 3, 4, 0xe4ddca, { style: "flats", floor: 3, cap: 0x7d8f98 });
    for (const u of [-1, 1])
      m.rod([gate + 9 + u, 1, b - 11], [gate + 9 + u, 0.9, z + D / 2 - 8], 0.3, 0x3f7f8c, { n: 5 });
    row(4 - w / 2, w / 2 - 4, a + 2.4, 11, "round");
  },
  // Yard of materials: pipes, plates, beams, barriers and spare spreaders in marked bays
  stock(w, a, b, gate) {
    floor(0, (a + b) / 2, w, b - a, 0.08, 0xaaa99c);
    floor(gate, (a + b) / 2, 8, b - a, 0.1, asphalt);
    floor(0, (a + b) / 2, w - 4, 8, 0.1, asphalt);
    const deep = (b - a) / 2 - 7,
      kinds = [
        (x, z) => {
          for (let r = 0; r < 2; r++)
            for (let k = 0; k < 6 - r; k++)
              m.rod(
                [x - 6, 0.75 + r * 1.1, z - 3.2 + (k + r / 2) * 1.28],
                [x + 6, 0.75 + r * 1.1, z - 3.2 + (k + r / 2) * 1.28],
                0.62,
                0x6f8290,
                { n: 5, ends: 0x2a363e },
              );
        },
        (x, z) => {
          for (const v of [-3, 0.4, 3.6])
            m.block(
              x,
              0.2,
              z + v,
              12,
              0.6 + rand() * 1.4,
              2.4,
              pick([0x7a5a48, 0x8d979c, 0x6b7a84]),
            );
        },
        (x, z) => {
          for (let k = 0; k < 4; k++)
            for (let r = 0; r < 2; r++)
              m.prism(rect(2.6, 0.7, x - 4.5 + k * 3, z - 2 + r * 3), 0, 1, {
                to: rect(2.6, 0.24, x - 4.5 + k * 3, z - 2 + r * 3),
                color: 0xc4c6c0,
              });
        },
        (x, z) => {
          for (const v of [-2.6, 1.8]) {
            m.block(x, 0.9, z + v, 12, 0.5, 0.7, yellow);
            for (const e of [-1, 1]) m.block(x + e * 5.8, 0.2, z + v, 0.6, 0.9, 2.5, yellow);
            m.block(x, 0.2, z + v, 2.6, 1.6, 2, 0x3a444a);
          }
        },
        (x, z) => {
          for (let k = 0; k < 5; k++)
            m.rod([x - 5 + k * 2.5, 1.2, z - 0.9], [x - 5 + k * 2.5, 1.2, z + 0.9], 1.2, 0x9c7a52, {
              n: 9,
              ends: 0xb98a52,
            });
        },
      ];
    let i = 0;
    for (const e of [-1, 1])
      for (let x = 9 - w / 2; x < w / 2 - 6; x += 16) {
        const z = (a + b) / 2 + e * (deep / 2 + 6);
        if (Math.abs(x - gate) < 12) continue;
        for (const u of [-7.6, 7.6]) line(x + u, z, 0.16, deep - 1, 0xf2b632);
        for (let v = 5.5 - deep / 2; v < deep / 2 - 4; v += 10)
          kinds[(i + (v > 4 ? 2 : 0)) % 5](x, z + v);
        i += 1;
      }
    loader(gate + 16, (a + b) / 2, 0xe08a1e);
  },
  // Trees in straight lines over grass, between hedges, with a path along the middle
  garden(w, a, b) {
    floor(0, (a + b) / 2, w, b - a, 0.08, lawn);
    const n = Math.max(1, Math.floor((b - a - 4) / 11)),
      step = (b - a - 4) / n;
    if (w > 24 && b - a > 24)
      floor(0, a + 2 + step * Math.floor(n / 2) + step / 2, w - 6, 2.4, 0.1, 0xd3cfc3);
    for (let j = 0; j < n + 1; j++)
      row(
        4 - w / 2,
        w / 2 - 4,
        a + 2 + j * step,
        10.5,
        ["round", "cypress", "round", "pine"][j % 4],
      );
    if (w > 16) hedge(2 - w / 2, w / 2 - 2, b - 0.9);
  },
};
// Draws a plot around its middle, with its front towards +Z, turned by an angle
export function build(draw, { x, z }, angle = 0) {
  turned = angle;
  m.at(x, z, angle, draw);
}

// ---- The yard of the harbour services, with the water at Z = shore as in the plots by the shore

export const servicePlots = {
  // Pilots: a round watch tower and a helipad
  pilots() {
    floor(0, -4.2, 58, 51.4, 0.1, 0xb9bfbd);
    wharf(-8, 30);
    m.prism(rect(27, 11, -10, -8), 0, 7.4, {
      style: "ribbon",
      color: 0xf4f5f3,
      bay: 3,
      share: 0.6,
      rim: 0.7,
      cap: 0xb4bdbd,
    });
    m.prism(rect(27.3, 11.3, -10, -8), 5.9, 6.6, { color: 0xe8792b, cap: null });
    const at = (d) => oval(d, d, 12, 6, -13);
    m.prism(at(6), 0, 14, { color: 0xf4f5f3, smooth: true, style: "concrete", cap: null });
    m.prism(at(7), 14, 17.4, {
      to: at(9),
      style: "curtain",
      smooth: true,
      bay: 2,
      share: 0.9,
      cap: null,
    });
    m.prism(at(10), 17.4, 18.1, { color: 0xe8792b, smooth: true, cap: 0xd7dbd9 });
    m.rod([6, 18, -13], [6, 24, -13], 0.14, steel);
    // Helipad
    m.prism(oval(19, 19, 20, 19, 4), 0, 1.1, { color: 0x52626b, cap: 0x52626b, smooth: true });
    m.prism(oval(16, 16, 20, 19, 4), 1, 1.18, { color: pale, cap: 0x5f7079 });
    for (const [u, w, d] of [
      [-2, 0.9, 7],
      [2, 0.9, 7],
      [0, 3.4, 0.9],
    ])
      m.block(19 + u, 1.12, 4, w, 0.1, d, 0xffffff);
    board(t("PRÁCTICOS"), "anchor", -10, 8.6, -2.3, 13, 1.7, 0xe8792b);
    carPark(-10, 12, 28);
  },
  // Tug company: offices, workshop, fuel and the gear that waits for its turn
  tugs() {
    floor(0, -4.2, 58, 51.4, 0.1, 0xb9bfbd);
    wharf(0, 60);
    offices(-17, -2, 20, 11, 7.4, 0xf4f5f3);
    m.prism(rect(20.3, 11.3, -17, -2), 5.9, 6.6, { color: 0xc2352b, cap: null });
    board(t("REMOLCADORES"), "anchor", -17, 8.6, 3.7, 15, 1.7, 0xc2352b);
    m.prism(rect(22, 17, 16, -4), 0, 7.6, { style: "sheet", color: 0x4f7288, bay: 4, cap: null });
    m.gable(16, 7.6, -4, 23, 2.4, 18, 0xc9cfce, 0x4f7288);
    m.block(16, 0, 4.7, 9, 5.8, 0.2, 0x24323b);
    // Fuel for the tugs, inside its bund
    m.block(24, 0, -22, 9, 0.8, 9, concrete);
    tank(24, -22, 6.4, 5.6, pale, 0xc2352b, 14);
    // Reels of hawser, and fenders
    for (const [i, x] of [-26, -21.6, -17.2].entries())
      m.prism(oval(3.2, 3.2, 12, x, -20), 0.1, 1.9, {
        color: [0xe0a62c, 0x2f6fa3, 0xd8d2c0][i],
        cap: 0x6c5a45,
        smooth: true,
      });
    for (let k = 0; k < 5; k++)
      m.prism(oval(1.7, 1.7, 9, 6 + k * 2.1, -24), 0.1, 3.6, { color: 0x24282b, smooth: true });
    // Jib crane on the wharf
    m.prism(oval(1.6, 1.6, 10, 8, -30), 0, 8, { color: yellow, smooth: true, cap: yellow });
    m.rod([8, 7.6, -30], [8, 9, -41], 0.32, yellow);
    m.rod([8, 9, -41], [8, 2.6, -41], 0.05, dark, { n: 3 });
    carPark(-15, 11, 28);
    mast(2, -14);
  },
};
