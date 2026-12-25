import { oval, rect, warp } from "./mason.js";

// The tall buildings of the city. Each one is drawn around 0, 0 with its front to +Z, takes some
// 32 m of ground and starts at the height `y` of its podium.

const pale = 0xeef0ee,
  steel = 0x66747d;
// Red light of the highest point, which ships and planes see by night
const beacon = (m, x, y, z) => m.block(x, y, z, 0.9, 0.9, 0.9, 0xe0301e, { shine: [1.8, 1.8] });
const mast = (m, x, y, z, h, r = 0.35) => {
  m.rod([x, y, z], [x, y + h, z], r, steel, { thin: 0.08 });
  beacon(m, x, y + h, z);
};
// Machine rooms and cooling units on a flat roof of w by d
const plant = (m, y, w, d) => {
  m.block(w * 0.12, y, -d * 0.1, w * 0.42, 3.4, d * 0.42, 0xa3abad);
  m.block(-w * 0.27, y, d * 0.16, w * 0.16, 1.8, d * 0.26, 0xc0c6c6);
};

export const towers = {
  // Stepped, with stone piers and a spire
  stepped(m, y, h, color) {
    const steps = [
      [1, 0.5],
      [0.8, 0.74],
      [0.6, 0.9],
      [0.4, 1],
    ];
    let from = y;
    for (const [i, [k, part]] of steps.entries()) {
      const to = y + (h - y) * part;
      m.prism(rect(29 * k, 27 * k, 0, 0, 2.4 * k), from, to, {
        style: "piers",
        color,
        bay: 2.9,
        rim: 1.1,
        share: 0.3,
      });
      if (i)
        m.prism(rect(29 * k + 0.3, 27 * k + 0.3, 0, 0, 2.4 * k), from, from + 1.3, {
          color: pale,
          cap: null,
          shine: [0.8, 0.8],
        });
      from = to - 1.1;
    }
    m.prism(rect(7, 7, 0, 0, 1.4), h - 1, h + 14, {
      to: rect(0.8, 0.8, 0, 0, 0.16),
      color: steel,
      shine: [0.8, 0.2],
    });
    mast(m, 0, h + 13, 0, 13);
  },
  // Each storey turned a little over the one below
  twisted(m, y, h, color) {
    const n = 13,
      plan = oval(29, 29, 12, 0, 0, 3.2);
    for (let i = 0; i < n; i++)
      m.prism(
        warp(plan, i * 0.105, 1 - i * 0.012),
        y + ((h - y) * i) / n,
        y + ((h - y) * (i + 1)) / n,
        {
          to: warp(plan, (i + 1) * 0.105, 1 - (i + 1) * 0.012),
          style: "curtain",
          color,
          smooth: true,
          bay: 2.6,
          seed: 0.37,
          share: 0.4,
          cap: i === n - 1 ? 0x9aa6ab : null,
        },
      );
    mast(m, 0, h, 0, 9);
  },
  // Glass shaft under an open crown
  crowned(m, y, h, color) {
    const plan = rect(27, 27, 0, 0, 5);
    m.prism(plan, y, h, { style: "curtain", color, bay: 3, share: 0.42, cap: 0x8c979c });
    m.prism(warp(plan, 0, 1.012), h - 1, h + 11, {
      to: warp(plan, 0, 1.16),
      style: "piers",
      color: pale,
      bay: 2,
      rim: 9,
      cap: 0x8c979c,
      shine: [1, 0.35],
    });
    m.prism(warp(plan, 0, 0.5), h, h + 17, {
      to: warp(plan, 0, 0.34),
      color: steel,
      style: "curtain",
    });
    mast(m, 0, h + 17, 0, 12);
  },
  // Oval, with the top cut on a slant
  slanted(m, y, h, color) {
    m.prism(oval(33, 22, 18), y, h - 9, {
      style: "ribbon",
      color,
      smooth: true,
      bay: 3,
      share: 0.36,
      top: (x) => x * 0.95,
      cap: 0x7f98a5,
    });
    m.block(-15.4, y, 0, 1.4, h - 18 - y, 5, pale);
  },
  // Two blades joined by bridges
  twin(m, y, h, color) {
    for (const [x, k, z] of [
      [-10, 1, -2],
      [10, 0.86, 2],
    ]) {
      const top = y + (h - y) * k;
      m.prism(rect(12, 25, x, z, 1.6), y, top, {
        style: "curtain",
        color,
        bay: 2.6,
        share: 0.45,
        rim: 1.4,
      });
      m.block(x + Math.sign(x) * 6.1, y, z, 0.7, top - y + 5, 7, pale, { shine: [0.2, 0.5] });
      beacon(m, x + Math.sign(x) * 6.1, top + 5, z);
    }
    for (const k of [0.46, 0.68])
      m.block(0, y + (h - y) * k, 0, 9, 6.8, 9, color, { style: "ribbon", bay: 2.6, share: 0.9 });
  },
  // Needle that gets thinner up to its tip
  needle(m, y, h, color) {
    const plan = rect(28, 28, 0, 0, 6),
      at = (k) => warp(plan, 0, k);
    m.prism(at(1), y, y + (h - y) * 0.6, {
      to: at(0.76),
      style: "curtain",
      color,
      bay: 3,
      share: 0.4,
      cap: null,
      seed: 0.2,
    });
    m.prism(at(0.76), y + (h - y) * 0.6, h, {
      to: at(0.42),
      style: "curtain",
      color,
      bay: 3,
      share: 0.4,
      cap: null,
      seed: 0.2,
    });
    m.prism(at(0.42), h, h + 24, { to: at(0.02), color: 0xb9cad2, cap: null, shine: [1.1, 0.5] });
    beacon(m, 0, h + 23.4, 0);
  },
  // Boxes piled up out of line, with a dark gap between each two
  stacked(m, y, h, color) {
    const n = 5,
      each = (h - y) / n;
    for (let i = 0; i < n; i++) {
      const [x, z] = [
        [0, 0],
        [3.4, -2],
        [-3, 1.6],
        [2.4, 2.4],
        [-1.6, -1.6],
      ][i];
      m.prism(rect(25 - i * 0.7, 22 - i * 0.4, x, z), y + i * each + 1.6, y + (i + 1) * each, {
        style: i % 2 ? "grid" : "curtain",
        color: i % 2 ? pale : color,
        share: 0.36,
        cap: 0xa8b0af,
      });
      m.prism(rect(17, 15), y + i * each - 0.1, y + i * each + 1.7, { color: 0x2f3a41, cap: null });
    }
    plant(m, h, 20, 18);
  },
  // Slab of flats with its lift tower outside
  slab(m, y, h, color) {
    m.prism(rect(38, 12.5), y, h, {
      style: "terrace",
      color: pale,
      bay: 4.2,
      share: 0.4,
      rim: 1.2,
    });
    for (const x of [-19.4, 19.4]) m.block(x, y, 0, 0.9, h - y + 1.4, 13.4, color);
    m.prism(rect(8, 6, 5, -8.6), y, h + 6, { style: "concrete", color, cap: 0xa9b0ae });
    m.block(-9, h - 1.2, 0, 9, 4, 6, 0xb4bcbc);
  },
  // Three rounded sides
  rounded(m, y, h, color) {
    const plan = Array.from({ length: 21 }, (_, i) => {
      const a = (-i * 2 * Math.PI) / 21,
        r = 14.2 + 2.3 * Math.cos(3 * a);
      return [r * Math.cos(a), r * Math.sin(a)];
    });
    m.prism(plan, y, h, {
      style: "ribbon",
      color,
      smooth: true,
      bay: 2.8,
      share: 0.38,
      cap: 0xa9b2b2,
    });
    for (const [k, to] of [
      [1.05, 1.12],
      [0.7, 0.62],
    ])
      m.prism(warp(plan, 0, k), h + (k > 1 ? 1.5 : 2.6), h + (k > 1 ? 3.1 : 9), {
        to: warp(plan, 0, to),
        color: pale,
        smooth: true,
        shine: [0.9, 0.3],
      });
    m.prism(warp(plan, 0, 0.85), h, h + 1.6, { color: 0x3a474f, cap: null });
    mast(m, 0, h + 9, 0, 8);
  },
  // Cylinder of flats with a round belvedere
  drum(m, y, h, color) {
    m.prism(oval(24, 24, 16), y, h, {
      style: "terrace",
      color,
      smooth: true,
      bay: 3.8,
      share: 0.42,
      cap: 0xb5bbb8,
      rim: 1,
    });
    m.prism(oval(11, 11, 12), h - 1, h + 7, { style: "curtain", color, smooth: true, share: 1 });
    m.prism(oval(17, 17, 16), h + 7, h + 8.2, { color: pale, smooth: true, shine: [0.8, 0.8] });
    mast(m, 3, h + 8, 0, 9, 0.2);
  },
  // Blade whose back curves in towards the top, like a sail
  sail(m, y, h, color) {
    const n = 9,
      at = (t) =>
        rect(27 - 6 * t, 23 * (1 - 0.86 * t ** 1.9), 0, 10 - (23 * (1 - 0.86 * t ** 1.9)) / 2);
    for (let i = 0; i < n; i++)
      m.prism(at(i / n), y + ((h - y) * i) / n, y + ((h - y) * (i + 1)) / n, {
        to: at((i + 1) / n),
        style: "curtain",
        color,
        bay: 3,
        seed: 0.61,
        share: 0.42,
        cap: i === n - 1 ? pale : null,
      });
    for (const d of [-1, 1])
      m.rod([d * 13.8, y, 10.2], [d * 10.8, h + 9, 10.2], 0.75, pale, { shine: [0.25, 0.8] });
    beacon(m, 10.8, h + 9, 10.2);
  },
  // Core of glass held between tall fins that go on over the roof
  finned(m, y, h, color) {
    m.prism(rect(24, 20), y, h, { style: "curtain", color, bay: 3, share: 0.4, cap: 0x99a4a8 });
    for (const [i, x] of [-12, -4, 4, 12].entries())
      for (const d of [-1, 1])
        m.block(x, y, d * 10.6, 1.1, h - y + [3, 9, 14, 6][d > 0 ? i : 3 - i], 2.4, pale, {
          shine: [0.12, 0.5],
        });
    plant(m, h, 18, 14);
  },
  // Pair of slim blocks of flats, one higher
  pair(m, y, h, color) {
    for (const [x, z, k] of [
      [-9.5, -5, 1],
      [9.5, 5, 0.78],
    ]) {
      const top = y + (h - y) * k;
      m.prism(rect(15, 15, x, z), y, top, {
        style: "terrace",
        color,
        bay: 3.9,
        share: 0.44,
        rim: 1.2,
      });
      m.prism(rect(5, 16, x, z), y, top + 3.4, {
        style: "plain",
        color: x < 0 ? 0xa9583d : 0x4b6470,
        cap: 0x9aa3a3,
      });
      m.block(x, top - 1, z, 9, 5, 9, pale, { style: "ribbon", share: 0.8 });
    }
  },
};
// Their names, in the order in which the city takes them
export const skyline = Object.keys(towers);
export { beacon, mast, plant };
