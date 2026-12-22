import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lit } from "./light.js";
import { scene, software, V } from "./stage.js";

let seed = 16231;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const white = 0xe7eeed,
  dark = 0x203544,
  orange = 0xf05222,
  steel = 0x526576,
  yellow = 0xffbd29,
  _blue = 0x097e88;
const cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  materials = new Map(),
  batch = new Map();
function mat(c) {
  if (c.isMaterial) return c;
  if (!materials.has(c))
    materials.set(c, lit(new T.MeshStandardMaterial({ color: c, roughness: 0.8 })));
  return materials.get(c);
}
function group(parent = scene) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
function box(x, y, z, w, h, d, c, parent = null, geo = cube) {
  const m = new T.Mesh(geo, mat(c));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  else {
    const key = geo.uuid + (typeof c === "number" ? "" : m.material.uuid);
    if (!batch.has(key)) batch.set(key, []);
    batch.get(key).push(m);
  }
  return m;
}
// Containers can go to their own group, which the viewer hides or searches.
function flush(parent = scene, cargo = parent) {
  for (const arr of batch.values()) {
    const first = arr[0],
      colorful = !first.material.isMeshBasicMaterial && first.material.color && !first.material.map;
    const inst = new T.InstancedMesh(
      first.geometry,
      colorful ? mat(0xffffff) : first.material,
      arr.length,
    );
    arr.forEach((m, i) => {
      m.updateMatrix();
      inst.setMatrixAt(i, m.matrix);
      if (colorful) inst.setColorAt(i, m.material.color);
    });
    if (first.userData.cargo) inst.userData.inventory = arr.map((m) => m.userData.cargo);
    inst.castShadow = inst.receiveShadow = true;
    (first.userData.cargo ? cargo : parent).add(inst);
  }
  batch.clear();
}
function beam(a, b, w, c, p) {
  const v = V(...b).sub(V(...a)),
    m = box(
      ...V(...a)
        .addScaledVector(v, 0.5)
        .toArray(),
      w,
      v.length(),
      w,
      c,
      p,
    );
  m.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
  return m;
}
function paint(w, h, fn) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  fn(canvas.getContext("2d"), w, h);
  const tx = new T.CanvasTexture(canvas);
  tx.colorSpace = T.SRGBColorSpace;
  tx.anisotropy = software ? 1 : 4;
  return lit(new T.MeshStandardMaterial({ map: tx }));
}
const hex = (c) => `#${c.toString(16).padStart(6, "0")}`;
function sign(text, x, y, z, w, h, bg = dark, fg = white, angle = 0, p) {
  // The canvas keeps the proportions of the board, so the lettering is never stretched.
  const m = paint(Math.round((96 * w) / h), 96, (ctx, W, H) => {
    ctx.fillStyle = hex(bg);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = hex(fg);
    ctx.font = "bold 66px Arial";
    const size = Math.min(66, (66 * W * 0.92) / ctx.measureText(text).width);
    ctx.font = `bold ${size}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, W / 2, H / 2 + size * 0.05);
  });
  const o = box(x, y, z, w, h, 0.04, m, p);
  o.rotation.y = angle;
  return o;
}
// Merge the pending boxes into one geometry. White parts take the instance colour.
const tinted = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), true);
function bake() {
  const parts = [...batch.values()].flat().map((m) => {
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix),
      { r: red, g: green, b } = m.material.color,
      tint = m.material.color.getHex() === 0xffffff ? 1 : 0;
    const c = new Float32Array(g.attributes.position.count * 4);
    for (let i = 0; i < c.length; i += 4) c.set([red, green, b, tint], i);
    g.setAttribute("color", new T.BufferAttribute(c, 4));
    return g;
  });
  batch.clear();
  return mergeGeometries(parts);
}
// Flat polygon on the ground, given as [x, z] corners.
function surface(points, y, color) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  const m = new T.Mesh(new T.ShapeGeometry(shape), mat(color));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  scene.add(m);
}
// Road paint: a thin strip centred on x, z.
const strip = (x, z, w, d, c = white) => box(x, 0.12, z, w, 0.035, d, c);

export {
  bake,
  beam,
  box,
  cube,
  cylinder,
  dark,
  flush,
  group,
  hex,
  mat,
  orange,
  paint,
  random,
  sign,
  steel,
  strip,
  surface,
  tinted,
  white,
  yellow,
};
