import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tugLength, tugsAt } from "../model/calls.js";
import { coastOf } from "../model/coast.js";
import { tugBase } from "../model/tugs.js";
import { shell } from "./hull.js";
import { bake, beam, box, cylinder, dark, flush, steel, tinted, white, yellow } from "./kit.js";
import { G, port } from "./plan.js";
import { lamps, scene } from "./stage.js";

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
// Their pontoon, off the coast to the west of the terminal, with a jetty to the land
function pontoon({ x, wide, z0, z1, z }) {
  const deck = -1.2,
    middle = (z0 + z1) / 2,
    long = z1 - z0,
    hut = (z[0] + z[1]) / 2;
  box(x, deck - 0.9, middle, wide, 1.8, long, 0x9aa5a8);
  box(x, deck + 0.02, middle, wide - 0.5, 0.06, long - 0.5, 0x6f6a5c);
  for (const s of [-1, 1]) {
    box(x + s * (wide / 2 - 0.12), deck + 0.1, middle, 0.24, 0.2, long, yellow);
    for (let v = z0 + 3; v < z1 - 1; v += 5)
      box(x + s * (wide / 2 + 0.3), deck - 0.55, v, 0.6, 1.5, 1.3, rubber);
    for (const at of z)
      for (const u of [-10, 10]) {
        box(x + s * 1.4, deck + 0.35, at + u, 0.45, 0.7, 0.45, dark, null, cylinder);
        box(x + s * 1.4, deck + 0.72, at + u, 0.75, 0.14, 0.75, dark, null, cylinder);
        // Mooring lines, slack enough for the swell
        if (s > 0) beam([x + 1.4, deck + 0.6, at + u], [x + 5, 0.1, at + 0.75 * u], 0.12, 0xc3aa82);
      }
  }
  // Guide piles at both ends
  for (const v of [z0 + 0.6, z1 - 0.6]) {
    box(x, 0, v, 0.9, 7, 0.9, steel, null, cylinder);
    box(x, 3.6, v, 1.1, 0.4, 1.1, yellow, null, cylinder);
  }
  // Hut and lamp
  box(x, deck + 1.35, hut - 9, 2.4, 2.6, 4.4, white);
  box(x, deck + 2.75, hut - 9, 2.8, 0.2, 4.8, navy);
  box(x, deck + 1.6, hut - 6.77, 1.1, 1, 0.08, dark);
  for (const s of [-1, 1]) box(x + s * 1.22, deck + 1.7, hut - 9, 0.06, 0.9, 2.6, dark);
  box(x, deck + 3, hut + 7, 0.16, 6, 0.16, steel, null, cylinder);
  box(x, deck + 6, hut + 7, 0.5, 0.2, 1.4, lamps);
  // Jetty on piles: north from the pontoon, clear of the water where the tugs turn, and then
  // west to the coast, where it ends in a small yard with the office of the tug company.
  const corner = z[1] - 52,
    land = coastOf(G)(corner) - 16,
    top = 1.1,
    from = z0 + 1;
  const ramp = box(
    x,
    (top + deck) / 2 + 0.1,
    from - 7,
    1.8,
    0.16,
    Math.hypot(14, top - deck),
    steel,
  );
  ramp.rotation.x = Math.atan2(top - deck, 14);
  const walk = (x0, x1, za, zb) =>
    box((x0 + x1) / 2, top - 0.2, (za + zb) / 2, x1 - x0, 0.5, zb - za, 0x9aa5a8);
  walk(x - 2, x + 2, corner - 2, from - 13.6);
  walk(land, x - 2, corner - 2, corner + 2);
  const rail = (x0, x1, za, zb) => {
    const w = Math.max(0.08, x1 - x0),
      d = Math.max(0.08, zb - za);
    for (const y of [0.6, 1.1]) box((x0 + x1) / 2, top + y, (za + zb) / 2, w, 0.08, d, steel);
    const n = Math.round(Math.max(w, d) / 4);
    for (let k = 0; k <= n; k++)
      box(x0 + ((x1 - x0) * k) / n, top + 0.55, za + ((zb - za) * k) / n, 0.09, 1.1, 0.09, steel);
  };
  rail(x + 1.9, x + 1.9, corner - 1.9, from - 13.6);
  rail(x - 1.9, x - 1.9, corner + 1.9, from - 13.6);
  rail(land + 14, x + 1.9, corner - 1.9, corner - 1.9);
  rail(land + 14, x - 1.9, corner + 1.9, corner + 1.9);
  for (let v = from - 16; v > corner; v -= 9)
    for (const s of [-1.5, 1.5]) box(x + s, -1.2, v, 0.6, 4.6, 0.6, steel, null, cylinder);
  for (let u = x - 8; u > land + 14; u -= 9)
    for (const s of [-1.5, 1.5]) box(u, -1.2, corner + s, 0.6, 4.6, 0.6, steel, null, cylinder);
  for (let u = x - 14; u > land + 10; u -= 28) {
    box(u, top + 2.6, corner - 1.7, 0.14, 5.2, 0.14, steel, null, cylinder);
    box(u, top + 5.2, corner - 1.1, 0.4, 0.18, 1.3, lamps);
  }
  // Yard on the land, with the office and two cars
  box(land - 14, 0.1, corner, 44, 2, 34, 0x8b979c);
  box(land - 20, 4, corner - 6, 20, 5.8, 11, white);
  box(land - 20, 7.1, corner - 6, 21, 0.5, 12, navy);
  box(land - 20, 4.4, corner - 0.46, 17, 1.6, 0.1, dark);
  for (const [k, paint] of [red, 0xd7dcde].entries()) {
    box(land - 8 + 5 * k, 1.75, corner + 9, 2, 0.9, 4.4, paint);
    box(land - 8 + 5 * k, 2.45, corner + 9.2, 1.7, 0.7, 2.3, dark);
  }
  flush();
}
// With real ships there are no manoeuvres to help with.
const tugs = new T.InstancedMesh(tug(), tinted, port.berths.length ? 4 : 0);
tugs.castShadow = tugs.receiveShadow = true;
tugs.frustumCulled = false;
tugs.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(tugs);
if (tugs.count) pontoon(tugBase(G));
const o = new T.Object3D();
export function updateTugs(t) {
  if (!tugs.count) return;
  for (const [i, p] of tugsAt(port, t).entries()) {
    // The swell depends on the place, since at their moorings they take each other's turn.
    const swell = 0.03 * (p.x + p.z);
    o.position.set(p.x, -2.1 + 0.08 * Math.sin(t * 1.6 + swell), p.z);
    o.rotation.set(0.015 * Math.sin(t * 1.3 + swell), Math.PI / 2 + p.angle, 0);
    o.updateMatrix();
    tugs.setMatrixAt(i, o.matrix);
  }
  tugs.instanceMatrix.needsUpdate = true;
}
