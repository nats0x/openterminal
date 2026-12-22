// What answers to a click besides the containers: cranes, gate, train and ships. Cranes are
// found by the boxes around their legs and beams, so they are easy to hit from far away.
import { Box3, Vector3 } from "three";
import { boxIn } from "../model/motion.js";
import { gantries } from "./blocks.js";
import { G } from "./plan.js";
import { railway } from "./rail.js";
import { vessels } from "./ships.js";

const ends = [-1, 1];
// Legs and beams of a portal crane that stands at x, with its legs at both z.
const portal = (x, sides) => {
  const [z0, z1] = [...sides].sort((a, b) => a - b);
  return [
    ...ends.flatMap((d) =>
      [z0, z1].map((z) => [x + d * 7.4 - 2, 0, z - 1.4, x + d * 7.4 + 2, 16, z + 1.4]),
    ),
    ...ends.map((d) => [x + d * 7.4 - 1.2, 15.6, z0, x + d * 7.4 + 1.2, 19.5, z1]),
    ...[z0, z1].map((z) => [x - 8.4, 15.6, z - 1.4, x + 8.4, 19.5, z + 1.4]),
  ];
};
const quayCrane = ({ x, ship }) =>
  [
    ...ends.flatMap((d) =>
      [-16.5, -2.5].map((z) => [x + d * 9.4 - 2.6, 0, z - 1.6, x + d * 9.4 + 2.6, 33, z + 1.6]),
    ),
    ...ends.map((d) => [x + d * 8 - 1.4, 31, -32, x + d * 8 + 1.4, 36.5, 48]),
    [x - 7.5, 31, -30, x + 7.5, 38, -18],
    [x - 9, 36, -5, x + 9, 52.5, -1],
  ].map((b) => boxIn(ship.frame, b));
const { x: gx, width, portal: gz } = G.gate;
const fixed = [
  ...G.cranes.map((c, index) => ({ kind: "sts", index, boxes: quayCrane(c) })),
  { kind: "gate", boxes: [[gx - width / 2 - 1, 0, gz - 15, gx + width / 2 + 1, 13.5, gz + 15]] },
];
const now = () => [
  ...fixed,
  ...gantries.map((block) => ({
    kind: "rtg",
    block,
    boxes: portal(block.craneX, [
      block.lane - block.dir * 6,
      block.lane + block.dir * (6.6 + 3 * block.rows),
    ]).map((b) => boxIn(block.frame, b)),
  })),
  ...(railway ? [{ kind: "rail", boxes: portal(railway.crane.x, G.rail.legs) }] : []),
];
const box = new Box3(),
  point = new Vector3();
// The nearest one in front of the ray, with its distance.
export function targetAt(ray) {
  let best = null;
  for (const { boxes, ...target } of now())
    for (const [x0, y0, z0, x1, y1, z1] of boxes) {
      box.min.set(x0, y0, z0);
      box.max.set(x1, y1, z1);
      if (!ray.ray.intersectBox(box, point)) continue;
      const distance = point.distanceTo(ray.ray.origin);
      if (!best || distance < best.distance) best = { ...target, distance, point: point.clone() };
    }
  const seen = vessels.filter((v) => v.pose),
    meshes = seen.flatMap((v) => v.body.children.filter((o) => o.isMesh));
  const hit = ray.intersectObjects([...meshes, ...(railway?.bodies ?? [])], false)[0];
  if (!hit || (best && best.distance < hit.distance)) return best;
  const vessel = seen.find((v) => v.body === hit.object.parent);
  return { kind: vessel ? "ship" : "rail", vessel, distance: hit.distance, point: hit.point };
}
