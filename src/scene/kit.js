import * as T from "three";
import { lit } from "./light.js";
import { scene, software, V } from "./stage.js";

let seed = 16231;
// From 0 to 1, with a fixed seed, so the yard comes out the same on every load. One more call
// changes everything that is drawn after it.
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const white = 0xe7eeed,
  dark = 0x203544,
  orange = 0xf05222,
  steel = 0x526576,
  yellow = 0xffbd29,
  // Of the wheels: the rubber, the rim of one with a tyre, and one of steel for a rail. The last two are
  // light, to stand out from the ground and from the frame that they hold.
  tyre = 0x272e34,
  rim = 0xe6ebec,
  polished = 0xd6dde0;
const cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  materials = new Map(),
  batch = new Map();
// The material of a colour, or `c` itself when it already is a material. The whole scene shares one
// for each colour: a change to it, or its disposal, reaches everything that has it.
function mat(c) {
  if (c.isMaterial) return c;
  if (!materials.has(c))
    materials.set(c, lit(new T.MeshStandardMaterial({ color: c, roughness: 0.8 })));
  return materials.get(c);
}
// Empty group at the origin of its parent, already added to it
function group(parent = scene) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
// What a piece of the batch needs of a mesh. There are tens of thousands of them on load, and each one
// of three.js would bring all that the scene asks of an object.
class Piece {
  constructor(geometry, material) {
    this.geometry = geometry;
    this.material = material;
    this.userData = {};
    this.matrix = new T.Matrix4();
    this.position = new T.Vector3();
    this.scale = new T.Vector3(1, 1, 1);
    this.quaternion = new T.Quaternion();
    this.rotation = new T.Euler();
    this.rotation._onChange(() => this.quaternion.setFromEuler(this.rotation, false));
    this.quaternion._onChange(() =>
      this.rotation.setFromQuaternion(this.quaternion, undefined, false),
    );
  }
}
for (const name of ["updateMatrix", "rotateOnAxis", "rotateX", "rotateY", "rotateZ"])
  Piece.prototype[name] = T.Object3D.prototype[name];
// `geo`, a shape of 1 m, stretched to w, h and d and centred on x, y, z. With a parent it is a mesh
// with its own draw call. Without one it waits for flush() or bake(), which read its place and turn
// then. One draw call of flush() takes all the plain colours of a geometry, or one other material.
function box(x, y, z, w, h, d, c, parent = null, geo = cube) {
  const m = parent ? new T.Mesh(geo, mat(c)) : new Piece(geo, mat(c));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  if (parent) {
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
  } else {
    const key = geo.uuid + (typeof c === "number" ? "" : m.material.uuid);
    if (!batch.has(key)) batch.set(key, []);
    batch.get(key).push(m);
  }
  return m;
}
const probe = new T.Mesh(),
  path = new T.Ray(),
  inverse = new T.Matrix4(),
  centre = V();
// raycast() for the containers. The one of three.js works out the matrix of every instance, which
// takes a whole frame in the biggest yards. This one skips those that are far from the ray.
function raycast(caster, hits) {
  path.copy(caster.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert());
  probe.geometry = this.geometry;
  probe.material = this.material;
  for (let i = 0; i < this.count; i++) {
    centre.fromArray(this.instanceMatrix.array, 16 * i + 12);
    if (path.distanceSqToPoint(centre) > 41) continue; // 6.4 m, from the centre to a corner
    this.getMatrixAt(i, probe.matrixWorld);
    probe.matrixWorld.premultiply(this.matrixWorld);
    const n = hits.length;
    probe.raycast(caster, hits);
    for (const hit of hits.slice(n)) Object.assign(hit, { instanceId: i, object: this });
  }
}
// Containers can go to their own group, which the viewer hides or searches.
function flush(parent = scene, cargo = parent) {
  for (const arr of batch.values()) {
    const first = arr[0],
      colorful = !first.material.isMeshBasicMaterial && first.material.color && !first.material.map;
    // With a geometry of its own. three.js keeps the state of the buffers by geometry, and instances
    // that share one have to set it up again on every draw.
    const inst = new T.InstancedMesh(
      first.geometry.clone(),
      colorful ? mat(0xffffff) : first.material,
      arr.length,
    );
    inst.addEventListener("dispose", () => inst.geometry.dispose());
    arr.forEach((m, i) => {
      m.updateMatrix();
      inst.setMatrixAt(i, m.matrix);
      if (colorful) inst.setColorAt(i, m.material.color);
    });
    if (first.userData.cargo) {
      inst.userData.inventory = arr.map((m) => m.userData.cargo);
      inst.raycast = raycast;
    }
    inst.castShadow = inst.receiveShadow = true;
    (first.userData.cargo ? cargo : parent).add(inst);
  }
  batch.clear();
}
const point = V(),
  turn = new T.Matrix3();
const upright = V(0, 1, 0),
  turned = new T.Quaternion();
