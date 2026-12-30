import * as T from "three";
import { region } from "./cabs.js";
import { bake, box, cylinder, paint } from "./kit.js";
import { black, iron, pipe, prismZ, zinc } from "./makers/parts.js";
import { fill, high, low, operators, shape } from "./operators.js";
import { axle, buffers } from "./railstock.js";

// Engines of the trains, with their middle at x = 0, the ground at y = 0 and both ends alike
const glass = "#1d3846",
  night = "#13191d",
  grey = 0x59666d,
  frame = 0x39434a;

// Shadows of the ribs of a side, x metres to each side of its middle
function ribs(g, x, y0, y1) {
  for (let y = y0; y < y1; y += 0.14) fill(g, "#0002", -x, y, x, y + 0.045);
}
// Grille w wide, centred at x
function grille(g, x, w, y0, y1) {
  fill(g, "#39434a", x - w / 2, y0, x + w / 2, y1);
  for (let y = y0 + 0.05; y < y1 - 0.05; y += 0.14)
    fill(g, "#171d21", x - w / 2 + 0.04, y, x + w / 2 - 0.04, y + 0.075);
}
// Window between two corners
function pane(g, x0, y0, x1, y1) {
  fill(g, night, x0, y0, x1, y1);
  fill(g, glass, x0 + 0.05, y0 + 0.05, x1 - 0.05, y1 - 0.05);
}
// Door of the cab, with its window
function door(g, x) {
  g.strokeStyle = "#0008";
  g.lineWidth = 0.035;
  g.strokeRect(x - 0.33, low + 0.25, 0.66, 2.2);
  pane(g, x - 0.23, 2.45, x + 0.23, 3.3);
}
// Lamp with its dark rim
function lamp(g, x, y, r, color = "#fff4cf") {
  for (const [size, c] of [
    [1.3 * r, night],
    [r, color],
  ]) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, size, 0, 2 * Math.PI);
    g.fill();
  }
}
// Windscreen with its wipers, from y0, `a` metres to each side, to y1, where it is `b`
function screen(g, y0, a, y1, b) {
  // What is between two shares of its width, 0 to 1 from left to right, inside its black edge
  const part = (color, from, to, edge) => {
    const at = (w, f) => (w - edge) * (2 * f - 1);
    shape(g, color, [
      [at(a, from), y0 + edge],
      [at(a, to), y0 + edge],
      [at(b, to), y1 - edge],
      [at(b, from), y1 - edge],
    ]);
  };
  part(night, 0, 1, 0);
  part(glass, 0, 1, 0.1);
  part("#ffffff1c", 0.12, 0.4, 0.1);
  for (const x of [-0.2, 0.5])
    shape(g, night, [
      [x, y0 + 0.1],
      [x + 0.04, y0 + 0.1],
      [x + 0.38, y1 - 0.35],
      [x + 0.34, y1 - 0.35],
    ]);
}
// Roof of a diesel at height y, with a fan at each x of the list and the exhaust
function vents(y, fans) {
  box(0, y + 0.03, 0, 15, 0.08, 1.5, grey);
  for (const x of fans) {
    box(x, y + 0.12, 0, 1.6, 0.14, 1.6, frame, null, cylinder);
    box(x, y + 0.2, 0, 1.3, 0.04, 1.3, black, null, cylinder);
  }
  box(0, y + 0.2, 0, 1.5, 0.3, 0.8, iron);
  for (const z of [-0.2, 0.2]) box(0, y + 0.42, z, 0.5, 0.2, 0.22, black);
}
// Roof of an electric at height y: resistors with their fans, and the high-voltage bar on its
// insulators from one pantograph to the other
function mains(y) {
  box(0, y + 0.03, 0, 13.4, 0.1, 1.7, grey);
  for (const x of [-2.6, 0, 2.6]) {
    box(x, y + 0.22, -0.1, 2.2, 0.3, 1.4, 0x76858d);
    for (const e of [-0.55, 0.55]) box(x + e, y + 0.39, -0.1, 0.8, 0.05, 0.8, iron, null, cylinder);
  }
  pipe(0xb5683c, [-4.6, y + 0.62, 0.8], [4.6, y + 0.62, 0.8], 0.035);
  for (const x of [-4.4, -1.5, 1.5, 4.4])
    box(x, y + 0.34, 0.8, 0.16, 0.5, 0.16, 0x7a3b2c, null, cylinder);
}

