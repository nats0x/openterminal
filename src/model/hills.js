// The hills over the two tunnels that leave the port, for the tracks and for the frontage road. Each one
// has a frame of its own: 0, 0 is the middle of the threshold of its portal and v goes outwards.

const splay = Math.tan(0.28); // metres that the wings of a portal come forward for each one to a side

// From 1 at 0 to 0 at 1, straight in between and with both ends rounded
function slope(d) {
  const q = 0.2,
    v = Math.min(1, Math.max(0, d)),
    k = 2 * q * (1 - q);
  if (v < q) return 1 - (v * v) / k;
  return v > 1 - q ? (1 - v) ** 2 / k : 1 - (v - q / 2) / (1 - q);
}
// A hill whose portal is at x, z, turned by `angle`. The opening is 2 * `half` metres wide, straight up
// to `spring` and with an arch of `arch` metres over it. The flat top goes `long` metres inwards, and from
// there the ground goes down to `foot` in `fall` metres.
function hill({ x, z, angle = 0, half, spring, arch, long, fall, foot }) {
  const high = spring + arch + 2.3,
    flat = half + 2.2, // half of the top
    run = 1.6 * high, // metres of its slopes
    wide = flat + run, // from the middle to its edge
    back = long + fall,
    [cos, sin] = [Math.cos(angle), Math.sin(angle)],
    // Where it ends in front, u metres to a side
    front = (u) => Math.max(0, Math.abs(u) - flat) * splay,
    // Its height at u metres to a side and v outwards, so that inside v is negative
    at = (u, v) => {
      const side = (high + 0.15) * slope((Math.abs(u) - flat) / run) - 0.15,
        tail = foot + (high - foot) * slope((-v - long) / fall),
        near = Math.max(0, 3 - Math.abs(side - tail));
      return Math.min(side, tail) - (near * near) / 12;
    };
  return {
    ...{ x, z, angle, half, spring, arch, high, flat, run, wide, back, front, at },
    // Height of the ground at a place of the scene: 0 where there is no hill, and null in front of its
    // portal, where nothing else may stand
    over(px, pz) {
      const [dx, dz] = [px - x, pz - z],
        [u, v] = [dx * cos - dz * sin, dx * sin + dz * cos];
      if (Math.abs(u) > wide || v > front(u) + 7 || v < -back) return 0;
      return v > front(u) - 2 ? null : Math.max(0, at(u, v));
    },
  };
}
// Those of a terminal: `rail`, by the water, which is null without tracks, and `road`, at the foot of the
// mountain
export function hillsOf(G) {
  const { rail } = G,
    [a, b] = rail ? [Math.min(...rail.lineX), Math.max(...rail.lineX)] : [],
    half = (b - a) / 2 + 3.9,
    arch = Math.min(6.3, half + 1);
  return {
    // As tall as the wires need, whatever its width
    rail:
      rail &&
      hill({
        ...{ x: (a + b) / 2, z: rail.tunnel, half, arch, spring: 8.6 - arch },
        ...{ long: 22, fall: 27, foot: -4 },
      }),
    road: hill({
      ...{ x: -G.half - 62, z: G.gate.fence - 86, angle: Math.PI / 2 },
      ...{ half: 6.4, arch: 5.2, spring: 1.6, long: 14, fall: 34, foot: -0.4 },
    }),
  };
}
