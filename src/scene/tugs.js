import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tugLength, tugsAt } from "../model/calls.js";
import { shell } from "./hull.js";
import { bake, beam, box, cylinder, dark, steel, tinted, white, yellow } from "./kit.js";
import { port } from "./plan.js";
import { scene } from "./stage.js";

const navy = 0x16324a,
  rubber = 0x1b1d1f,
  red = 0xc2352b;
// Azimuth stern drive tug with its bow towards +X: full bow with a sheer, low working deck
// aft, fender all around, wheelhouse with windows on every side and two funnels.
function tug() {
  const end = tugLength / 2 - 0.5,
    half = 4.6,
    steps = Array.from({ length: 17 }, (_, i) => -Math.cos((i * Math.PI) / 16));
  const breadth = (u) =>
      half *
      (u > 0.3
        ? Math.sqrt(1 - ((u - 0.3) / 0.7) ** 2)
        : 1 - (0.3 * Math.max(0, -u - 0.7) ** 1.2) / 0.24),
    rail = (u) => 1.5 + 1.9 * Math.max(0, (u + 0.1) / 1.1) ** 2,
    at = (u, v, s) => [
      u * end * (0.87 + 0.13 * v),
      -1.6 + (rail(u) + 1.6) * v,
      s * breadth(u) * (0.78 + 0.22 * v ** 0.6),
    ];
  const { patch, geometry } = shell();
  for (const s of [-1, 1]) {
    const side = steps.map((u) => [0, 0.3, 0.45, 0.7, 1].map((v) => at(u, v, s)));
    patch(side, (y) => (y < -0.3 ? 0x9c3a2a : navy), s > 0);
    patch(
      side.map((r) => r.slice(-2)),
      0xd8d2c0,
      s < 0,
    );
  }
  patch(
    [0, 0.3, 0.7, 1].map((v) => [-1, 1].map((s) => at(-1, v, s))),
    navy,
  );
  patch(
    steps.map((u) => [-1, 1].map((s) => [u * end * 0.98, rail(u) - 0.9, s * breadth(u) * 0.95])),
    0x7f3b30,
  );
  // Rubber fender along the rail, doubled at the bow
  const line = [...steps.map((u) => [u, -1]), ...steps.toReversed().map((u) => [u, 1])];
  const roll = (points, r, drop) => {
    const curve = new T.CatmullRomCurve3(
      points.map(([u, s]) => {
        const [x, y, z] = at(u, 1, s);
        return new T.Vector3(x * 1.01, y - drop, z * 1.02);
      }),
    );
    box(0, 0, 0, 1, 1, 1, rubber, null, new T.TubeGeometry(curve, points.length * 2, r, 6));
  };
  roll(line, 0.42, 0.25);
  roll(
    line.filter(([u]) => u > 0.35),
    0.4,
    1.15,
  );
  for (let x = -7.5; x < 4; x += 2.6)
    for (const s of [-1, 1])
      box(x, 0.35, s * (half - 0.05), 1.2, 0.4, 1.2, rubber, null, cylinder).rotation.x =
        Math.PI / 2;
  // Deckhouse, wheelhouse and mast
  box(0.6, 2.05, 0, 8.6, 3, 5.8, white);
  box(0.6, 3.6, 0, 9.2, 0.16, 6.4, white);
  for (const s of [-1, 1]) {
    for (let x = -1.5; x < 4.6; x += 1.7) box(x, 2.6, s * 2.92, 0.6, 0.7, 0.06, dark);
    box(2, 4.6, s * 3.1, 6, 0.07, 0.07, white);
    for (let x = -1; x < 5.1; x += 1.5) box(x, 4.1, s * 3.1, 0.07, 1, 0.07, white);
    box(-3.4, 3, s * 2.2, 2, 4.8, 1.5, red);
    beam([-3.2, 5.2, s * 2.2], [-3.4, 6.5, s * 2.2], 0.7, rubber);
    beam([-3.4, 6.3, s * 2.2], [-4.5, 7.6, s * 2.2], 0.65, rubber);
  }
  box(5.1, 4.1, 0, 0.07, 1, 6.2, white);
  const eight = (r0, r1) => new T.CylinderGeometry(r1, r0, 1, 8).rotateY(Math.PI / 8);
  box(1.2, 4.5, 0, 1, 1.8, 1, white, null, eight(2.2, 2.2));
  box(1.2, 6.2, 0, 1, 1.6, 1, 0x22323d, null, eight(2.2, 2.6));
  box(1.2, 7.1, 0, 1, 0.25, 1, white, null, eight(2.8, 2.6));
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) * Math.PI) / 4,
      [c, s] = [Math.cos(a), Math.sin(a)];
    beam([1.2 + 2.22 * c, 5.4, 2.22 * s], [1.2 + 2.62 * c, 7, 2.62 * s], 0.22, white);
  }
  box(0.4, 9.8, 0, 0.28, 5.2, 0.28, white);
  for (const [y, w] of [
    [8.6, 1.6],
    [9.8, 2.4],
    [11.2, 1.4],
  ])
    box(0.4, y, 0, 0.16, 0.16, w, white);
  box(1.5, 7.95, 0, 0.3, 1.6, 0.3, white);
  box(1.5, 8.8, 0, 0.3, 0.25, 2.6, white);
  box(2.6, 7.5, 1.1, 0.8, 0.6, 0.5, yellow);
  // Winches and towing bitts
  for (const [x, y, w] of [
    [6.8, 2.6, 2.6],
    [-6.6, 1.7, 2],
  ]) {
    box(x, y, 0, 1.9, w, 1.9, steel, null, cylinder).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) box(x, y - 0.3, s * (w / 2 + 0.15), 2.2, 2, 0.25, dark);
  }
  for (const [x, y] of [
    [8.9, 2.7],
    [-9, 1.4],
  ]) {
    for (const s of [-1, 1]) box(x, y, s * 0.8, 0.45, 1.9, 0.45, dark);
    box(x, y + 0.9, 0, 0.5, 0.45, 2.2, dark);
  }
  const parts = bake().toNonIndexed();
  parts.deleteAttribute("uv");
  return mergeGeometries([geometry(), parts]);
}
// Two per berth, and two more for the last one when it is on Muelle 2.
const count = port.berths.reduce((n, b) => n + tugsAt(port, b, 0).length, 0),
  tugs = new T.InstancedMesh(tug(), tinted, count);
tugs.castShadow = tugs.receiveShadow = true;
tugs.frustumCulled = false;
tugs.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(tugs);
const o = new T.Object3D();
export function updateTugs(t) {
  for (const b of port.berths)
    for (const [k, p] of tugsAt(port, b, t).entries()) {
      const i = b.index * 2 + k;
      o.position.set(p.x, -2.1 + 0.08 * Math.sin(t * 1.6 + i), p.z);
      // The bow faces the ship.
      o.rotation.set(0.015 * Math.sin(t * 1.3 + i), Math.PI / 2 + p.angle, 0);
      o.updateMatrix();
      tugs.setMatrixAt(i, o.matrix);
    }
  tugs.instanceMatrix.needsUpdate = true;
}
