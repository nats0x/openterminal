import { bake, box, cylinder } from "../kit.js";
import { black, hazard, iron, panel, prismY, prismZ, zinc } from "./parts.js";

// Driverless vehicles: a flat deck on four big wheels, the same at both ends, with the origin on the
// ground in the middle. They are drawn with the deck at 1.55 m, and raised() takes it to `deck`.
const deck = 1.9,
  drawn = 1.55,
  axle = 4.6;
// Closes a piece and raises it to the height of the deck, because it is drawn lower.
const raised = () => bake().scale(1, deck / drawn, 1);
// What holds the four wheels. There is room beside it for them to turn.
function axles() {
  for (const x of [-axle, axle]) {
    box(x, 0.86, 0, 0.8, 0.5, 1.2, iron);
    for (const s of [-1, 1]) box(x, 1.02, s * 0.62, 0.36, 0.8, 0.26, iron);
  }
}
// Plate that leans outwards to lead a container to its place: on a side, or on an end with `across`
function guide(x, z, c, high, long, across = false) {
  const y = drawn + high / 2 - 0.04;
  if (across) {
    const e = Math.sign(x);
    box(x + e * 0.1, y, z, 0.06, high, long, c).rotation.z = -e * 0.42;
  } else {
    const e = Math.sign(z);
    box(x, y, z + e * 0.1, long, high, 0.06, c).rotation.x = e * 0.42;
  }
}
// Outline of an end seen from above, with its corners cut: from x to its nose at `to`
const nose = (e, x, to, z, cut) => [
  [e * x, -z],
  [e * (to - cut), -z],
  [e * to, -z + cut],
  [e * to, z - cut],
  [e * (to - cut), z],
  [e * x, z],
];
// A box with louvres between the wheels, white frames at the ends and white wedges. 14.8 by 3 m.
function konecranes({ body }) {
  const pale = 0xf1f4f4;
  axles();
  box(0, 1.33, 0, 11.6, 0.3, 2.5, body);
  for (const s of [-1, 1]) {
    box(0, 0.88, s * 1.24, 6.7, 0.98, 0.42, body);
    box(-0.4, 0.88, s * 1.455, 2.9, 0.78, 0.02, 0xc2cacd);
    for (let k = 0; k < 7; k++) box(-0.4, 0.55 + k * 0.11, s * 1.475, 2.8, 0.035, 0.03, 0x8d989d);
    box(1.75, 0.9, s * 1.46, 1.1, 0.66, 0.02, panel);
    box(-2.6, 0.9, s * 1.46, 1.1, 0.66, 0.02, body);
    box(0, 1.44, s * 1.44, 13.2, 0.16, 0.14, body);
    for (const e of [-1, 1]) {
      // White frame that holds the bumper, behind the wheel
      box(e * 6.0, 1.0, s * 1.4, 0.3, 1.0, 0.18, pale);
      box(e * 6.7, 0.42, s * 1.36, 1.5, 0.16, 0.2, pale);
      box(e * 7.05, 1.34, s * 1.53, 0.16, 0.14, 0.05, 0xff9a2a);
      guide(e * 6.12, s * 1.3, pale, 0.46, 0.9);
      guide(e * 0.45, s * 1.3, pale, 0.46, 0.7);
      guide(e * 6.2, s * 0.8, pale, 0.46, 0.7, true);
    }
  }
  for (const e of [-1, 1]) {
    prismY(body, 0.86, 1.52, nose(e, 5.9, 7.36, 1.5, 0.34));
    prismY(pale, 0.78, 0.87, nose(e, 5.92, 7.3, 1.46, 0.34));
    box(e * 7.3, 0.62, 0, 0.2, 0.3, 2.5, 0xf2c21d);
    hazard(e * 7.41, 0.62, 0, 2.46, 0.3, (e * Math.PI) / 2, 0.03);
    box(e * 7.375, 1.24, 0, 0.02, 0.36, 1.1, 0xf4f6f6);
    for (const s of [-1, 1]) {
      box(e * 7.375, 1.36, s * 0.96, 0.03, 0.1, 0.2, 0xfff3c4);
      box(e * 7.375, 1.0, s * 0.96, 0.03, 0.07, 0.2, 0xd2232c);
      box(e * 7.2, 0.36, s * 1.34, 0.24, 0.26, 0.24, black, null, cylinder);
    }
  }
  return raised();
}
// A black frame with painted panels, straight ends and a row of grey plates along the deck
function kalmar({ body }) {
  const plate = 0xb9c3c7;
  axles();
  box(0, 1.34, 0, 14.6, 0.36, 2.86, black);
  for (const s of [-1, 1]) {
    prismZ(body, s * 1.4 - 0.08, s * 1.4 + 0.08, [
      [-3.3, 1.18],
      [3.3, 1.18],
      [3.0, 0.4],
      [-3.0, 0.4],
    ]);
    box(0, 0.8, s * 1.24, 6.3, 0.72, 0.2, black);
    for (const x of [-1.1, 1.1]) box(x, 0.8, s * 1.485, 0.03, 0.72, 0.01, black);
    for (const e of [-1, 1]) {
      box(e * 6.55, 0.98, s * 1.4, 1.5, 0.5, 0.2, black);
      box(e * 6.62, 1.01, s * 1.505, 1.0, 0.42, 0.02, body);
      box(e * 6.55, 0.5, s * 1.44, 1.5, 0.12, 0.16, 0xf4f6f6);
      for (let k = 0; k < 4; k++)
        box(e * (6.05 + k * 0.36), 0.5, s * 1.53, 0.17, 0.12, 0.01, 0xd2232c);
      for (const y of [0.62, 0.94]) box(e * 5.55, y, s * 1.4, 0.4, 0.06, 0.2, zinc);
      guide(e * 6.3, s * 0.8, plate, 0.42, 0.6, true);
    }
    for (const x of [-6.2, -4.1, -2.0, 0, 2.0, 4.1, 6.2]) guide(x, s * 1.32, plate, 0.42, 0.7);
  }
  for (const e of [-1, 1]) {
    box(e * 7.2, 0.98, 0, 0.5, 0.94, 2.9, black);
    box(e * 7.46, 1.02, 0, 0.03, 0.56, 2.3, body);
    box(e * 7.46, 0.5, 0, 0.06, 0.16, 2.92, 0xf4f6f6);
    for (let k = 0; k < 8; k++) box(e * 7.495, 0.5, -1.27 + k * 0.36, 0.01, 0.16, 0.18, 0xd2232c);
    for (const s of [-1, 1]) {
      box(e * 7.47, 1.38, s * 1.2, 0.03, 0.1, 0.3, 0xfff3c4);
      box(e * 7.3, 0.34, s * 1.3, 0.26, 0.24, 0.26, iron, null, cylinder);
    }
  }
  return raised();
}
// A thick nose with the lights in it, wheels in sight and tall orange horns at the corners
function zpmc({ body }) {
  const horn = 0xf0941f;
  axles();
  box(0, 1.3, 0, 11.4, 0.36, 2.3, body);
  for (const s of [-1, 1]) {
    box(0, 0.84, s * 1.2, 6.2, 0.96, 0.5, 0xb6c0c4);
    for (const x of [-2.3, -0.8, 0.7, 2.2]) {
      box(x, 0.86, s * 1.46, 1.3, 0.74, 0.02, 0xcbd3d6);
      box(x + 0.5, 0.86, s * 1.475, 0.05, 0.2, 0.02, iron);
    }
    box(0, 1.42, s * 1.4, 11.6, 0.18, 0.2, body);
    for (const e of [-1, 1]) {
      for (const [x, wide] of [
        [6.0, 0.5],
        [5.1, 0.4],
      ]) {
        box(e * x, 1.67, s * 1.39, wide, 0.4, 0.16, horn);
        guide(e * x, s * 1.42, horn, 0.72, wide);
      }
      guide(e * 0.5, s * 1.36, horn, 0.6, 0.4);
    }
  }
  for (const e of [-1, 1]) {
    prismY(body, 0.72, 1.62, nose(e, 6.1, 7.4, 1.5, 0.2));
    prismY(black, 0.36, 0.72, nose(e, 6.6, 7.46, 1.46, 0.3));
    hazard(e * 7.49, 0.54, 0, 2.3, 0.34, (e * Math.PI) / 2, 0.04);
    for (const s of [-1, 1]) {
      box(e * 7.415, 1.16, s * 1.0, 0.02, 0.2, 0.52, 0xf4f6f6);
      box(e * 7.43, 1.16, s * 1.12, 0.02, 0.16, 0.22, 0xd2232c);
      box(e * 7.43, 1.16, s * 0.88, 0.02, 0.16, 0.2, 0xffb43a);
      box(e * 7.0, 1.72, s * 0.9, 0.16, 0.2, 0.16, 0xf07a1c, null, cylinder);
    }
    box(e * 7.42, 1.4, 0, 0.02, 0.3, 0.8, 0xf4f6f6);
    box(e * 6.8, 1.72, 0, 0.3, 0.2, 0.3, black, null, cylinder);
  }
  return raised();
}
const four = { axles: [-axle, axle], track: 1.2, wheel: 0.81, tyre: 0.52 };
export const agv = {
  konecranes: { ...four, hub: 0xe6eaea, body: konecranes },
  kalmar: { ...four, hub: 0xdfe4e4, body: kalmar },
  zpmc: { ...four, track: 1.23, wheel: 0.84, hub: 0xe6eaea, body: zpmc },
};
