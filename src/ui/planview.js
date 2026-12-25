// How the plan is looked at: { x, z, k, turn, tilt }, with the point of the ground in the middle of the
// canvas, the pixels of a metre, and how far it is turned and leans back, in radians. Only numbers here.

// With `size`, the canvas in CSS pixels
export function sight({ x, z, k, turn, tilt }, [w, h]) {
  const [c, s, f] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt)],
    // Metres on the ground of some pixels across and down
    ground = (dx, dy) => {
      const [a, b] = [dx / k, dy / (k * f)];
      return [a * c + b * s, b * c - a * s];
    };
  return {
    ground,
    // Where a metre of height goes on the ground, for brush()
    up: [-Math.tan(tilt) * s, -Math.tan(tilt) * c],
    // For setTransform(), with `ratio` pixels of the canvas in one of CSS
    matrix: (ratio) =>
      [
        ...[k * c, k * s * f, -k * s, k * c * f],
        w / 2 - k * (c * x - s * z),
        h / 2 - k * f * (s * x + c * z),
      ].map((v) => v * ratio),
    // Pixel where a point is seen, y metres up
    seen(px, pz, y = 0) {
      const [dx, dz] = [px - x, pz - z];
      return [
        w / 2 + k * (c * dx - s * dz),
        h / 2 + k * (f * (s * dx + c * dz) - Math.sin(tilt) * y),
      ];
    },
    // Point of the ground under a pixel
    under(sx, sy) {
      const [dx, dz] = ground(sx - w / 2, sy - h / 2);
      return [x + dx, z + dz];
    },
  };
}
// The view with that turn and that tilt where a box of the ground, with things up to `high` metres on it,
// fills the canvas but for `room` pixels on every side
export function fitted([x0, z0, x1, z1], [w, h], { turn, tilt, high, room }) {
  const [c, s, f] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt)],
    [wide, deep] = [x1 - x0, z1 - z0],
    up = Math.sin(tilt) * high,
    k = Math.min(
      (w - 2 * room) / (Math.abs(c) * wide + Math.abs(s) * deep),
      (h - 2 * room) / (f * (Math.abs(s) * wide + Math.abs(c) * deep) + up),
    ),
    // Half of the height goes over the middle.
    lift = up / 2 / f;
  return { x: (x0 + x1) / 2 - lift * s, z: (z0 + z1) / 2 - lift * c, k, turn, tilt };
}
