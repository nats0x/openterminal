import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { pilotsAt, tugLength, tugsAt } from "../model/calls.js";
import { serviceOf } from "../model/coast.js";
import { pilotBase } from "../model/pilot.js";
import { tugBase } from "../model/tugs.js";
import { shell } from "./hull.js";
import { bake, beam, box, cylinder, dark, flush, steel, tinted, white, yellow } from "./kit.js";
import { G, port } from "./plan.js";
import { lamps, scene } from "./stage.js";

const navy = 0x16324a,
  rubber = 0x1b1d1f,
  red = 0xc2352b;
// Azimuth stern drive tug with its bow towards +X: full bow with a sheer, low working deck
// aft, fender along the sides and the bow, wheelhouse with windows on every side and two funnels.
function tug() {
  const end = tugLength / 2 - 0.5,
    half = 4.6,
    steps = Array.from({ length: 17 }, (_, i) => -Math.cos((i * Math.PI) / 16));
  // Half the breadth at u, from -1 at the stern to 1 at the bow
  const breadth = (u) =>
      half *
      (u > 0.3
        ? Math.sqrt(1 - ((u - 0.3) / 0.7) ** 2)
        : 1 - (0.3 * Math.max(0, -u - 0.7) ** 1.2) / 0.24),
    // Height of the rail at u, from 1.5 m aft to 3.4 m at the bow
    rail = (u) => 1.5 + 1.9 * Math.max(0, (u + 0.1) / 1.1) ** 2,
    // Point of the side: v goes from 0, under the water, to 1 at the rail. s is the side, -1 or 1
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
  // Tube of rubber of radius r through points [u, side] of the rail, `drop` metres below it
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
  // Eight-sided block 1 m tall, with the radii of its base and its top and a flat side ahead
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
// Pilot boat with its bow towards +X, 14 m long: orange hull with a fender all around, the cabin
// amidships and a clear deck ahead with handrails, from where the pilot takes the ladder.
function launch() {
  const orangeHull = 0xf26a1b,
    half = 2.1,
    steps = Array.from({ length: 13 }, (_, i) => -1 + i / 6),
    // Half of the breadth at u, from -1 at the stern to 1 at the bow
    breadth = (u) => half * (u > 0.1 ? Math.sqrt(1 - ((u - 0.1) / 0.9) ** 2.4) : 1),
    // Height of the gunwale at u
    rail = (u) => 1.15 + 0.75 * Math.max(0, u) ** 2,
    // Point of the hull at u, a fraction v of its height, on the side s
    at = (u, v, s) => [
      u * 6.7 * (0.86 + 0.14 * v),
      -0.7 + (rail(u) + 0.7) * v,
      s * breadth(u) * (0.7 + 0.3 * v ** 0.5),
    ];
  const { patch, geometry } = shell();
  for (const s of [-1, 1]) {
    const side = steps.map((u) => [0, 0.35, 0.7, 1].map((v) => at(u, v, s)));
    patch(side, (y) => (y < 0.05 ? 0x1c2a33 : orangeHull), s > 0);
    patch(
      side.map((r) => r.slice(-2)),
      orangeHull,
      s < 0,
    );
  }
  patch(
    [0, 0.5, 1].map((v) => [-1, 1].map((s) => at(-1, v, s))),
    orangeHull,
  );
  patch(
    steps.map((u) => [-1, 1].map((s) => [u * 6.55, rail(u) - 0.25, s * breadth(u) * 0.96])),
    0x77868c,
  );
  const line = [...steps.map((u) => [u, -1]), ...steps.toReversed().map((u) => [u, 1])],
    curve = new T.CatmullRomCurve3(
      line.map(([u, s]) => {
        const [x, y, z] = at(u, 1, s);
        return new T.Vector3(x * 1.01, y - 0.12, z * 1.03);
      }),
    );
  box(0, 0, 0, 1, 1, 1, rubber, null, new T.TubeGeometry(curve, 60, 0.2, 6));
  // Cabin with windows all around, leaning ahead, and its roof
  box(-1.4, 1.75, 0, 5.6, 1.5, 2.9, white);
  box(-1, 2.95, 0, 4.4, 0.9, 2.7, 0x22323d);
  box(-1.1, 3.5, 0, 5, 0.2, 3.1, white);
  for (const s of [-1, 1]) {
    for (const x of [-3.2, -1.7, -0.2, 1.2])
      beam([x, 2.5, s * 1.37], [x + 0.1, 3.42, s * 1.32], 0.14, white);
    // PILOT on both sides, stroke by stroke, so that it needs no texture of its own
    const font = { P: "111101111100100", I: "111010010010111", L: "100100100100111" };
    font.O = "111101101101111";
    font.T = "111010010010010";
    for (const [k, c] of [..."PILOT"].entries())
      for (const [i, on] of [...font[c]].entries())
        if (on === "1")
          box(
            -1.4 + s * (0.72 * (k - 2) + 0.17 * ((i % 3) - 1)),
            2.12 - 0.17 * Math.floor(i / 3),
            s * 1.46,
            0.17,
            0.17,
            0.04,
            navy,
          );
    // Handrail of the deck, open where the pilot steps over
    for (const y of [0.55, 1])
      beam([1.9, 1.05 + y, s * 1.7], [4.4, 1.2 + y, s * 1.35], 0.06, yellow);
    for (const x of [1.9, 3.1, 4.4])
      box(x, 1.55, s * (1.7 - 0.14 * (x - 1.9)), 0.07, 1.1, 0.07, yellow);
  }
  // Mast with the radar and the two lamps of a pilot boat: white over red
  box(-2, 4.5, 0, 0.14, 2, 0.14, white);
  box(-1.5, 4.1, 0, 0.25, 0.2, 1.5, white);
  box(-2, 5.55, 0, 0.3, 0.3, 0.3, 0xffffff, null, cylinder);
  box(-2, 5.05, 0, 0.34, 0.3, 0.34, 0xff2a20, null, cylinder);
  // The pilot, with a life jacket, ready on the deck
  box(3.3, 1.55, 0, 0.3, 0.85, 0.4, 0x22384a);
  box(3.3, 2.25, 0, 0.36, 0.6, 0.52, 0xffd23a);
  box(3.3, 2.7, 0, 0.24, 0.28, 0.24, 0xc99474);
  box(3.3, 2.86, 0, 0.3, 0.12, 0.3, white, null, cylinder);
  const parts = bake().toNonIndexed();
  parts.deleteAttribute("uv");
  return mergeGeometries([geometry(), parts]);
}
// Pontoon of the pilot boats, with its walkway from the jetty of the tugs at `corner`
function station({ x, z, wide, long, walk }, from, corner) {
  const deck = -1.2,
    top = 1.1,
    north = z - long / 2;
  box(x, deck - 0.6, z, wide, 1.2, long, 0x9aa5a8);
  box(x, deck + 0.02, z, wide - 0.4, 0.06, long - 0.4, 0x6f6a5c);
  for (const s of [-1, 1]) box(x + s * (wide / 2 - 0.1), deck + 0.08, z, 0.2, 0.16, long, yellow);
  for (let v = north + 2; v < z + long / 2; v += 4)
    box(x + wide / 2 + 0.12, deck - 0.3, v, 0.24, 1, 0.9, rubber);
  for (const v of [north + 0.6, z + long / 2 - 0.6]) {
    box(x - 0.9, 0, v, 0.6, 6, 0.6, steel, null, cylinder);
    box(x - 0.9, 3.1, v, 0.75, 0.3, 0.75, yellow, null, cylinder);
  }
  // Cabin of the pilots and lamp
  box(x - 0.3, deck + 1.3, z - 3, 1.9, 2.5, 4, white);
  box(x - 0.3, deck + 2.65, z - 3, 2.2, 0.2, 4.4, 0xf26a1b);
  box(x + 0.66, deck + 1.6, z - 3, 0.06, 0.8, 2.6, dark);
  box(x - 0.9, deck + 2.6, z + 5, 0.14, 5.2, 0.14, steel, null, cylinder);
  box(x - 0.5, deck + 5.2, z + 5, 1.1, 0.16, 0.4, lamps);
  const ramp = box(
    walk,
    (top + deck) / 2 + 0.1,
    north - 5,
    1.4,
    0.14,
    Math.hypot(12, top - deck),
    steel,
  );
  ramp.rotation.x = Math.atan2(top - deck, 12);
  const south = north - 11;
  box(walk, top - 0.2, (corner - 2 + south) / 2, 2, 0.4, south - corner + 2, 0x9aa5a8);
  box((from + walk) / 2, top - 0.2, corner - 1, walk - from, 0.4, 2, 0x9aa5a8);
  for (const s of [-0.95, 0.95]) {
    const start = s > 0 ? corner - 2 : corner;
    for (const y of [0.6, 1.1])
      box(walk + s, top + y, (start + south) / 2, 0.08, 0.08, south - start, steel);
    for (let v = south; v > start; v -= 4) box(walk + s, top + 0.55, v, 0.08, 1.1, 0.08, steel);
  }
  for (let v = south - 1; v > corner; v -= 9)
    box(walk, -1.2, v, 0.5, 4.4, 0.5, steel, null, cylinder);
  flush();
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
  // west to the coast, to the yard of the harbour services.
  const corner = z[1] - 52,
    land = serviceOf(G, tugBase(G)).box[2],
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
  // Deck of the jetty between two corners
  const walk = (x0, x1, za, zb) =>
    box((x0 + x1) / 2, top - 0.2, (za + zb) / 2, x1 - x0, 0.5, zb - za, 0x9aa5a8);
  walk(x - 2, x + 2, corner - 2, from - 13.6);
  walk(land + 12, x - 2, corner - 2, corner + 2);
  // Down to the ground of the yard
  box(land + 6, top / 2, corner, Math.hypot(12, top), 0.3, 4, 0x9aa5a8).rotation.z = Math.atan2(
    top,
    12,
  );
  // Straight handrail along X or along Z, with a post every 4 m or so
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
  rail(land + 12, x + 1.9, corner - 1.9, corner - 1.9);
  rail(land + 12, x - 1.9, corner + 1.9, corner + 1.9);
  for (let v = from - 16; v > corner; v -= 9)
    for (const s of [-1.5, 1.5]) box(x + s, -1.2, v, 0.6, 4.6, 0.6, steel, null, cylinder);
  for (let u = x - 8; u > land + 12; u -= 9)
    for (const s of [-1.5, 1.5]) box(u, -1.2, corner + s, 0.6, 4.6, 0.6, steel, null, cylinder);
  for (let u = x - 14; u > land + 10; u -= 28) {
    box(u, top + 2.6, corner - 1.7, 0.14, 5.2, 0.14, steel, null, cylinder);
    box(u, top + 5.2, corner - 1.1, 0.4, 0.18, 1.3, lamps);
  }
  flush();
}
// With real ships there are no manoeuvres to help with.
const tugs = new T.InstancedMesh(tug(), tinted, port.berths.length ? 4 : 0);
tugs.castShadow = tugs.receiveShadow = true;
tugs.frustumCulled = false;
tugs.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(tugs);
const boats = new T.InstancedMesh(launch(), tinted, port.berths.length ? 2 : 0);
boats.castShadow = boats.receiveShadow = true;
boats.frustumCulled = false;
boats.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(boats);
if (tugs.count) {
  const base = tugBase(G);
  pontoon(base);
  station(pilotBase(base), base.x + 2, base.z[1] - 52);
}
const o = new T.Object3D();
// Tugs and pilot boats. Runs on every frame, with t in seconds since 1970. Each kind is one mesh. The
// quarter of a turn is because an angle of 0 looks to -Z and the bow is at +X. With real ships
// there are none and it does nothing.
export function updateTugs(t) {
  if (!tugs.count) return;
  for (const [i, p] of pilotsAt(port, t).entries()) {
    const swell = 0.05 * (p.x + p.z);
    o.position.set(p.x, -2.1 + 0.1 * Math.sin(t * 1.9 + swell), p.z);
    o.rotation.set(0.03 * Math.sin(t * 1.5 + swell), Math.PI / 2 + p.angle, 0);
    o.updateMatrix();
    boats.setMatrixAt(i, o.matrix);
  }
  boats.instanceMatrix.needsUpdate = true;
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
// For the simulated incidents, which send them somewhere else
export { boats, launch, tug, tugs };
