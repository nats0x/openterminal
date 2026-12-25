import * as T from "three";
import { facade, walls } from "./facades.js";
import { scene } from "./stage.js";

// Builds with few triangles: walls between two outlines, roofs and bars, all in one mesh.

const tint = new T.Color();
// Corners of a rectangle of w by d around x, z, in the order of prism(). With `cut` they are
// chamfered, that many metres.
export function rect(w, d, x = 0, z = 0, cut = 0) {
  const [a, b] = [w / 2, d / 2];
  if (!cut)
    return [
      [x - a, z + b],
      [x + a, z + b],
      [x + a, z - b],
      [x - a, z - b],
    ];
  return [
    [x - a + cut, z + b],
    [x + a - cut, z + b],
    [x + a, z + b - cut],
    [x + a, z - b + cut],
    [x + a - cut, z - b],
    [x - a + cut, z - b],
    [x - a, z - b + cut],
    [x - a, z + b - cut],
  ];
}
// Ellipse of w by d with n corners. `power` over 2 makes it squarer.
export function oval(w, d, n = 16, x = 0, z = 0, power = 2) {
  const bent = (v) => Math.sign(v) * Math.abs(v) ** (2 / power);
  return Array.from({ length: n }, (_, i) => {
    const a = (-(i + 0.5) * 2 * Math.PI) / n;
    return [x + (bent(Math.cos(a)) * w) / 2, z + (bent(Math.sin(a)) * d) / 2];
  });
}
// The outline `list` turned by `angle` and scaled around x, z
export function warp(list, angle, scale = 1, x = 0, z = 0) {
  const [c, s] = [Math.cos(angle) * scale, Math.sin(angle) * scale];
  return list.map(([u, v]) => [x + (u - x) * c + (v - z) * s, z - (u - x) * s + (v - z) * c]);
}

