// Parts that the machines of all the makers share. Like box(), they wait in its batch for bake().
import * as T from "three";
import { bake, beam, box, cylinder, rim, tyre } from "../kit.js";

export const iron = 0x2b363d, // dark steel of bogies, sheaves and motors
  zinc = 0xaab4b8, // galvanised walkways and handrails
  panel = 0xdfe4e4,
  glass = 0x17394a,
  warning = 0xf2b51d,
  black = 0x15191c,
  pale = 0xe9eeee; // white boards and legs
// An outline of [u, v] corners with some depth, as a geometry that bake() can merge
function solid(points, depth) {
  const g = new T.ExtrudeGeometry(new T.Shape(points.map(([u, v]) => new T.Vector2(u, v))), {
    depth,
    bevelEnabled: false,
    curveSegments: 6,
  });
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}
// Puts a geometry of its own in the batch of box().
const put = (g, c) => box(0, 0, 0, 1, 1, 1, c, null, g);
// Outline of [z, y] corners from x0 to x1
export const prismX = (c, x0, x1, points) =>
  put(
    solid(
      points.map(([z, y]) => [-z, y]),
      x1 - x0,
    )
      .rotateY(Math.PI / 2)
      .translate(x0, 0, 0),
    c,
  );
// Outline of [x, y] corners from z0 to z1
export const prismZ = (c, z0, z1, points) => put(solid(points, z1 - z0).translate(0, 0, z0), c);
// Outline of [x, z] corners, seen from above, from y0 to y1
export const prismY = (c, y0, y1, points) =>
  put(
    solid(
      points.map(([x, z]) => [x, -z]),
      y1 - y0,
    )
      .rotateX(-Math.PI / 2)
      .translate(0, y0, 0),
    c,
  );
// Bar that is wa by wb at the start and wc by wd at the end, for legs that get thinner. The first
// of each pair goes along X. a and b are [x, y, z] and the bar is almost upright.
export function taper(c, a, b, [wa, wb], [wc, wd]) {
  const g = new T.BoxGeometry(1, 1, 1).toNonIndexed(),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) > 0,
      [ox, oy, oz] = up ? b : a;
    p.setXYZ(i, ox + p.getX(i) * (up ? wc : wa), oy, oz + p.getZ(i) * (up ? wd : wb));
  }
  g.computeVertexNormals();
  g.setIndex([...Array(p.count).keys()]);
  return put(g, c);
}
// A box of 1 m without the two faces that look along an axis, 0 for X, for pieces whose ends do not show
function sleeve(axis) {
  const g = new T.BoxGeometry(),
    all = [...g.index.array];
  g.setIndex(all.filter((_, i) => Math.floor(i / 12) !== axis));
  g.clearGroups();
  return g;
}
const post = sleeve(1), // upright
  tread = sleeve(2),
  wire = new T.CylinderGeometry(0.62, 0.62, 1, 3, 1, true),
  up = new T.Vector3(0, 1, 0);
