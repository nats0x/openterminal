// Boom of a ship-to-shore crane and its stays, in the plane of the crane: y up, z over the water.
export const hinge = { y: 33, z: 1 },
  mast = { y: 50.6, z: -3 },
  top = (80 * Math.PI) / 180; // when it is up
// Where each stay holds the boom, and the length of the link that hangs from the mast.
export const stays = [
  { z: 19, upper: 13.36 },
  { z: 32, upper: 12.36 },
  { z: 47, upper: 11.75 },
];
export const held = 34; // height of those points with the boom down

// A point of the boom once it has turned an angle.
export function onBoom(y, z, angle) {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)],
    [dy, dz] = [y - hinge.y, z - hinge.z];
  return { y: hinge.y + dy * cos + dz * sin, z: hinge.z - dy * sin + dz * cos };
}
// A stay from `head`, the top of a mast, to a point of the boom at that height and place with the
// boom down. Its upper link has the length that leaves the joint, when the boom is up, `over` metres
// above that point as the boom sees it: the lower link lies along the boom and the upper one goes
// back to the mast.
export function stay(head, y, z, over = 1) {
  const whole = Math.hypot(y - head.y, z - head.z),
    from = onBoom(head.y, head.z, -top), // the head as the raised boom sees it
    upper = (at) => Math.hypot(from.y - y - over, from.z - at);
  let [near, far] = [z - whole, z];
  for (let i = 0; i < 40; i++) {
    const at = (near + far) / 2;
    if (Math.hypot(over, z - at) + upper(at) > whole) near = at;
    else far = at;
  }
  return { head, y, z, over, upper: upper(far) };
}
// Joint and end of a stay. The joint drops towards the hinge as the boom goes up, and both links
// end up folded along the boom.
export function stayAt({ z, upper, y = held, head = mast }, angle) {
  const lower = Math.hypot(y - head.y, z - head.z) - upper,
    end = onBoom(y, z, angle),
    gap = Math.hypot(end.y - head.y, end.z - head.z),
    [ey, ez] = [(end.y - head.y) / gap, (end.z - head.z) / gap],
    along = (gap * gap + upper * upper - lower * lower) / (2 * gap),
    out = Math.sqrt(Math.max(0, upper * upper - along * along));
  return { joint: { y: head.y + ey * along - ez * out, z: head.z + ez * along + ey * out }, end };
}
