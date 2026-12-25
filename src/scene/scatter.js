import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tinted } from "./kit.js";

// Trees, cars and boats of the surroundings: each kind is one mesh with as many copies as needed.

const color = new T.Color();
// Part of a copy in a colour of its own or, without one, in the colour of each copy, darker towards
// the foot of the part by `shade`, from 0 to 1.
function part(geo, own, shade = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo,
    at = g.attributes.position,
    tones = new Float32Array(at.count * 4);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  color.set(own ?? 0x10202a);
  for (let i = 0; i < at.count; i++) {
    const up = (at.getY(i) - min.y) / (max.y - min.y || 1);
    tones.set([color.r, color.g, color.b, own === undefined ? 1 - shade * (1 - up) : 0], 4 * i);
  }
  g.setAttribute("color", new T.BufferAttribute(tones, 4));
  g.deleteAttribute("uv");
  return g;
}
const wood = 0x5f4c3b,
  trunk = (h, r, n = 4) =>
    part(new T.CylinderGeometry(r * 0.7, r, h, n, 1, true).translate(0, h / 2, 0), wood),
  crown = (y, w, h, x = 0, z = 0) =>
    part(
      new T.IcosahedronGeometry(0.5, 0)
        .rotateY(x + z)
        .scale(w, h, w)
        .translate(x, y, z),
      undefined,
      0.45,
    ),
  // Cone without its base
  spike = (y, w, h, n = 6) =>
    part(new T.ConeGeometry(w / 2, h, n, 1, true).translate(0, y + h / 2, 0), undefined, 0.5),
  // Box without its underside, standing at y
  slab = (x, y, z, w, h, d, own, shade) => {
    const g = new T.BoxGeometry(w, h, d);
    g.setIndex([...g.index.array].filter((_, i) => i < 18 || i >= 24));
    return part(g.translate(x, y + h / 2, z), own, shade);
  };
// All of them 1 m tall, but for the cars, in metres and with the front towards +Z
const shapes = {
  round: () => [trunk(0.4, 0.035), crown(0.6, 0.62, 0.72), crown(0.52, 0.42, 0.46, 0.17, 0.1)],
  pine: () => [trunk(0.74, 0.03), crown(0.82, 0.86, 0.3), crown(0.88, 0.5, 0.26, -0.18, 0.12)],
  cypress: () => [trunk(0.12, 0.03), spike(0.06, 0.24, 0.94, 5)],
  fir: () => [spike(0.05, 0.56, 0.62, 5), spike(0.42, 0.38, 0.58, 5)],
  // Broad crown down to the ground, for woods seen from far away
  bush: () => [
    part(
      new T.LatheGeometry(
        [
          [0.4, 0.06],
          [0.46, 0.5],
          [0.01, 0.96],
        ].map((p) => new T.Vector2(...p)),
        5,
      ),
      undefined,
      0.5,
    ),
  ],
  palm: () => [
    trunk(0.86, 0.025, 5),
    ...Array.from({ length: 7 }, (_, i) =>
      part(
        new T.ConeGeometry(0.05, 0.46, 3, 1, true)
          .rotateX(Math.PI / 2 + 0.42)
          .translate(0, 0.8, 0.2)
          .rotateY((i * 2 * Math.PI) / 7),
        undefined,
        0.3,
      ),
    ),
    part(new T.OctahedronGeometry(0.06, 0).translate(0, 0.87, 0), undefined),
  ],
  car: () => [
    slab(0, 0.32, 0, 1.8, 0.62, 4.3),
    slab(0, 0.94, -0.25, 1.55, 0.52, 2.2, 0x1b2c38),
    slab(0, 0.05, 0, 1.6, 0.3, 3.6, 0x14191d),
  ],
};
const made = {},
  o = new T.Object3D();
// What it returns keeps copies until close(), which adds their meshes to `parent`. With `shadows`
// they throw them.
export function scatter(parent, shadows = true) {
  const kinds = {};
  return {
    // A copy of a kind standing at x, y, z: `h` metres tall and `wide` times as broad as usual
    put(kind, x, y, z, h, c, { wide = 1, turn = (x * 7.3 + z * 3.1) % 6.28 } = {}) {
      kinds[kind] ??= [];
      kinds[kind].push([x, y, z, h, c, wide, turn]);
    },
    close() {
      for (const [kind, list] of Object.entries(kinds)) {
        made[kind] ??= mergeGeometries(shapes[kind]());
        const m = new T.InstancedMesh(made[kind].clone(), tinted, list.length);
        for (const [i, [x, y, z, h, c, wide, turn]] of list.entries()) {
          o.position.set(x, y, z);
          o.rotation.y = turn;
          o.scale.set(h * wide, h, h * wide);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
          m.setColorAt(i, color.set(c));
        }
        m.name = kind;
        m.castShadow = shadows;
        m.receiveShadow = true;
        parent.add(m);
      }
    },
  };
}
export const greens = [0x3f7350, 0x356a48, 0x5d8148, 0x6d8c4e, 0x47795a, 0x7b8f4c];
export const paints = [
  0xd9dfe2, 0x8d2422, 0x25405c, 0x30363b, 0x8b9296, 0xf0f1ee, 0xb98a2e, 0x3f6b62,
];
