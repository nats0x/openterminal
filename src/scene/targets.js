// What answers to a click besides the containers and the trucks: cranes, gate, train and ships.
// Cranes are found by the boxes around their legs and beams, so they are easy to hit from far away.
import { Box3, Vector3 } from "three";
import { boxIn } from "../model/motion.js";
import { gantries } from "./blocks.js";
import { quayCrane as built } from "./makers/quay.js";
import { craneOf } from "./makers/yard.js";
import { G } from "./plan.js";
import { railway } from "./rail.js";
import { vessels } from "./ships.js";
import { craneNow } from "./sts.js";

const ends = [-1, 1];
// Legs and beams of a portal crane that stands at x, with its legs at both z. `crane` is that of
// craneOf(): its legs are nearer to each other, with its rooms between them.
const portal = (x, sides, crane) => {
  const leg = crane?.leg ?? 7.4;
  const [z0, z1] = [...sides].sort((a, b) => a - b);
  return [
    ...ends.flatMap((d) =>
      [z0, z1].map((z) => [x + d * leg - 2, 0, z - 1.4, x + d * leg + 2, 16, z + 1.4]),
    ),
    ...ends.map((d) => [x + d * leg - 1.2, 15.6, z0, x + d * leg + 1.2, 19.5, z1]),
    ...(crane ? [z0, z1].map((z) => [x - leg, 0, z - 1.4, x + leg, 7, z + 1.4]) : []),
    ...[z0, z1].map((z) => [x - leg - 1, 15.6, z - 1.4, x + leg + 1, 19.5, z + 1.4]),
  ];
};
// Both sides of the girder of a quay crane, from the middle: those of a maker are all one target.
const { half } = built(G.plan.sts) ?? {},
  girders = G.plan.sts?.maker ? [[-half, half]] : ends.map((d) => [d * 8 - 1.4, d * 8 + 1.4]);
// The same for a quay crane, from the frame of its quay to the scene, as craneNow() says that it
// is.
const quayCrane = ({ ship }, { x, up }) =>
  [
    ...ends.flatMap((d) =>
      [-16.5, -2.5].map((z) => [x + d * 9.4 - 2.6, 0, z - 1.6, x + d * 9.4 + 2.6, 33, z + 1.6]),
    ),
    ...girders.map(([a, b]) => [x + a, 31, -32, x + b, 36.5, up ? 1 : 48]),
    ...(up ? girders.map(([a, b]) => [x + a, 33, -1, x + b, 81, 11]) : []),
    [x - 7.5, 31, -30, x + 7.5, 38, -18],
    [x - 9, 36, -5, x + 9, 52.5, -1],
  ].map((b) => boxIn(ship.frame, b));
const { x: gx, width, portal: gz } = G.gate,
  gate = [gx - width / 2 - 1, 0, gz - 15, gx + width / 2 + 1, 13.5, gz + 15];
// All of them, with the cranes as they are now. It makes new lists: it runs on a click and, at most
// once a frame, while the pointer moves.
const now = () => [
  { kind: "gate", boxes: [gate] },
  ...G.cranes.map((c, index) => ({ kind: "sts", index, boxes: quayCrane(c, craneNow(index)) })),
  ...gantries.map((block) => ({
    kind: "rtg",
    block,
    boxes: portal(
      block.craneX,
      [block.lane - block.dir * 6, block.lane + block.dir * (6.6 + 3 * block.rows)],
      craneOf(block),
    ).map((b) => boxIn(block.frame, b)),
  })), // from the frame of its block, with the lane and all the rows between its legs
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
