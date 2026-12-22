// Frames and motion shared by both quays. A frame is an origin and a turn: u runs along the
// quay, or towards the bow of a ship, and v towards the water. Muelle 1 has the identity.
export const place = ({ x, z, angle }, u, v) => {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return { x: x + u * cos + v * sin, z: z - u * sin + v * cos, angle };
};
export const smooth = (u) => {
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (x * (6 * x - 15) + 10);
};
export const channel = 128, // centre of the fairway, between the moored ships and the breakwater
  shift = { out: 65, in: 75 }, // seconds of the sideways move with tugs
  tugLength = 15,
  tugHome = 210; // by the breakwater
const accel = 0.08,
  cruise = 11;
// Distance covered t seconds after setting off. Arrivals run it backwards.
export function sail(t) {
  if (t <= 0) return 0;
  const ramp = cruise / accel;
  return t < ramp ? (accel * t * t) / 2 : (cruise * ramp) / 2 + cruise * (t - ramp);
}
