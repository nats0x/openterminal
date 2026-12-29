import * as T from "three";
import { t } from "../i18n/index.js";
import { boat, fireboat, tender, yacht } from "./boats.js";
import { tinted } from "./kit.js";
import { addLight } from "./light.js";
import { oval, rect } from "./mason.js";
import {
  board,
  car,
  carPark,
  crate,
  docks,
  floor,
  light,
  works as m,
  mast,
  offices,
  tank,
  tree,
} from "./plots.js";
import { rock } from "./rocks.js";
import { scene } from "./stage.js";
import { boats } from "./tugs.js";

// The yard of the tugs and the pilots, 124 m along the water and 58 deep. X goes along it to the south, the
// water is at Z = shore and its road at +Z. Its boxes in the water are the ones of serviceOf().
const shore = -29,
  jetty = 28, // X where the one of the tugs comes ashore
  gates = [-38, 40], // X of its ways in, as service() draws them
  pale = 0xf4f5f3,
  steel = 0x66747e,
  dark = 0x24323b,
  rubber = 0x1f2326,
  concrete = 0xc4c6c0,
  asphalt = 0x55636c,
  lawn = 0x8ba05e,
  yellow = 0xf2b632,
  orange = 0xe8792b,
  red = 0xc2352b,
  navy = 0x1f3f57,
  slate = 0x8a979d;
// Paint on the ground, over the asphalt
const mark = (x, z, w, d, color = 0xe7eeed) => floor(x, z, w, d, 0.2, color);
const post = (x, z, h, r = 0.05, color = steel) => m.rod([x, 0, z], [x, h, z], r, color, { n: 4 });

