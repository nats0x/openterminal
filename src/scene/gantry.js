import * as T from "three";
import { bake, beam, box, cylinder, polished, rim, tyre, yellow } from "./kit.js";
import { fall, guide } from "./makers/reels.js";

const paint = 0xffffff, // replaced by the colour of each instance
  dark = 0x1f2f3b,
  steel = 0x76858d,
  cabinet = 0xe4e9ea,
  glass = 0x17394a;
const post = new T.CylinderGeometry(0.5, 0.72, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
post.computeVertexNormals();
post.setIndex([...Array(post.attributes.position.count).keys()]);

// The cable reel of the yard cranes on rails, in front of the legs of the lane, for reels.js
export const portalReel = {
  x: 4.2,
  y: 6.4,
  z: 7.45,
  R: 2.2,
  c: 0xd3dadb,
  hub: dark,
  side: 1,
  back: -1,
};
// Its lamps that flash, as `dome` in makers/yard.js
export const portalDome = [5, 3.37];
// Portal crane that runs along X with its trolley along Z. The same frame serves the rail crane and
// the yard cranes, on tyres or, if they are automatic, on rails. sides holds the Z of both rows of
// legs. `reeled` adds what holds the reel and its cable.
export function portal(sides, onRails = false, reeled = false) {
  const [front, back] = sides,
    mid = (front + back) / 2,
    span = Math.abs(front - back),
    inward = Math.sign(back - front),
    b = 7.4;
  for (const z of sides) {
    const out = z === front ? -inward : inward;
    box(0, 2.75, z, 2 * b + 1.6, 1.05, 1.05, paint);
    box(0, 3.32, z, 2 * b, 0.1, 1.2, steel);
    for (const d of [-1, 1]) {
      const x = d * b;
      box(x, 2.02, z, 4.3, 0.55, 0.9, dark);
      if (onRails)
        for (const w of [-1.65, -0.55, 0.55, 1.65]) {
          box(x + w, 0.72, z, 0.86, 0.34, 0.86, polished, null, cylinder).rotation.x = Math.PI / 2;
          box(x + w, 1.25, z, 0.5, 1.1, 0.7, dark);
        }
      else
        for (const w of [-1.25, 1.25]) {
          for (const e of [-0.42, 0.42])
            box(x + w, 0.95, z + e, 1.75, 0.6, 1.75, tyre, null, cylinder).rotation.x = Math.PI / 2;
          box(x + w, 0.95, z, 1.12, 1.48, 1.12, rim, null, cylinder).rotation.x = Math.PI / 2;
          box(x + w, 0.95, z, 0.62, 1.52, 0.62, yellow, null, cylinder).rotation.x = Math.PI / 2;
          box(x + w, 1.55, z, 0.4, 0.9, 0.3, dark);
        }
      box(x + d * 2.35, 1.95, z, 0.45, 0.75, 1.15, yellow);
      box(x + d * 2.62, 1.95, z, 0.12, 0.45, 0.8, dark);
      // Tapered leg with a flange and a haunch at the girder
      box(x, 9.6, z, 1.45, 12.7, 1.45, paint, null, post);
      box(x, 3.5, z, 1.7, 0.3, 1.7, steel);
      beam([x, 12.9, z], [x, 15.9, z + (z === front ? inward : -inward) * 3], 0.62, paint);
      beam([x, 13.6, z], [x - d * 2.6, 16.2, z], 0.5, paint);
    }
    // End tie and its handrail
    box(0, 16.75, z + out * 0.9, 2 * b + 1, 1.3, 0.8, paint);
    for (const h of [0.55, 1.05]) box(0, 17.4 + h, z + out * 1.2, 2 * b + 1, 0.06, 0.06, yellow);
    for (let x = -b; x <= b + 0.1; x += b / 3)
      box(x, 17.92, z + out * 1.2, 0.07, 1.1, 0.07, yellow);
  }
  for (const d of [-1, 1]) {
    const x = d * b,
      edge = d * 8.4,
      long = span + 2.6;
    box(x, 16.85, mid, 1.05, 1.8, long, paint);
    box(x, 17.8, mid, 1.35, 0.12, long, paint);
    box(x, 15.95, mid, 1.35, 0.12, long, paint);
    box(x, 17.93, mid, 0.14, 0.16, long - 1, steel);
    const ribs = Math.round(long / 3);
    for (let i = 0; i <= ribs; i++)
      box(x, 16.88, mid - long / 2 + (i * long) / ribs, 1.28, 1.72, 0.09, paint);
    // Walkway with handrail along each girder
    box(edge, 16.3, mid, 0.9, 0.08, long, steel);
    for (const h of [0.55, 1.05]) box(edge + d * 0.42, 16.3 + h, mid, 0.06, 0.06, long, yellow);
    for (let i = 0; i <= ribs; i++)
      box(edge + d * 0.42, 16.84, mid - long / 2 + (i * long) / ribs, 0.07, 1.1, 0.07, yellow);
  }
  // Stairs in five flights on the outside of a front leg
  const x = b + 1.35,
    rise = (16.3 - 3.4) / 5;
  for (let k = 0; k < 5; k++) {
    const y = 3.4 + rise * k,
      d = k % 2 ? 1 : -1,
      from = [x, y, front - d * 1.5],
      to = [x, y + rise, front + d * 1.5];
    for (const e of [-0.38, 0.38]) {
      beam([from[0] + e, from[1], from[2]], [to[0] + e, to[1], to[2]], 0.1, steel);
      beam([from[0] + e, from[1] + 1, from[2]], [to[0] + e, to[1] + 1, to[2]], 0.055, yellow);
    }
    for (let i = 1; i < 9; i++)
      box(x, y + (rise * i) / 9, front - d * (1.5 - (3 * i) / 9), 0.76, 0.05, 0.3, steel);
    box(x - 0.3, y + rise, front + d * 1.75, 1.5, 0.08, 0.75, steel);
    box(x + 0.4, y + rise + 0.5, front + d * 2.1, 0.06, 1, 0.06, yellow);
  }
  box(x - 0.5, 3.4, front + 1.7, 1.7, 0.08, 0.8, steel);
  // Electrical room on the front sill, power pack on the back one
  box(-1.2, 4.55, front, 6, 2.4, 1.5, cabinet);
  box(-1.2, 5.8, front, 6.2, 0.14, 1.7, steel);
  for (const u of [-3.2, -1.7, -0.2]) box(u, 4.5, front, 1.1, 1.6, 1.56, 0xbcc7ca);
  box(1.1, 4.35, front, 0.8, 1.95, 1.56, 0x9aa9ae);
  box(0.4, 4.5, back, 5.4, 2.3, 1.45, cabinet);
  for (let u = -1.8; u <= 2.6; u += 0.44) box(u, 4.5, back, 0.2, 1.7, 1.52, dark);
  box(2.4, 6.3, back, 0.28, 1.4, 0.28, dark, null, cylinder);
  box(-b + 1.6, 4, back, 0.9, 1.6, 0.9, yellow, null, cylinder).rotation.x = Math.PI / 2;
  box(b, 18.35, front, 0.35, 0.7, 0.35, 0xff8a1f, null, cylinder);
  if (reeled) {
    const { x: u, y } = portalReel;
    box(u, (3.3 + y) / 2, front, 0.7, y - 2.7, 0.7, paint);
    box(u, y, front + 0.6, 0.7, 0.7, 1.2, dark);
    guide(portalReel, [2.75, front + 0.4]);
    fall(portalReel, 1);
  }
  return bake();
}
// Trolley of the portal cranes: it rides on both girders, 2.35 m above the origin. `c` is the colour
// of its frame.
export function trolley(cab = true, c = yellow) {
  for (const d of [-1, 1]) {
    box(d * 7.4, 2.75, 0, 0.55, 0.65, 5.2, dark);
    for (const z of [-2, 2])
      box(d * 7.4, 2.45, z, 0.62, 0.3, 0.62, steel, null, cylinder).rotation.z = Math.PI / 2;
  }
  for (const z of [-2.2, 2.2]) box(0, 2.85, z, 14.8, 0.6, 0.45, c);
  box(0, 3.12, 0, 13.4, 0.1, 4.4, steel);
  for (const d of [-1, 1]) {
    box(d * 2.4, 3.85, 0, 1.35, 3.1, 1.35, dark, null, cylinder).rotation.z = Math.PI / 2;
    for (const e of [-1.6, 1.6]) box(d * 2.4 + e, 3.7, 0, 0.18, 1.3, 1.7, yellow);
    box(d * 5.3, 3.75, -0.9, 1.9, 1.2, 1.3, 0x2c6f8f);
    box(d * 4, 0.4, 0, 0.5, 0.7, 2.4, dark);
    box(d * 4, 1.7, 0, 0.18, 2.5, 0.18, steel);
  }
  box(5.3, 3.9, 1.2, 1.8, 1.5, 1.2, cabinet);
  if (!cab) {
    // Cameras and floodlights in place of the operator
    for (const d of [-1, 1]) box(d * 5.4, 1.9, 1.6, 0.5, 0.5, 0.7, dark);
    return bake();
  }
  // Operator's cab, hung clear of the load
  box(4.6, 1.5, 3.3, 0.16, 2.8, 0.16, steel);
  box(6.2, 1.5, 3.3, 0.16, 2.8, 0.16, steel);
  box(5.4, -0.9, 3.3, 2, 2.2, 1.9, cabinet);
  box(5.4, -1.15, 3.3, 2.05, 1.2, 1.95, glass);
  box(5.4, 0.25, 3.3, 2.25, 0.16, 2.15, steel);
  box(5.4, -2.02, 3.3, 2.1, 0.12, 2, dark);
  return bake();
}