// What it returns builds until close(), which adds the mesh to `parent`. Heights are in metres over
// the ground and outlines are convex, clockwise as seen on the plan with Z down.
export function mason(parent = scene) {
  const pos = [],
    normal = [],
    tone = [],
    wear = [],
    glow = [],
    index = [];
  let ox = 0,
    oz = 0,
    cos = 1,
    sin = 0,
    seeds = 0;
  // One corner, in the frame of at()
  function corner(x, y, z, nx, ny, nz, u, v, style, seed, shine) {
    pos.push(ox + x * cos + z * sin, y, oz - x * sin + z * cos);
    normal.push(nx * cos + nz * sin, ny, -nx * sin + nz * cos);
    wear.push(u, v, style, seed);
    tone.push(tint.r, tint.g, tint.b);
    glow.push(shine);
  }
  // Four corners [x, y, z] anticlockwise as seen from outside, the first two below
  function face(p, q, r, s, color, { style = 0, u = 1, v = 1, seed = 0, shine = [0, 0] } = {}) {
    const n = pos.length / 3,
      a = q.map((k, i) => k - p[i]),
      b = s.map((k, i) => k - p[i]),
      c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      l = Math.hypot(...c) || 1,
      way = c.map((k) => k / l);
    tint.set(color);
    corner(...p, ...way, 0, 0, style, seed, shine[0]);
    corner(...q, ...way, u, 0, style, seed, shine[0]);
    corner(...r, ...way, u, v, style, seed, shine[1]);
    corner(...s, ...way, 0, v, style, seed, shine[1]);
    index.push(n, n + 1, n + 2);
    // The last two are the same in a triangle.
    if (r !== s) index.push(n, n + 2, n + 3);
  }
  // Flat or sloping roof over an outline whose height is top(x, z)
  function lid(list, top, color, style = 0) {
    const n = pos.length / 3,
      [a, b, c] = [list[0], list[1], list.at(-1)].map(([x, z]) => [x, top(x, z), z]),
      [p, q] = [b, c].map((k) => k.map((v, i) => v - a[i])),
      way = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
      l = Math.hypot(...way) || 1;
    tint.set(color);
    for (const [x, z] of list)
      corner(x, top(x, z), z, ...way.map((v) => v / l), x / 3, z / 3, style, 0, 0);
    for (let i = 1; i < list.length - 1; i++) index.push(n, n + i, n + i + 1);
  }
  // Walls from the outline `list` at y0 up to y1, or to the outline `to` with the same corners.
  // `bay` and `floor` are the metres of each window, `top` moves the upper edge of a corner x, z by
  // some metres, `cap` is the colour of the roof, or null, and `rim` the height of its parapet.
  // `share` of the windows, from 0 to 1, are lit by night, and `shine` floodlights the wall from its
  // foot to its top. `smooth` rounds the corners.
  function prism(
    list,
    y0,
    y1,
    {
      to = list,
      style = "plain",
      color = 0xffffff,
      bay = 3.4,
      floor = 3.4,
      top = null,
      cap = 0xb9bdba,
      rim = 0,
      share = 0,
      shine = [0, 0],
      smooth = false,
      seed = null,
    } = {},
  ) {
    if (seed === null) seeds = (seeds + 0.618) % 1;
    const own = seed ?? seeds,
      rows = Math.max(1, Math.round((y1 - y0) / floor)),
      layer = facade[style],
      start = Math.floor(own * 16),
      edge = (x, z) => y1 + (top ? top(x, z) : 0),
      light = share ? [-share, -share] : shine,
      n = list.length,
      // Outward way of the wall that leaves corner i
      out = list.map(([x, z], i) => {
        const [p, q] = list[(i + 1) % n],
          l = Math.hypot(p - x, q - z) || 1;
        return [-(q - z) / l, (p - x) / l];
      });
    tint.set(color);
    let u = start;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n,
        [a, b, c, d] = [list[i], list[k], to[k], to[i]],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (long < 0.05) continue;
      const wide =
          style === "plain" ? 1 : smooth ? long / bay : Math.max(1, Math.round(long / bay)),
        [ya, yb] = [edge(...d), edge(...c)],
        // A wall that leans looks up or down as well
        lean =
          ((a[0] + b[0] - c[0] - d[0]) * out[i][0] + (a[1] + b[1] - c[1] - d[1]) * out[i][1]) / 2,
        rise = (ya + yb) / 2 - y0 || 1,
        up = lean / Math.hypot(lean, rise),
        flat = Math.sqrt(1 - up * up),
        at = pos.length / 3,
        ways = smooth
          ? [i, k].map((e) => {
              const [p, q] = [out[(e + n - 1) % n], out[e]],
                l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1;
              return [(p[0] + q[0]) / l, (p[1] + q[1]) / l];
            })
          : [out[i], out[i]];
      const put = ([x, z], y, w, s, v, shine) =>
        corner(x, y, z, w[0] * flat, up, w[1] * flat, s, v, layer, own, shine);
      put(a, y0, ways[0], u, start, light[0]);
      put(b, y0, ways[1], u + wide, start, light[0]);
      put(c, yb, ways[1], u + wide, start + (rows * (yb - y0)) / (y1 - y0), light[1]);
      put(d, ya, ways[0], u, start + (rows * (ya - y0)) / (y1 - y0), light[1]);
      index.push(at, at + 1, at + 2, at, at + 2, at + 3);
      u += wide;
    }
    if (cap === null) return;
    if (!rim) return lid(to, edge, cap);
    // Its inner side is seen from above.
    lid(to, (x, z) => edge(x, z) - rim, cap);
    for (let i = 0; i < n; i++) {
      const [a, b] = [to[(i + 1) % n], to[i]];
      face(
        [a[0], edge(...a) - rim, a[1]],
        [b[0], edge(...b) - rim, b[1]],
        [b[0], edge(...b), b[1]],
        [a[0], edge(...a), a[1]],
        color,
      );
    }
  }
  // Box w along X, h tall from y and d along Z, turned by `angle` around x, z. It has no underside.
  function block(x, y, z, w, h, d, color, options = {}) {
    const { angle = 0, ...rest } = options;
    prism(warp(rect(w, d, x, z), angle, 1, x, z), y, y + h, { color, cap: color, ...rest });
  }
  // Roof with two slopes and its ridge along X or, with `turned`, along Z. The gables take `gable`.
  function gable(x, y, z, w, h, d, color, end = 0xe9e4d8, turned = false) {
    const [a, b] = turned ? [d / 2, w / 2] : [w / 2, d / 2],
      at = (u, v, k) => (turned ? [x + v, y + k, z - u] : [x + u, y + k, z + v]),
      look = { style: facade.roof, u: a, v: Math.hypot(b, h) / 2 };
    face(at(-a, b, 0), at(a, b, 0), at(a, 0, h), at(-a, 0, h), color, look);
    face(at(a, -b, 0), at(-a, -b, 0), at(-a, 0, h), at(a, 0, h), color, look);
    for (const e of [-1, 1]) {
      const p = at(e * (a - 0.35), e * b, 0),
        q = at(e * (a - 0.35), -e * b, 0),
        r = at(e * (a - 0.35), 0, h);
      face(p, q, r, r, end);
    }
  }
  // Half a barrel along X, w long and d wide, h tall
  function vault(x, y, z, w, h, d, color, end = 0xdfe3e2, parts = 8, turned = false) {
    const at = (u, v, k) => (turned ? [x + v, y + k, z - u] : [x + u, y + k, z + v]),
      arc = Array.from({ length: parts + 1 }, (_, i) => {
        const a = (i * Math.PI) / parts;
        return [(Math.cos(a) * d) / 2, Math.sin(a) * h];
      });
    for (let i = 0; i < parts; i++) {
      const [p, q] = [arc[i], arc[i + 1]];
      face(at(-w / 2, ...p), at(w / 2, ...p), at(w / 2, ...q), at(-w / 2, ...q), color);
      for (const e of [-1, 1]) {
        const [s, t] = e > 0 ? [q, p] : [p, q],
          rim = at((e * w) / 2, ...t);
        face(at((e * w) / 2, 0, 0), at((e * w) / 2, ...s), rim, rim, end);
      }
    }
  }
  // Dome of diameter d and height h
  function dome(x, y, z, d, h, color, options = {}, n = 16, rings = 4) {
    for (let k = 0; k < rings; k++) {
      const [a, b] = [k, k + 1].map((v) => (v * Math.PI) / 2 / rings),
        size = (v) => Math.max(0.01, d * Math.cos(v));
      prism(oval(size(a), size(a), n, x, z), y + h * Math.sin(a), y + h * Math.sin(b), {
        to: oval(size(b), size(b), n, x, z),
        color,
        cap: null,
        smooth: true,
        ...options,
      });
    }
  }
  const [from, way, side, over] = [0, 1, 2, 3].map(() => new T.Vector3());
  // Bar from a to b, r metres from its middle to its corners, with n sides. Its ends are open unless
  // `ends` gives them a colour
  function rod(a, b, r, color, { n = 4, shine = [0, 0], thin = r, ends = null } = {}) {
    from.set(...a);
    way
      .set(...b)
      .sub(from)
      .normalize();
    side.set(0, 1, 0);
    if (Math.abs(way.y) > 0.99) side.set(1, 0, 0);
    side.cross(way).normalize();
    over.crossVectors(way, side);
    const at = pos.length / 3;
    tint.set(color);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * 2 * Math.PI) / n,
        [c, s] = [Math.cos(t), Math.sin(t)],
        w = [0, 1, 2].map((k) => side.getComponent(k) * c + over.getComponent(k) * s);
      corner(...a.map((v, k) => v + w[k] * r), ...w, 0, 0, 0, 0, shine[0]);
      corner(...b.map((v, k) => v + w[k] * thin), ...w, 0, 0, 0, 0, shine[1]);
      const j = (i + 1) % n;
      index.push(
        at + 2 * i,
        at + 2 * j,
        at + 2 * j + 1,
        at + 2 * i,
        at + 2 * j + 1,
        at + 2 * i + 1,
      );
    }
    if (ends === null) return;
    const ring = (p, w) =>
      Array.from({ length: n }, (_, i) => {
        const t = ((i + 0.5) * 2 * Math.PI) / n;
        return p.map(
          (v, k) =>
            v + w * (side.getComponent(k) * Math.cos(t) + over.getComponent(k) * Math.sin(t)),
        );
      });
    for (const [list, turn] of [
      [ring(a, r), 1],
      [ring(b, thin), 0],
    ])
      for (let i = 1; i < n - 1; i++) {
        const [p, q] = turn ? [list[i], list[i + 1]] : [list[i + 1], list[i]];
        face(list[0], p, q, q, ends);
      }
  }
  return {
    block,
    dome,
    face,
    gable,
    lid,
    prism,
    rod,
    vault,
    // Everything that `draw` builds takes x, z as its origin and turns by `angle`
    at(x, z, angle, draw) {
      const before = [ox, oz, cos, sin];
      [ox, oz] = [before[0] + x * cos + z * sin, before[1] - x * sin + z * cos];
      const turn = Math.atan2(sin, cos) + angle;
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      draw();
      [ox, oz, cos, sin] = before;
    },
    // Where a place of the current frame is on the ground
    spot: (x, z) => [ox + x * cos + z * sin, oz - x * sin + z * cos],
    close() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(tone, 3));
      g.setAttribute("wear", new T.Float32BufferAttribute(wear, 4));
      g.setAttribute("glow", new T.Float32BufferAttribute(glow, 1));
      g.setIndex(index);
      const m = new T.Mesh(g, walls);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    },
  };
}
