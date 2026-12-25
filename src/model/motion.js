// Frames and motion shared by all the quays. A frame is an origin and a turn: u runs along the
// quay, or towards the bow of a ship, and v towards the water. Muelle 1 has the identity, except
// in a chain of quays. place() takes a point of a frame to the world.
export const place = ({ x, z, angle }, u, v) => {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return { x: x + u * cos + v * sin, z: z - u * sin + v * cos, angle };
};
// The other way round: a point of the world in a frame.
export const within = ({ x, z, angle }, p) =>
  place({ x: 0, z: 0, angle: -angle }, p.x - x, p.z - z);
// Box around another one, [x0, y0, z0, x1, y1, z1], taken from a frame to the world.
export function boxIn(frame, [x0, y0, z0, x1, y1, z1]) {
  const a = place(frame, x0, z0),
    b = place(frame, x1, z1),
    c = place(frame, x0, z1),
    d = place(frame, x1, z0),
    xs = [a.x, b.x, c.x, d.x],
    zs = [a.z, b.z, c.z, d.z];
  return [Math.min(...xs), y0, Math.min(...zs), Math.max(...xs), y1, Math.max(...zs)];
}
// Soft start and end from 0 to 1. Speed and acceleration are 0 at both, and outside it stays still.
export const smooth = (u) => {
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (x * (6 * x - 15) + 10);
};
export const channel = 128, // centre of the fairway, between the moored ships and the breakwater
  shift = { out: 65, in: 75 }, // seconds of the sideways move with tugs
  tugLength = 24.5,
  accel = 0.08; // m/s² of a ship
const cruise = 11;
// Distance covered t seconds after setting off. Arrivals run it backwards.
export function sail(t) {
  if (t <= 0) return 0;
  const ramp = cruise / accel;
  return t < ramp ? (accel * t * t) / 2 : (cruise * ramp) / 2 + cruise * (t - ramp);
}
