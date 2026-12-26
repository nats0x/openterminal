// Shapes of 1 m that the buildings share, since each one is a draw call for all of them, and the
// glass that goes around a curve. Everything is as in site.js.
import * as T from "three";
import { noise } from "../../model/noise.js";
import { graphite } from "../gates/parts.js";
import { box } from "../kit.js";
import { pane, rooms } from "./site.js";

export const round = new T.CylinderGeometry(0.5, 0.5, 1, 24),
  flare = new T.CylinderGeometry(0.72, 0.45, 1, 24),
  ball = new T.SphereGeometry(0.5, 14, 10);
// An outline of the wall that looks to +v, 1 m deep
const outline = (points) =>
  new T.ExtrudeGeometry(new T.Shape(points.map(([u, y]) => new T.Vector2(u, y))), {
    depth: 1,
    bevelEnabled: false,
  }).translate(0, 0, -0.5);
// Triangle on its base, half a circle on its base and half a square, tall on the left
export const gable = outline([
    [-0.5, -0.5],
    [0.5, -0.5],
    [0, 0.5],
  ]),
  vault = outline(
    Array.from({ length: 13 }, (_, i) => [
      Math.cos((i * Math.PI) / 12) / 2,
      Math.sin((i * Math.PI) / 12) - 0.5,
    ]),
  ),
  ramp = outline([
    [-0.5, 0.5],
    [-0.5, -0.5],
    [0.5, -0.5],
  ]);
// Pyramid on a square base
export const spire = new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
// Roof of two slopes on a base of w by d at y, `h` metres tall, with its ridge along u or, with
// `turned`, along v
export function pitched(u, y, v, w, h, d, c, turned = false) {
  const m = box(u, y + h / 2, v, turned ? w : d, h, turned ? d : w, c, null, gable);
  if (!turned) m.rotation.y = Math.PI / 2;
}
// Point of an ellipse of w by d around u, v, `out` metres off it. `t` goes from the front to the
// right.
export const onCurve = (u, v, w, d, t, out = 0) => [
  u + Math.sin(t) * (w / 2 + out),
  v + Math.cos(t) * (d / 2 + out),
];
// Glass in n flat panes around an ellipse, from y0 to y1, with a post between them
export function drumGlass(u, v, w, d, y0, y1, n, key, { cells = rooms.office, c = graphite } = {}) {
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => (k * 2 * Math.PI) / n),
      [p, q] = onCurve(u, v, w, d, a, 0.03);
    pane(
      onCurve(u, v, w, d, a),
      onCurve(u, v, w, d, b),
      y0,
      y1,
      cells[Math.floor(cells.length * noise("vuelta", key, y0.toFixed(1), i))],
    );
    box(p, (y0 + y1) / 2, q, 0.1, y1 - y0, 0.14, c).rotation.y = a;
  }
}
// A window with its frame for each bay and each of the n floors of a wall from a to b, [u, v] with
// the outside in front. `look(k, j, m)` says how the one of a floor and a bay is, or null where the
// wall is blind: how high its `sill` is, its `cell` and whether it ends in an `arch`.
export function holes(
  a,
  b,
  y,
  n,
  high,
  key,
  { bay = 3, wide = 1.9, c = 0xf4f1ea, look = () => ({}) },
) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    m = Math.max(1, Math.round((long - 0.8) / bay)),
    [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    turn = Math.atan2(-dv, du),
    half = Math.min(wide / 2, long / m / 2 - 0.3),
    at = (s, o) => [a[0] + du * s - dv * o, a[1] + dv * s + du * o];
  for (let k = 0; k < n; k++)
    for (let j = 0; j < m; j++) {
      const o = look(k, j, m);
      if (!o) continue;
      const { sill = 1, arch = false, cell = Math.floor(5 * noise("sala", key, k, j)) } = o,
        s = ((j + 0.5) / m) * long,
        y0 = y + k * high + sill,
        y1 = y + (k + 1) * high - 0.4 - (arch ? half * 0.8 : 0),
        [p, q] = at(s, 0.05);
      box(p, (y0 + y1) / 2, q, 2 * half + 0.36, y1 - y0 + 0.36, 0.12, c).rotation.y = turn;
      pane(at(s - half, 0.13), at(s + half, 0.13), y0, y1, cell);
      if (arch)
        box(p, y1 + half / 2 + 0.16, q, 2 * half + 0.36, half, 0.12, c, null, vault).rotation.y =
          turn;
    }
}
