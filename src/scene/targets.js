// What answers to a click besides the containers and the trucks: cranes, gate, train and ships.
// Cranes are found by the boxes around their legs and beams, so they are easy to hit from far away.
import { Box3, Ray, Vector3 } from "three";
import { place, within } from "../model/motion.js";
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
// The same for a quay crane, as craneNow() says that it is
const quayCrane = ({ x, up }) => [
  ...ends.flatMap((d) =>
    [-16.5, -2.5].map((z) => [x + d * 9.4 - 2.6, 0, z - 1.6, x + d * 9.4 + 2.6, 33, z + 1.6]),
  ),
  ...girders.map(([a, b]) => [x + a, 31, -32, x + b, 36.5, up ? 1 : 48]),
  ...(up ? girders.map(([a, b]) => [x + a, 33, -1, x + b, 81, 11]) : []),
  [x - 7.5, 31, -30, x + 7.5, 38, -18],
  [x - 9, 36, -5, x + 9, 52.5, -1],
];
const gates = G.gates.map(({ x, width, portal: z }, index) => ({
    kind: "gate",
    index,
    boxes: [[x - width / 2 - 1, 0, z - 15, x + width / 2 + 1, 13.5, z + 15]],
  })),
  world = { x: 0, z: 0, angle: 0 };
// All of them, with the cranes as they are now and their boxes in the `frame` of their quay or of
// their block. It makes new lists: it runs on a click and, at most once a frame, while the pointer
// moves.
const now = () => [
  ...gates,
  ...G.cranes.map((c, index) => ({
    ...{ kind: "sts", index, frame: c.ship.frame },
    boxes: quayCrane(craneNow(index)),
  })),
  ...gantries.map((block) => ({
    ...{ kind: "rtg", block, frame: block.frame },
    boxes: portal(
      block.craneX,
      [block.lane - block.dir * 6, block.lane + block.dir * (6.6 + 3 * block.rows)],
      craneOf(block),
    ),
  })), // with the lane and all the rows between its legs
  ...(railway ? [{ kind: "rail", boxes: portal(railway.crane.x, G.rail.legs) }] : []),
];
const box = new Box3(),
  point = new Vector3(),
  sight = new Ray(); // the one of the pointer, as it is in a frame
// The nearest one in front of the ray, with its distance.
export function targetAt(ray) {
  let best = null;
  const { origin, direction } = ray.ray;
  for (const { boxes, frame = world, ...target } of now()) {
    const from = within(frame, origin),
      way = within({ ...world, angle: frame.angle }, direction);
    sight.origin.set(from.x, origin.y, from.z);
    sight.direction.set(way.x, direction.y, way.z);
    for (const [x0, y0, z0, x1, y1, z1] of boxes) {
      box.min.set(x0, y0, z0);
      box.max.set(x1, y1, z1);
      if (!sight.intersectBox(box, point)) continue;
      const distance = point.distanceTo(sight.origin);
      if (best && distance >= best.distance) continue;
      const { x, z } = place(frame, point.x, point.z);
      best = { ...target, distance, point: new Vector3(x, point.y, z) };
    }
  }
  const seen = vessels.filter((v) => v.pose),
    meshes = seen.flatMap((v) => v.body.children.filter((o) => o.isMesh));
  const hit = ray.intersectObjects([...meshes, ...(railway?.bodies ?? [])], false)[0];
  if (!hit || (best && best.distance < hit.distance)) return best;
  const vessel = seen.find((v) => v.body === hit.object.parent);
  return { kind: vessel ? "ship" : "rail", vessel, distance: hit.distance, point: hit.point };
}