// Draws all of it, once, with build() of plots.js
export function tugYard() {
  ground();
  quay();
  mole();
  pilots();
  workshop();
  hoist();
  company();
  stores();
  basin();
  perimeter();
  for (const [x, z, vest] of [
    [-13, -5.5, yellow],
    [-12, -5.1, orange],
    [15, -9, yellow],
    [38, -25, yellow],
    [-44, -9, orange],
    [-10.3, -50, yellow],
  ])
    person(x, z, vest);
}
// Somebody who works there, with a helmet. On the pontoon the feet are lower.
function person(x, z, vest) {
  const y = z < -46 && x > -20 ? -1.55 : 0.1;
  m.block(x, y, z, 0.3, 0.85, 0.36, 0x22384a);
  m.block(x, y + 0.85, z, 0.34, 0.6, 0.5, vest);
  m.block(x, y + 1.45, z, 0.24, 0.3, 0.24, 0xc99474, { cap: 0xf6f7f4 });
}
// Paving, the strip of the quay, the road inside and the way from the jetty to the offices
function ground() {
  floor(0, 0, 124, 58, 0.1, 0xb4bab6);
  floor(0, -23.5, 124, 9, 0.15, 0x99a1a0);
  for (const x of [-50, -38, -26, 2, 14, 38, 50]) mark(x, -23.5, 0.1, 9, 0x858e8d);
  for (const z of [-27.6, -19]) mark(0, z, 124, 0.25, yellow);
  floor(1, 17.5, 96, 8, 0.15, asphalt);
  for (const x of gates) floor(x, 25.4, 8, 7.8, 0.15, asphalt);
  for (let x = -44; x < 48; x += 7)
    if (gates.every((g) => Math.abs(x - g) > 5)) mark(x, 17.5, 3, 0.16);
  for (const x of gates) mark(x + 2, 22.4, 3.6, 0.4);
  // The road to the workshop and the hoist
  floor(-0.5, 7.5, 7, 12, 0.15, asphalt);
  floor(jetty, -10.4, 3.4, 16.8, 0.19, 0xd3d5d0);
}
// Kerb of the quay with its bollards, ladders and fenders, open where boats and people go through
function quay() {
  for (const [a, b] of [
    [-38, -12],
    [-8, 2.2],
    [13.8, 25.6],
    [30.4, 62],
  ]) {
    m.block((a + b) / 2, -1, shore - 0.1, b - a, 1.35, 1, 0xd3d5d0);
    for (let x = a + 1.4; x < b - 0.6; x += 6.2) {
      m.prism(oval(0.62, 0.62, 7, x, shore + 1.7), 0.1, 0.62, {
        color: dark,
        smooth: true,
        cap: null,
      });
      m.prism(oval(0.95, 0.95, 7, x, shore + 1.7), 0.62, 0.84, {
        color: dark,
        smooth: true,
        cap: dark,
      });
      m.block(x + 2.6, -2.7, shore - 0.75, 1.1, 2.5, 0.5, rubber);
    }
  }
  // Floating fenders of the berth to the south, with their chains
  for (let x = 35; x < 60; x += 8) {
    m.rod([x - 1.9, -2.2, shore - 1.8], [x + 1.9, -2.2, shore - 1.8], 1, rubber, {
      n: 8,
      ends: 0x394146,
    });
    for (const e of [-1.5, 1.5])
      m.rod([x + e, -1.6, shore - 1.4], [x + e, 0.2, shore - 0.2], 0.05, 0x8d989f, { n: 3 });
  }
  slewer(56, -22.5);
}
// Harbour crane on a pedestal, with its jib along the quay
function slewer(x, z) {
  const [u, y, v] = [x - 17.5, 19, z - 1];
  m.block(x, 0, z, 4.6, 0.7, 4.6, concrete);
  m.prism(oval(2.6, 2.6, 10, x, z), 0.7, 8.4, {
    ...{ to: oval(2.1, 2.1, 10, x, z), color: pale, smooth: true, cap: null },
  });
  m.prism(oval(3.8, 3.8, 10, x, z), 8.4, 9, { color: dark, smooth: true, cap: dark });
  m.block(x + 1.8, 9, z, 6, 2.6, 3, pale);
  m.block(x + 4.9, 9, z, 1.4, 2.2, 3.4, 0x59666d);
  m.prism(rect(2, 1.6, x - 2, z + 2.2), 9, 11.4, {
    style: "curtain",
    bay: 1,
    floor: 2.4,
    share: 0.9,
    cap: pale,
  });
  for (const e of [-1, 1]) {
    m.rod([x - 1.2, 9.6, z + e * 1.1], [u, y, v + e * 0.25], 0.17, pale);
    m.rod([x + 2.4, 11.4, z + e * 1.1], [x + 1, 16.4, z], 0.14, pale);
  }
  // Bars across the jib
  for (let k = 0; k < 9; k++) {
    const at = (f, e) => [
        x - 1.2 + (u - x + 1.2) * f,
        9.6 + (y - 9.6) * f,
        z - f + e * (1.1 - 0.85 * f),
      ],
      s = k % 2 ? 1 : -1;
    m.rod(at(k / 9, s), at((k + 1) / 9, -s), 0.07, pale, { n: 3 });
  }
  m.rod([x + 1, 16.4, z], [u, y, v], 0.05, dark, { n: 3 });
  m.rod([u, y, v], [u, 6.6, v], 0.05, dark, { n: 3 });
  m.block(u, 6, v, 0.5, 0.7, 0.5, dark);
}
// Mole to the north with rocks around it, its store and its beacon
function mole() {
  m.block(-50, -6, shore - 23, 24, 6.06, 46, 0xb0b6b2, { style: "concrete", bay: 6, floor: 6 });
  floor(-50, shore - 23, 24, 46, 0.1, 0xb4bab6);
  m.block(-61.3, 0, shore - 23, 1.3, 1.9, 46, concrete, { style: "concrete" });
  m.block(-50, 0, -74.4, 24, 1.9, 1.3, concrete, { style: "concrete" });
  const stone = (x, z, y, size) => {
    const [u, v] = m.spot(x, z);
    rock(u, y, v, size);
  };
  for (let z = shore - 2; z > -78; z -= 3.3) {
    stone(-63.2, z, -0.7, 4.2);
    stone(-65.6, z - 1.5, -2.2, 4.8);
  }
  for (let x = -61; x < -37; x += 3.3) {
    stone(x, -76.4, -0.7, 4.2);
    stone(x + 1.5, -78.6, -2.2, 4.8);
  }
  for (let z = -34; z > -72; z -= 7.6) m.block(-37.7, -2.7, z, 0.5, 2.5, 1.1, rubber);
  // Beacon of the harbour: a white tower with a red band
  const at = (d) => oval(d, d, 10, -41.4, -70.8);
  for (const [y0, y1, d0, d1, color] of [
    [0, 3.4, 3.2, 2.8, pale],
    [3.4, 5.6, 2.8, 2.5, red],
    [5.6, 8, 2.5, 2.2, pale],
  ])
    m.prism(at(d0), y0, y1, { to: at(d1), color, smooth: true, cap: null, shine: [0.2, 0.2] });
  m.prism(at(3.4), 8, 8.3, { color: dark, smooth: true, cap: dark });
  m.prism(at(1.7), 8.3, 9.9, { color: 0xffe2b0, smooth: true, cap: null, shine: [1.5, 1.5] });
  m.prism(at(2.2), 9.9, 10.9, { to: at(0.3), color: red, smooth: true, cap: red });
  // Bollards along the side where the boats lie, and the store of the booms against spills
  for (let z = -34; z > -70; z -= 7.6)
    m.prism(oval(0.8, 0.8, 8, -39.2, z), 0.1, 0.75, { color: dark, smooth: true, cap: dark });
  m.block(-54, 0, -56, 9, 4.2, 20, 0xc9cfd0, { style: "sheet", bay: 4, floor: 4.2, cap: slate });
  docks(-54, -45.8, 6, 3.4);
  mast(-41, -38, 11);
  car(-45, -38, 0, 0.1, 0xf6f7f4);
}
// Station of the pilots with its lookout, which sees the whole harbour
function pilots() {
  offices(-49, 1, 23, 12, 7.6, pale, 0xb4bdbd);
  m.prism(rect(23.3, 12.3, -49, 1), 3.4, 4, { color: navy, cap: null });
  m.prism(rect(12, 8, -53, 1), 7.6, 10.8, {
    ...{ style: "curtain", bay: 2, floor: 3.2, share: 0.7, cap: 0xd7dbd9 },
  });
  m.block(-53, 10.8, 1, 13.4, 0.35, 9.4, slate);
  board(t("PRÁCTICOS"), "anchor", -47, 5.7, 7.2, 13, 1.7, navy);
  board(t("PRÁCTICOS"), "anchor", -50, 5.7, -5.2, 13, 1.7, navy, Math.PI);
  // Tower, which opens under its glass cab, and the passage from the building
  const [x, z] = [-32, -4],
    at = (d) => oval(d, d, 14, x, z);
  m.prism(at(7.4), 0, 1, { color: 0x8f9a9c, smooth: true, cap: 0x8f9a9c });
  m.prism(at(5.6), 1, 15, {
    to: at(4.4),
    color: pale,
    smooth: true,
    cap: null,
    style: "concrete",
    bay: 4,
    floor: 4,
    shine: [0.35, 0.12],
  });
  m.prism(at(4.4), 15, 18.6, {
    to: at(9.4),
    color: pale,
    smooth: true,
    cap: null,
    shine: [0.12, 0.35],
  });
  m.prism(at(10.6), 18.6, 19.1, { color: navy, smooth: true, cap: 0x9aa5a8 });
  for (const y of [19.7, 20.2])
    m.prism(at(10.4), y, y + 0.08, { color: steel, smooth: true, cap: null });
  m.prism(at(8), 19.1, 22.6, {
    to: at(9.6),
    style: "curtain",
    smooth: true,
    bay: 1.8,
    floor: 3.5,
    share: 0.9,
    cap: null,
  });
  m.prism(at(10.8), 22.6, 23.3, { color: pale, smooth: true, cap: 0xd7dbd9 });
  m.dome(x + 2.4, 23.3, z + 1.4, 2.3, 2.1, 0xf7f8f7, {}, 10, 3);
  m.rod([x - 1, 23.3, z], [x - 1, 30, z], 0.16, steel, { thin: 0.06 });
  m.block(x - 1, 26.4, z, 0.3, 0.36, 4.2, pale);
  m.block(x - 1, 30, z, 0.45, 0.45, 0.45, 0xff3a2a, { shine: [1.6, 1.6] });
  m.block(-35.6, 4, -2.6, 4.4, 2.6, 2.2, pale, {
    style: "curtain",
    bay: 1.4,
    floor: 2.6,
    share: 0.8,
  });
}
// Workshop with both doors open to the quay
function workshop() {
  const [x0, x1, z0, z1] = [-27, -5, -1, 12],
    [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0],
    high = 10.4,
    wall = (x, y, z, w, h, d) =>
      m.block(x, y, z, w, h, d, 0xc9cfd0, { style: "sheet", bay: 4, floor: h });
  floor(cx, cz, w, d, 0.16, 0x7f8889);
  wall(cx, 0, z1, w, high, 0.4);
  for (const x of [x0, x1]) wall(x, 0, cz, 0.4, high, d);
  for (const x of [x0 + 0.8, cx, x1 - 0.8]) wall(x, 0, z0, 1.6, high, 0.4);
  wall(cx, 7.4, z0, w, high - 7.4, 0.5);
  m.gable(cx, high, cz, w + 1.4, 2.6, d + 1.6, slate, 0xc9cfd0);
  for (const x of [-21.6, -10.4]) {
    m.block(x, 6.8, z0 - 0.1, 8.8, 0.6, 0.5, dark);
    for (const z of [2.4, 7.6]) m.block(x, 7.8, z, 6.6, 0.14, 0.4, 0xfff1d0, { shine: [1.3, 1.3] });
  }
  light(cx, 3, 24);
  board(t("TALLER NAVAL"), "wrench", cx, 9, z0 - 0.5, 15, 1.7, navy, Math.PI);
  // A launch in one bay; in the other, a propeller, a bench and an engine
  m.at(-21.6, 5.4, Math.PI / 2, () => yacht(m, 11, { sails: false, y: 2.5, color: navy }));
  for (const z of [2.4, 8]) m.block(-21.6, 0.16, z, 2.6, 0.9, 0.5, 0x6d5a45);
  m.block(-10.4, 0.16, 10.6, 8, 1, 1.3, 0x6d5a45);
  m.block(-13, 0.16, 6, 2.6, 1.9, 1.5, 0x3f7f6d);
  propeller(-8.6, 4.6, 2);
}
// Bronze propeller of a tug on its stand, as big as h metres
function propeller(x, z, h) {
  const bronze = 0xc08a3a,
    y = 0.8 + h / 2;
  m.block(x, 0.1, z, 1, 0.7, 1, 0x6d5a45);
  m.rod([x, y, z - 0.4], [x, y, z + 0.4], h * 0.17, bronze, { n: 8, ends: bronze });
  for (let k = 0; k < 4; k++) {
    const a = 0.5 + (k * Math.PI) / 2,
      at = (r, b, e) => [x + r * Math.cos(a + b), y + r * Math.sin(a + b), z + e],
      blade = [
        at(h * 0.12, -0.5, 0.2),
        at(h * 0.5, -0.42, 0.25),
        at(h * 0.5, 0.42, -0.25),
        at(h * 0.12, 0.5, -0.2),
      ];
    m.face(...blade, bronze);
    m.face(...blade.toReversed(), bronze);
  }
}
// Boat hoist on wheels, with a boat of the pilots in its slings, and the two piers it runs on over the water
function hoist() {
  const [a, b] = [3.2, 12.8];
  for (const x of [a, b]) {
    m.block(x, -0.9, shore - 8.4, 1.8, 1, 17, concrete);
    for (const z of [shore - 5, shore - 11, shore - 16])
      m.rod([x, -7, z], [x, -0.9, z], 0.45, steel, { n: 6 });
    m.block(x, 0.1, shore - 8.4, 0.24, 0.25, 17, slate);
    mark(x, -17, 1.9, 23.6, 0x7f8889);
    for (const z of [-20.5, -10.5]) {
      m.block(x, 0.2, z, 0.75, 1.5, 2.3, rubber);
      m.prism(rect(0.95, 1, x, z), 1.5, 9.6, { color: navy, cap: null });
    }
    m.block(x, 9.6, -15.5, 1.1, 1.1, 12.6, navy);
  }
  m.block((a + b) / 2, 9.8, -9.7, b - a, 0.9, 1, navy);
  m.block(b + 0.9, 2, -10.5, 1, 1.7, 2.6, slate);
  for (const z of [-18.6, -12.6]) {
    for (const e of [-1, 1]) m.rod([8 + e * 4.4, 9.6, z], [8 + e * 2.3, 4.6, z], 0.09, 0xe9e4d6);
    m.block(8, 2.7, z, 4.4, 0.12, 0.6, 0xe9e4d6);
  }
  const [u, v] = m.spot(8, -15.6),
    launch = new T.Mesh(boats.geometry, tinted);
  launch.position.set(u, 3.6, v);
  launch.castShadow = launch.receiveShadow = true;
  scene.add(launch);
}
// Offices of the tug company, with a lawn at the door
function company() {
  const [x, z] = [30, 5];
  m.prism(rect(21, 9.6, x, z), 0.1, 3.8, {
    style: "curtain",
    bay: 2.6,
    floor: 3.7,
    share: 0.7,
    cap: null,
  });
  m.prism(rect(23, 11.6, x, z), 3.8, 11, {
    ...{ style: "ribbon", color: pale, bay: 3, floor: 3.6, share: 0.5, rim: 0.8, cap: 0xb4bdbd },
  });
  m.prism(rect(23.3, 11.9, x, z), 7.1, 7.7, { color: navy, cap: null });
  m.block(x + 6, 11 - 0.8, z, 6, 2.4, 5, 0x8f9a9c);
  for (const u of [-8.6, -5, -1.4]) m.block(x + u, 10.3, z, 2.8, 0.25, 7.6, 0x2b4a68);
  board(t("REMOLCADORES"), "anchor", x, 12.4, z + 5.6, 15, 1.8, navy);
  board(t("REMOLCADORES"), "anchor", x, 12.4, z - 5.6, 15, 1.8, navy, Math.PI);
  m.block(jetty, 3.3, z - 7.4, 5, 0.3, 3.4, navy);
  for (const e of [-2.2, 2.2]) post(jetty + e, z - 8.7, 3.3, 0.1, pale);
  // Lawn on both sides of the way to the jetty
  for (const [u, w] of [
    [21.8, 7.6],
    [35.6, 9.6],
  ]) {
    m.block(u, 0, -7.6, w, 0.34, 9, 0xd3d5d0, { cap: lawn });
    tree(u + 1.6, -4.4, 6.5);
  }
  tree(38.8, -10, 7, "pine");
}
// The hawsers of the tugs and the fuel
function stores() {
  for (const z of [-23.4, -19.6]) {
    m.rod([16.3, 1.35, z], [18.5, 1.35, z], 1, 0xc9c1ab, { n: 10 });
    for (const e of [-1.2, 1.2])
      m.rod([17.4 + e - 0.08, 1.35, z], [17.4 + e + 0.08, 1.35, z], 1.3, steel, {
        n: 10,
        ends: steel,
      });
  }
  // Tanks inside their bund, the pump and the hose for the tugs
  m.block(53, 0, 4, 15, 0.9, 9, concrete);
  for (const x of [49.4, 56.6]) tank(x, 4, 5.8, 6.8, pale, navy, 14);
  m.rod([49.4, 1.5, 4], [56.6, 1.5, 4], 0.18, slate);
  m.rod([60.9, 1.2, 4], [60.9, 1.2, -26], 0.14, slate);
  m.rod([56.6, 1.2, 4], [60.9, 1.2, 4], 0.14, slate);
  m.block(60, 0.1, -25.6, 1.6, 2, 1.6, pale, { cap: slate });
  m.rod([59, 1.6, -26.4], [59, 3.6, -30.4], 0.12, rubber);
  // Containers as stores
  crate(54.4, 1.43, 17.4, 2, true);
  crate(54.4, 1.43, 14.8, 5, true);
}
// Pontoon of the other boats, with its gangway: they lie on both sides of it, and another one at the mole
function basin() {
  const deck = -1.6,
    [near, far] = [-37, -80];
  m.block(-10, deck - 0.8, (near + far) / 2, 3, 0.8, near - far, 0x9aa5a8, { cap: 0x8c7a62 });
  for (const e of [-1, 1]) {
    m.block(-10 + e * 1.42, deck, (near + far) / 2, 0.16, 0.16, near - far, slate);
    m.rod([-10 + e, 1.1, shore], [-10 + e, deck + 1.1, near - 2], 0.05, steel, { n: 3 });
  }
  const slope = [
    [-9, 0.12, shore + 0.4],
    [-11, 0.12, shore + 0.4],
    [-11, deck + 0.1, near - 2],
    [-9, deck + 0.1, near - 2],
  ];
  m.face(...slope, 0x7d8890);
  m.face(...slope.toReversed(), 0x7d8890);
  for (const z of [-41, -54, -67, -79.4]) {
    m.rod([-8.2, -7, z], [-8.2, 1.4, z], 0.28, steel, { n: 6 });
    m.block(-8.2, 1.4, z, 0.7, 0.3, 0.7, pale);
    m.block(-10.9, deck, z + 4, 0.36, 1, 0.36, pale, { shine: [0.9, 0.9] });
    const [u, v] = m.spot(-10.9, z + 4);
    addLight(u, v, 13, false, 0.6);
  }
  // Where a boat lies, with its bow to the open water, and its lines
  const berth = (x, z, draw) => m.at(x, z, Math.PI / 2, draw),
    line = (x0, y0, z0, x1, y1, z1) => m.rod([x0, y0, z0], [x1, y1, z1], 0.05, 0xc3aa82, { n: 3 });
  berth(-15.4, -61, () => fireboat(m, 25));
  berth(-4.9, -66, () => boat(m, 19, 0xd9622b));
  berth(-6.7, -47, () => yacht(m, 11, { sails: false, color: 0xf6f7f5 }));
  berth(-33, -53, () => tender(m, 31, (x, y) => m.block(x, y, 0, 2.4, 1.1, 2.4, steel)));
  for (const z of [-51, -71]) line(-11.4, deck, z, -13, -0.4, z - 2);
  for (const z of [-60, -72]) line(-8.6, deck, z, -7.4, -1.2, z - 2);
  for (const z of [-41, -64]) line(-38, 0.2, z, -36, -0.2, z - 2);
}
// Fence along the road and at both ends, the barriers of the gates, parked cars and trees
function perimeter() {
  const rails = (a, b, z) => {
    for (const y of [0.4, 1.1, 1.9]) m.rod([a, y, z], [b, y, z], 0.045, 0x4c6a5c, { n: 3 });
    for (let x = a; x <= b + 0.1; x += (b - a) / Math.round((b - a) / 4))
      post(x, z, 2.1, 0.07, 0x4c6a5c);
  };
  let from = -62;
  for (const g of [...gates, 66.4]) {
    rails(from, g - 4.4, 28.6);
    from = g + 4.4;
  }
  for (const e of [-1, 1]) m.at(e * 61.7, 0, Math.PI / 2, () => rails(-28.6, 20, 0));
  for (const x of gates) {
    m.prism(rect(2.4, 2.4, x + 6, 26.2), 0.1, 2.8, {
      style: "ribbon",
      bay: 1.2,
      floor: 2.7,
      share: 0.9,
      color: pale,
      cap: slate,
    });
    m.block(x + 4.3, 0.1, 25.2, 0.5, 1.1, 0.5, yellow);
    m.rod([x + 4.3, 1.1, 25.2], [x + 2.6, 6.8, 25.2], 0.09, 0xf4f6f6);
  }
  carPark(-3, 25, 58);
  carPark(-50, 25, 13, 0.9);
  car(19, 17.4, Math.PI / 2, 0.15, 0x3b4b58);
  car(-16, 19.4, Math.PI / 2, 0.15, 0xf6f7f4);
  for (let x = -59; x < 60; x += 8.4)
    if (gates.every((g) => Math.abs(x - g) > 9)) tree(x, 22 + (x > 46 ? 3 : 5.9), 5.5);
  mast(-36, -24.5, 15);
  mast(15.4, 11, 15);
  mast(44, -21, 15);
}
