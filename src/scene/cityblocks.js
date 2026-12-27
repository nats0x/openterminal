import { oval, rect, warp } from "./mason.js";
import { beacon } from "./towers.js";

// One city block of 62 by 50 m each, drawn around 0, 0 with its front to +Z. They all take `c`: the
// builder `m`, the trees `plant(kind, x, z, h)` and cars `park(x, z, turn)`, and three ways to
// choose: `rand()` from 0 to 1, `pick(list)` and `span(from, to)`. `core` goes from 0 at the edge of
// the city to 1 in its centre.

export const W = 62,
  D = 50;
const homes = [
    0xf3ecdf, 0xead9bf, 0xdcb996, 0xcf9773, 0xe6cba9, 0xf5f2ec, 0xd3dad6, 0xbfcbd0, 0xdba893,
    0xebe2cd, 0xb3c1b8, 0xe5c06f, 0xc9806a,
  ],
  offices = [0xd3dbde, 0xa7b7bf, 0xe8ebea, 0x919ea3, 0xbfb09a, 0x6c7a82, 0xc9c2b4],
  brick = [0xb7664a, 0xa5563e, 0x94503f, 0xc28160],
  tile = [0xb4603f, 0xa9573a, 0xbf7350, 0x9d5b45],
  slate = [0x56616a, 0x667078, 0x4c565c],
  lawn = 0x8ba05e,
  paving = 0xcdc7b9,
  pale = 0xeef0ee,
  leaf = ["round", "round", "round", "pine", "cypress"];

// The outline of a rectangle with the corner towards u, v cut, as the blocks of a planned city have
const cornered = (w, d, x, z, u, v, cut) =>
  rect(w, d, x, z).flatMap(([a, b]) => {
    if (Math.sign(a - x) !== u || Math.sign(b - z) !== v) return [[a, b]];
    const along = [a - u * cut, b],
      across = [a, b - v * cut];
    return u * v > 0 ? [along, across] : [across, along];
  });
// The same outline, `by` metres narrower on each side
const inset = (list, by) => {
  const [xs, zs] = [0, 1].map((k) => list.map((p) => p[k])),
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
    [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2],
    [u, v] = [Math.max(0.02, 1 - (2 * by) / (x1 - x0)), Math.max(0.02, 1 - (2 * by) / (z1 - z0))];
  return list.map(([a, b]) => [x + (a - x) * u, z + (b - z) * v]);
};
const middle = (list) => [0, 1].map((k) => list.reduce((s, p) => s + p[k], 0) / list.length);

// A building over an outline: shops, storeys and one of several roofs
function raise(c, list, h, { style, color, shop = true, roof, bay = 3.3, share = 0 }) {
  const { m, rand, pick } = c,
    base = shop ? 4.4 : 0,
    [x, z] = middle(list);
  if (shop)
    m.prism(list, 0, base, {
      style: "shops",
      bay: 4.6,
      floor: 4.4,
      share: 1,
      color: pale,
      cap: null,
    });
  const wall = { style, color, bay, share };
  if (roof === "mansard") {
    m.prism(list, base, h, { ...wall, cap: null });
    m.prism(inset(list, -0.35), h, h + 0.5, { color: pale, cap: null });
    m.prism(list, h + 0.4, h + 4.4, {
      to: inset(list, 1.7),
      color: pick(slate),
      style: "roof",
      bay: 3,
      floor: 3,
      cap: 0x8b9294,
    });
  } else if (roof === "hip") {
    m.prism(list, base, h, { ...wall, cap: null });
    m.prism(inset(list, -0.7), h, h + 4.2, {
      to: inset(list, 5.9),
      color: pick(tile),
      style: "roof",
      bay: 3,
      floor: 3,
      cap: 0xa56a50,
    });
  } else if (roof === "attic") {
    m.prism(list, base, h, { ...wall, rim: 1, cap: 0xc9b69b });
    m.prism(inset(list, 2.6), h - 1, h + 2.8, {
      ...wall,
      style: "ribbon",
      color: pale,
      cap: 0xb4bab8,
    });
  } else if (roof === "garden") {
    m.prism(list, base, h, { ...wall, rim: 1.1, cap: 0x6f9159 });
    m.block(x, h - 1.1, z, 4, 3.4, 4, pale);
  } else {
    m.prism(list, base, h, {
      ...wall,
      rim: 1,
      cap: pick([0xb9b5aa, 0xa9aca8, 0xc4b8a6, 0x9c9f9d]),
    });
    m.block(x + rand() * 2, h - 1, z, 3.6, 3.5, 4.4, pick([0xb7b2a6, 0xd6d3c9]));
    if (rand() < 0.5) m.block(x - 4, h - 1, z + 1, 2.2, 1.95, 1.6, 0x9aa4a6);
  }
}
const roofs = ["flat", "attic", "mansard", "hip", "garden", "flat"],
  fronts = ["flats", "shutters", "flats", "terrace", "shutters", "grid"];

