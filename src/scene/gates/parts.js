// Pieces that the gates share. Like box(), they wait in its batch. `d` is 1 on the lanes that go in and
// -1 on the ones that go out: a truck goes towards d along Z and its driver sits on the side of d.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { noise } from "../../model/noise.js";
import { beam, box, cylinder, group, hex, paint, strip } from "../kit.js";
import { lit } from "../light.js";
import { black, warning } from "../makers/parts.js";
import { lamps, scene } from "../stage.js";

export const navy = 0x123752,
  ivory = 0xe9eeed,
  steel = 0x597282,
  teal = 0x119689,
  kerb = 0xbcc4be,
  graphite = 0x2a363e;
export const screen = 0x9fe3ff;
// Clear glass, for what has something inside. The texture, of one white point, keeps flush() from
// taking it for a plain colour.
const point = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
point.needsUpdate = true;
export const clear = lit(
  new T.MeshStandardMaterial({
    map: point,
    color: 0x7fb2c6,
    roughness: 0.15,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  }),
);
// The logo of the page, on a square of 64: a crane, which takes the colour of the letters, over its
// container
const logo = [
  [
    null,
    "M8 6H56a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4H51V54a4 4 0 0 1-4 4H42a4 4 0 0 1-4-4V19H8a4 4 0 0 1-4-4V10A4 4 0 0 1 8 6z",
  ],
  [
    0xf05222,
    "M10 27H26a6 6 0 0 1 6 6V52a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V33a6 6 0 0 1 6-6zM15 36.5a1.5 1.5 0 0 0-1.5 1.5V47a1.5 1.5 0 0 0 1.5 1.5h6A1.5 1.5 0 0 0 22.5 47V38a1.5 1.5 0 0 0-1.5-1.5z",
  ],
];
const named = {}; // boards with the name, by their proportions and their colours
// Board of w by h metres with the logo and the name of the terminal on both sides, turned as sign() does
export function nameBoard(x, y, z, w, h, { angle = Math.PI, back = navy, ink = 0xffffff } = {}) {
  const wide = Math.round((128 * w) / h),
    id = [wide, back, ink].join();
  named[id] ??= paint(wide, 128, (g, W, H) => {
    g.fillStyle = hex(back);
    g.fillRect(0, 0, W, H);
    const text = "OpenTerminal",
      side = H * 0.74,
      gap = H * 0.2;
    g.font = "bold 88px Arial";
    const full = g.measureText(text).width,
      k = Math.min(1, (W * 0.94) / (side + gap + full)),
      from = (W - k * (side + gap + full)) / 2;
    g.save();
    g.translate(from, (H - k * side) / 2);
    g.scale((k * side) / 64, (k * side) / 64);
    for (const [color, shape] of logo) {
      g.fillStyle = hex(color ?? ink);
      g.fill(new Path2D(shape), "evenodd");
    }
    g.restore();
    g.fillStyle = hex(ink);
    g.font = `bold ${88 * k}px Arial`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(text, from + k * (side + gap), H / 2 + 4 * k);
  });
  box(x, y, z, w, h, 0.04, named[id]).rotation.y = angle;
}
// Island with round ends along Z, from z0 to z1 and `wide` metres across, with striped noses
export function island(x, z0, z1, wide, high = 0.2) {
  const r = wide / 2,
    [a, b] = [Math.min(z0, z1) + r, Math.max(z0, z1) - r];
  box(x, high / 2 + 0.05, (a + b) / 2, wide, high, b - a, kerb);
  for (const z of [a, b]) box(x, high / 2 + 0.05, z, wide, high, wide, kerb, null, cylinder);
  box(x, high + 0.06, (a + b) / 2, wide - 0.3, 0.03, b - a, 0xa3aca8);
}
// Yellow post with black bands that keeps the wheels away
export function bollard(x, z, high = 1.05) {
  box(x, high / 2 + 0.1, z, 0.2, high, 0.2, warning, null, cylinder);
  for (const y of [0.42, 0.78]) box(x, y * high + 0.1, z, 0.21, 0.13, 0.21, black, null, cylinder);
}
// Person in a safety vest that looks to `angle`, 0 to +Z. `y` is the floor.
export function person(x, y, z, angle = 0, vest = 0xf0a020) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)],
    // Part at u to the left, h up and v ahead
    part = (u, h, v, w, t, d, c, geo) => {
      box(x + u * cos + v * sin, y + h, z - u * sin + v * cos, w, t, d, c, null, geo).rotation.y =
        angle;
    };
  for (const s of [-0.1, 0.1]) {
    part(s, 0.44, 0, 0.15, 0.86, 0.18, 0x26333d);
    part(s, 0.05, 0.04, 0.16, 0.1, 0.28, black);
    part(s * 2.5, 1.12, 0.02, 0.12, 0.58, 0.14, vest);
    part(s * 2.5, 0.8, 0.03, 0.09, 0.1, 0.1, 0xc99a78);
  }
  part(0, 1.15, 0, 0.4, 0.62, 0.24, vest);
  for (const h of [1.02, 1.22]) part(0, h, 0, 0.41, 0.05, 0.25, 0xe9eeee);
  part(0, 1.58, 0, 0.2, 0.24, 0.21, 0xc99a78, cylinder);
  part(0, 1.72, 0.01, 0.27, 0.13, 0.29, 0xf4f6f6, cylinder);
}
// Camera in its housing on a short bracket, which looks along `way`, [x, z] of length 1
export function camera(x, y, z, [u, v]) {
  beam([x - u * 0.28, y, z - v * 0.28], [x + u * 0.28, y - 0.06, z + v * 0.28], 0.2, 0xe4e9e9);
  beam([x + u * 0.28, y - 0.06, z + v * 0.28], [x + u * 0.33, y - 0.07, z + v * 0.33], 0.16, black);
}
const faces = new Map();
// Panel of lights, w by h metres, that looks to `angle` as sign() does. Without letters it shows the
// arrow of an open lane, or its cross.
export function led(text, x, y, z, w, h, angle, color = 0xffb52e) {
  const wide = Math.round((96 * w) / h),
    id = [text, wide, color].join();
  if (!faces.has(id)) {
    const m = paint(wide, 96, (g, W, H) => {
      g.fillStyle = "#0a1014";
      g.fillRect(0, 0, W, H);
      g.fillStyle = g.strokeStyle = hex(color);
      if (text === "↓" || text === "×") {
        g.lineWidth = 13;
        g.beginPath();
        if (text === "×")
          for (const s of [-1, 1]) {
            g.moveTo(W / 2 - 26 * s, H / 2 - 26);
            g.lineTo(W / 2 + 26 * s, H / 2 + 26);
          }
        else {
          g.moveTo(W / 2, 14);
          g.lineTo(W / 2, 78);
          g.moveTo(W / 2 - 26, 50);
          g.lineTo(W / 2, 80);
          g.lineTo(W / 2 + 26, 50);
        }
        g.stroke();
      } else {
        const lines = text.split("\n"),
          size = Math.min(
            lines.length > 1 ? 40 : 62,
            ...lines.map((s) => {
              g.font = "bold 60px Arial";
              return (60 * W * 0.9) / g.measureText(s).width;
            }),
          );
        g.font = `bold ${size}px Arial`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        for (const [i, s] of lines.entries())
          g.fillText(s, W / 2, (H * (i + 0.5)) / lines.length + size * 0.05);
      }
      // The gaps between the lights
      g.fillStyle = "#0a101480";
      for (let i = 0; i < W; i += 4) g.fillRect(i, 0, 1, H);
      for (let i = 0; i < H; i += 4) g.fillRect(0, i, W, 1);
    });
    m.emissiveMap = m.map;
    m.emissive.set(0xffffff);
    m.emissiveIntensity = 0.85;
    faces.set(id, m);
  }
  const [u, v] = [Math.sin(angle), Math.cos(angle)];
  box(x - u * 0.13, y, z - v * 0.13, w + 0.24, h + 0.24, 0.22, graphite).rotation.y = angle;
  box(x, y, z, w, h, 0.05, faces.get(id)).rotation.y = angle;
}
// Lattice girder along X from x0 to x1, `deep` metres high and `wide` across, centred on y, z
export function truss(x0, x1, y, z, deep, wide, c, thick = 0.16) {
  const n = Math.max(2, Math.round((x1 - x0) / 2.4)),
    at = (i) => x0 + ((x1 - x0) * i) / n;
  for (const e of [-1, 1])
    for (const f of [-1, 1])
      box((x0 + x1) / 2, y + (e * deep) / 2, z + (f * wide) / 2, x1 - x0, thick, thick, c);
  for (let i = 0; i < n; i++)
    for (const f of [-1, 1]) {
      const [a, b] = i % 2 ? [1, -1] : [-1, 1];
      beam(
        [at(i), y + (a * deep) / 2, z + (f * wide) / 2],
        [at(i + 1), y + (b * deep) / 2, z + (f * wide) / 2],
        thick * 0.6,
        c,
      );
    }
  for (let i = 0; i <= n; i++)
    for (const e of [-1, 1]) box(at(i), y + (e * deep) / 2, z, thick * 0.6, thick * 0.6, wide, c);
}
// Barrier of a lane whose middle is x, with its cabinet `side` metres to the driver's side, and the
// signal beyond it. Returns what turns and what changes colour, for the animation of the gates.
export function barrier(x, z, d, side, stop) {
  const at = x + d * side;
  box(at, 0.75, z, 0.46, 1.1, 0.6, 0xf0a423);
  box(at, 1.34, z, 0.5, 0.08, 0.64, graphite);
  box(at, 0.75, z - d * 0.31, 0.3, 0.6, 0.02, 0xe9eeee);
  const arm = group();
  arm.position.set(at, 1.18, z);
  arm.rotation.y = d > 0 ? Math.PI : 0;
  // Signal on a post, seen from the cab, with a smaller one at the height of a car
  const post = z + d * 1.5;
  box(at, 1.95, post, 0.13, 3.7, 0.13, graphite, null, cylinder);
  const heads = [
    [3.45, 1],
    [1.9, 0.6],
  ].map(([y, s]) => {
    box(at, y, post - d * 0.16, 0.5 * s, 0.86 * s, 0.24, black);
    return new T.BoxGeometry(0.34 * s, 0.62 * s, 0.04).translate(0, y, 0);
  });
  const lamp = box(at, 0, post - d * 0.29, 1, 1, 1, stop, group(), mergeGeometries(heads));
  lamp.castShadow = false;
  return { arm, lamp, long: side + 2.1 };
}
// Kiosk where the driver checks in without leaving the cab, on an island `side` metres from the middle
// of the lane: a cabinet with a screen for lorries, another one for vans and a small roof.
export function kiosk(x, z, d, side) {
  const at = x + d * side,
    face = at - d * 0.3;
  box(at, 1.75, z, 0.5, 3.1, 0.95, ivory);
  box(at, 0.4, z, 0.56, 0.45, 1.01, graphite);
  box(at + d * 0.27, 1.75, z, 0.03, 3.1, 0.5, teal);
  for (const y of [1.45, 2.55]) {
    // A head that leans out towards the driver
    box(face - d * 0.12, y, z, 0.34, 0.82, 0.8, graphite);
    const s = box(face - d * 0.3, y + 0.14, z - d * 0.12, 0.03, 0.4, 0.46, lamps);
    s.rotation.z = d * 0.12;
    box(face - d * 0.31, y + 0.14, z - d * 0.12, 0.02, 0.32, 0.38, screen).rotation.z = d * 0.12;
    box(face - d * 0.3, y + 0.16, z + d * 0.25, 0.03, 0.22, 0.14, 0x7b8a92); // speaker
    box(face - d * 0.3, y - 0.2, z - d * 0.18, 0.05, 0.07, 0.3, 0xe9eeee); // printer
    box(face - d * 0.3, y - 0.18, z + d * 0.22, 0.05, 0.16, 0.12, 0x35b46a); // card reader
  }
  // Roof over it, on two posts, with a line of light under its edge
  for (const e of [-1.35, 1.35]) box(at + d * 0.32, 2, z + e, 0.1, 3.9, 0.1, graphite);
  const roof = box(at - d * 0.05, 3.98, z, 1.5, 0.12, 3.5, ivory);
  roof.rotation.z = d * 0.1;
  box(at - d * 0.05, 3.88, z, 0.12, 0.05, 3, lamps).rotation.z = d * 0.1;
  camera(at + d * 0.1, 3.6, z - d * 1.5, [0, -d]);
  camera(at + d * 0.1, 3.6, z + d * 1.5, [0, d]);
}
// Slanted lines over the ground that nobody drives on, between two X and two Z
export function hatch(x0, x1, z0, z1, c = 0xe7eeed) {
  if (x1 - x0 < 1) return;
  const w = x1 - x0,
    x = (x0 + x1) / 2;
  for (const u of [x0, x1]) strip(u, (z0 + z1) / 2, 0.14, z1 - z0, c);
  for (let z = z0 + w * 0.4; z < z1 - w * 0.4; z += 2.6)
    strip(x, z, w * 1.12, 0.26, c).rotation.y = 0.5;
}
// Low planting: shrubs of two greens and grasses, over a box of soil, in the same places on every load
export function planter(x, z, w, d, high = 0.35) {
  box(x, high / 2 + 0.05, z, w, high, d, 0xb9b3a4);
  box(x, high + 0.06, z, w - 0.3, 0.04, d - 0.3, 0x5a4a3a);
  const [a, b] = [Math.max(1, Math.round(w / 1.3)), Math.max(1, Math.round(d / 1.3))];
  for (let i = 0; i < a; i++)
    for (let j = 0; j < b; j++) {
      const n = noise("mata", x.toFixed(1), z.toFixed(1), i, j),
        s = 0.7 + 0.5 * n;
      box(
        x + ((i + 0.5) / a - 0.5) * (w - 0.6),
        high + s * 0.42,
        z + ((j + 0.5) / b - 0.5) * (d - 0.6),
        s * 1.15,
        s * 0.95,
        s * 1.15,
        [0x4c7a55, 0x64904f, 0x3c6b55, 0x8a9a55][Math.floor(n * 4)],
        null,
        leaf,
      ).rotation.y = 6 * n;
    }
}
export const leaf = new T.IcosahedronGeometry(0.5, 0);
// Tree h metres tall with two crowns
export function tree(x, z, h) {
  const n = noise("copa", x.toFixed(1), z.toFixed(1));
  box(x, h * 0.25, z, 0.05 * h, h * 0.5, 0.05 * h, 0x665145, null, cylinder);
  for (const [k, s, u] of [
    [0.6, 0.62, 0],
    [0.83, 0.44, 0.06 * h],
  ])
    box(
      x + u * (n - 0.5) * 2,
      h * k,
      z + u * 0.8,
      h * s,
      h * s * 0.82,
      h * s,
      [0x3f7558, 0x4d8156, 0x5f8349, 0x35694f][Math.floor(4 * ((n * (u ? 7 : 1)) % 1))],
      null,
      leaf,
    ).rotation.y = 6 * n;
}
// Parked car along Z, without its `wheels` where they would not be seen
export function car(x, z, wheels = true) {
  const n = noise("coche", x.toFixed(1), z.toFixed(1));
  box(
    x,
    0.72,
    z,
    1.8,
    0.68,
    4.3,
    [0xd9dfe2, 0x7d1f22, 0x25405c, 0x30363b, 0xe6e2d6, 0x8b9296][Math.floor(6 * n)],
  );
  box(x, 1.29, z + (n > 0.5 ? 0.2 : -0.2), 1.58, 0.6, 2.3, 0x1b2c38);
  for (const e of wheels ? [-1.35, 1.35] : [])
    box(x, 0.37, z + e, 0.64, 1.86, 0.64, 0x14191d, null, cylinder).rotation.z = Math.PI / 2;
}
// Puts in the scene a mesh with the quads of a list, over a picture of `m` by `n` cells, and empties the
// list. A quad is its four corners, [x, y, z] from the lower left one, and its cell.
export function sheet(list, material, m, n) {
  const points = [],
    uv = [],
    index = [];
  for (const [corners, cell] of list.splice(0)) {
    const at = points.length / 3,
      [i, j] = [cell % m, n - 1 - Math.floor(cell / m)],
      [e, f] = [0.012 / m, 0.012 / n]; // clear of the next cell
    points.push(...corners.flat());
    uv.push(i / m + e, j / n + f, (i + 1) / m - e, j / n + f);
    uv.push((i + 1) / m - e, (j + 1) / n - f, i / m + e, (j + 1) / n - f);
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const o = new T.Mesh(g, material);
  o.receiveShadow = true;
  scene.add(o);
}