// Runs draw() and moves what it leaves in the batch to x, y, z, turned `angle` around the origin
function placed(x, z, angle, draw, y = 0) {
  const before = new Map([...batch].map(([key, list]) => [key, list.length]));
  draw();
  turned.setFromAxisAngle(upright, angle);
  for (const [key, list] of batch)
    for (const m of list.slice(before.get(key) ?? 0)) {
      m.position.applyQuaternion(turned);
      m.position.x += x;
      m.position.y += y;
      m.position.z += z;
      m.quaternion.premultiply(turned);
    }
}
// Square bar w thick from a to b, both [x, y, z]. `c` and `p` are the colour and parent of box().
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
// New material with a picture of w by h pixels, drawn by fn(context, w, h). It is not kept here:
// who asks for it disposes of it and of its map when it leaves the scene.
function paint(w, h, fn) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d"),
    tx = new T.CanvasTexture(canvas);
  fn(g, w, h);
  // It comes back blank after the browser has lost the graphics card for a moment.
  canvas.oncontextrestored = () => {
    fn(g, w, h);
    tx.needsUpdate = true;
  };
  tx.colorSpace = T.SRGBColorSpace;
  tx.anisotropy = software ? 1 : 8;
  return lit(new T.MeshStandardMaterial({ map: tx }));
}
// A colour as CSS text, for canvases and styles
const hex = (c) => `#${c.toString(16).padStart(6, "0")}`;
// Paints a board with a text on W by H pixels of a canvas.
function letter(ctx, W, H, text, bg, fg) {
  ctx.fillStyle = hex(bg);
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = hex(fg);
  ctx.font = "bold 66px Arial";
  const size = Math.min(66, (66 * W * 0.92) / ctx.measureText(text).width);
  ctx.font = `bold ${size}px Arial`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, W / 2, H / 2 + size * 0.05);
}
const boards = new Map();
// Board of w by h metres with the text on both sides, facing +Z and -Z until `angle` turns it
// around Y. It is painted the first time, and all the equal boards share their material.
function sign(text, x, y, z, w, h, bg = dark, fg = white, angle = 0, p) {
  // The canvas keeps the proportions of the board, so the lettering is never stretched.
  const wide = Math.round((96 * w) / h),
    id = [text, wide, bg, fg].join();
  if (!boards.has(id))
    boards.set(
      id,
      paint(wide, 96, (...on) => letter(...on, text, bg, fg)),
    );
  const o = box(x, y, z, w, h, 0.04, boards.get(id), p);
  o.rotation.y = angle;
  return o;
}
// The usual material of what bake() makes. White parts take the instance colour.
const tinted = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), true);
// All that waits in the batch as one geometry, to draw it in one call, with `tinted` or another
// material. The batch is left empty, so flush() goes first for whatever is not of the piece.
function bake() {
  const pieces = [...batch.values()].flat(),
    count = pieces.reduce((n, m) => n + m.geometry.attributes.position.count, 0),
    whole = new T.BufferGeometry(),
    lists = {},
    index = [];
  batch.clear();
  for (const [name, { itemSize }] of Object.entries(pieces[0].geometry.attributes))
    lists[name] = new Float32Array(count * itemSize);
  lists.color = new Float32Array(count * 4);
  let from = 0;
  for (const m of pieces) {
    m.updateMatrix();
    turn.getNormalMatrix(m.matrix);
    const { attributes: a, index: own } = m.geometry,
      { r: red, g: green, b } = m.material.color,
      // The alpha of a vertex tells `tinted` who gives its colour: 1 the instance, 0 the vertex itself.
      tint = m.material.color.getHex() === 0xffffff ? 1 : 0,
      n = a.position.count;
    for (const name of Object.keys(lists))
      if (name !== "color") lists[name].set(a[name].array, from * a[name].itemSize);
    for (let i = from; i < from + n; i++) {
      point
        .fromArray(lists.position, 3 * i)
        .applyMatrix4(m.matrix)
        .toArray(lists.position, 3 * i);
      point
        .fromArray(lists.normal, 3 * i)
        .applyNormalMatrix(turn)
        .toArray(lists.normal, 3 * i);
      lists.color[4 * i] = red;
      lists.color[4 * i + 1] = green;
      lists.color[4 * i + 2] = b;
      lists.color[4 * i + 3] = tint;
    }
    if (own) for (let i = 0; i < own.count; i++) index.push(from + own.array[i]);
    from += n;
  }
  for (const [name, list] of Object.entries(lists))
    whole.setAttribute(name, new T.BufferAttribute(list, list.length / count));
  if (index.length) whole.setIndex(index);
  return whole;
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
  letter,
  mat,
  orange,
  paint,
  placed,
  polished,
  random,
  rim,
  sign,
  steel,
  strip,
  surface,
  tinted,
  tyre,
  white,
  yellow,
};
