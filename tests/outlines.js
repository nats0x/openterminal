import { place, tugLength } from "../src/model/motion.js";

// Convex outlines, as lists of [x, z], and whether two of them meet.
const outline = (frame, points) =>
  points.map(([u, v]) => {
    const p = place(frame, u, v);
    return [p.x, p.z];
  });
// Rectangle between two corners of a frame
export const boxOf = (frame, u0, v0, u1, v1) =>
  outline(frame, [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ]);
// Place of a container of cargoAt() on the machine that has it, given the pose of that one
export const aboard = (p, pose) => {
  const angle = pose.box ?? pose.angle;
  return {
    ...p,
    ...pose,
    angle,
    x: pose.x + p.aside * Math.cos(angle),
    z: pose.z - p.aside * Math.sin(angle),
  };
};
export const hullOf = (pose, { stern, bow, beam, centre: c }) =>
  outline(pose, [
    [stern, c - beam / 2],
    [bow - 0.5 * beam, c - beam / 2],
    [bow, c - 2],
    [bow, c + 2],
    [bow - 0.5 * beam, c + beam / 2],
    [stern, c + beam / 2],
  ]);
export const tugOf = (g) =>
  outline(g, [
    [-4.6, -tugLength / 2],
    [4.6, -tugLength / 2],
    [4.6, tugLength / 2],
    [-4.6, tugLength / 2],
  ]);
export function meet(a, b) {
  if (Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) > 900) return false;
  for (const p of [a, b])
    for (const [i, [x, z]] of p.entries()) {
      const [u, w] = p[(i + 1) % p.length],
        along = (q) => (q[0] - x) * (w - z) - (q[1] - z) * (u - x),
        [ka, kb] = [a.map(along), b.map(along)];
      if (Math.max(...ka) < Math.min(...kb) || Math.max(...kb) < Math.min(...ka)) return false;
    }
  return true;
}
export const pilotOf = (g) =>
  outline(g, [
    [-2.4, -7],
    [2.4, -7],
    [2.4, 7],
    [-2.4, 7],
  ]);
