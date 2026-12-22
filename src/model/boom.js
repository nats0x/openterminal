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
// Joint and end of a stay. The joint drops towards the hinge as the boom goes up, and both links
// end up folded along the boom.
export function stayAt({ z, upper }, angle) {
  const lower = Math.hypot(held - mast.y, z - mast.z) - upper,
    end = onBoom(held, z, angle),
    gap = Math.hypot(end.y - mast.y, end.z - mast.z),
    [ey, ez] = [(end.y - mast.y) / gap, (end.z - mast.z) / gap],
    along = (gap * gap + upper * upper - lower * lower) / (2 * gap),
    out = Math.sqrt(Math.max(0, upper * upper - along * along));
  return { joint: { y: mast.y + ey * along - ez * out, z: mast.z + ez * along + ey * out }, end };
}
