import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { wheelbase } from "../model/traffic.js";
import { bake, box, cylinder, dark, paint, steel } from "./kit.js";
import { axle } from "./trailers.js";

// Solid with a constant side profile, given as [x, y] corners and centred on Z. It gets an index,
// though it shares no corner, because bake() cannot merge it with the boxes without one.
export function prism(points, width) {
  const g = new T.ExtrudeGeometry(new T.Shape(points.map((p) => new T.Vector2(...p))), {
    depth: width,
    bevelEnabled: false,
  }).translate(0, 0, -width / 2);
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}
// Vertical strip that follows a profile, given from the bottom up, `off` metres out of it. With
// `facing` 1 it looks to +X and with -1 to -X. u runs along Z and v from bottom to top.
export function wrapFront(points, width, facing, off = 0.02) {
  const total = points.slice(1).reduce((a, p, i) => a + Math.hypot(...sub(p, points[i])), 0),
    position = [],
    normal = [],
    uv = [];
  let at = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]],
      [dx, dy] = sub(b, a),
      len = Math.hypot(dx, dy),
      n = [(facing * dy) / len, (-facing * dx) / len, 0];
    // Adds a vertex: the point p of the profile at the edge of side, 1 for +Z and -1 for -Z
    const corner = (p, side, v) => {
      position.push(p[0] + n[0] * off, p[1] + n[1] * off, (side * width) / 2);
      normal.push(...n);
      // Seen from outside, the text reads from left to right.
      uv.push(0.5 - (facing * side) / 2, v);
    };
    const v0 = at / total,
      v1 = (at + len) / total,
      l = facing;
    for (const [p, side, v] of [
      [a, l, v0],
      [a, -l, v0],
      [b, -l, v1],
      [a, l, v0],
      [b, -l, v1],
      [b, l, v1],
    ])
      corner(p, side, v);
    at += len;
  }
  return attributes(position, normal, uv);
}
// From b to a, both as [x, y]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
// Geometry from flat lists of numbers. It has no index, like the ones of sidePanels(), because
// atlas() only merges geometries of the same kind.
function attributes(position, normal, uv) {
  const g = new T.BufferGeometry();
  for (const [name, list, size] of [
    ["position", position, 3],
    ["normal", normal, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(list, size));
  return g;
}
// Both sides of a body, as flat panels.
export function sidePanels(x0, x1, y0, y1, z) {
  // One side: d is 1 for the one at +z and -1 for the other, which looks the opposite way
  const panel = (d) =>
    new T.PlaneGeometry(x1 - x0, y1 - y0)
      .rotateY(d < 0 ? Math.PI : 0)
      .translate((x0 + x1) / 2, (y0 + y1) / 2, d * z)
      .toNonIndexed();
  return [panel(1), panel(-1)];
}
// Merges geometries that share a texture, given as [geometry, u0, u1, v0, v1]: the rectangle of
// each one, with 0 at the left and at the bottom. A u0 over its u1 mirrors the picture. It changes
// the geometries that it is given.
export function atlas(parts) {
  return mergeGeometries(
    parts.map(([g, u0, u1, v0 = 0, v1 = 1]) => {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
      return g;
    }),
  );
}
// Material with a picture of w by h pixels that draw(context) paints. Where it leaves the canvas
// empty, or less than half opaque, nothing is drawn and what is below shows.
export function decal(w, h, draw) {
  const m = paint(w, h, draw);
  m.alphaTest = 0.5;
  m.roughness = 0.5;
  return m;
}

const black = "#141b21",
  glass = "#1b3340",
  chrome = "#c3ccd1",
  light = "#fff6d0";
// Six makes seen on Spanish roads and three plain cabs. front goes from the bumper to the
// roof, in metres from the kingpin. The body keeps the outline used by the traffic model.
const makes = [
  {
    name: "VOLVO",
    front: [
      [-4.52, 0.5],
      [-4.52, 2.15],
      [-4.2, 3.25],
      [-3.75, 3.62],
      [-2.1, 3.98],
    ],
    glass: [2.15, 3.2],
    // Picture of the front for badge(), in metres: x goes across from 0 to 2.46 and y is the height
    // over the road, but measured along the front, so where this slopes it comes out lower. The
    // windscreen goes on top of it, from the first number of `glass` up.
    face(g) {
      g.fillStyle = black;
      g.fillRect(0.32, 0.95, 1.82, 1.0);
      g.fillStyle = "#39454d";
      for (let y = 1.0; y < 1.9; y += 0.13) g.fillRect(0.38, y, 1.7, 0.05);
      line(g, 0.4, 1.0, 2.06, 1.9, 0.08, chrome);
      disc(g, 1.23, 1.45, 0.17, chrome);
      disc(g, 1.23, 1.45, 0.11, black);
      word(g, "VOLVO", 1.23, 2.06, 0.17, 0.8, black);
      for (const d of [-1, 1]) {
        poly(
          g,
          [
            [1.23 + d * 0.95, 0.95],
            [1.23 + d * 1.18, 0.95],
            [1.23 + d * 1.18, 1.5],
            [1.23 + d * 1.02, 1.25],
          ],
          light,
        );
        line(g, 1.23 + d * 1.0, 1.28, 1.23 + d * 1.18, 1.56, 0.05, "#ffffff");
      }
    },
  },
  {
    name: "SCANIA",
    front: [
      [-4.52, 0.5],
      [-4.52, 2.3],
      [-4.32, 3.3],
      [-4.18, 3.42],
      [-3.2, 3.92],
      [-2.1, 3.98],
    ],
    glass: [2.3, 3.25],
    visor: [-4.42, 3.42],
    // Grille that narrows downwards, with four bars, and the name in chrome above it
    face(g) {
      g.fillStyle = black;
      poly(
        g,
        [
          [0.42, 2.0],
          [2.04, 2.0],
          [1.9, 0.75],
          [0.56, 0.75],
        ],
        black,
      );
      g.fillStyle = "#4a575f";
      for (const y of [0.95, 1.2, 1.45, 1.7]) g.fillRect(0.5, y, 1.46, 0.07);
      word(g, "SCANIA", 1.23, 2.14, 0.2, 1.15, chrome);
      for (const d of [-1, 1])
        poly(
          g,
          [
            [1.23 + d * 0.78, 0.85],
            [1.23 + d * 1.17, 0.9],
            [1.23 + d * 1.17, 1.32],
            [1.23 + d * 0.86, 1.2],
          ],
          light,
        );
    },
  },
  {
    name: "Mercedes-Benz",
    front: [
      [-4.4, 0.5],
      [-4.53, 0.95],
      [-4.5, 2.1],
      [-4.1, 3.3],
      [-3.6, 3.72],
      [-2.1, 3.95],
    ],
    glass: [2.12, 3.25],
    // The star in a ring, in the middle of the grille. This make has no name in letters.
    face(g) {
      poly(
        g,
        [
          [0.3, 1.95],
          [2.16, 1.95],
          [1.95, 1.0],
          [0.51, 1.0],
        ],
        black,
      );
      g.fillStyle = chrome;
      for (const y of [1.12, 1.34, 1.56, 1.78]) g.fillRect(0.5, y, 1.46, 0.045);
      disc(g, 1.23, 1.5, 0.3, chrome);
      disc(g, 1.23, 1.5, 0.25, black);
      for (let k = 0; k < 3; k++) {
        const a = Math.PI / 2 + (k * 2 * Math.PI) / 3;
        line(g, 1.23, 1.5, 1.23 + 0.27 * Math.cos(a), 1.5 + 0.27 * Math.sin(a), 0.05, chrome);
      }
      for (const d of [-1, 1])
        poly(
          g,
          [
            [1.23 + d * 0.82, 0.62],
            [1.23 + d * 1.18, 0.7],
            [1.23 + d * 1.18, 1.12],
            [1.23 + d * 0.92, 0.95],
          ],
          light,
        );
    },
  },
  {
    name: "MAN",
    front: [
      [-4.52, 0.5],
      [-4.52, 2.0],
      [-4.25, 3.2],
      [-3.9, 3.5],
      [-2.1, 3.85],
    ],
    glass: [2.12, 3.15],
    // The name on a black band under the glass, with the grille below
    face(g) {
      g.fillStyle = black;
      g.fillRect(0.1, 1.68, 2.26, 0.38);
      word(g, "MAN", 1.23, 1.87, 0.27, 0.8, chrome);
      poly(
        g,
        [
          [0.4, 1.62],
          [2.06, 1.62],
          [1.86, 0.8],
          [0.6, 0.8],
        ],
        black,
      );
      g.fillStyle = "#4a575f";
      for (const y of [0.92, 1.12, 1.32, 1.5]) g.fillRect(0.6, y, 1.26, 0.05);
      for (const d of [-1, 1])
        poly(
          g,
          [
            [1.23 + d * 0.88, 0.9],
            [1.23 + d * 1.2, 0.98],
            [1.23 + d * 1.2, 1.35],
            [1.23 + d * 0.98, 1.12],
          ],
          light,
        );
    },
  },
  {
    name: "IVECO",
    front: [
      [-4.45, 0.5],
      [-4.52, 1.1],
      [-4.44, 2.1],
      [-4.0, 3.3],
      [-3.5, 3.62],
      [-2.1, 3.8],
    ],
    glass: [2.14, 3.2],
    // The name, a grille of upright bars and a second opening below it
    face(g) {
      word(g, "IVECO", 1.23, 1.97, 0.24, 0.95, black);
      g.fillStyle = black;
      g.fillRect(0.45, 1.42, 1.56, 0.36);
      g.fillRect(0.55, 0.72, 1.36, 0.56);
      g.fillStyle = "#4a575f";
      for (let x = 0.52; x < 1.95; x += 0.14) g.fillRect(x, 1.45, 0.05, 0.3);
      for (const d of [-1, 1]) {
        poly(
          g,
          [
            [1.23 + d * 0.8, 1.0],
            [1.23 + d * 1.2, 1.1],
            [1.23 + d * 1.2, 1.5],
            [1.23 + d * 1.05, 1.42],
          ],
          light,
        );
      }
    },
  },
  {
    name: "RENAULT",
    front: [
      [-4.4, 0.5],
      [-4.52, 0.9],
      [-4.36, 2.2],
      [-3.86, 3.4],
      [-3.4, 3.72],
      [-2.1, 3.98],
    ],
    glass: [2.2, 3.3],
    // The name on a black band and, under it, the grille with the diamond
    face(g) {
      g.fillStyle = black;
      g.fillRect(0.06, 1.72, 2.34, 0.4);
      poly(
        g,
        [
          [0.3, 1.72],
          [2.16, 1.72],
          [1.8, 0.75],
          [0.66, 0.75],
        ],
        black,
      );
      word(g, "RENAULT", 1.23, 1.92, 0.19, 1.0, chrome);
      poly(
        g,
        [
          [1.23, 1.65],
          [1.4, 1.35],
          [1.23, 1.05],
          [1.06, 1.35],
        ],
        chrome,
      );
      poly(
        g,
        [
          [1.23, 1.5],
          [1.32, 1.35],
          [1.23, 1.2],
          [1.14, 1.35],
        ],
        black,
      );
      for (const d of [-1, 1])
        poly(
          g,
          [
            [1.23 + d * 0.78, 1.1],
            [1.23 + d * 1.2, 1.3],
            [1.23 + d * 1.2, 1.62],
            [1.23 + d * 1.02, 1.45],
          ],
          light,
        );
    },
  },
  {
    // Day cab of a short-haul haulier: low roof, bare chassis and upright exhausts
    front: [
      [-4.46, 0.5],
      [-4.5, 1.9],
      [-4.22, 2.95],
      [-3.9, 3.08],
      [-2.75, 3.12],
    ],
    glass: [1.98, 2.86],
    back: -2.75,
    stacks: true,
    // Plain grille and square lamps in a chrome frame
    face(g) {
      g.fillStyle = black;
      g.fillRect(0.5, 0.85, 1.46, 0.85);
      g.fillStyle = "#5b6971";
      for (let y = 0.92; y < 1.66; y += 0.15) g.fillRect(0.56, y, 1.34, 0.06);
      for (const d of [-1, 1]) {
        g.fillStyle = chrome;
        g.fillRect(1.23 + d * 0.98 - 0.19, 0.8, 0.38, 0.4);
        g.fillStyle = light;
        g.fillRect(1.23 + d * 0.98 - 0.15, 0.84, 0.3, 0.32);
      }
    },
  },
  {
    // Square classic: full-width grille, round lamps, horns and a light bar
    front: [
      [-4.52, 0.5],
      [-4.52, 2.95],
      [-4.4, 3.35],
      [-4.1, 3.5],
      [-2.1, 3.52],
    ],
    glass: [2.12, 2.98],
    visor: [-4.62, 3.12],
    horns: true,
    stacks: true,
    drive: [-0.65, 0.65],
    // Chrome bumper, grille across the whole front and two round lamps on each side
    face(g) {
      g.fillStyle = chrome;
      g.fillRect(0.22, 0.5, 2.02, 0.22);
      g.fillRect(0.2, 1.0, 2.06, 0.98);
      g.fillStyle = black;
      for (let y = 1.05; y < 1.92; y += 0.14) g.fillRect(0.26, y, 1.94, 0.09);
      for (const d of [-1, 1])
        for (const k of [0.68, 0.98]) {
          disc(g, 1.23 + d * k, 0.86, 0.14, chrome);
          disc(g, 1.23 + d * k, 0.86, 0.11, light);
        }
    },
  },
  {
    // Long-haul cab with a deep windscreen, side skirts and two rear axles, both on the road
    front: [
      [-4.3, 0.42],
      [-4.52, 0.95],
      [-4.5, 1.75],
      [-4.02, 3.2],
      [-3.4, 3.8],
      [-2.1, 4],
    ],
    glass: [1.8, 3.15],
    skirt: true,
    drive: [-0.65, 0.65],
    // Black band, low opening and lamps that are two thin lines on each side
    face(g) {
      g.fillStyle = black;
      g.fillRect(0.12, 1.42, 2.22, 0.3);
      poly(
        g,
        [
          [0.5, 1.05],
          [1.96, 1.05],
          [1.78, 0.62],
          [0.68, 0.62],
        ],
        black,
      );
      for (const d of [-1, 1]) {
        line(g, 1.23 + d * 0.7, 1.5, 1.23 + d * 1.15, 1.62, 0.07, "#ffffff");
        line(g, 1.23 + d * 1.15, 1.62, 1.23 + d * 1.15, 1.2, 0.06, "#ffffff");
      }
    },
  },
];
// Filled shape with [x, y] corners. The first lineTo() of a path works as a moveTo().
function poly(g, points, color) {
  g.fillStyle = color;
  g.beginPath();
  for (const p of points) g.lineTo(...p);
  g.fill();
}
// Filled circle. 7 radians are enough to go all the way round.
function disc(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}
// Straight stroke, w wide in the same units as its ends
function line(g, x0, y0, x1, y1, w, color) {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}
// Text centred at x, y with its capitals about h tall, squeezed if it is wider than `max`. The
// canvas is in metres with Y up, so the text is turned back.
export function word(g, text, x, y, h, max, color, font = "Arial") {
  g.save();
  g.translate(x, y);
  g.scale(h / 100, -h / 100);
  g.fillStyle = color;
  g.font = `900 130px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 0, 6, (max * 100) / h);
  g.restore();
}
// Draws in metres inside a rectangle of the canvas, clipped to it. The first list is in pixels
// from the top left, and the second one says which metres it spans, with Y up.
export function region(g, [x, y, w, h], [x0, y0, x1, y1], draw) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.translate(x, y + h);
  g.scale(w / (x1 - x0), -h / (y1 - y0));
  g.translate(-x0, -y0);
  draw(g);
  g.restore();
}

const width = 2.46,
  rearWall = -2.1; // clear of the corners of the trailer in the tightest turn
// Body of a cab with its chassis, in one geometry: kingpin at the origin, facing -X. White takes
// the colour of each truck. The front wheels are not part of it, because they steer: see fleet().
function cab({ front, visor, glass: [low], back = rearWall, drive = [0], stacks, skirt, horns }) {
  const top = front.at(-1)[1],
    nose = front[0][0];
  // Chassis, fifth wheel and rear lights
  for (const s of [-1, 1]) box(-1.7, 0.86, s * 0.42, 5.2, 0.24, 0.1, dark);
  for (const x of [-1.9, -1, 0.85]) box(x, 0.86, 0, 0.12, 0.18, 0.84, dark);
  box(0.05, 1.02, 0, 1, 0.08, 0.95, steel, null, cylinder);
  box(0.92, 0.84, 0, 0.08, 0.2, 2.1, dark);
  for (const s of [-1, 1]) box(0.97, 0.84, s * 0.85, 0.04, 0.13, 0.32, 0xd84232);
  // Front bumper to the rear wall
  box(-3.6, 0.62, 0, 1.5, 0.3, 1.3, dark);
  box(
    0,
    0,
    0,
    1,
    1,
    1,
    0xffffff,
    null,
    prism([...front, [back, top], [back, 0.95], [-2.75, 0.95], [-2.75, 0.5]], width),
  );
  for (const s of [-1, 1]) {
    // Mirrors
    box(nose + 0.34, low + 0.6, s * 1.4, 0.16, 0.72, 0.22, dark);
    box(nose + 0.34, low + 0.9, s * 1.3, 0.08, 0.06, 0.2, dark);
    if (skirt) box(-1.9, 0.72, s * 1.17, 1.75, 0.62, 0.08, 0xffffff);
    else {
      box(-1.72, 0.76, s * 0.86, 1.5, 0.58, 0.58, stacks ? 0xc3ccd1 : steel);
      for (const x of [-2.2, -1.25]) box(x, 0.76, s * 0.86, 0.06, 0.6, 0.6, dark);
    }
    if (stacks) {
      box(back + 0.18, 2.05, s * 1.02, 0.2, 2.3, 0.2, 0xc3ccd1, null, cylinder);
      box(back + 0.18, 3.3, s * 1.02, 0.15, 0.5, 0.15, 0xc3ccd1, null, cylinder);
    } else box(back + 0.2, (0.95 + top) / 2, s * 1.2, 0.42, top - 1, 0.05, 0xffffff);
    if (horns) {
      box(-3.7, top + 0.12, s * 0.62, 0.7, 0.12, 0.12, 0xc3ccd1);
      box(-4.08, top + 0.12, s * 0.62, 0.1, 0.2, 0.2, 0xc3ccd1);
    }
  }
  // Air lines, beacons and sun visor
  box(back + 0.05, 1.5, 0, 0.1, 0.5, 0.9, dark);
  if (horns) {
    box(-3.95, top + 0.1, 0, 0.12, 0.12, 0.9, dark);
    for (const z of [-0.3, 0, 0.3]) box(-4.04, top + 0.1, z, 0.08, 0.15, 0.2, 0xfff6d0);
  }
  if (visor) box(visor[0], visor[1], 0, 0.36, 0.07, 2.36, dark);
  box(nose + 0.06, low - 0.04, 0, 0.1, 0.05, 1.9, dark);
  for (const x of drive) axle(x, 0.6);
  return bake();
}
// The painted layer of a cab: front and both sides in one picture, two or three centimetres off the
// body. In the result `map` is its material, not the texture.
function badge({ front, glass: [low, high], face, back = rearWall }) {
  const length = front.slice(1).reduce((a, p, i) => a + Math.hypot(...sub(p, front[i])), 0),
    top = front.at(-1)[1];
  // Height along the strip of a real height.
  const strip = (y) => {
    let s = 0;
    for (let i = 1; i < front.length; i++) {
      const [a, b] = [front[i - 1], front[i]],
        len = Math.hypot(...sub(b, a));
      if (y <= b[1]) return s + (len * (y - a[1])) / (b[1] - a[1]);
      s += len;
    }
    return s;
  };
  // X of the front at a real height, so that the window and the door follow its slope
  const edge = (y) => {
    const i = Math.max(
        1,
        front.findIndex((p) => p[1] >= y),
      ),
      [a, b] = [front[i - 1], front[i]];
    return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  };
  // The front, unrolled, takes the left half of the picture, and both sides share the right half.
  const map = decal(512, 384, (g) => {
    // The windscreen, its wipers and the number plate go over what face() has painted.
    region(g, [0, 0, 254, 384], [0, 0, width, length], () => {
      g.save();
      // The strip starts at the bumper, about 0.5 m above the road.
      g.translate(0, -0.5);
      g.fillStyle = "#2b363d";
      g.fillRect(0, 0.5, width, 0.2);
      face(g);
      g.restore();
      const [a, b] = [strip(low), strip(high)];
      poly(
        g,
        [
          [0.1, a],
          [2.36, a],
          [2.28, b],
          [0.18, b],
        ],
        glass,
      );
      poly(
        g,
        [
          [0.3, a + 0.1],
          [1.1, a + 0.1],
          [1.35, b - 0.08],
          [0.6, b - 0.08],
        ],
        "#35586a",
      );
      line(g, 0.5, a + 0.03, 1.15, a + 0.2, 0.03, black);
      line(g, 1.4, a + 0.03, 2.05, a + 0.2, 0.03, black);
      g.fillStyle = "#e8edee";
      g.fillRect(0.95, 0.06, 0.56, 0.12);
    });
    // A side, with x and y as in the body: window, door with its handle and arch of the wheel
    region(g, [258, 0, 254, 384], [-4.6, 0.5, back, top], () => {
      const x = edge(low + 0.05) + 0.22;
      poly(
        g,
        [
          [x, low + 0.05],
          [-2.95, low + 0.05],
          [-2.95, high],
          [edge(high) + 0.18, high],
        ],
        glass,
      );
      g.fillStyle = "#0006";
      line(g, -2.85, 0.95, -2.85, high + 0.1, 0.025, black);
      line(g, edge(1.6) + 0.12, 0.95, edge(1.6) + 0.12, low, 0.025, black);
      line(g, -3.2, low - 0.2, -2.95, low - 0.2, 0.06, black);
      g.fillStyle = "#2b363d";
      g.fillRect(-4.5, 0.5, 1.75, 0.18);
      g.beginPath();
      g.arc(-wheelbase, 0.66, 0.7, 0, 7);
      g.fill();
    });
  });
  const parts = [[wrapFront(front, width, -1), 0, 254 / 512]];
  // u grows towards +X on the +Z side and towards -X on the other one.
  const [near, far] = sidePanels(-4.6, back, 0.5, top, width / 2 + 0.03);
  parts.push([near, 258 / 512, 1], [far, 1, 258 / 512]);
  return { geometry: atlas(parts), map };
}
export const cabs = makes.map((m) => ({ name: m.name, body: cab(m), ...badge(m) }));