const six = { end: 10.52, pivot: 6, axles: [-1.85, 0, 1.85] };
// By their class. `end` is where the buffers start, `pivot` the middle of a bogie, `at` that of a
// door and `nose` the sections of the body from the front back: x, half of its width, height of its
// side and height of its roof. `side` and `front` go over the paint of the operator.
const kinds = {
  // Class 333.3, of Alstom and Vossloh
  333: {
    ...six,
    at: 8.75,
    nose: [
      [10.5, 1.16, 2.25, 2.4],
      [10.38, 1.38, 2.35, 2.55],
      [9.75, 1.45, 3.3, 3.62],
      [9.2, 1.45, 3.45, 4.12],
    ],
    side(g) {
      ribs(g, 6.8, 1.5, 3.4);
      for (const d of [-1, 1]) {
        door(g, d * 8.75);
        grille(g, d * 7.45, 0.6, 1.9, 3.3);
        for (const x of [4.3, 5.7]) fill(g, "#2a343a", d * x - 0.55, 3.56, d * x + 0.55, 3.9);
      }
    },
    front(g) {
      screen(g, 2.6, 1.24, 3.5, 1.12);
      fill(g, night, -0.27, 3.66, 0.27, 4);
      lamp(g, 0, 3.83, 0.1);
      for (const d of [-1, 1]) {
        lamp(g, d * 0.7, 3.8, 0.15, "#5b666d");
        lamp(g, d * 1.05, 1.52, 0.11);
        lamp(g, d * 0.76, 1.52, 0.08, "#d8362b");
      }
    },
    roof: () => vents(4.12, [-5.4, -3.6, 3.6, 5.4]),
  },
  // Euro 4000, of Vossloh
  335: {
    ...six,
    at: 8.35,
    nose: [
      [10.5, 1.12, 2.2, 2.32],
      [10.38, 1.38, 2.3, 2.5],
      [9.95, 1.46, 3.1, 3.5],
      [9.55, 1.47, 3.35, 3.98],
      [9, 1.47, 3.5, 4.24],
    ],
    side(g) {
      ribs(g, 5.9, 1.4, 3.45);
      for (const d of [-1, 1]) {
        door(g, d * 8.35);
        pane(g, d * 9.4 - 0.36, 2.45, d * 9.4 + 0.36, 3.2);
        grille(g, d * 6.45, 0.95, 1.4, 3.35);
        for (const x of [2.4, 3.7, 5]) fill(g, "#2a343a", d * x - 0.55, 3.6, d * x + 0.55, 3.95);
      }
    },
    front(g) {
      screen(g, 2.5, 1.26, 3.46, 1.1);
      fill(g, night, -0.34, 3.62, 0.34, 3.94);
      fill(g, "#0009", -1.45, 2.36, 1.45, 2.39);
      for (const d of [-1, 1]) {
        lamp(g, d * 0.16, 3.78, 0.1);
        for (const x of [0.6, 0.7, 0.8, 0.9])
          fill(g, night, d * x - 0.025, 3.66, d * x + 0.025, 3.9);
        lamp(g, d * 1.14, 1.45, 0.11);
        lamp(g, d * 0.86, 1.45, 0.11, "#b9c1c4");
        lamp(g, d * 0.55, 2.2, 0.05, "#d8362b");
      }
    },
    roof: () => vents(4.24, [-5.6, -3.8, 3.8, 5.6]),
  },
  // TRAXX, of Bombardier
  253: {
    end: 9.02,
    pivot: 5.2,
    axles: [-1.3, 1.3],
    at: 7.45,
    nose: [
      [9, 1.2, 2.3, 2.42],
      [8.9, 1.42, 2.36, 2.52],
      [8.3, 1.47, 3.3, 3.66],
      [7.85, 1.48, 3.45, 3.98],
    ],
    wire: true,
    side(g) {
      for (const d of [-1, 1]) door(g, d * 7.45);
      for (const x of [-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4]) grille(g, x, 1.5, 3.52, 3.86);
      fill(g, "#0003", -6.7, 1.3, 6.7, 1.34);
    },
    front(g) {
      screen(g, 2.56, 1.28, 3.5, 1.16);
      fill(g, night, -0.05, 2.56, 0.05, 3.5);
      for (const d of [-1, 1]) {
        lamp(g, d * 0.13, 3.72, 0.09);
        fill(g, "#8b959b", d * 1 - 0.34, 1.4, d * 1 + 0.34, 1.74);
        lamp(g, d * 1.14, 1.57, 0.1);
        lamp(g, d * 0.87, 1.57, 0.08, "#d8362b");
      }
    },
    roof: () => mains(3.98),
  },
  // Euro 6000, of Stadler
  256: {
    ...six,
    at: 8.05,
    nose: [
      [10.5, 1.1, 1.75, 1.86],
      [10.4, 1.36, 1.9, 2.04],
      [10.1, 1.46, 2.25, 2.42],
      [9.15, 1.48, 3.35, 3.7],
      [8.7, 1.48, 3.48, 3.98],
    ],
    wire: true,
    side(g) {
      for (const d of [-1, 1]) {
        door(g, d * 8.05);
        for (const [color, e] of [
          [night, 0],
          [glass, 0.06],
        ])
          shape(g, color, [
            [d * (8.68 + e), 2.45 + e],
            [d * (9.62 - 2 * e), 2.45 + e],
            [d * (9.05 - e / 2), 3.3 - e],
            [d * (8.68 + e), 3.3 - e],
          ]);
        fill(g, "#0002", d * 6.95 - 0.02, low + 0.2, d * 6.95 + 0.02, 3.5);
      }
      grille(g, 5.4, 0.8, 1.7, 3.1);
      fill(g, "#0003", -7, 3.44, 7, 3.48);
    },
    front(g) {
      screen(g, 2.36, 1.27, 3.72, 1);
      fill(g, "#fff4cf", -0.16, 3.78, 0.16, 3.87);
      fill(g, night, -0.62, 1.3, 0.62, 1.74);
      for (let y = 1.36; y < 1.7; y += 0.09) fill(g, "#46525a", -0.58, y, 0.58, y + 0.03);
      for (const d of [-1, 1]) {
        shape(g, night, [
          [d * 1.42, 1.42],
          [d * 0.74, 1.42],
          [d * 0.84, 1.78],
          [d * 1.42, 1.86],
        ]);
        for (const x of [0.98, 1.25]) fill(g, "#fff4cf", d * x - 0.09, 1.52, d * x + 0.09, 1.7);
      }
    },
    roof: () => mains(3.98),
  },
};
// Draws the side of an engine in a canvas, w pixels wide and with its left end on the rail at x, y. `name` is
// one of operators.js or only the company, and the ones that are not there go in grey.
export function portrait(g, name, x, y, w) {
  const company = (s) => s.split(" ")[0].toLowerCase(),
    { kind, side } = operators[name] ??
      Object.entries(operators).find(([own]) => company(own) === company(name))?.[1] ?? {
        kind: 253,
        side(c, details) {
          fill(c, "#8d989f", -11, low, 11, high);
          details();
        },
      },
    { nose, end, pivot, axles, side: details } = kinds[kind];
  region(g, [x, y - (high * w) / 22, w, (high * w) / 22], [-11, 0, 11, high], () => {
    fill(g, "#20282d", -end, 0.55, end, 1.1);
    for (const d of [-1, 1])
      for (const a of axles) {
        g.beginPath();
        g.arc(d * pivot + a, 0.52, 0.52, 0, 2 * Math.PI);
        g.fill();
      }
    g.beginPath();
    for (const d of [1, -1]) {
      const edge = [[nose[0][0], low], ...nose.map(([u, , , top]) => [u, top])];
      for (const [u, v] of d > 0 ? edge : edge.reverse()) g.lineTo(d * u, v);
    }
    g.clip();
    side(g, () => details(g));
  });
}
// Pixels of the picture: a row for each engine, with its side and then its front
const wide = 1704,
  row = 256;
