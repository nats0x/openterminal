// Limits of the blocks and the zones: a line on the ground and a low veil over it, in the colour of
// what they hold. The rack where somebody is plugging in is closed: red and hatched, with a dashed
// margin of one bay. A checkbox of the settings shows them.
import * as T from "three";
import { isCold, visitAt } from "../model/reefer.js";
import { gantries } from "./blocks.js";
import { group } from "./kit.js";
import { G } from "./plan.js";
import { coldZones } from "./zones.js";

const tones = { reefer: 0x2f8fff, imo: 0xff8a1f, zone: 0x9a7bff, block: 0xf2f7f9 },
  red = 0xff2f22,
  yellow = 0xffc21a,
  mint = 0x69ffdf, // the one of the route of an order
  hatched = 2; // strength that asks the shader for slanted stripes
const material = new T.ShaderMaterial({
  vertexShader: `attribute vec4 ink;varying vec4 vInk;varying vec3 vAt;
void main(){vInk=ink;vAt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec4 vInk;varying vec3 vAt;
void main(){float a=vInk.a;
if(a>1.5){if(fract((vAt.x+vAt.z)/3.2)>.4)discard;a=.6;}
gl_FragColor=vec4(vInk.rgb,a);
#include <colorspace_fragment>
}`,
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
});
const color = new T.Color();
// Geometry of a list of [four corners as [x, y, z, strength], colour]
function sheet(quads) {
  const position = [],
    ink = [],
    index = [];
  for (const [corners, tone] of quads) {
    const n = position.length / 3;
    color.setHex(tone);
    for (const [x, y, z, a] of corners) {
      position.push(x, y, z);
      ink.push(...color.toArray(), a);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("ink", new T.Float32BufferAttribute(ink, 4));
  g.setIndex(index);
  return g;
}
const low = 0.2; // m, over the paint of the ground
// Flat patch of a frame from u0, v0 to u1, v1
const patch = (at, [u0, v0, u1, v1], tone, a) => [
  [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ].map(([u, v]) => {
    const p = at(u, v);
    return [p.x, low, p.z, a];
  }),
  tone,
];
// The four sides of a box of a frame, as pairs of corners
const sides = ([u0, v0, u1, v1]) => [
  [u0, v0, u1, v0],
  [u1, v0, u1, v1],
  [u1, v1, u0, v1],
  [u0, v1, u0, v0],
];
// Line around a box of a frame, with a veil `high` metres tall that fades upwards
const around = (at, box, tone, high, wide = 0.4) =>
  sides(box).flatMap(([a, b, c, d]) => {
    const half = wide / 2,
      [p, q] = [at(a, b), at(c, d)];
    return [
      patch(
        at,
        [
          Math.min(a, c) - half,
          Math.min(b, d) - half,
          Math.max(a, c) + half,
          Math.max(b, d) + half,
        ],
        tone,
        0.95,
      ),
      [
        [
          [p.x, low, p.z, 0.5],
          [q.x, low, q.z, 0.5],
          [q.x, low + high, q.z, 0],
          [p.x, low + high, p.z, 0],
        ],
        tone,
      ],
    ];
  });
// Dashes along the sides of a box
const dashes = (at, box, tone) =>
  sides(box).flatMap(([a, b, c, d]) => {
    const long = Math.hypot(c - a, d - b),
      n = Math.max(1, Math.round(long / 3.4));
    return Array.from({ length: n }, (_, i) => {
      const [u, v] = [a + ((c - a) * (i + 0.5)) / n, b + ((d - b) * (i + 0.5)) / n],
        [w, h] = a === c ? [0.17, 1] : [1, 0.17];
      return patch(at, [u - w, v - h, u + w, v + h], tone, 0.95);
    });
  });
// Box of the rows of a block or of a zone of reefers between two points of its bays, from the edge of
// the truck lane to behind the last row, with the rows that a block may have in place of that lane
const over = (b, u0, u1, extra = 0) => {
  const [v0, v1] = [b.lane + b.dir * (extra ? -4.2 : 2.95), b.rowZ(b.rows - 1) + b.dir * 1.6].sort(
    (p, q) => p - q,
  );
  return [u0, v0, u1, v1];
};
// The whole of a block, and a zone with its frame
const whole = (b) =>
    over(b, ...(b.end ? [b.bays[0] - 6.6, b.bays.at(-1) + 6.6] : [b.x0 - 2, b.x1 + 2]), b.extra),
  zoned = ({ x, z, w, d }) => [
    (u, v) => ({ x: u, z: v }),
    [x - w / 2 + 0.3, z - d / 2 + 0.3, x + w / 2 - 0.3, z + d / 2 - 0.3],
  ];
const layer = group(),
  still = [
    ...gantries.flatMap((b) => around(b.at, whole(b), tones[b.cargo] ?? tones.block, 3)),
    // The rows of reefers at the ends of a block
    ...gantries
      .filter((b) => b.cold && b.racks)
      .flatMap((b) =>
        [-1, 1].flatMap((d) => {
          const cold = b.bays.filter(
            (_, i) => isCold(b, i) && (d < 0 ? i < b.cold.lo : i >= b.bays.length - b.cold.hi),
          );
          return cold.length
            ? around(b.at, over(b, cold[0] - 6.4, cold.at(-1) + 6.4), tones.reefer, 3)
            : [];
        }),
      ),
    ...G.zones
      .filter((z) => z.use !== "building")
      .flatMap((z) => around(...zoned(z), tones[z.use] ?? tones.zone, 3)),
  ],
  closed = new T.Mesh(new T.BufferGeometry(), material),
  stores = [...gantries, ...coldZones].filter((b) => b.racks?.length);
layer.visible = false;
layer.add(new T.Mesh(sheet(still), material), closed);
for (const m of layer.children) {
  m.frustumCulled = false;
  m.renderOrder = 5;
}
// The closed part of a block: a rack with its bays
function shut(b, rack) {
  const { u, bays } = b.racks[rack],
    ends = [u - 1.4, u + 1.4, ...bays.flatMap((i) => [b.bays[i] - 6.2, b.bays[i] + 6.2])],
    [u0, u1] = [Math.min(...ends), Math.max(...ends)],
    all = [b.bays[0] - 9.2, b.bays.at(-1) + 9.2],
    box = over(b, u0, u1);
  return [
    patch(b.at, box, red, hatched),
    ...around(b.at, box, red, 6, 0.5),
    ...dashes(b.at, over(b, Math.max(u0 - 13, all[0]), Math.min(u1 + 13, all[1])), yellow),
  ];
}
let known = "";
// Runs on every frame, with t in UTC seconds, and draws the closed racks again when they change.
export function updateLimits(t) {
  if (!layer.visible) return;
  const racks = stores.map((b) => visitAt(t, b)?.rack);
  if (racks.join() === known) return;
  known = racks.join();
  closed.geometry.dispose();
  closed.geometry = sheet(
    stores.flatMap((b, i) => (racks[i] === undefined ? [] : shut(b, racks[i]))),
  );
}
// The line around the block or the zone that a warning is about. It is seen without the others, and
// through the containers.
const marked = new T.Mesh(new T.BufferGeometry(), material.clone());
marked.material.depthTest = false;
marked.visible = marked.frustumCulled = false;
marked.renderOrder = 6;
group().add(marked);
// Draws that line, or takes it away without a name. It gives the middle of what it goes around and its
// longest side, in metres, or undefined if there is nothing with that name.
export function mark(name) {
  // A block with a crane at each end is two here, one after the other.
  const own = gantries.filter((b) => b.name.trim() === name),
    ends = own.map(whole),
    all = [Math.min, Math.min, Math.max, Math.max].map((f, i) => f(...ends.map((box) => box[i]))),
    boxes = own.length
      ? [[own[0].at, all]]
      : G.zones.filter((z) => z.name.trim() === name).map(zoned),
    points = boxes.flatMap(([at, box]) => sides(box).map(([u, v]) => at(u, v))),
    // From the first to the last of its points along an axis
    span = (k) => [Math.min, Math.max].map((f) => f(...points.map((p) => p[k])));
  marked.geometry.dispose();
  marked.geometry = sheet(boxes.flatMap(([at, box]) => around(at, box, mint, 12, 1.2)));
  marked.visible = points.length > 0;
  if (!points.length) return;
  const [[x0, x1], [z0, z1]] = [span("x"), span("z")];
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, long: Math.max(x1 - x0, z1 - z0) };
}
export { layer as limits };