// Bar w thick from a to b, as beam() but without its ends. The thin ones have three sides.
export function rod(c, a, b, w) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b),
    way = to.clone().sub(from),
    { x, y, z } = from.add(to).multiplyScalar(0.5),
    m = box(x, y, z, w, way.length(), w, c, null, w > 0.055 ? post : wire);
  m.quaternion.setFromUnitVectors(up, way.normalize());
  return m;
}
// Round bar from a to b
export function pipe(c, a, b, r) {
  const m = beam(a, b, 2 * r, c);
  m.geometry = cylinder;
  return m;
}
// Handrail through [x, y, z] corners at floor level: two bars, a toe board and posts
export function handrail(points, c = zinc, { every = 1.9, high = 1.1, toe = true } = {}) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      n = Math.max(1, Math.round(long / every)),
      // The same point h metres higher
      over = ([x, y, z], h) => [x, y + h, z];
    rod(c, over(a, high), over(b, high), 0.05);
    rod(c, over(a, high * 0.55), over(b, high * 0.55), 0.04);
    if (toe) rod(c, over(a, 0.07), over(b, 0.07), 0.08);
    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      const [x, y, z] = a.map((v, j) => v + ((b[j] - v) * k) / n);
      box(x, y + high / 2, z, 0.05, high, 0.05, c, null, wire);
    }
  }
}
// Floor of a walkway: a grating with its edge beams
export const floor = (x, y, z, w, d, c = zinc) => box(x, y - 0.04, z, w, 0.08, d, c);
// Flight of stairs from a to b, [x, y, z] of the middle of the first and the last step
export function stairs(a, b, wide = 0.8, c = zinc, rails = true) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    run = Math.hypot(dx, dz),
    turn = Math.atan2(-dz, dx),
    n = Math.max(2, Math.round(Math.abs(b[1] - a[1]) / 0.27)),
    side = [((-dz / run) * wide) / 2, ((dx / run) * wide) / 2];
  for (const s of [-1, 1]) {
    // A point on this side of the walkway, h metres higher
    const at = ([x, y, z], h) => [x + side[0] * s, y + h, z + side[1] * s];
    rod(c, at(a, -0.02), at(b, -0.02), 0.09);
    if (!rails) continue;
    rod(c, at(a, 0.95), at(b, 0.95), 0.05);
    rod(c, at(a, 0.5), at(b, 0.5), 0.035);
    for (const k of [0.02, 0.35, 0.67, 0.98]) {
      const [x, y, z] = at(
        a.map((v, j) => v + (b[j] - v) * k),
        0,
      );
      box(x, y + 0.47, z, 0.045, 0.95, 0.045, c, null, wire);
    }
  }
  for (let i = 1; i < n; i++) {
    const k = i / n;
    box(
      a[0] + dx * k,
      a[1] + (b[1] - a[1]) * k,
      a[2] + dz * k,
      0.26,
      0.04,
      wide - 0.06,
      c,
      null,
      tread,
    ).rotation.y = turn;
  }
}
// Vertical ladder of `high` metres from its foot. `turn` is where its back looks.
export function ladder(x, y, z, high, turn = 0, c = zinc, cage = false) {
  const u = [Math.cos(turn), -Math.sin(turn)],
    out = [Math.sin(turn), Math.cos(turn)];
  for (const s of [-0.22, 0.22]) box(x + u[0] * s, y + high / 2, z + u[1] * s, 0.05, high, 0.05, c);
  for (let h = 0.3; h < high; h += 0.45) box(x, y + h, z, 0.42, 0.03, 0.03, c).rotation.y = turn;
  if (!cage) return;
  for (let h = 2.3; h <= high + 0.9; h += 1.1)
    for (const [s, w, d] of [
      [-0.34, 0.04, 0.7],
      [0.34, 0.04, 0.7],
    ])
      box(
        x + u[0] * s + out[0] * 0.35,
        y + h,
        z + u[1] * s + out[1] * 0.35,
        w,
        0.05,
        d,
        c,
      ).rotation.y = turn;
  for (const s of [-0.34, 0, 0.34])
    box(
      x + u[0] * s + out[0] * 0.7,
      y + (high + 3.2) / 2,
      z + u[1] * s + out[1] * 0.7,
      0.04,
      high - 1.4,
      0.04,
      c,
    );
}
const drumGeo = new T.CylinderGeometry(0.5, 0.5, 1, 18);
// Lays an upright cylinder of box() along the axis of `turn`: "x" leaves it along Z, and "z" along X
const lay = (m, turn) => {
  m.rotation[turn] = Math.PI / 2;
};
// Wheel of radius r on an axle along Z, with its rim around a hub of the colour `hub`
export function wheel(x, y, z, r, wide, hub) {
  lay(box(x, y, z, 2 * r, wide, 2 * r, tyre, null, drumGeo), "x");
  lay(box(x, y, z, 1.26 * r, wide + 0.05, 1.26 * r, rim, null, drumGeo), "x");
  lay(box(x, y, z, 0.86 * r, wide + 0.08, 0.86 * r, hub, null, cylinder), "x");
  lay(box(x, y, z, 0.4 * r, wide + 0.13, 0.4 * r, iron, null, cylinder), "x");
}
// Rope drum along X, or along Z with `turned`: the barrel and its two flanges
export function drum(x, y, z, r, long, turned = false, c = iron) {
  const turn = turned ? "x" : "z";
  lay(box(x, y, z, 2 * r, long, 2 * r, c, null, drumGeo), turn);
  for (const e of [-0.5, 0.5])
    lay(
      box(
        x + (turned ? 0 : e * long),
        y,
        z + (turned ? e * long : 0),
        2.4 * r,
        0.08,
        2.4 * r,
        0x59666d,
        null,
        drumGeo,
      ),
      turn,
    );
}
// Slanted black stripes over a square of 1 m that looks to +Z
const striped = (() => {
  const shapes = [],
    n = 5;
  for (let i = -n; i < n; i++) {
    // Strip between two parallel lines, cut to the square
    const u = i / n - 0.5 + 0.5 / n,
      w = 0.5 / n,
      // The part of an outline whose points pass keep(). cross() gives the point where an edge is
      // cut.
      cut = (list, keep, cross) => {
        const out = [];
        for (const [k, p] of list.entries()) {
          const q = list[(k + 1) % list.length];
          if (keep(p)) out.push(p);
          if (keep(p) !== keep(q)) out.push(cross(p, q));
        }
        return out;
      };
    let list = [
      [u, -0.5],
      [u + w, -0.5],
      [u + w + 1, 0.5],
      [u + 1, 0.5],
    ];
    // Point where the side from p to q crosses the abscissa v
    const at = (v) => (p, q) => [v, p[1] + ((q[1] - p[1]) * (v - p[0])) / (q[0] - p[0])];
    list = cut(list, (p) => p[0] >= -0.5, at(-0.5));
    if (list.length) list = cut(list, (p) => p[0] <= 0.5, at(0.5));
    if (list.length > 2) shapes.push(new T.Shape(list.map(([a, b]) => new T.Vector2(a, b))));
  }
  return new T.ShapeGeometry(shapes);
})();
// Yellow plate with black stripes, w by h, that looks to `turn` (0 is +Z)
export function hazard(x, y, z, w, h, turn = 0, thick = 0.08) {
  box(x, y, z, w, h, thick, warning).rotation.y = turn;
  const out = thick / 2 + 0.012,
    m = box(x + Math.sin(turn) * out, y, z + Math.cos(turn) * out, w, h, 1, black, null, striped);
  m.rotation.y = turn;
}
// Two bars between the ends of both girders, at each end of the crane, which hold its sign. `half` is
// where the girders look at each other and `out` how far from the legs, in metres.
export function board(front, back, low, high, half, out, c) {
  for (const z of [Math.max(front, back) + out, Math.min(front, back) - out])
    for (const y of [low + 0.35, high - 0.35]) box(0, y, z, 2 * half, 0.14, 0.12, c);
}
// Eight upright ropes 1 m long under the origin, on both sides of the sheaves at -x and x. hoist()
// stretches them.
export function plumb(x) {
  for (const a of [-x, x])
    for (const b of [-0.4, 0.4])
      for (const e of [-0.42, 0.42]) box(a + e, -0.5, b, 0.05, 1, 0.05, iron);
  return bake();
}