export const kinds = {
  // Buildings of different owners around a courtyard, with the corners of the block cut
  quarter(c) {
    const { m, rand, pick, core, plant } = c,
      deep = 13,
      [w, d] = [W - 3, D - 3],
      base = 3 + Math.floor(rand() * 2) + Math.round(core * 5),
      height = () => 4.4 + (base + Math.floor(rand() * 3)) * 3.3,
      look = () => ({
        style: pick(fronts),
        color: pick(homes),
        roof: pick(roofs),
        bay: 2.9 + rand() * 1.1,
      });
    for (const v of [-1, 1]) {
      const z = v * (d / 2 - deep / 2);
      for (const u of [-1, 1])
        raise(c, cornered(17, deep, u * (w / 2 - 8.5), z, u, v, 4.5), height() + 2, look());
      for (let x = 17 - w / 2; x < w / 2 - 17.5; ) {
        const left = w / 2 - 17 - x,
          wide = left < 17 ? left : 8 + rand() * 6;
        raise(c, rect(wide - 0.05, deep - rand() * 0.8, x + wide / 2, z), height(), look());
        x += wide;
      }
    }
    for (const u of [-1, 1])
      raise(c, rect(12, d - 2 * deep - 0.1, u * (w / 2 - 6), 0), height(), {
        ...look(),
        roof: "flat",
      });
    m.face([-17, 0.2, 10.5], [17, 0.2, 10.5], [17, 0.2, -10.5], [-17, 0.2, -10.5], lawn);
    for (const x of [-10, 1, 11]) plant("round", x + rand() * 4, rand() * 10 - 5, 7 + rand() * 4);
  },
  // Long blocks of flats with terraces, among lawns
  slabs(c) {
    const { m, rand, pick, span, core, plant, park } = c,
      color = pick([0xcf7a55, 0x4f7d8c, 0xd9a441, 0x7c9168, 0x8a6a7c, 0x9fb0b4]),
      h = 20 + core * 26 + rand() * 12;
    m.face([-30, 0.18, 24], [30, 0.18, 24], [30, 0.18, -24], [-30, 0.18, -24], lawn);
    const across = rand() < 0.5;
    for (const k of [-1, 1]) {
      const [x, z, turn] = across ? [k * 17, 0, Math.PI / 2] : [k * 3, k * 13, 0],
        top = h * span(0.75, 1.1);
      m.at(x, z, turn, () => {
        const l = across ? 42 : 50;
        m.prism(rect(l, 11.5), 3.6, top, {
          style: "terrace",
          color: pale,
          bay: 3.8,
          share: 0.36,
          rim: 1,
        });
        m.prism(rect(l - 3, 8), 0, 3.7, {
          style: "ribbon",
          color: 0x9aa3a4,
          share: 0.9,
          cap: null,
        });
        for (const e of [-1, 1]) m.block((e * l) / 2, 0, 0, 0.8, top + 0.6, 12.3, color);
        for (const u of [-l / 4, l / 4]) m.block(u, top - 1, 0, 6, 4.2, 5, color);
      });
    }
    for (let i = 0; i < 7; i++) {
      const [x, z] = across ? [rand() * 14 - 7, i * 7 - 21] : [i * 8 - 24, rand() * 5 - 2.5];
      plant(pick(leaf), x, z, 6 + rand() * 4);
    }
    for (let i = 0; i < 5; i++) if (!across) park(i * 3 - 20, -22, 0);
  },
  // Rows of narrow coloured houses with their gables to the street
  gables(c) {
    const { m, rand, pick, plant } = c;
    for (const v of [-1, 1]) {
      for (let x = -30; x < 29; ) {
        const w = Math.min(30 - x, 5.6 + rand() * 2.6),
          floors = 2 + Math.floor(rand() * 3),
          h = 1 + floors * 3.1,
          z = v * 16.5,
          color = pick([...homes, 0x8fb0b8, 0xd98f6c, 0xe8c27a, 0xa8bd9a]);
        if (w < 4) break;
        m.prism(rect(w, 13, x + w / 2, z), 0, h, {
          style: rand() < 0.5 ? "shutters" : "flats",
          color,
          bay: w / 2,
          floor: 3.1,
          cap: null,
        });
        m.gable(x + w / 2, h, z, w, 1.8 + rand() * 1.8, 13.6, pick(tile), color, true);
        x += w;
      }
      for (let x = -26; x < 28; x += 9) plant("round", x + rand() * 4, v * 4.5, 3.5 + rand() * 2);
    }
    m.face([-30, 0.18, 9.8], [30, 0.18, 9.8], [30, 0.18, -9.8], [-30, 0.18, -9.8], lawn);
    m.face([-30, 0.22, 0.9], [30, 0.22, 0.9], [30, 0.22, -0.9], [-30, 0.22, -0.9], paving);
  },
  // Detached houses with gardens, and a pool in some
  villas(c) {
    const { m, rand, pick, plant } = c;
    m.face(
      [-30.5, 0.18, 24.5],
      [30.5, 0.18, 24.5],
      [30.5, 0.18, -24.5],
      [-30.5, 0.18, -24.5],
      lawn,
    );
    for (const v of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const x = k * 15 - 22.5 + rand() * 2,
          z = v * (14 + rand() * 2),
          turn = rand() < 0.3 ? Math.PI / 2 : 0,
          color = pick(homes.slice(0, 9)),
          modern = rand() < 0.28;
        m.at(x, z, turn, () => {
          if (modern) {
            m.block(0, 0, 0, 10, 3.3, 8.6, color, { style: "ribbon", share: 0.6, cap: 0xc6c2b7 });
            m.block(1.6, 3.3, 0.8, 6.6, 3, 7, pale, { style: "ribbon", share: 0.6 });
          } else {
            const h = rand() < 0.5 ? 6.2 : 3.4;
            m.prism(rect(10, 8.4), 0, h, {
              style: "flats",
              color,
              bay: 3.3,
              floor: 3.1,
              cap: null,
            });
            if (rand() < 0.5) m.gable(0, h, 0, 11, 2.7, 9.6, pick(tile), color);
            else
              m.prism(rect(11, 9.6), h, h + 2.7, {
                to: rect(3.2, 0.1),
                color: pick(tile),
                style: "roof",
                bay: 3,
                floor: 3,
                cap: null,
              });
            if (rand() < 0.5) m.block(3, h + 0.6, 1.6, 0.9, 2.6, 0.9, 0xd9d0c2);
          }
        });
        if (rand() < 0.35) {
          m.face(
            [x - 3, 0.22, v * 4 + 1.6],
            [x + 3, 0.22, v * 4 + 1.6],
            [x + 3, 0.22, v * 4 - 1.6],
            [x - 3, 0.22, v * 4 - 1.6],
            0x4fb0c8,
          );
        } else plant(pick(leaf), x + 2, v * (4 + rand() * 3), 4 + rand() * 4);
        plant(pick(leaf), x + 7.2, z + rand() * 6 - 3, 4 + rand() * 4);
      }
  },
  // Offices: an L of glass with a round corner, a square in front and a planted roof
  offices(c) {
    const { m, rand, pick, core, plant } = c,
      color = pick(offices),
      style = pick(["ribbon", "curtain", "grid", "piers"]),
      h = 18 + core * 34 + rand() * 14,
      e = rand() < 0.5 ? -1 : 1;
    m.face([-30, 0.18, 24], [30, 0.18, 24], [30, 0.18, -24], [-30, 0.18, -24], paving);
    m.prism(rect(42, 16, e * 5, -13), 0, h, {
      style,
      color,
      bay: 3.4,
      share: 0.34,
      rim: 1,
      cap: 0x6f9159,
    });
    m.prism(rect(16, 26, e * -18, 5), 0, h * 0.7, {
      style,
      color,
      bay: 3.4,
      share: 0.34,
      rim: 1,
      cap: 0xa8afae,
    });
    m.prism(oval(20, 20, 14, e * -18, -13), 0, h + 5, {
      style: "curtain",
      color: pale,
      smooth: true,
      bay: 2.8,
      share: 0.5,
      cap: 0x97a2a6,
    });
    m.at(e * 6, -13, 0, () => plant3(m, h));
    for (let i = 0; i < 8; i++)
      plant("round", e * (i % 4) * 7 + e * 2, 6 + Math.floor(i / 4) * 11, 6 + rand() * 2);
    m.prism(oval(9, 9, 12, e * 12, 11.5), 0.1, 0.8, { color: pale, cap: 0x4f9fb5, smooth: true });
  },
  // Old warehouses made into flats and studios, with saw-tooth roofs, a chimney and a yard
  lofts(c) {
    const { m, rand, pick, plant, park } = c,
      color = pick(brick);
    m.face([-30, 0.18, 24], [30, 0.18, 24], [30, 0.18, -24], [-30, 0.18, -24], 0xb3aca0);
    // Halls with their glass towards one side
    m.prism(rect(58, 20, 0, 13.5), 0, 11, {
      style: "brick",
      color,
      bay: 4.4,
      floor: 5.4,
      share: 0.5,
      cap: null,
    });
    for (let i = 0; i < 7; i++) {
      const [a, b] = [-29 + (i * 58) / 7, -29 + ((i + 1) * 58) / 7];
      m.face([a, 11, 23.5], [b, 11, 23.5], [b, 15, 23.5], [b, 15, 23.5], color);
      m.face([b, 11, 3.5], [a, 11, 3.5], [b, 15, 3.5], [b, 15, 3.5], color);
      m.face([b, 11, 23.5], [b, 11, 3.5], [b, 15, 3.5], [b, 15, 23.5], 0x9fb8c2, {
        style: 3,
        u: 6,
        v: 1,
        shine: [0, 0],
      });
      m.face([a, 11, 23.5], [b, 15, 23.5], [b, 15, 3.5], [a, 11, 3.5], 0x8a8f8f);
    }
    m.prism(rect(24, 17, -17, -15), 0, 21, {
      style: "brick",
      color: pick(brick),
      bay: 4,
      floor: 4.2,
      share: 0.5,
      rim: 1.2,
      cap: 0x9b8c7c,
    });
    m.prism(rect(16, 9, -17, -15), 19.8, 23.6, { style: "curtain", color: 0x59666d, share: 0.9 });
    m.prism(rect(26, 15, 15, -16), 0, 9, {
      style: "brick",
      color: pick(brick),
      bay: 4.4,
      floor: 4.6,
      share: 0.4,
      cap: null,
    });
    m.gable(15, 9, -16, 27, 4.6, 16, 0x7c5a4a, color);
    m.prism(oval(3.6, 3.6, 10, 0, -5), 0, 34, {
      to: oval(2.3, 2.3, 10, 0, -5),
      color,
      smooth: true,
      cap: 0x3a3532,
    });
    // Water tank on legs
    m.prism(oval(4.4, 4.4, 10, -24, -18), 23.4, 27.6, { color: 0x7b5a44, smooth: true, cap: null });
    m.prism(oval(5, 5, 10, -24, -18), 27.6, 29.6, {
      to: oval(0.2, 0.2, 10, -24, -18),
      color: 0x4c4f50,
      cap: null,
      smooth: true,
    });
    for (let i = 0; i < 4; i++) park(6 + i * 3.4, -3.4, 0);
    for (const x of [-8, 27]) plant("round", x, -4, 7 + rand() * 2);
  },
  // Multi-storey car park next to some shops
  carpark(c) {
    const { m, rand, pick, core, park } = c,
      h = 12 + Math.round(core * 3) * 3;
    m.prism(rect(40, 44, -10, 0), 0, h, {
      style: "decks",
      color: 0xdadbd6,
      bay: 5,
      floor: 3,
      rim: 1,
      cap: 0x7b8488,
      share: 0.5,
    });
    for (const [x, z] of [
      [-28, 20],
      [8, -20],
    ])
      m.prism(rect(5, 5, x, z), 0, h + 3.4, { color: 0xd2703f, cap: 0xd2703f });
    for (let i = 0; i < 9; i++)
      if (rand() < 0.7) park(-27 + i * 4, rand() < 0.5 ? 8 : -8, 0, h - 0.9);
    raise(c, rect(16, 44, 21, 0), 14 + core * 18, {
      style: "grid",
      color: pick(offices),
      roof: "attic",
    });
  },
  // Building under construction, with its crane
  works(c) {
    const { m, rand, core } = c,
      floors = 7 + Math.round(core * 9),
      top = floors * 3.6;
    m.face([-30, 0.18, 24], [30, 0.18, 24], [30, 0.18, -24], [-30, 0.18, -24], 0xa99a83);
    for (let k = 1; k <= floors; k++) m.block(-4, k * 3.6 - 0.4, 0, 30, 0.4, 24, 0xc6c4bc);
    for (const x of [-18, -8.7, 0.7, 10])
      for (const z of [-11, 0, 11]) m.block(x, 0, z, 0.8, top + 2, 0.8, 0xb5b2a8);
    m.block(-4, 0, 0, 8, top + 5, 7, 0xb0ada3, { style: "concrete" });
    // The lower floors already have their front.
    m.prism(rect(30.4, 24.4, -4, 0), 0, Math.round(floors * 0.45) * 3.6, {
      style: "curtain",
      color: 0xc4d0d4,
      cap: null,
      share: 0.1,
    });
    const x = 20,
      h = top + 24,
      yellow = 0xe9b13a;
    for (const [u, v] of [
      [-0.9, -0.9],
      [0.9, -0.9],
      [0.9, 0.9],
      [-0.9, 0.9],
    ])
      m.rod([x + u, 0, 6 + v], [x + u, h, 6 + v], 0.16, yellow, { n: 3 });
    for (let y = 0; y < h - 4; y += 5) {
      m.rod([x - 0.9, y, 6.9], [x + 0.9, y + 5, 6.9], 0.1, yellow, { n: 3 });
      m.rod([x + 0.9, y, 5.1], [x + 0.9, y + 5, 6.9], 0.1, yellow, { n: 3 });
    }
    m.at(x, 6, rand() * 6, () => {
      for (const v of [-0.7, 0.7]) m.rod([-13, h, v], [44, h, v], 0.17, yellow, { n: 3 });
      m.rod([0, h + 2, 0], [44, h + 0.2, 0], 0.17, yellow, { n: 3 });
      for (let u = 2; u < 42; u += 4)
        m.rod([u, h, 0.7], [u + 2, h + 2 - u / 24, 0], 0.09, yellow, { n: 3 });
      m.rod([0, h, 0], [0, h + 8, 0], 0.5, yellow, { thin: 0.15 });
      m.rod([0, h + 8, 0], [30, h + 0.9, 0], 0.09, 0x4a5358, { n: 3 });
      m.rod([0, h + 8, 0], [-12, h, 0], 0.09, 0x4a5358, { n: 3 });
      m.block(-11.5, h - 2.6, 0, 3, 3, 1.8, 0x8d938f);
      m.block(1.6, h - 2.4, 1.2, 1.6, 2.2, 1.6, pale);
      m.rod([24, h, 0], [24, h - 17, 0], 0.06, 0x30383c, { n: 3 });
      beacon(m, 0, h + 8, 0);
    });
    for (const [x, z] of [
      [-26, 19],
      [-26, 15.6],
    ])
      m.block(x, 0.2, z, 6, 2.6, 2.4, 0x3f7f8c);
    m.block(25, 0.2, -16, 7, 2.2, 5, 0xb79d78);
  },
  // Square with trees, a fountain and a kiosk
  square(c) {
    const { m, rand, plant } = c;
    m.face([-31, 0.19, 25], [31, 0.19, 25], [31, 0.19, -25], [-31, 0.19, -25], paving);
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        m.prism(rect(21, 15, u * 17, v * 14, 4), 0.1, 0.45, { color: 0xbdb7a9, cap: lawn });
        for (let k = 0; k < 4; k++)
          plant("round", u * (10 + k * 5), v * (10 + rand() * 8), 6 + rand() * 4);
      }
    m.prism(oval(10, 10, 16), 0, 0.8, { color: pale, cap: 0x4f9fb5, smooth: true });
    m.prism(oval(3, 3, 10), 0.5, 2, { color: pale, cap: 0x6fb4c6, smooth: true });
    m.rod([0, 2, 0], [0, 4.6, 0], 0.18, 0xe6f4f8, { shine: [0.3, 0.6] });
    m.prism(oval(5, 5, 8, 24, 0), 0, 3, { style: "curtain", color: 0x33513c, share: 1 });
    m.prism(oval(6.6, 6.6, 8, 24, 0), 3, 5, { to: oval(0.3, 0.3, 8, 24, 0), color: 0x3f7d78 });
  },
  // Small park with a pond
  green(c) {
    const { m, rand, pick, plant } = c;
    m.face([-31, 0.19, 25], [31, 0.19, 25], [31, 0.19, -25], [-31, 0.19, -25], lawn);
    m.prism(warp(rect(66, 2.6), 0.62), 0.1, 0.24, { color: paving, cap: paving });
    m.prism(oval(19, 12, 14, 12, 9), 0.1, 0.26, { color: paving, cap: 0x3f8ea6, smooth: true });
    for (let k = 0; k < 24; k++) {
      const [x, z] = [rand() * 58 - 29, rand() * 46 - 23];
      if (Math.hypot((x - 12) / 11, (z - 9) / 8) < 1) continue;
      if (Math.abs(z * Math.cos(0.62) + x * Math.sin(0.62)) < 3) continue;
      plant(pick(leaf), x, z, 6 + rand() * 6);
    }
  },
};
// Rooms on the roof of the long wing of the offices
const plant3 = (m, h) => {
  for (const x of [-12, 2]) m.block(x, h - 1, 0, 8, 3.4, 5, 0xa7b0b1);
  for (let k = 0; k < 3; k++) m.block(10 + k * 3, h - 0.9, 0, 2, 0.6, 9, 0x2f4d66);
};

