// Gate like the old market halls: a long roof of tiles on arches of brick, with a gable in the middle
// that has a clock.
import { gable, pitched, round, spire } from "../buildings/shapes.js";
import { beam, box, placed, sign } from "../kit.js";
import { pipe, prismZ, rod } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { islandAt, lanes, lines, timber } from "./lanes.js";
import { graphite, hatch, island, planter } from "./parts.js";

const brick = 0xa8684e,
  tile = 0xb4573c,
  stone = 0xdcd3bf,
  copper = 0x6fa892,
  wall = 10.5, // from the middle to the arches of each side along Z
  pier = 0.85, // half of a pillar
  [eave, ridge] = [8.6, 15.2],
  out = 13.4, // from the middle to the eaves
  span = 10 - 2 * pier; // of an arch
// Height of the arch at t, from -1 to 1
const curve = (t) => 4.6 + 2.1 * Math.sqrt(1 - t * t);

// Draws it and returns its barriers. `stop` is the material of a red signal.
export function tiled({ gate, arrow, stop }) {
  const { x, portal, width, lanes: n } = gate,
    half = width / 2 - 2.5,
    all = lines(n).sort((a, b) => a - b),
    steps = Array.from({ length: 15 }, (_, i) => i / 7 - 1);
  placed(x, portal, 0, () => {
    let shape;
    for (const e of [-1, 1]) {
      for (const [i, u] of all.entries()) {
        box(u, 4.3, e * wall, 2 * pier, 8.6, 2 * pier, brick);
        box(u, 0.7, e * wall, 2 * pier + 0.3, 1.4, 2 * pier + 0.3, stone);
        box(u, 4.5, e * wall, 2 * pier + 0.2, 0.3, 2 * pier + 0.2, stone);
        // A lantern on each one
        box(u, 5.6, e * (wall + 1.2), 0.36, 0.6, 0.36, lamps);
        box(u, 6, e * (wall + 1.12), 0.5, 0.12, 0.6, graphite);
        if (i === all.length - 1) continue;
        // The wall over the arch up to the next one, which is wider in the middle
        const mid = (u + all[i + 1]) / 2,
          k = (all[i + 1] - u - 2 * pier) / span;
        shape ??= prismZ(brick, -0.45, 0.45, [
          ...steps.map((t) => [(t * span) / 2, curve(t)]),
          [span / 2, eave],
          [-span / 2, eave],
        ]);
        if (shape.used) box(mid, 0, e * wall, k, 1, 1, brick, null, shape.geometry);
        else {
          shape.used = true;
          shape.position.set(mid, 0, e * wall);
          shape.scale.x = k;
        }
        for (const [j, t] of steps.slice(1).entries())
          beam(
            ...[steps[j], t].map((s) => [
              mid + (s * span * k) / 2,
              curve(s) + 0.12,
              e * (wall + 0.42),
            ]),
            0.3,
            stone,
          );
      }
      box(0, eave + 0.12, e * wall, 2 * half, 0.34, 1.5, stone);
      // The slope, with its rows of tiles and its gutter
      const long = Math.hypot(out, ridge - eave);
      box(0, (eave + ridge) / 2, (e * out) / 2, 2 * half + 1.4, 0.3, long, tile).rotation.x =
        e * Math.atan((ridge - eave) / out);
      for (let u = 0.4 - half; u < half; u += 1.1)
        rod(0xc66a4c, [u, eave + 0.17, e * out], [u, ridge + 0.17, 0], 0.22);
      pipe(copper, [-half - 0.8, eave - 0.1, e * out], [half + 0.8, eave - 0.1, e * out], 0.16);
      // The gable at each end, with a round window
      const end = e * islandAt(n);
      box(end, eave - 0.2, 0, 0.8, 1.2, 2 * wall - 2 * pier, brick);
      box(end, eave + 2.9, 0, 23.2, 5.7, 0.7, brick, null, gable).rotation.y = Math.PI / 2;
      for (const [r, w, c] of [
        [1.5, 0.84, stone],
        [1.15, 0.92, 0x5f93a6],
      ])
        box(end, eave + 2.2, 0, 2 * r, w, 2 * r, c, null, round).rotation.z = Math.PI / 2;
      island(end, -13, 13, 2.2, 0.24);
    }
    pipe(tile, [-half - 0.8, ridge + 0.2, 0], [half + 0.8, ridge + 0.2, 0], 0.26);
    // Trusses of wood under it
    for (const u of all) {
      beam([u, eave + 0.2, -wall], [u, eave + 0.2, wall], 0.34, timber);
      beam([u, eave + 0.2, 0], [u, ridge - 0.4, 0], 0.26, timber);
      for (const e of [-1, 1]) {
        beam([u, eave + 0.2, e * 12.2], [u, ridge - 0.45, 0], 0.3, timber);
        beam([u, eave + 0.4, e * 1], [u, eave + 3.4, e * 6], 0.2, timber);
      }
    }
    for (const e of [-1, 1])
      for (let k = 0; k < n; k++)
        for (const v of [-6, 0, 6]) box(e * (10 + 10 * k), eave + 0.1, v, 0.5, 0.3, 2.6, lamps);
    middle();
    planter(0, 0, 4.6, 18, 0.6);
    hatch(-2.6, 2.6, -28, -13.5);
  });
  return lanes({ gate, arrow, stop }, { cab: { wall: brick, roof: tile }, panel: [7.6, 11.2] });
}
// The body in the middle, higher than the rest, with its clock on both sides
function middle() {
  const top = 15,
    clock = 13.15,
    w = 13.2,
    d = 22.8;
  box(0, (eave + top) / 2 + 0.2, 0, w, top - eave - 0.4, d, brick);
  for (const y of [eave + 0.42, top]) box(0, y, 0, w + 0.8, 0.36, d + 0.8, stone);
  pitched(0, top + 0.18, 0, w + 1.4, 4, d + 1.8, tile, true);
  for (const e of [-1, 1]) {
    for (const s of [-1, 1])
      box(
        s * (w / 2 - 0.4),
        (eave + top) / 2 + 0.2,
        e * (d / 2 - 0.3),
        1,
        top - eave - 0.7,
        1,
        stone,
      );
    box(0, top + 1.8, e * (d / 2 + 0.72), w - 0.6, 3.2, 0.5, brick, null, gable);
    // The face of the clock, at ten past ten
    const face = (r, o, c) => {
      box(0, clock, e * (d / 2 + o), 2 * r, 0.1, 2 * r, c, null, round).rotation.x = Math.PI / 2;
    };
    face(1.7, 0.06, stone);
    face(1.4, 0.12, 0xfbfaf4);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      box(
        1.17 * Math.sin(a),
        clock + 1.17 * Math.cos(a),
        e * (d / 2 + 0.19),
        0.12,
        0.26,
        0.04,
        graphite,
      ).rotation.z = -a;
    }
    for (const [a, r] of [
      [-1.05, 0.75],
      [1.05, 1.05],
    ])
      beam(
        [0, clock, e * (d / 2 + 0.22)],
        [e * r * Math.sin(a), clock + r * Math.cos(a), e * (d / 2 + 0.22)],
        0.12,
        graphite,
      );
    sign(
      "OpenTerminal",
      0,
      10.75,
      e * (d / 2 + 0.06),
      10.4,
      1,
      0x5b3327,
      0xf4ead2,
      e < 0 ? Math.PI : 0,
    );
  }
  // Small tower of copper on its ridge
  const y = top + 4.1;
  box(0, y + 0.6, 0, 2.4, 1.6, 2.4, stone);
  for (const e of [-1, 1])
    for (const [a, b] of [
      [1.21, 0],
      [0, 1.21],
    ])
      box(e * a, y + 0.7, e * b, a ? 0.04 : 1.2, 0.9, a ? 1.2 : 0.04, graphite);
  box(0, y + 1.5, 0, 2.9, 0.24, 2.9, copper);
  box(0, y + 2.9, 0, 2.5, 2.6, 2.5, copper, null, spire);
  pipe(0xc9b26a, [0, y + 4, 0], [0, y + 5.8, 0], 0.07);
}