// Faces of a body between its sections, from one end to the other, as two geometries: the roof and
// the ones that take row i of a picture of so many
function shell(nose, i, rows) {
  const rings = [...nose, ...nose.map(([x, ...s]) => [-x, ...s]).reverse()].map(
      ([x, w, h, top]) => {
        // Its lower edge is a bit over that of the picture, whose next row would show there.
        const half = [
          [w, low + 0.06],
          [w, h],
          [0.92 * w, (h + 2 * top) / 3],
          [0.62 * w, top],
        ];
        return [...half, ...half.map(([z, y]) => [-z, y]).reverse()].map(
          ([z, y]) => new T.Vector3(x, y, z),
        );
      },
    ),
    faces = [rings[0], rings.at(-1)],
    cover = { position: [], normal: [], uv: [] },
    painted = { position: [], normal: [], uv: [] },
    n = new T.Vector3(),
    across = new T.Vector3();
  for (let k = 1; k < rings.length; k++)
    for (let j = 1; j < 8; j++)
      faces.push([rings[k - 1][j - 1], rings[k - 1][j], rings[k][j], rings[k][j - 1]]);
  for (const face of faces) {
    const [a, b, c, d] = face;
    n.subVectors(c, a).cross(across.subVectors(d, b)).normalize();
    // The body has no hollows, so out is away from its middle.
    if (n.x * a.x + n.y * (a.y - 2.5) + n.z * a.z < 0) {
      face.reverse();
      n.negate();
    }
    // Each face takes the elevation that sees it best. Seen from outside, it reads left to right.
    const front = Math.abs(n.x) > 0.45,
      list = front || Math.abs(n.z) > 0.6 ? painted : cover;
    for (let k = 2; k < face.length; k++)
      for (const p of [face[0], face[k - 1], face[k]]) {
        const u = front
          ? wide + 8 + (0.5 - (Math.sign(n.x) * p.z) / 3.2) * 320
          : (0.5 + (Math.sign(n.z) * p.x) / 22) * wide;
        list.position.push(...p);
        list.normal.push(...n);
        list.uv.push(u / 2048, 1 - (i + (high - p.y) / (high - low)) / rows);
      }
  }
  return [cover, painted].map((lists) => {
    const g = new T.BufferGeometry();
    for (const [name, list] of Object.entries(lists))
      g.setAttribute(name, new T.Float32BufferAttribute(list, name === "uv" ? 2 : 3));
    return g.setIndex([...Array(lists.position.length / 3).keys()]);
  });
}
// What is under a body: frame, tank, bogies and buffers, with the steps and handrails of the doors
function gear({ end, pivot, axles, at }) {
  const arm = axles.at(-1) + 0.8;
  box(0, 0.98, 0, 2 * end - 1, 0.24, 2.7, black);
  box(0, 0.66, 0, 2 * (pivot - arm) - 0.7, 0.62, 2.5, 0x2a353b);
  for (const d of [-1, 1]) {
    for (const w of axles) axle(d * pivot + w, 1.06);
    for (const s of [-1, 1]) {
      prismZ(frame, s * 1.13 - 0.07, s * 1.13 + 0.07, [
        [d * pivot - arm, 0.84],
        [d * pivot - 0.9 * arm, 0.7],
        [d * pivot + 0.9 * arm, 0.7],
        [d * pivot + arm, 0.84],
        [d * pivot + arm, 1.02],
        [d * pivot - arm, 1.02],
      ]);
      for (const w of axles) {
        box(d * pivot + w, 0.92, s * 1.22, 0.36, 0.34, 0.1, iron);
        for (const e of [-0.36, 0.36])
          box(d * pivot + w + e, 0.96, s * 1.24, 0.2, 0.3, 0.2, grey, null, cylinder);
      }
      for (const e of [-0.44, 0.44])
        pipe(zinc, [d * at + e, 1.3, s * 1.55], [d * at + e, 3.2, s * 1.55], 0.022);
      box(d * at, 0.56, s * 1.42, 0.6, 0.05, 0.24, zinc);
      box(d * at, 0.86, s * 1.46, 0.6, 0.05, 0.2, zinc);
    }
    buffers(d * end, d);
    // Snow plough, that leans back as it goes up
    prismZ(iron, -1.2, 1.2, [
      [d * (end - 0.6), 0.86],
      [d * (end - 0.2), 0.86],
      [d * (end + 0.06), 0.34],
      [d * (end - 0.1), 0.34],
    ]);
  }
}
// The engines of a list of names of operators.js, or of others like those, each one as its `body`,
// whether it takes a `wire` and the colours of its `wagons`. They share `map`, a material with the
// picture of them all.
export function engines(list) {
  const known = list.map((name) => operators[name] ?? name),
    map = paint(2048, row * list.length, (g, w, h) => {
      for (const [i, { kind, side, front }] of known.entries()) {
        region(g, [0, row * i, wide, row], [-11, low, 11, high], () =>
          side(g, () => kinds[kind].side(g)),
        );
        region(g, [wide + 8, row * i, 320, row], [-1.6, low, 1.6, high], () =>
          front(g, () => kinds[kind].front(g)),
        );
      }
      fill(g, "#ffffff", w - 12, 0, w, h);
    });
  map.vertexColors = true;
  map.roughness = 0.5;
  return known.map(({ kind, roof, wagons }, i) => {
    const [cover, painted] = shell(kinds[kind].nose, i, list.length);
    gear(kinds[kind]);
    kinds[kind].roof();
    box(0, 0, 0, 1, 1, 1, roof, null, cover);
    box(0, 0, 0, 1, 1, 1, 0xffffff, null, painted);
    const body = bake(),
      { uv } = body.attributes;
    // What comes before the painted faces shows its own colour, on the white edge of the picture.
    for (let k = uv.count - painted.attributes.uv.count; k--; ) uv.setXY(k, 1 - 6 / 2048, 0.5);
    return { body, map, wire: kinds[kind].wire, wagons };
  });
}
