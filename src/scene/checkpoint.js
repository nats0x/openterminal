import { t } from "../i18n/index.js";
import { person } from "./gates/parts.js";
import { box } from "./kit.js";
import { addLight } from "./light.js";
import { oval, rect } from "./mason.js";
import { green, works as m } from "./plots.js";
import { label } from "./signage.js";
import { lamps } from "./stage.js";

// Control of the port police across a road by which the city gets to the port: a roof over all its lanes,
// a booth with its barrier for each way and, beside it, the station with its patrol cars. The barriers are
// up, as nobody stops there.
const pale = 0xf1f3f2,
  slabs = 0xb4bab8,
  navy = 0x17355c,
  blue = 0x1f5fae,
  glass = 0x2b4a5e,
  steel = 0x66747e,
  yellow = 0xf2b632,
  white = 0xe7eeed,
  red = 0xc8372d,
  vest = 0xd9e021;

// `half` is half the width of the road, which goes along Z in its own frame, turned by `angle`. Who gets
// to the port goes towards +Z there, on the side of -X. The station stands on the `side` of X, 1 or -1.
export function checkpoint({ x, z, half, angle = 0, side = 1 }) {
  m.at(x, z, angle, () => {
    // Something of kit.js at a place of this frame
    const at = (u, w, draw) => draw(...m.spot(u, w)),
      edge = half + 0.6,
      roof = half + 6.4;
    for (const d of [-1, 1]) {
      const from = d === side ? 13 : 8.5;
      m.block(d * (edge + from), 0, 0, 2 * from, 0.13, d === side ? 30 : 24, slabs);
      booth(d * (half + 2.7), d);
      // Blocks that lead to the lanes on both sides of the roof
      for (const e of [-1, 1])
        for (let k = 0; k < 3; k++)
          m.prism(rect(0.6, 2.7, d * edge, e * (9 + 2.9 * k)), 0, 0.85, {
            to: rect(0.26, 2.7, d * edge, e * (9 + 2.9 * k)),
            color: k % 2 ? white : red,
            cap: k % 2 ? white : red,
          });
      for (const e of [-1, 1])
        m.rod([d * (half + 5), 0, e * 4.4], [d * (half + 3.6), 6.3, e * 4.4], 0.32, pale, {
          n: 8,
          thin: 0.24,
          shine: [0.35, 0.5],
        });
    }
    // The roof, with rounded ends, its band of colour and its lights
    const plan = (more) => oval(2 * (roof + more), 14 + 2 * more, 28, 0, 0, 5);
    m.prism(plan(-0.7), 6.3, 6.7, { color: 0xdfe5e6, smooth: true, cap: null });
    m.prism(plan(0), 6.7, 7.5, { color: navy, smooth: true, cap: 0xd3d9da });
    m.lid(plan(-0.7).toReversed(), () => 6.31, 0xe9eeee);
    for (const u of [-0.75, -0.25, 0.25, 0.75])
      at(u * half, 0, (a, b) => {
        box(a, 6.24, b, 0.5, 0.08, 9, lamps).rotation.y = angle;
        addLight(a, b, 20, false, 0.9, [a, 6.2, b]);
      });
    for (const e of [-1, 1])
      at(0, e * 7.1, (a, b) =>
        label(t("POLICÍA PORTUARIA"), "shield", a, 8.7, b, 15, 1.9, {
          back: navy,
          accent: blue,
          turn: angle + (e < 0 ? Math.PI : 0),
        }),
      );
    station(side * (half + 17.6));
  });

  // Booth of the side d of the road at u, on its island, with its barrier up and somebody beside it
  function booth(u, d) {
    m.prism(oval(3.2, 11, 16, u, 0, 4), 0, 0.3, { color: yellow, cap: 0xc9cec8, smooth: true });
    m.block(u, 0.3, 0, 2, 1, 4, navy);
    m.block(u, 1.3, 0, 1.9, 1.3, 3.9, glass, { shine: [0.5, 0.5] });
    m.block(u, 2.6, 0, 2.5, 0.22, 4.6, pale);
    // Those who come have it before the booth, and those who leave too.
    const w = d * 3.6;
    m.block(u - d * 0.9, 0.3, w, 0.5, 1.1, 0.5, yellow);
    m.rod([u - d * 0.9, 1.2, w], [u - d * 1.15, 3.4, w], 0.1, white);
    m.rod([u - d * 1.15, 3.4, w], [u - d * 1.4, 5.6, w], 0.09, red);
    const [a, b] = m.spot(u - d * 0.6, -d * 3.4);
    person(a, 0.3, b, angle + (d < 0 ? Math.PI : 0), vest);
  }
  // The station, with its middle at u
  function station(u) {
    m.prism(rect(11, 17, u, -3.5, 1.2), 0, 7, {
      style: "ribbon",
      color: pale,
      bay: 2.8,
      floor: 3.5,
      share: 0.6,
      rim: 0.7,
      cap: 0xaeb6b6,
    });
    m.prism(rect(11.2, 17.2, u, -3.5, 1.25), 3.3, 3.75, { color: blue, cap: null });
    m.block(u, 2.9, 5.6, 5, 0.25, 2.2, navy);
    m.rod([u + 3, 7, -9], [u + 3, 14, -9], 0.12, steel, { thin: 0.05 });
    m.dome(u - 2.6, 6.4, -6, 1.8, 1.6, 0xf7f8f7, {}, 10, 3);
    const [a, b] = m.spot(u, 5.2);
    label(t("POLICÍA PORTUARIA"), "shield", a, 5.4, b, 9, 1.2, {
      back: navy,
      accent: blue,
      turn: angle,
    });
    for (const [k, w] of [-3.6, 0, 3.6].entries()) patrol(u + w, 10.6, k === 1);
    // Another car on the way that leaves the port, where some lorries are looked at
    patrol(-side * (half + 8), -6, true, 0.2);
    for (let k = 0; k < 5; k++)
      m.prism(oval(0.42, 0.42, 6, -side * (half + 4.8), 4.5 + 1.8 * k), 0.13, 0.85, {
        to: oval(0.1, 0.1, 6, -side * (half + 4.8), 4.5 + 1.8 * k),
        color: 0xf07a28,
        cap: null,
      });
    const [p, q] = m.spot(-side * (half + 6), 1);
    person(p, 0.13, q, angle + side * 1.2, vest);
  }
  // Patrol car at rest along Z, white with a blue band. Its lamps shine when it is on duty.
  function patrol(u, w, duty, turn = 0) {
    const [a, b] = m.spot(u, w);
    green.put("car", a, 0.13, b, 1, 0xf4f6f6, { turn: angle + turn });
    m.at(u, w, turn, () => {
      for (const d of [-1, 1]) m.block(d * 0.94, 0.62, 0, 0.05, 0.3, 3.4, blue);
      for (const d of [-1, 1])
        m.block(d * 0.36, 1.58, -0.1, 0.62, 0.17, 0.34, 0x2f6bff, {
          shine: duty ? [1.8, 1.8] : [0, 0],
        });
    });
  }
}
