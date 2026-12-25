import { noise } from "../model/noise.js";
import { box, sign } from "./kit.js";
import { addLight } from "./light.js";
import { oval } from "./mason.js";
import { green, works } from "./plots.js";
import { lamps } from "./stage.js";

// The mouths of the tunnels, in the hills of the model. Each one is drawn in the frame of its hill.
const m = works,
  wall = 0xc6cac5,
  pale = 0xdadcd5,
  joint = 0xa7ada9,
  steel = 0x526576;

// The portal of a hill, its vault with lights for `deep` metres, and its plants. `name` goes over the
// arch and `ground` is the colour of the way in.
export function portal(h, { deep, name, ground }) {
  const { half, spring, arch, high, flat, run, front, at } = h;
  m.at(h.x, h.z, h.angle, () => {
    const n = 14,
      // From one side to the other, `out` metres outside the opening
      curve = (out) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = Math.PI * (1 - i / n);
          return [(half + out) * Math.cos(a), spring + (arch + out) * Math.sin(a)];
        }),
      inner = curve(0),
      // Pairs of neighbours of a line
      each = (line, draw) => {
        for (let i = 1; i < line.length; i++) draw(line[i - 1], line[i], i);
      };
    each(inner, ([a, p], [b, q]) => {
      m.face([a, p, 0], [b, q, 0], [b, high, 0], [a, high, 0], wall);
    });
    for (const e of [-1, 1]) {
      const [a, b] = [e * half, e * flat].sort((p, q) => p - q);
      m.face([a, 0, 0], [b, 0, 0], [b, high, 0], [a, high, 0], wall);
    }
    // Ring of the arch, in blocks of two shades, down to the ground
    const [ring, rim] = [0, 0.85].map((out) => [[-half - out, 0], ...curve(out), [half + out, 0]]),
      out = 0.4;
    each(ring, ([a, p], [b, q], i) => {
      const [[c, r], [d, s]] = [rim[i - 1], rim[i]],
        color = i % 2 ? pale : 0xcdd0c9;
      m.face([c, r, out], [a, p, out], [b, q, out], [d, s, out], color);
      m.face([c, r, 0], [c, r, out], [d, s, out], [d, s, 0], color);
    });
    // Vault with a walkway on each side. It gets dark inwards, until nothing is seen.
    const step = half - 1.1,
      tube = [
        ...[
          [-step, 0],
          [-step, 0.5],
          [-half, 0.5],
        ],
        ...inner,
        ...[
          [half, 0.5],
          [step, 0.5],
          [step, 0],
        ],
      ],
      cuts = Array.from({ length: 9 }, (_, k) => out - (deep + out) * (k / 8) ** 1.3),
      shade = (color, v, k) => {
        const f = Math.max(0, 1 + (v - out) / deep) ** 1.7 * (k % 2 ? 0.9 : 1);
        return [16, 8, 0].reduce((c, b) => c | (Math.round(((color >> b) & 255) * f) << b), 0);
      };
    each(cuts, (from, to, k) => {
      const mid = (from + to) / 2;
      each(tube, ([a, p], [b, q]) => {
        m.face([a, p, from], [a, p, to], [b, q, to], [b, q, from], shade(0x929b9d, mid, k));
      });
      m.face(
        ...[
          [-step, 0.04, from],
          [step, 0.04, from],
          [step, 0.04, to],
          [-step, 0.04, to],
        ],
        shade(ground, mid, 0),
      );
    });
    m.face(
      ...[
        [-half, 0, -deep],
        [half, 0, -deep],
        [half, spring + arch, -deep],
        [-half, spring + arch, -deep],
      ],
      0x04070a,
    );
    for (const e of [-1, 1]) {
      m.rod([e * (step + 0.15), 1.5, out], [e * (step + 0.15), 1.5, -deep], 0.04, steel);
      for (let v = -2; v > -deep; v -= 5) {
        const [px, pz] = m.spot(e * (half - 0.15), v),
          y = Math.min(spring, 4) - 0.4;
        box(px, y, pz, 0.14, 0.2, 1.7, lamps).rotation.y = h.angle;
      }
    }
    // Coping, and wings that hold the slopes on both sides
    m.block(0, high, -0.15, 2 * flat + 0.5, 0.5, 1.5, pale);
    const parts = 9,
      crest = (u) => at(u, 0) + 0.45;
    for (const e of [-1, 1])
      for (let i = 0; i < parts; i++) {
        const [a, b] = [i, i + 1]
            .map((k) => e * (flat + (0.96 * run * k) / parts))
            .sort((p, q) => p - q),
          // Point of the wing, `up` metres over its crest and `fore` in front of its wall
          at = (u, up, fore) => [u, crest(u) + up, front(u) + fore],
          foot = (u) => [u, -0.2, front(u)];
        m.face(foot(a), foot(b), at(b, 0, 0), at(a, 0, 0), wall);
        // Its coping, seen from the front, from above and from the hill
        m.face(at(a, -0.35, 0.2), at(b, -0.35, 0.2), at(b, 0.06, 0.2), at(a, 0.06, 0.2), pale);
        m.face(at(a, 0.06, 0.2), at(b, 0.06, 0.2), at(b, 0.06, -0.9), at(a, 0.06, -0.9), pale);
        m.face(at(b, -0.8, -0.9), at(a, -0.8, -0.9), at(a, 0.06, -0.9), at(b, 0.06, -0.9), pale);
        // Joint between two stretches of the wall
        const u = e > 0 ? a : b;
        if (i) m.block(u, 0, front(u) + 0.01, 0.09, crest(u) - 0.35, 0.04, joint, { cap: null });
        else m.block(e * (flat + 0.97 * run), 0, front(flat + run) - 0.4, 1, 1.15, 1.4, pale);
      }
    // Railing along the whole of the top
    const path = Array.from({ length: 2 * parts + 1 }, (_, i) => {
      const k = Math.abs(i - parts) / parts,
        u = Math.sign(i - parts) * (flat + 0.9 * run * k);
      return i === parts ? null : [u, crest(u) + (k ? 0 : 0.05), front(u) - 0.4];
    }).filter(Boolean);
    each(path, (a, b) => {
      for (const y of [0.55, 1.1])
        m.rod([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], 0.04, steel);
      const posts = Math.ceil(Math.abs(b[0] - a[0]) / 2.4);
      for (let i = 0; i < posts; i++) {
        const p = a.map((v, k) => v + ((b[k] - v) * i) / posts);
        m.rod(p, [p[0], p[1] + 1.1, p[2]], 0.045, steel);
      }
    });
    // Cabinets of the tunnel
    for (const [k, w] of [1.5, 1].entries())
      m.block(half + 1.9 + 1.5 * k, 0, 0.75, w, 2 - 0.4 * k, 0.8, k ? 0x8d989f : 0xcdd3d0);
    const [sx, sz] = m.spot(0, 0.14);
    sign(name, sx, high - 0.72, sz, 7.6, 0.86, 0x17303f, 0xffffff, h.angle);
    const [lx, lz] = m.spot(0, 3);
    addLight(lx, lz, 17, true, 0.75, [lx, spring + arch, lz]);
    // Bushes on the slopes, away from the walls
    for (let k = 0; k < 60; k++) {
      const [a, b, c] = [0, 1, 2].map((i) => noise("loma", name, k, i)),
        u = (2 * a - 1) * (h.wide - 3),
        v = front(u) - 3 - b * (h.back - 8),
        y = at(u, v),
        [px, pz] = m.spot(u, v);
      if (y > 0.8) green.put("bush", px, y - 0.4, pz, 1.5 + 2.6 * c, [0x5d8148, 0x4c7a45][k % 2]);
    }
  });
}
// Two shafts that give air to the tunnel under the hill, v metres inwards
export function shafts(h, v) {
  m.at(h.x, h.z, h.angle, () => {
    for (const u of [-3.2, 3.2]) {
      const y = h.at(u, -v) - 0.4,
        ring = (d) => oval(d, d, 14, u, -v);
      m.prism(ring(3.4), y, y + 1.3, { color: pale, cap: pale, smooth: true });
      m.prism(ring(2.9), y + 1.3, y + 2.5, { color: 0x39464e, cap: null, smooth: true });
      m.prism(ring(3.6), y + 2.5, y + 2.8, { color: pale, cap: pale, smooth: true });
    }
  });
}
