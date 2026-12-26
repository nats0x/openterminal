// Flat shapes as lists of points [x, z], in either sense and without repeating the first one.

// Square metres of a shape
export const sizeOf = (points) =>
  Math.abs(
    points.reduce((s, [x, z], i) => {
      const [u, w] = points[(i + 1) % points.length];
      return s + x * w - u * z;
    }, 0),
  ) / 2;
// Box around it, [x0, z0, x1, z1]
export function frameOf(points) {
  const [xs, zs] = [0, 1].map((k) => points.map((p) => p[k]));
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}
// The corners of a box
export const cornersOf = ([a, b, c, d]) => [
  [a, b],
  [c, b],
  [c, d],
  [a, d],
];
// Whether a point is inside a shape
export function inside(points, x, z) {
  let odd = false;
  for (const [i, [a, b]] of points.entries()) {
    const [c, d] = points[(i + 1) % points.length];
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) odd = !odd;
  }
  return odd;
}
// Part of a convex shape that is inside another one, also convex. It may have no points.
export function common(a, b) {
  const turn = b.reduce((s, [x, z], i) => {
    const [u, w] = b[(i + 1) % b.length];
    return s + x * w - u * z;
  }, 0);
  let out = a;
  for (let i = 0; i < b.length && out.length; i++) {
    const [x, z] = b[i],
      [u, w] = b[(i + 1) % b.length],
      // Above 0 on the inner side of this edge
      deep = ([p, q]) => ((u - x) * (q - z) - (w - z) * (p - x)) * Math.sign(turn);
    out = out.flatMap((p, k) => {
      const q = out[(k + 1) % out.length],
        [m, n] = [deep(p), deep(q)],
        cut = m / (m - n);
      return [
        ...(m >= 0 ? [p] : []),
        ...(m >= 0 !== n >= 0 ? [[p[0] + cut * (q[0] - p[0]), p[1] + cut * (q[1] - p[1])]] : []),
      ];
    });
  }
  return out;
}
// Smallest convex shape with some points inside
export function wrap(points) {
  const list = points.toSorted((p, q) => p[0] - q[0] || p[1] - q[1]),
    // One half of the outline, from one end of the list to the other
    side = (from) => {
      const out = [];
      for (const p of from) {
        while (out.length > 1) {
          const [[a, b], [c, d]] = out.slice(-2);
          if ((c - a) * (p[1] - b) - (d - b) * (p[0] - a) > 0) break;
          out.pop();
        }
        out.push(p);
      }
      return out.slice(0, -1);
    };
  return [...side(list), ...side(list.toReversed())];
}
// A shape cut along Z at each of its corners: convex pieces from left to right and, of those one
// above the other, the furthest inland first. The corners of each one go round from its low left.
export function slabs(points) {
  const xs = [...new Set(points.map((p) => p[0]))].sort((a, b) => a - b),
    edges = points.map((p, i) => [p, points[(i + 1) % points.length]].sort((a, b) => a[0] - b[0]));
  return xs.slice(1).flatMap((b, i) => {
    const a = xs[i];
    if (b - a < 1e-6) return [];
    const at = ([[x0, z0], [x1, z1]], x) =>
        x === x0 ? z0 : x === x1 ? z1 : z0 + ((x - x0) * (z1 - z0)) / (x1 - x0),
      ends = edges
        .filter(([p, q]) => p[0] <= a && q[0] >= b)
        .map((e) => [at(e, a), at(e, b)])
        .sort((p, q) => p[0] + p[1] - q[0] - q[1]);
    return Array.from({ length: ends.length >> 1 }, (_, k) => {
      const [low, high] = [ends[2 * k], ends[2 * k + 1]];
      return [
        [a, low[0]],
        [b, low[1]],
        [b, high[1]],
        [a, high[0]],
      ];
    });
  });
}
// Whether two segments cross or touch, given by their ends
export function crossed([a, b], [c, d]) {
  // Side of the line from p to q where r is
  const side = (p, q, r) =>
      Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])),
    // Whether r, on the line from p to q, is between them
    on = (p, q, r) =>
      Math.min(p[0], q[0]) <= r[0] &&
      r[0] <= Math.max(p[0], q[0]) &&
      Math.min(p[1], q[1]) <= r[1] &&
      r[1] <= Math.max(p[1], q[1]);
  const [e, f, g, h] = [side(a, b, c), side(a, b, d), side(c, d, a), side(c, d, b)];
  return (
    (e !== f && g !== h) ||
    (!e && on(a, b, c)) ||
    (!f && on(a, b, d)) ||
    (!g && on(c, d, a)) ||
    (!h && on(c, d, b))
  );
}