// Buildings that a city has only one or two of, each on its own block

const terrace = (m, color = paving) =>
  m.face([-31, 0.19, 25], [31, 0.19, 25], [31, 0.19, -25], [-31, 0.19, -25], color);
export const singular = {
  // Congress hall under a roof like a wave
  congress({ m, plant }) {
    terrace(m);
    const parts = 14,
      wave = (u) => 13 + 5.5 * Math.sin(u * 5.4 + 0.5) + 3 * u;
    for (let i = 0; i < parts; i++) {
      const [a, b] = [i / parts, (i + 1) / parts],
        [x, y] = [-29 + 58 * a, -29 + 58 * b],
        [p, q] = [wave(a), wave(b)];
      m.face([x, p, 19], [y, q, 19], [y, q + 1.5, -21], [x, p + 1.5, -21], 0xf4f5f3);
      m.face([y, q - 0.9, 19], [x, p - 0.9, 19], [x, p + 0.6, -21], [y, q + 0.6, -21], 0xd9c7a4, {
        shine: [0.35, 0.1],
      });
      m.face([x, p - 0.9, 19], [y, q - 0.9, 19], [y, q, 19], [x, p, 19], 0xffffff);
      m.face([y, q + 0.6, -21], [x, p + 0.6, -21], [x, p + 1.5, -21], [y, q + 1.5, -21], 0xffffff);
      if (i === 0 || i === parts - 1) continue;
      m.face([x, 0, 12], [y, 0, 12], [y, q - 0.6, 12], [x, p - 0.6, 12], 0xffffff, {
        style: 3,
        u: 2,
        v: 3,
        seed: 0.4,
        shine: [-0.98, -0.98],
      });
      m.face([y, 0, -17], [x, 0, -17], [x, p, -17], [y, q, -17], 0xc9cdca, {
        style: 13,
        u: 1,
        v: 3,
      });
    }
    for (const d of [-1, 1]) {
      const y = wave(d < 0 ? 1 / parts : 1 - 1 / parts),
        x = d * 29 * (1 - 2 / parts),
        [a, b] = d > 0 ? [12, -17] : [-17, 12];
      m.face([x, 0, a], [x, 0, b], [x, y, b], [x, y, a], 0xffffff, {
        style: 3,
        u: 9,
        v: 4,
        seed: 0.2,
        shine: [-0.98, -0.98],
      });
    }
    for (const x of [-24, -12, 0, 12, 24])
      m.rod([x, 0, 17], [x * 0.94, wave((x + 29) / 58) - 0.6, 15], 0.35, pale, { n: 5 });
    for (let k = 0; k < 7; k++) plant("palm", k * 9 - 27, 22.4, 9);
  },
  // Museum: long white bodies crossed one over the other
  museum({ m, plant }) {
    terrace(m, 0xd8d4c8);
    const bodies = [
      [50, 20, 0, -4, 0, 6.5, 0.04],
      [46, 14, 3, -3, 7.6, 14, -0.24],
      [40, 13, -4, -2, 15.1, 22, 0.3],
    ];
    for (const [w, d, x, z, y0, y1, turn] of bodies) {
      m.prism(warp(rect(w, d, x, z), turn, 1, x, z), y0, y1, {
        color: 0xf6f6f3,
        cap: 0xdfe0dc,
        style: "concrete",
        bay: 7,
        floor: 7,
        shine: [0.18, 0.05],
      });
      m.prism(warp(rect(w - 5, d - 3, x, z), turn, 1, x, z), y1 - 0.1, y1 + 1.2, {
        color: 0x32414a,
        cap: null,
        shine: [0.6, 0.6],
      });
      for (const e of [-1, 1])
        m.prism(warp(rect(0.3, d - 3, x + e * (w / 2 + 0.05), z), turn, 1, x, z), y0 + 1, y1 - 1, {
          style: "curtain",
          bay: 3,
          floor: 5,
          share: 1,
        });
    }
    m.prism(oval(16, 9, 14, 15, 17), 0.1, 0.5, { color: pale, cap: 0x4f9fb5, smooth: true });
    for (let k = 0; k < 5; k++) plant("pine", -26 + k * 8, 19, 8 + (k % 3));
  },
  // Aquarium: glass domes joined by a low ring
  aquarium({ m, plant }) {
    terrace(m, 0xc9d3d3);
    m.prism(oval(56, 40, 24, 0, -2), 0, 5.5, {
      style: "ribbon",
      color: pale,
      smooth: true,
      bay: 3.6,
      floor: 5.5,
      share: 0.9,
      cap: 0xd4dcdb,
    });
    for (const [x, z, d, h] of [
      [-9, -2, 29, 19],
      [14, 1, 18, 12],
      [6, -13, 13, 9],
    ])
      m.dome(
        x,
        5.4,
        z,
        d,
        h,
        0xbfe0e6,
        { style: "curtain", bay: 2.6, floor: 2.6, share: 0.95 },
        16,
        5,
      );
    m.prism(oval(40, 5, 14, 0, 21), 0.1, 0.5, { color: pale, cap: 0x3f9fb8, smooth: true });
    for (const x of [-28, 28]) plant("palm", x, 14, 9);
  },
  // Covered market: three barrels of iron and glass between brick walls, and a clock
  market({ m, plant, park }) {
    terrace(m, 0xbfb6a6);
    m.prism(rect(52, 36, -3, -4), 0, 7.4, {
      style: "brick",
      color: 0xc07a55,
      bay: 5,
      floor: 7.4,
      share: 0.9,
      cap: 0x9a9c98,
    });
    for (const z of [-16, -4, 8])
      m.vault(-3, 7.3, z, 51.9, z === -4 ? 7.6 : 5.6, 11.8, 0x9db7b5, 0xdcebec, 8);
    m.prism(rect(6, 6, 25.6, 11), 0, 21, {
      style: "brick",
      color: 0xc07a55,
      bay: 6,
      floor: 7,
      cap: null,
    });
    m.prism(rect(6.4, 6.4, 25.6, 11), 21, 25.4, { color: 0xf4efdf, cap: null, shine: [0.8, 0.8] });
    m.prism(rect(7.2, 7.2, 25.6, 11), 25.4, 31, {
      to: rect(0.3, 0.3, 25.6, 11),
      color: 0x4c8c86,
      cap: null,
    });
    for (const [i, tone] of [
      0xc8503c, 0xe9e2d0, 0x3f7f6d, 0xe9e2d0, 0xd8a43a, 0xe9e2d0, 0x3d6b91,
    ].entries()) {
      m.prism(rect(4.6, 3.6, -26 + i * 7, 19.6), 2.5, 3.5, {
        to: rect(0.4, 3.6, -26 + i * 7, 19.6),
        color: tone,
        cap: null,
      });
      m.block(-26 + i * 7, 0.1, 19.6, 3.6, 1.1, 2.4, 0x8a6b4c);
    }
    for (let k = 0; k < 3; k++) park(26, -20 + k * 3.4, Math.PI / 2);
    plant("round", 26, -6, 8);
  },
  // Big wheel with its square
  wheel({ m, plant }) {
    terrace(m);
    const r = 27,
      y = 31,
      n = 24,
      rim = (i, k = r) => [
        Math.cos((i * 2 * Math.PI) / n) * k,
        y + Math.sin((i * 2 * Math.PI) / n) * k,
      ];
    for (let i = 0; i < n; i++) {
      const [a, b] = [rim(i), rim(i + 1)];
      for (const z of [-1.3, 1.3]) {
        m.rod([...a, z], [...b, z], 0.28, pale, { n: 3, shine: [0.9, 0.9] });
        if (i % 2) m.rod([0, y, z * 1.6], [...a, z], 0.09, 0xdfe5e6, { n: 3, shine: [0.1, 0.8] });
      }
      const [x, h] = rim(i, r + 1.6);
      m.block(x, h - 1.5, 0, 2.1, 2.5, 2.3, [0x2f8f9d, 0xe0a63a, 0xd05a40, 0xf0efe8][i % 4], {
        style: "curtain",
        bay: 2.3,
        floor: 2.5,
        share: 0.8,
      });
    }
    for (const d of [-1, 1]) {
      for (const x of [-14, 14])
        m.rod([x, 0, d * 8], [0, y, d * 2.4], 0.75, 0x3f6f86, { shine: [0.35, 0.35] });
      m.rod([0, y, 0], [0, y, d * 3.2], 1.5, 0x3f6f86, { n: 8 });
    }
    m.block(0, 0, 0, 18, 1.4, 11, 0x8f9da2);
    for (const [x, z, tone] of [
      [-24, 16, 0xc8503c],
      [-24, -14, 0x3f7f6d],
      [24, 15, 0xd8a43a],
    ]) {
      m.prism(oval(6, 6, 8, x, z), 0, 3, {
        style: "shops",
        bay: 2.4,
        floor: 3,
        share: 1,
        cap: null,
      });
      m.prism(oval(8, 8, 8, x, z), 3, 6, { to: oval(0.3, 0.3, 8, x, z), color: tone, cap: null });
    }
    for (let k = 0; k < 6; k++) plant("palm", k * 11 - 27, 22.5, 8.5);
  },
  // Old customs house, with columns, a copper dome and its clock
  customs({ m, plant }) {
    const stone = 0xeadfc7;
    terrace(m);
    m.prism(rect(54, 24, 0, -8), 0, 17, {
      style: "shutters",
      color: stone,
      bay: 4.2,
      floor: 5.6,
      cap: null,
      shine: [0.4, 0.12],
    });
    m.prism(rect(55.4, 25.4, 0, -8), 17, 18.2, { color: 0xf6efdf, cap: null, shine: [0.5, 0.5] });
    m.prism(rect(54, 24, 0, -8), 18.2, 22.6, {
      to: rect(48, 18, 0, -8),
      color: 0x5a666c,
      style: "roof",
      bay: 3,
      floor: 3,
      cap: 0x747d80,
    });
    for (let x = -10.5; x <= 10.5; x += 4.2)
      m.prism(oval(1.7, 1.7, 8, x, 9), 1.2, 14.6, {
        color: 0xf8f2e4,
        cap: null,
        smooth: true,
        shine: [0.6, 0.2],
      });
    m.block(0, 0, 8, 26, 1.2, 7, 0xd6cdb8);
    m.block(0, 14.6, 7, 25.6, 1.8, 7, 0xf6efdf);
    m.gable(0, 16.4, 7, 26, 4.6, 7.4, 0x747d80, 0xf6efdf, false);
    m.face([-12.8, 16.4, 10.75], [12.8, 16.4, 10.75], [0, 21, 10.75], [0, 21, 10.75], 0xf6efdf, {
      shine: [0.4, 0.4],
    });
    m.prism(oval(13, 13, 12, 0, -8), 20, 29, {
      style: "shutters",
      color: stone,
      bay: 3.4,
      floor: 9,
      smooth: true,
      cap: null,
      shine: [0.4, 0.4],
    });
    m.dome(0, 29, -8, 13.6, 8, 0x5f9d92, { shine: [0.25, 0.1] });
    m.prism(oval(3, 3, 8, 0, -8), 36.4, 40, { color: 0xf6efdf, smooth: true, shine: [1, 1] });
    m.prism(oval(3.6, 3.6, 8, 0, -8), 40, 43.5, {
      to: oval(0.1, 0.1, 8, 0, -8),
      color: 0x5f9d92,
      cap: null,
      smooth: true,
    });
    for (const x of [-26, -20, 20, 26]) plant("palm", x, 14, 10);
  },
  // Theatre with a fly tower and a glass foyer
  theatre({ m, plant }) {
    terrace(m, 0xc7c2b6);
    m.prism(rect(44, 30, 0, -6, 5), 0, 15, {
      color: 0xb5583f,
      style: "concrete",
      bay: 6,
      floor: 5,
      cap: 0x9a9a94,
      rim: 1,
      shine: [0.25, 0.05],
    });
    m.prism(rect(22, 16, 0, -10), 14, 29, {
      color: 0xe6e1d5,
      style: "piers",
      bay: 3,
      cap: 0xb9b6ac,
      rim: 1,
      shine: [0.25, 0.4],
    });
    m.prism(oval(40, 14, 18, 0, 9), 0, 11, {
      style: "curtain",
      smooth: true,
      bay: 3,
      floor: 5.5,
      share: 1,
      cap: null,
    });
    m.prism(oval(46, 20, 18, 0, 9), 11, 12.2, {
      color: pale,
      smooth: true,
      cap: 0xd5d6d1,
      shine: [0.7, 0.7],
    });
    for (let k = 0; k < 6; k++) plant("round", k * 10 - 25, 22, 7);
  },
  // University library: concrete trays with a lantern
  library({ m, plant }) {
    m.face([-31, 0.19, 25], [31, 0.19, 25], [31, 0.19, -25], [-31, 0.19, -25], lawn);
    for (const [i, k] of [1, 0.86, 1.02, 0.78].entries()) {
      m.prism(rect(40 * k, 32 * k, 0, -4), i * 5.4, i * 5.4 + 1.8, {
        color: 0xe4ded0,
        cap: 0xc9c4b6,
      });
      m.prism(rect(36 * k, 28 * k, 0, -4), i * 5.4 + 1.8, i * 5.4 + 5.4, {
        style: "curtain",
        bay: 3,
        floor: 3.6,
        share: 0.8,
        cap: null,
      });
    }
    m.prism(rect(32, 26, 0, -4), 21.6, 22.8, { color: 0xe4ded0, cap: 0xc9c4b6 });
    m.prism(rect(12, 9, 0, -4), 22.8, 27, { to: rect(7, 5, 0, -4), style: "curtain", share: 1 });
    m.face([-3, 0.24, 25], [3, 0.24, 25], [3, 0.24, 11], [-3, 0.24, 11], paving);
    for (const x of [-27, -20, -11, 11, 20, 27]) plant("round", x, 18, 8);
  },
  // Hospital with its helipad
  hospital({ m, plant, park, sign }) {
    const clean = 0xf4f6f5;
    terrace(m, 0xb9bfbd);
    m.prism(rect(54, 14, 0, -13), 0, 34, { style: "ribbon", color: clean, share: 0.62, rim: 1 });
    m.prism(rect(14, 32, -17, 2), 0, 27, { style: "flats", color: clean, share: 0.62, rim: 1 });
    m.prism(rect(26, 16, 12, 1), 0, 11, { style: "curtain", color: clean, share: 0.9 });
    m.prism(oval(13.4, 13.4, 14, 14, -13), 33, 35.8, {
      to: oval(16, 16, 14, 14, -13),
      color: 0x5b6b73,
      smooth: true,
    });
    for (const [x, w, l] of [
      [-2, 0.9, 7],
      [2, 0.9, 7],
      [0, 4, 0.9],
    ])
      m.block(14 + x, 35.8, -13, w, 0.06, l, 0xffffff);
    m.block(12, 4, 12.5, 13, 0.5, 7, 0x1767a8);
    for (const e of [-1, 1]) m.block(12 + e * 5.6, 0, 15.4, 0.4, 4, 0.4, 0x697882);
    sign("HOSPITAL", 12, 12.6, 9.1, 17, 2.6, 0x1767a8);
    sign("H", -17, 23, 18.1, 6, 6, 0x1767a8);
    for (const e of [-1, 1]) {
      m.block(12 + e * 3, 0.5, 13, 2.1, 2, 5.4, 0xffffff);
      m.block(12 + e * 3, 1.1, 13, 2.16, 0.5, 5.44, 0xf0a020);
      m.block(12 + e * 3, 2.5, 14.6, 1.6, 0.3, 0.4, 0x2a6df0, { shine: [1, 1] });
    }
    for (let k = 0; k < 6; k++) {
      plant("round", -28 + k * 5, 21.5, 6);
      if (k % 3) park(26, -4 + k * 3.2, Math.PI / 2);
    }
  },
  // Two wings at a right angle and a playing court between them
  school({ m, plant }) {
    terrace(m, 0xc4b9a5);
    m.prism(rect(14, 42, -20, 0), 0, 11, { style: "flats", color: 0xe0b878, bay: 3.6, cap: null });
    m.prism(rect(34, 12, 4, -15), 0, 11, { style: "flats", color: 0xe0b878, bay: 3.6, cap: null });
    m.gable(-20, 11, 0, 15, 4, 43, 0x9d5b45, 0xe0b878, true);
    m.prism(rect(35.5, 13.4, 4, -15), 11, 14.6, {
      to: rect(29, 1, 4, -15),
      color: 0x9d5b45,
      style: "roof",
      bay: 3,
      floor: 3,
    });
    m.block(9, 0.12, 8, 30, 0.12, 17, 0x3f7f9c);
    for (const [u, v, w, d] of [
      [0, 8, 28, 0.25],
      [0, -8, 28, 0.25],
      [-14, 0, 0.25, 16],
      [14, 0, 0.25, 16],
      [0, 0, 0.25, 16],
    ])
      m.block(9 + u, 0.24, 8 + v, w, 0.05, d, 0xffffff);
    for (let k = 0; k < 6; k++) plant("round", -6 + k * 6, 21, 6);
  },
  // Nave along X, a dome over the crossing and both towers at the +X end
  church({ m, plant }) {
    const stone = 0xe0cba2,
      roof = 0xb4603f,
      lit = [0.4, 0.15];
    terrace(m);
    m.prism(rect(34, 15), 0, 16, {
      style: "shutters",
      color: stone,
      bay: 5,
      floor: 16,
      cap: null,
      shine: lit,
    });
    m.gable(0, 16, 0, 35, 5.4, 16, roof, stone);
    for (const v of [-1, 1])
      m.prism(rect(34, 5, 0, v * 9.9), 0, 8, {
        color: stone,
        cap: roof,
        top: (_, z) => (Math.abs(z) > 9 ? 0 : 2),
        shine: lit,
      });
    m.prism(rect(11, 27, -6), 0, 14, { color: stone, cap: null, shine: lit });
    m.gable(-6, 14, 0, 12, 4.4, 28, roof, stone, true);
    m.prism(oval(12, 12, 12, -6), 14, 24.4, {
      color: stone,
      style: "shutters",
      bay: 3,
      floor: 10,
      cap: null,
      smooth: true,
      shine: [0.5, 0.5],
    });
    m.dome(-6, 24.4, 0, 12.8, 6.6, 0x4c8c86, { shine: [0.3, 0.1] });
    m.prism(oval(2, 2, 8, -6), 30.8, 34, { color: stone, smooth: true, shine: [1, 1] });
    for (const e of [-1, 1]) {
      m.prism(rect(6.5, 6.5, 19, e * 6), 0, 30, { color: stone, cap: null, shine: [0.5, 0.35] });
      m.prism(rect(7, 7, 19, e * 6), 22, 28, { color: 0x3a444a, cap: null });
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        m.block(19 + u * 2.9, 21.8, e * 6 + v * 2.9, 1.5, 6.4, 1.5, stone, { shine: [0.6, 0.6] });
      m.prism(rect(7.4, 7.4, 19, e * 6), 28, 37, {
        to: rect(0.2, 0.2, 19, e * 6),
        color: roof,
        cap: null,
      });
    }
    for (let k = 0; k < 5; k++) for (const e of [-1, 1]) plant("cypress", -24 + k * 12, e * 21, 9);
  },
  // Seafront hotel shaped like a sail, or another tower of its own
  hotel(c) {
    const { m, plant, tower } = c;
    terrace(m, 0xd6cfbf);
    m.prism(oval(54, 32, 20, 0, -4, 3), 0, 8.6, {
      style: "ribbon",
      color: pale,
      smooth: true,
      bay: 3.8,
      floor: 4.3,
      share: 0.9,
      cap: 0xc9c3b4,
    });
    m.at(0, -8, 0, () => tower("sail", 8, 92, 0xd6e2e6));
    m.prism(oval(20, 9, 14, 10, 18.4), 0.1, 0.6, {
      color: pale,
      cap: 0x49b4cc,
      smooth: true,
      shine: [0.3, 0.3],
    });
    for (const x of [-27, -21, -15, -9, 26]) plant("palm", x, 19, 9);
  },
};

