import { strip } from "./kit.js";
import { mason, oval, rect } from "./mason.js";

// Cable-stayed bridge from the shore, at Z = S, to the city, at Z = C. The trucks of the street
// cross it on two lanes each way at the height of the quay, so the road stays as it is and
// everything else goes around it. Its two pylons are pointed arches that hold up a mast each, and
// people cross on a walkway on each side, outside the stays.
export function bridge({ gx, S, C, box, lamp, asphalt }) {
  const m = mason(),
    middle = (S + C) / 2,
    L = S - C + 8,
    half = L / 2,
    pale = 0xf4f3ee,
    concrete = 0xc3c6c2,
    steel = 0x5d6f7b,
    teal = 0x248285,
    wood = 0xa98a68,
    warm = 0xffe2b0,
    pylons = [67, -67],
    edge = 15.4; // from the middle of the road to the outer edge of the walkways
  box(gx, 0, middle, 20, 0.13, L, asphalt);
  for (const d of [-0.35, 0.35]) strip(gx + d, middle, 0.18, L, 0xf0c245);
  for (const d of [-1, 1]) strip(gx + d * 9.2, middle, 0.2, L);
  // Between the two lanes of each way
  for (let z = middle - half + 5; z < middle + half - 3; z += 9)
    for (const d of [-4.8, 4.8]) strip(gx + d, z, 0.16, 4);

  m.at(gx, middle, 0, () => {
    // Deck: a box girder shaped like a wing, thin at the edges
    const section = [
      [-edge, -0.5],
      [-9.5, -1.5],
      [-5, -2.5],
      [5, -2.5],
      [9.5, -1.5],
      [edge, -0.5],
    ];
    for (let i = 0; i < section.length - 1; i++) {
      const [[a, y], [b, w]] = [section[i], section[i + 1]];
      m.face([b, w, half], [a, y, half], [a, y, -half], [b, w, -half], 0x8b9799);
    }
    // Strip along the whole deck between two X on the side d, at height y
    const along = (d, a, b, y, color) => {
      const [p, q] = [d * a, d * b].sort((u, v) => u - v);
      m.face([p, y, half], [q, y, half], [q, y, -half], [p, y, -half], color);
    };
    for (const d of [-1, 1]) {
      // Nose of the wing, with a line of light under it
      const [near, far] = d > 0 ? [half, -half] : [-half, half];
      m.face(
        [d * edge, -0.5, near],
        [d * edge, -0.5, far],
        [d * edge, 0.2, far],
        [d * edge, 0.2, near],
        pale,
      );
      m.block(d * (edge + 0.03), -0.42, 0, 0.12, 0.14, L - 4, 0xffd9a0, { shine: [1.4, 1.4] });
      along(d, 10, 11.9, 0.12, concrete);
      along(d, 11.9, edge, 0.2, wood);
      // Low wall by the road, with a rail over it
      m.prism(rect(0.5, L, d * 10.35), 0.1, 0.8, {
        to: rect(0.26, L, d * 10.35),
        color: pale,
        cap: pale,
      });
      m.block(d * 10.35, 1.08, 0, 0.09, 0.08, L, steel);
      for (let z = 1.5 - half; z < half; z += 3.4)
        m.block(d * 10.35, 0.75, z, 0.09, 0.4, 0.12, steel);
      // Railing of the walkway
      for (const y of [0.55, 0.85, 1.25])
        m.block(d * (edge - 0.15), y, 0, 0.06, y > 1 ? 0.1 : 0.05, L, y > 1 ? teal : steel);
      for (let z = 1 - half; z < half; z += 2.4)
        m.block(d * (edge - 0.15), 0.2, z, 0.07, 1.1, 0.1, steel);
    }
    // Piers of the side spans
    for (const e of [-1, 1])
      m.prism(rect(15, 2.2, 0, e * 102, 0.7), -7, -2.4, {
        to: rect(19, 2.6, 0, e * 102, 0.7),
        color: pale,
        style: "concrete",
        cap: null,
      });
    // Abutments, with two blocks of light at each end
    for (const e of [-1, 1]) {
      m.block(0, -6, e * (half - 3.4), 31, 5.5, 6.6, concrete, { style: "concrete" });
      for (const d of [-1, 1]) {
        const at = (w, u = 0) => rect(w, w * 1.5, d * 17.2, e * (half - 5) - e * u);
        m.prism(at(3), -3, 7, { style: "concrete", color: pale, to: at(1.9, 0.5), cap: null });
        m.prism(at(2, 0.5), 7, 7.3, { color: teal, cap: teal });
        m.prism(at(1.4, 0.5), 7.3, 8.5, { color: warm, cap: warm, shine: [1.2, 1.2] });
      }
    }
    for (const z of pylons) pylon(z);
  });

  // Two legs that spring from the water outside the walkways, close over the road in a pointed arch
  // and go up as one mast, which holds the stays
  function pylon(z) {
    for (const [w, d, y0, y1, color] of [
      [50, 18, -7, -2.2, 0x3a454b],
      [47, 15.5, -2.2, -1.1, concrete],
    ])
      m.prism(oval(w, d, 24, 0, z, 3), y0, y1, {
        style: y1 > -2 ? "concrete" : "plain",
        color,
        cap: color,
        smooth: true,
      });
    const top = 66, // where the legs meet
      steps = 13,
      style = "concrete",
      level = (i) => {
        const u = i / steps,
          y = -1.1 + (top + 1.1) * u,
          bow = Math.max(0, (y - 5) / (top - 5));
        return {
          y,
          x: 1.5 + 16.6 * Math.cos((bow * Math.PI) / 2) ** 1.15 - 1.3 * (1 - Math.min(1, u * 9)),
          w: 3.1 - 0.7 * u,
          d: 5.6 - 1.9 * u,
        };
      };
    for (const d of [-1, 1])
      for (let i = 0; i < steps; i++) {
        const [a, b] = [level(i), level(i + 1)],
          lit = ({ y }) => Math.max(0.12, 0.5 - y / 150);
        m.prism(rect(a.w, a.d, d * a.x, z, 0.6), a.y, b.y, {
          to: rect(b.w, b.d, d * b.x, z, 0.6),
          color: pale,
          style,
          bay: 9,
          cap: null,
          shine: [lit(a), lit(b)],
        });
      }
    // Mast, which gets thinner, with the slot of the anchorages lit on both faces
    m.prism(rect(5.4, 3.7, 0, z, 0.6), top - 3.2, 106, {
      to: rect(2, 2.4, 0, z, 0.6),
      color: pale,
      style,
      bay: 9,
      cap: pale,
      shine: [0.24, 0.55],
    });
    for (const e of [-1, 1])
      m.prism(rect(1.1, 0.24, 0, z + e * 1.86), top, 103, {
        to: rect(0.7, 0.24, 0, z + e * 1.27),
        color: teal,
        cap: teal,
        shine: [0.8, 0.8],
      });
    m.rod([0, 106, z], [0, 112, z], 0.1, steel, { n: 3 });
    m.block(0, 106, z, 0.8, 0.8, 0.8, 0xe0301e, { shine: [1.6, 1.6] });
    // Beam that carries the deck, and the light over the road
    m.block(0, -4.2, z, 36, 1.8, 4.4, pale, { style });
    // Two fans of stays, from the mast to the low walls by the road
    const n = 11;
    for (const d of [-1, 1])
      for (const e of [-1, 1])
        for (let k = 1; k <= n; k++) {
          const foot = z + e * (4.6 + k * 5.35),
            high = 69 + (k * 33) / n;
          m.rod([d * 11.2, 0.1, foot], [d * 0.7, high, z + e * 1.1], 0.15, 0xffffff, {
            n: 3,
            shine: [0.5, 0.16],
          });
          m.block(d * 11.2, 0.1, foot, 0.5, 1, 0.9, teal);
        }
  }
  // Lamps at the same distance from each other that leave the legs of the pylons free
  for (const u of [-112, -84, -50, -17, 17, 50, 84, 112])
    for (const d of [-1, 1]) lamp(gx + d * 10.75, middle + u, d, 8.5);
  m.close();
}
