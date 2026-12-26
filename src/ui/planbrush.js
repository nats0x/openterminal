// Brush for a plan with heights. The context is already in metres, X and Z of the terminal. `up` is where
// a metre of height goes on the ground: nowhere from right above, and away from the eye when the plan
// leans back. So a roof is its box moved, and a wall is what is left between both.
import { cornersOf } from "../model/polygon.js";

const tones = new Map();
// A "#rrggbb" colour times `by`: darker under 1
export function tone(color, by) {
  const key = `${color} ${by}`;
  if (!tones.has(key))
    tones.set(
      key,
      `#${[1, 3, 5]
        .map((i) => Math.min(255, Math.round(parseInt(color.slice(i, i + 2), 16) * by)))
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")}`,
    );
  return tones.get(key);
}
// Metres that a shadow goes on the ground for each metre of height, whatever way the plan is turned
const cast = [0.42, 0.3],
  far = Math.hypot(...cast);

// `px` is one CSS pixel in metres and `ratio` the pixels of the canvas in one of CSS. With `quick` it leaves
// out what is only seen on a still plan.
export function brush(g, { px = 1, ratio = 1, up = [0, 0], quick = false }) {
  const lean = Boolean(up[0] || up[1]),
    // Where there is a text already, as [left, top, right, bottom] in CSS pixels
    taken = [];
  // Of the frame in use: its origin and angle, and both vectors as seen from it
  let at = { x: 0, z: 0, c: 1, s: 0 },
    rise = up,
    sun = cast,
    shade = [];
  // A point of the frame in the terminal
  const world = (u, v) => [at.x + u * at.c + v * at.s, at.z - u * at.s + v * at.c];
  // Draws in the frame of a quay, of a turned block or of a building
  function within({ x, z, angle }, draw) {
    const was = [at, rise, sun],
      [c, s] = [Math.cos(angle), Math.sin(angle)],
      [ox, oz] = world(x, z),
      seen = ([a, b]) => [a * c - b * s, a * s + b * c];
    at = { x: ox, z: oz, c: at.c * c - at.s * s, s: at.s * c + at.c * s };
    rise = seen(rise);
    sun = seen(sun);
    g.save();
    g.translate(x, z);
    g.rotate(-angle);
    draw();
    g.restore();
    [at, rise, sun] = was;
  }
  // Boxes go as [x0, z0, x1, z1]. This one is flat, y metres up.
  function flat([a, b, c, d], color, y = 0) {
    g.fillStyle = color;
    g.fillRect(a + rise[0] * y, b + rise[1] * y, c - a, d - b);
  }
  // Closed shape through some points, y metres up
  function shape(points, color, y = 0) {
    g.fillStyle = color;
    g.beginPath();
    for (const [x, z] of points) g.lineTo(x + rise[0] * y, z + rise[1] * y);
    g.fill();
  }
  // How bright a wall is, by the way it looks
  const light = (nx, nz) => 0.8 - (0.15 * (nx * sun[0] + nz * sun[1])) / far;
  // The walls of a box that the eye sees, as { axis, at, from, to, by }: along X at a Z, or the other way
  function walls([a, b, c, d]) {
    const list = [];
    if (Math.abs(rise[1]) > 0.02) {
      const n = rise[1] < 0 ? 1 : -1;
      list.push({ axis: "x", at: n > 0 ? d : b, from: a, to: c, by: light(0, n), n });
    }
    if (Math.abs(rise[0]) > 0.02) {
      const n = rise[0] < 0 ? 1 : -1;
      list.push({ axis: "z", at: n > 0 ? c : a, from: b, to: d, by: light(n, 0), n });
    }
    return list;
  }
  // Part of one of those walls, from u0 to u1 along it and from y0 to y1 up
  function patch({ axis, at: k }, u0, u1, y0, y1, color) {
    const [rx, rz] = rise;
    g.fillStyle = color;
    g.beginPath();
    for (const [u, y] of [
      [u0, y0],
      [u1, y0],
      [u1, y1],
      [u0, y1],
    ])
      g.lineTo((axis === "x" ? u : k) + rx * y, (axis === "x" ? k : u) + rz * y);
    g.fill();
  }
  // Box from y0 to y1. `more` gets each wall to draw on it.
  function prism(box, y0, y1, roof, side = roof, more) {
    if (lean)
      for (const w of walls(box)) {
        patch(w, w.from, w.to, y0, y1, tone(side, w.by));
        more?.(w);
      }
    flat(box, roof, y1);
  }
  // Leaves the shadow of a box for later, as drawing them all at once does not add one to another
  function shadow([a, b, c, d], y1, y0 = 0) {
    const [x, z] = sun,
      corners = [
        [a, b],
        [c, b],
        [c, d],
        [a, d],
      ],
      // The corner that the sun meets first
      i = z >= 0 ? (x >= 0 ? 0 : 1) : x < 0 ? 2 : 3,
      spot = (k, y) => {
        const [u, v] = corners[(i + k) % 4];
        return world(u + x * y, v + z * y);
      };
    shade.push([spot(0, y0), spot(1, y0), spot(1, y1), spot(2, y1), spot(3, y1), spot(3, y0)]);
  }
  // Draws the shadows that were waiting, y metres up, in whatever frame is in use
  function shadows(color, y = 0) {
    g.fillStyle = color;
    g.beginPath();
    for (const points of shade) {
      for (const [i, [x, z]] of points.entries()) {
        const [dx, dz] = [x - at.x, z - at.z],
          u = dx * at.c - dz * at.s + rise[0] * y,
          v = dx * at.s + dz * at.c + rise[1] * y;
        if (i) g.lineTo(u, v);
        else g.moveTo(u, v);
      }
      g.closePath();
    }
    g.fill();
    shade = [];
  }
  // The pixel of CSS where a point is seen, y metres up
  function pixel(u, v, y = 0) {
    const m = g.getTransform(),
      [x, z] = [u + rise[0] * y, v + rise[1] * y];
    return [(m.a * x + m.c * z + m.e) / ratio, (m.b * x + m.d * z + m.f) / ratio];
  }
  // The pixels of the canvas that a box covers with things up to `high` metres: [left, top, right, bottom]
  function reach([a, b, c, d], high) {
    const seen = [a, c].flatMap((x) => [b, d].flatMap((z) => [0, high].map((y) => pixel(x, z, y)))),
      [xs, ys] = [0, 1].map((i) => seen.map((p) => p[i] * ratio));
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  // Runs `draw` with the context in CSS pixels, with 0, 0 on one of them and turned by `angle`
  function upright([x, y], draw, angle = 0) {
    const [c, s] = [ratio * Math.cos(angle), ratio * Math.sin(angle)];
    g.save();
    g.setTransform(c, s, -s, c, x * ratio, y * ratio);
    draw();
    g.restore();
  }
  // Text that keeps its size on screen, centred at u, v, y metres up. From right above it goes along the
  // frame, and never upside down. It is only written if it fits in `space` metres and, with `alone`,
  // where there is no other one: that is what comes back. With `back` it goes on a plate of that colour.
  function write(
    text,
    u,
    v,
    { y = 0, size = 12, color = "#142d40", space = Infinity, back, weight = 620, alone },
  ) {
    g.font = `${weight} ${size}px Archivo, Arial, sans-serif`;
    const { a, b } = g.getTransform(),
      wide = g.measureText(text).width + (back ? 10 : 0),
      [x, z] = pixel(u, v, y),
      [w, h] = [wide / 2, size * 0.72];
    // The font is in pixels, whatever the context measures in.
    if (wide - 2 > space / px) return false;
    let angle = lean ? 0 : Math.atan2(b, a);
    if (angle > Math.PI / 2 - 0.01) angle -= Math.PI;
    if (angle < -Math.PI / 2 - 0.01) angle += Math.PI;
    const [c, s] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))],
      [dx, dy] = [w * c + h * s, w * s + h * c],
      box = [x - dx, z - dy, x + dx, z + dy];
    if (
      alone &&
      taken.some((o) => o[0] < box[2] && o[2] > box[0] && o[1] < box[3] && o[3] > box[1])
    )
      return false;
    taken.push(box);
    upright(
      [x, z],
      () => {
        if (back) {
          g.fillStyle = back;
          g.beginPath();
          g.roundRect(-w, -h, wide, 2 * h, 4);
          g.fill();
        }
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = color;
        g.fillText(text, 0, size * 0.06);
      },
      angle,
    );
    return true;
  }
  return {
    ...{ g, px, lean, quick, look: { px, ratio, up, quick } },
    ...{ within, flat, shape, walls, patch, prism, shadow, shadows },
    ...{ pixel, reach, upright, write },
    // Where a metre of height goes in the frame in use
    get rise() {
      return rise;
    },
  };
}
// Orders some solids, each with its `box` on the ground, so that the eye finds the far ones first. Two of
// them never share ground, so one side or the other keeps them apart: one of the box or, when it is at
// an angle, of the `shape` inside it.
export function farFirst(list, [ux, uz]) {
  // Unit vectors across the sides of a piece, and how far it goes along one of them
  const across = ({ shape }) =>
      (shape ? [0, 1] : []).map((i) => {
        const [[a, b], [c, d]] = [shape[i], shape[i + 1]],
          long = Math.hypot(c - a, d - b);
        return [(d - b) / long, (a - c) / long];
      }),
    span = ({ shape, box }, [nx, nz]) => {
      const all = (shape ?? cornersOf(box)).map(([x, z]) => x * nx + z * nz);
      return [Math.min(...all), Math.max(...all)];
    };
  // Whether a is behind b
  const behind = (a, b) => {
      const [[a0, b0, a1, b1], [c0, d0, c1, d1]] = [a.box, b.box];
      return (
        (a1 <= c0 + 0.1 && ux < -0.02) ||
        (a0 >= c1 - 0.1 && ux > 0.02) ||
        (b1 <= d0 + 0.1 && uz < -0.02) ||
        (b0 >= d1 - 0.1 && uz > 0.02) ||
        [...across(a), ...across(b)].some((n) => {
          const up = ux * n[0] + uz * n[1],
            [[p0, p1], [q0, q1]] = [span(a, n), span(b, n)];
          return (p1 <= q0 + 0.1 && up < -0.02) || (p0 >= q1 - 0.1 && up > 0.02);
        })
      );
    },
    out = [],
    seen = new Set();
  function visit(s) {
    if (seen.has(s)) return;
    seen.add(s);
    for (const o of list) if (o !== s && !behind(s, o) && behind(o, s)) visit(o);
    out.push(s);
  }
  for (const s of list) visit(s);
  return out;
}