// The ones that take two by two blocks, around the crossing in their middle

export const vast = {
  // The trees leave the paths, the pond and the bandstand clear.
  park({ m, plant, pick, rand }, w, d) {
    m.block(0, 0, 0, w, 0.24, d, lawn);
    for (const e of [-1, 1]) {
      m.block(0, 0.2, e * (d / 2 - 5), w - 8, 0.1, 3.4, paving);
      m.block(e * (w / 2 - 5), 0.2, 0, 3.4, 0.1, d - 8, paving);
    }
    for (const a of [0.7, -0.7]) m.block(0, 0.2, 0, w * 1.02, 0.12, 3, paving, { angle: a });
    m.prism(oval(50, 34, 28), 0.2, 0.36, { color: paving, cap: paving });
    m.prism(oval(45, 29, 28), 0.3, 0.42, { color: 0x3f8ea6, cap: 0x3f8ea6 });
    m.rod([0, 0.4, 0], [0, 5, 0], 0.25, 0xe8f4f7, { shine: [0.4, 0.7] });
    m.prism(oval(9, 9, 10, w * 0.33), 0.2, 1.2, { color: pale, smooth: true });
    m.prism(oval(11, 11, 10, w * 0.33), 4.6, 7.6, {
      to: oval(0.3, 0.3, 10, w * 0.33),
      color: 0x3f7d78,
      cap: null,
    });
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      m.block(w * 0.33 + 3.8 * Math.cos(a), 1.1, 3.8 * Math.sin(a), 0.25, 3.6, 0.25, pale);
    }
    for (let k = 0; k < 170; k++) {
      const u = (rand() - 0.5) * (w - 6),
        v = (rand() - 0.5) * (d - 6),
        path = Math.abs(Math.abs(v) - Math.abs(u) * Math.tan(0.7)) < 5;
      if (path || (u / 28) ** 2 + (v / 20) ** 2 < 1 || Math.hypot(u - w * 0.33, v) < 9) continue;
      if (Math.abs(Math.abs(v) - d / 2 + 5) < 3 || Math.abs(Math.abs(u) - w / 2 + 5) < 3) continue;
      plant(pick(leaf), u, v, 7 + rand() * 7);
    }
  },
  // Bowl with two rings of stands under a white roof held by masts
  stadium({ m, park }) {
    m.block(0, 0, 0, 2 * W + 14, 0.24, 114, paving);
    const ring = (k, n = 28) => oval(94 * k, 70 * k, n, 0, 0, 2.6),
      // Slope of seats, or of roof, between two rings
      bowl = (a, y, b, h, color, shine) => {
        const [p, q] = [ring(a), ring(b)];
        for (let i = 0; i < p.length; i++) {
          const j = (i + 1) % p.length;
          m.face(
            [p[j][0], y, p[j][1]],
            [p[i][0], y, p[i][1]],
            [q[i][0], h, q[i][1]],
            [q[j][0], h, q[j][1]],
            color,
            { shine },
          );
        }
      };
    bowl(0.86, 0.5, 1.04, 7, 0x2f6fb0);
    bowl(1.04, 8.6, 1.24, 18, 0x3f86c6);
    m.prism(ring(1.26), 0, 19, {
      style: "piers",
      color: pale,
      bay: 4,
      floor: 6,
      share: 0.8,
      cap: null,
      smooth: true,
    });
    bowl(0.98, 23.5, 1.34, 20.5, 0xf6f7f5, [0.5, 0.1]);
    const [p, q] = [ring(1.34), ring(0.98)];
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      m.face(
        [p[i][0], 20.2, p[i][1]],
        [p[j][0], 20.2, p[j][1]],
        [q[j][0], 23.2, q[j][1]],
        [q[i][0], 23.2, q[i][1]],
        0xffffff,
      );
      if (i % 4 === 0) {
        const [x, z] = p[i];
        m.rod([x, 0, z], [x * 1.03, 33, z * 1.03], 0.5, pale, { thin: 0.25, shine: [0.2, 0.5] });
        m.rod([x * 1.03, 33, z * 1.03], [q[i][0], 23.4, q[i][1]], 0.12, pale, { n: 3 });
      }
    }
    for (let i = 0; i < 10; i++)
      m.block(-31.5 + i * 7, 0.24, 0, 7, 0.1, 44, i % 2 ? 0x4f9a4a : 0x5cab55);
    for (const [u, v, w, d] of [
      [0, 21, 66, 0.4],
      [0, -21, 66, 0.4],
      [-33, 0, 0.4, 42],
      [33, 0, 0.4, 42],
      [0, 0, 0.4, 42],
      [-26, 0, 0.4, 22],
      [26, 0, 0.4, 22],
    ])
      m.block(u, 0.34, v, w, 0.05, d, 0xffffff);
    for (let k = 0; k < 14; k++) if (k % 5) for (const v of [-1, 1]) park(k * 3.2 - 21, v * 52, 0);
  },
};
