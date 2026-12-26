import * as T from "three";
import { yacht } from "./boats.js";
import { D, kinds, singular, vast, W } from "./cityblocks.js";
import { box, flush, sign } from "./kit.js";
import { addLight } from "./light.js";
import { mason, oval, rect } from "./mason.js";
import { greens, paints, scatter } from "./scatter.js";
import { lamps, scene } from "./stage.js";
import { skyline, towers } from "./towers.js";

// The city on the other side of the water: streets, blocks, seafront, marina and a cruise ship. It
// begins at Z = C, runs `wide` metres around X = cx and goes `deep` metres inland.

const street = 14,
  pitch = W + street,
  step = D + street,
  asphalt = 0x46545f,
  pave = 0xb3b4ae,
  sand = 0xd0c7b6,
  steel = 0x66757f,
  pale = 0xf1f2ef;
const glass = [0xa9c4cf, 0xc4d2d6, 0x8fb0b8, 0xb9c0c2, 0xd9d2c0, 0x9fb7a9, 0x7f98a8, 0xcdbfa6];

// `avenues` has the X of the one of each gate, with the first gate first. `cruise` and `marina` come
// from outskirts(), or are null when the water has to stay free.
export function city({ avenues, C, cx, wide, deep, cruise, marina }) {
  let seed = 4177;
  // As random() of kit.js, with its own seed
  const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    pick = (list) => list[Math.floor(rand() * list.length)],
    span = (a, b) => a + rand() * (b - a),
    town = new T.Group(),
    m = mason(town),
    life = scatter(town),
    // A tree of the city standing at x, z of the scene
    tree = (kind, x, z, h, y = 0) =>
      life.put(
        kind,
        x,
        y,
        z,
        h,
        kind === "cypress" ? 0x3c6647 : kind === "palm" ? 0x5f8a4a : pick(greens),
        {
          wide: kind === "cypress" ? 1 : span(0.9, 1.25),
        },
      ),
    // A flat piece of ground between two corners, at height y
    floor = (x0, z0, x1, z1, y, color) =>
      m.face([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color),
    // The streets follow the first avenue, and the others go through them.
    [gx, ...others] = avenues,
    // Whether x is less than so many metres from one of the others, or from any of them
    byOther = (x, by) => others.some((u) => Math.abs(x - u) < by),
    byAvenue = (x, by) => avenues.some((u) => Math.abs(x - u) < by);
  scene.add(town);
  const x0 = cx - wide / 2,
    cols = [];
  for (const d of [-1, 1])
    for (let k = 0; ; k++) {
      const x = gx + d * (12 + W / 2 + 2 + k * pitch);
      if (Math.abs(x - cx) > wide / 2 - W / 2 - 4) break;
      if (!byOther(x, W / 2 + 14)) cols.push({ x, d, k });
    }
  const rows = Array.from({ length: 6 }, (_, r) => C - 44 - r * step),
    outer = cols.map((c) => c.x),
    lo = Math.min(...outer) - W / 2 - street + 2,
    hi = Math.max(...outer) + W / 2 + street - 2,
    // The towers stand on the left and most of the landmarks on the right.
    centre = gx - 170,
    // Second centres of a long city, lower than the first
    seconds = [-1, 1].map((d) => centre + d * 1150),
    bell = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2)),
    core = (x, r) =>
      Math.max(bell(x, centre, 235), ...seconds.map((o) => 0.6 * bell(x, o, 170))) *
      [0.62, 0.92, 1, 0.9, 0.66, 0.34][r];

  // Ground, avenues and streets with their paint
  box(cx, -2.1, C - deep / 2, wide, 4.2, deep, 0x99a391);
  for (const x of avenues) {
    floor(x - 10, C - deep, x + 10, C, 0.07, asphalt);
    for (const d of [-0.35, 0.35]) floor(x + d - 0.09, C - deep, x + d + 0.09, C, 0.12, 0xf0c245);
    for (const d of [-1, 1]) {
      floor(
        x + Math.min(d * 10, d * 14),
        C - deep + 16,
        x + Math.max(d * 10, d * 14),
        C - 17,
        0.06,
        pave,
      );
      for (let z = C - 24; z > C - deep + 24; z -= 11)
        if (rows.some((v) => Math.abs(z - v) < D / 2 - 2)) {
          tree("round", x + d * 12, z, 7.5);
          if (rand() < 0.5 && z < C - 74) park(x + d * 8.7, z - 5, 0);
        }
    }
  }
  // What is left between the other avenues and the next street or block is planted.
  for (const u of others)
    for (const d of [-1, 1]) {
      const ends = cols.flatMap((c) => {
          const at = c.x + c.d * (pitch / 2);
          return [d * (c.x - u) - W / 2, byOther(at, 19) ? 0 : d * (at - u) - 7];
        }),
        end = Math.min(d > 0 ? hi - u : u - lo, ...ends.filter((v) => v > 0)),
        lines = Math.floor((end - 14) / 8);
      if (!lines) continue;
      for (const z of rows) {
        const [p, q] = [u + d * 14, u + d * end].sort((a, b) => a - b);
        floor(p, z - D / 2, q, z + D / 2, 0.14, 0x8ba05e);
        for (let v = z - D / 2 + 5; v < z + D / 2 - 3; v += 9)
          for (let i = 0; i < lines; i++)
            tree("round", u + d * (14 + ((i + 0.5) * (end - 14)) / lines), v, span(6, 9), 0.14);
      }
    }
  // A car at rest, with its way: 0 along Z
  function park(x, z, turn, y = 0) {
    life.put("car", x, y, z, 1, pick(paints), { turn: turn + (rand() < 0.5 ? Math.PI : 0) });
  }
  for (const { x, d } of cols) {
    const at = x + d * (pitch / 2);
    if (byOther(at, 19)) continue;
    floor(at - 5, C - 396, at + 5, C - 12, 0.05, asphalt);
    for (let z = C - 26; z > C - 392; z -= 9)
      if (rows.some((v) => Math.abs(z - v) < D / 2 - 3)) {
        floor(at - 0.1, z - 2, at + 0.1, z + 2, 0.11, 0xe2e6e4);
        if (rand() < 0.35) park(at + (rand() < 0.5 ? 3.9 : -3.9), z, 0);
      }
  }
  for (const z of [...rows, rows.at(-1) - step]) {
    const at = z + D / 2 + street / 2;
    floor(lo, at - 5, hi, at + 5, 0.04, asphalt);
    for (let x = lo + 5; x < hi - 4; x += 10) {
      const crossing =
        byAvenue(x, 16) ||
        cols.some((c) => Math.abs(x - c.x) > W / 2 - 4 && Math.abs(x - c.x) < pitch / 2 + 2);
      if (crossing) continue;
      floor(x - 2, at - 0.1, x + 2, at + 0.1, 0.11, 0xe2e6e4);
      if (rand() < 0.3) park(x, at + (rand() < 0.5 ? 3.9 : -3.9), Math.PI / 2);
    }
    for (let x = lo + 20; x < hi - 10; x += 44) {
      if (byAvenue(x, 12)) continue;
      box(x, 3.6, z + D / 2 + 1.6, 0.16, 7.2, 0.16, steel);
      box(x, 7.2, z + D / 2 + 2.4, 0.5, 0.22, 1.7, lamps);
      addLight(x, z + D / 2 + 7, 32, true, 0.8, [x, 7.2, z + D / 2 + 3]);
    }
  }

  // Seafront: a paved walk with palms, benches and a railing over a sea wall
  const sorted = avenues.toSorted((a, b) => a - b);
  for (const [p, q] of [...sorted, hi + 14].map((x, i) => [i ? sorted[i - 1] + 14 : lo, x - 14])) {
    floor(p, C - 6.9, q, C - 0.2, 0.09, sand);
    floor(p, C - 4.1, q, C - 3.7, 0.12, 0xa98f72);
    m.block((p + q) / 2, 0, C - 0.4, q - p, 0.5, 0.8, 0xd9d8d1);
    for (const y of [0.9, 1.25]) m.block((p + q) / 2, y, C - 0.4, q - p, 0.05, 0.07, 0xe9eceb);
    for (let x = p + 1; x < q; x += 4) m.block(x, 0.5, C - 0.4, 0.08, 0.78, 0.08, 0xe9eceb);
    for (let x = p + 7; x < q - 4; x += 14) {
      tree("palm", x, C - 5.4, span(8.5, 11));
      m.block(x + 6, 0.1, C - 2.4, 2.4, 0.45, 0.7, 0x8c6a4b);
    }
  }

  // What stands on each block of the grid. A landmark comes once, and the seafront has more of them.
  const taken = new Map(),
    set = (side, k, r, name) => {
      const c = cols.find((c) => c.d === side && c.k === k);
      if (c && !taken.has(`${c.x} ${r}`)) taken.set(`${c.x} ${r}`, name);
      return c;
    };
  for (const [side, k, r, name] of [
    [1, 0, 0, "congress"],
    [1, 1, 0, "hotel"],
    [1, 3, 0, "wheel"],
    [1, 4, 0, "aquarium"],
    [1, 6, 0, "market"],
    [1, 8, 0, "museum"],
    [-1, 0, 0, "customs"],
    [-1, 2, 0, "theatre"],
    [1, 0, 2, "church"],
    [1, 3, 1, "hospital"],
    [1, 3, 3, "school"],
    [-1, 1, 4, "library"],
    // A long city has more seafront on both sides.
    ...[-1, 1].flatMap((side) =>
      [
        [11, "aquarium"],
        [14, "market"],
        [17, "hotel"],
        [21, "museum"],
        [25, "wheel"],
      ].map(([k, name]) => [side, k + (side < 0 ? 1 : 0), 0, name]),
    ),
    ...[12, 20].flatMap((k) => [
      [-1, k, 2, "church"],
      [1, k, 3, "school"],
    ]),
  ])
    set(side, k, r, name);
  // Two by two blocks, over the streets between them
  const wideOnes = [
    ["park", 1, 1, 1],
    ["stadium", 1, 4, 2],
    ["park", -1, 10, 2],
    ["park", 1, 16, 1],
  ];
  const context = { m, rand, pick, span, sign: board };
  // sign() in the frame of the block that is being built
  let here = [0, 0];
  function board(text, x, y, z, ...rest) {
    sign(text, here[0] + x, y, here[1] + z, ...rest);
  }
  for (const [name, side, k, r] of wideOnes) {
    const spots = [0, 1].flatMap((i) =>
      [0, 1].map((j) => [set(side, k + i, r + j, "none"), r + j]),
    );
    if (spots.some(([c]) => !c)) {
      for (const [c, r] of spots) if (c) taken.delete(`${c.x} ${r}`);
      continue;
    }
    const x = (spots[0][0].x + spots[2][0].x) / 2,
      z = rows[r] - step / 2;
    m.at(x, z, 0, () =>
      vast[name]({ ...context, core: 0, ...frame(x, z, 0) }, 2 * W + street, 2 * D + street),
    );
  }
  // plant() and park() of a block around x, z that is turned by `angle`
  function frame(x, z, angle) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)],
      at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    return {
      plant: (kind, u, v, h) => tree(kind, ...at(u, v), h),
      park: (u, v, turn, y) => park(...at(u, v), turn + angle, y),
    };
  }
  let turn = 0;
  // The next tower of the list, over a podium with shops
  const high = (c, h) => {
    const name = skyline[(turn++ * 5) % skyline.length],
      base = pick([5, 9, 13]),
      cut = pick([0, 3, 7]);
    m.prism(rect(W - 6, D - 6, 0, 0, cut), 0, 4.6, {
      style: "shops",
      bay: 4.6,
      floor: 4.6,
      share: 1,
      cap: base === 5 ? 0xc9c6bb : null,
      color: pale,
    });
    if (base > 5)
      m.prism(rect(W - 6, D - 6, 0, 0, cut), 4.6, base, {
        style: pick(["ribbon", "grid", "piers"]),
        color: pick(glass),
        share: 0.5,
        rim: 1,
        cap: pick([0x6f9159, 0xc3beb1]),
      });
    m.at(span(-8, 8), span(-3, 3), pick([0, 0, Math.PI, Math.PI / 2]), () =>
      towers[name](m, base > 5 ? base - 1 : 4.6, h, pick(glass)),
    );
    for (const u of [-1, 1]) if (rand() < 0.6) c.plant("round", u * 27, 19, 6);
  };
  const before = new Map();
  for (const { x, k } of cols) {
    for (const [r, z] of rows.entries()) {
      const special = taken.get(`${x} ${r}`);
      if (special === "none") continue;
      const middle = core(x, r),
        c = { ...context, core: middle, tower: (name, ...rest) => towers[name](m, ...rest) };
      floor(x - W / 2, z - D / 2, x + W / 2, z + D / 2, 0.14, pave);
      here = [x, z];
      if (special) {
        m.at(x, z, 0, () => singular[special]({ ...c, ...frame(x, z, 0) }));
        continue;
      }
      // Towers in the centre, then blocks that get lower and greener towards the edges. The same kind
      // never comes twice in a row, along a street or across it.
      const edge = Math.min(1, (hi - x) / 260, (x - lo) / 260),
        chances =
          middle > 0.5
            ? { tower: 5, offices: 1.6, quarter: 1.2, square: 0.4, works: 0.5, carpark: 0.4 }
            : middle > 0.2
              ? {
                  tower: 1,
                  offices: 2.4,
                  quarter: 3,
                  slabs: 0.8,
                  square: 0.6,
                  carpark: 0.6,
                  works: 0.3,
                  green: 0.4,
                }
              : edge < 0.5 || r === 5
                ? { villas: 3, gables: 2, green: 0.9, slabs: 0.8, lofts: 0.4 }
                : {
                    quarter: 3,
                    gables: 1.6,
                    slabs: 1.6,
                    lofts: 1,
                    offices: 0.7,
                    villas: r > 2 ? 1.2 : 0,
                    green: 0.7,
                    square: 0.6,
                    carpark: 0.3,
                  };
      for (const near of [before.get(`${k - 1} ${r}`), before.get(`${k} ${r - 1}`)])
        if (near && near !== "tower")
          chances[near] = near === "quarter" ? chances.quarter * 0.35 : 0;
      let left = rand() * Object.values(chances).reduce((a, b) => a + b, 0);
      const name =
        Object.keys(chances).find((n) => {
          left -= chances[n];
          return left < 0;
        }) ?? "quarter";
      before.set(`${k} ${r}`, name);
      if (name === "tower") {
        const h = 48 + 120 * middle * span(0.72, 1.12) + (r > 1 ? 10 : 0);
        m.at(x, z, 0, () => high({ ...c, ...frame(x, z, 0) }, h));
        continue;
      }
      const angle = rand() < 0.5 ? Math.PI : 0;
      m.at(x, z, angle, () => kinds[name]({ ...c, ...frame(x, z, angle) }));
    }
  }
  // Beyond the outermost streets there is grass, and behind the last one the hills.
  for (const [a, b] of [
    [x0, lo],
    [hi, x0 + wide],
  ]) {
    floor(a, C - 416, b, C - 1, 0.05, 0x8ba05e);
    for (let z = C - 16; z > C - 400; z -= 7 + rand() * 7)
      tree(
        pick(["round", "pine", "round", "cypress"]),
        a + 4 + rand() * (b - a - 8),
        z,
        span(6, 11),
      );
  }
  floor(x0, C - deep, x0 + wide, C - 402, 0.05, 0x8ba05e);
  for (let x = x0 + 8; x < x0 + wide - 8; x += 5 + rand() * 7)
    if (!byAvenue(x, 14))
      tree(pick(["round", "pine", "round", "cypress"]), x, C - 406 - rand() * 20, span(6, 12));

  // The water in front
  if (cruise) liner(cruise.x, C + 24);
  if (marina) piers(marina.x);

  // Three floating piers with sailing boats and motor boats
  function piers(x) {
    for (const u of [-38, 0, 38]) {
      m.block(x + u, -2.35, C + 27, 2.4, 0.7, 54, 0xb9a68a);
      m.block(x + u, -2.4, C + 53, 13, 0.7, 2.2, 0xb9a68a);
      m.face(
        [x + u - 1, -1.65, C + 6],
        [x + u + 1, -1.65, C + 6],
        [x + u + 1, 0.1, C - 0.6],
        [x + u - 1, 0.1, C - 0.6],
        0x9aa3a5,
      );
      for (let k = 0; k < 9; k++)
        for (const d of [-1, 1]) {
          if (rand() < 0.16) continue;
          const l = span(8, 12.5),
            bx = x + u + d * (2 + l / 2),
            bz = C + 11 + k * 4.7;
          m.at(bx, bz, d > 0 ? 0 : Math.PI, () =>
            yacht(m, l, {
              sails: rand() < 0.62,
              color: pick([0xf6f7f5, 0xf6f7f5, 0x24425f, 0xe9e4d6]),
              cover: pick([0x2f5f8a, 0xf0efe8, 0x9c3b34]),
            }),
          );
        }
    }
    // Clubhouse and pier light
    m.rod([x + 44, -2.4, C + 52], [x + 44, 2.4, C + 52], 0.22, 0xc8503c, { n: 6 });
    m.block(x + 44, 2.4, C + 52, 0.7, 0.8, 0.7, 0xc8503c, { shine: [0.9, 0.9] });
  }
  // White ship of 224 m alongside the seafront, with its terminal. Its bow points to +X.
  function liner(x, z) {
    const at = (l, b, nose, tail = 0.94) => [
      [-l / 2, (b / 2) * tail],
      [l / 2 - nose, b / 2],
      [l / 2 - nose * 0.45, b * 0.36],
      [l / 2 - nose * 0.1, b * 0.12],
      [l / 2 - nose * 0.1, -b * 0.12],
      [l / 2 - nose * 0.45, -b * 0.36],
      [l / 2 - nose, -b / 2],
      [-l / 2, (-b / 2) * tail],
    ];
    const deck = 0xb99f78,
      white = 0xf8f9f8;
    m.at(x, z, 0, () => {
      m.prism(at(206, 27, 40), -3.2, 1.4, { to: at(212, 28, 42), color: 0x1f3f63, cap: null });
      m.prism(at(212, 28, 42), 1.4, 9, {
        to: at(224, 29, 46),
        color: white,
        style: "plain",
        cap: deck,
      });
      m.prism(at(212.6, 28.3, 42), 1.3, 2, { color: 0xc8a14a, cap: null });
      // Rows of portholes, then lifeboats and the decks of cabins, shorter each time
      m.prism(
        at(190, 28.4, 60).map(([u, v]) => [u - 6, v * 1.012]),
        4.4,
        7.2,
        { style: "flats", color: white, bay: 3, floor: 2.8, share: 0.6, cap: null },
      );
      m.prism(
        at(186, 25, 34).map(([u, v]) => [u - 8, v]),
        9,
        12.4,
        { style: "ribbon", color: white, bay: 4, share: 0.9, cap: white },
      );
      for (const d of [-1, 1])
        for (let k = 0; k < 9; k++) {
          m.block(k * 14 - 74, 9.7, d * 13.6, 9, 1.5, 2.6, 0xe8792b);
          m.block(k * 14 - 74, 11.2, d * 13.6, 7, 0.9, 2.1, 0xf4f4f0);
        }
      m.prism(
        at(180, 28.6, 30).map(([u, v]) => [u - 10, v]),
        12.4,
        26.6,
        { style: "terrace", color: white, bay: 3, floor: 2.85, share: 0.62, cap: deck },
      );
      m.prism(
        at(150, 24, 26).map(([u, v]) => [u - 14, v]),
        26.6,
        32,
        { style: "ribbon", color: white, bay: 3, floor: 2.7, share: 0.85, cap: deck, rim: 0.8 },
      );
      // Bridge with its wings
      m.block(71, 22.6, 0, 8, 3.2, 34, white, { style: "ribbon", bay: 2.4, share: 0.4 });
      m.prism(oval(30, 11, 14, 8, 0, 3), 31.2, 31.9, {
        color: 0xe9e4d6,
        cap: 0x43b2cc,
        smooth: true,
        shine: [0.4, 0.4],
      });
      m.block(-34, 31, 0, 34, 3.4, 15, white, { style: "curtain", share: 0.9 });
      m.prism(oval(20, 9, 12, -50, 0, 3), 31, 45, {
        to: oval(13, 7, 12, -56, 0, 3),
        color: 0x1f3f63,
        smooth: true,
        cap: 0x2b3338,
        shine: [0.35, 0.5],
      });
      m.prism(oval(17.4, 8.5, 12, -52.5, 0, 3), 37, 39.4, {
        to: oval(16, 8.2, 12, -53.6, 0, 3),
        color: 0xc8a14a,
        smooth: true,
        cap: null,
        shine: [0.4, 0.4],
      });
      m.rod([52, 32, 0], [50, 43, 0], 0.5, white, { thin: 0.2, shine: [0.4, 0.4] });
      m.block(51, 39, 0, 0.6, 0.6, 7, white);
      m.dome(44, 31, 0, 6, 5, white);
      // String of lights from the bow to the stern over the mast, clear of the decks
      for (const [a, b] of [
        [
          [104, 10, 0],
          [51, 43, 0],
        ],
        [
          [51, 43, 0],
          [-52, 45.4, 0],
        ],
        [
          [-52, 45.4, 0],
          [-88, 33, 0],
        ],
      ])
        m.rod(a, b, 0.07, 0xffe3b0, { n: 3, shine: [1.4, 1.4] });
    });
    // Quay on piles, with the terminal building on it and two gangways
    m.block(x, -5, C + 3.6, 226, 5, 8.6, 0xc9c8c0, { style: "concrete", bay: 6, floor: 5 });
    for (let u = -108; u <= 108; u += 18) m.block(x + u, 0, C + 6.8, 0.7, 0.7, 0.7, 0x2b3338);
    for (const u of [-46, 26]) {
      m.block(x + u, 0, C + 3.4, 3.4, 9.4, 3.4, 0x9fb2ba, { style: "curtain", share: 0.8 });
      m.block(x + u, 9.4, C + 6.4, 2.6, 2.6, 8.4, 0x9fb2ba, { style: "curtain", share: 0.9 });
    }
  }
  m.close();
  life.close();
  flush(town);
}
