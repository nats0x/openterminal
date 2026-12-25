import * as T from "three";
import { quayEnds } from "../model/front.js";
import { guardRails } from "../model/guardrail.js";
import { booths } from "./gates/booths.js";
import { canopy } from "./gates/canopy.js";
import { offices } from "./gates/offices.js";
import { portal } from "./gates/portal.js";
import { addLight } from "./light.js";
// Main gate: booths, canopy, offices and fence. Trucks belong to the yard stations.
export function entrance({
  G,
  stations,
  box,
  beam,
  flush,
  group,
  cylinder,
  sign,
  arrow,
  lamps,
  surface,
  strip,
  corner,
}) {
  const navy = 0x123752,
    white = 0xe7eeed,
    steel = 0x597282,
    amber = 0xf5ab33,
    asphalt = 0x354858;
  const { x: gx, portal: P, fence: F, width: W } = G.gate,
    rearEdge = G.rear - G.rearWidth / 2,
    w = W / 2;
  const go = new T.MeshBasicMaterial({ color: 0x42ff9b }),
    stop = new T.MeshBasicMaterial({ color: 0xff4031 });
  // Plaza with tapers towards the yard and the avenue.
  surface(
    [
      [gx - G.R, rearEdge],
      [gx - G.R, P + 62],
      [gx - w, P + 24],
      [gx - w, P - 60],
      [gx - 8, P - 124],
      [gx + 8, P - 124],
      [gx + w, P - 60],
      [gx + w, P + 24],
      [gx + G.R, P + 62],
      [gx + G.R, rearEdge],
    ],
    0.05,
    asphalt,
  );
  // High masts along its edges. The side of an exchange has its own, but for the taper of the avenue.
  for (const d of [-1, 1])
    for (const [z, half] of [
      [P - 92, (w + 8) / 2],
      ...(G.exchange?.d === d
        ? []
        : [
            [P - 36, w],
            [P + 30, w - (6 / 38) * (w - G.R)],
          ]),
    ]) {
      const x = gx + d * (half + 2.4);
      box(x, 0.5, z, 0.9, 1, 0.9, amber, null, cylinder);
      box(x, 12, z, 0.34, 24, 0.34, steel, null, cylinder);
      box(x - d * 0.8, 24, z, 2.2, 0.3, 3.6, steel);
      for (const e of [-1.1, 1.1]) box(x - d * 1.2, 23.7, z + e, 1.2, 0.3, 1.2, lamps);
      addLight(gx + d * half * 0.5, z, 0.7 * half + 26, false, 1.7, [x - d * 1.2, 23.5, z]);
    }
  // What they all throw on its middle, towards the yard and at the end of the avenue
  addLight(gx, P + 46, w + 14, false, 2);
  addLight(gx, P - 104, 40, false, 1.4);
  // Two lanes each way between the gate and the yard: the outer ones turn right.
  const { R, off } = G,
    start = P + 64,
    long = rearEdge - start,
    mid = (rearEdge + start) / 2;
  strip(gx, mid, 0.3, long, 0xf0c245);
  for (const d of [-1, 1]) {
    strip(gx + d * (R - 0.4), mid - corner / 2, 0.16, long - corner);
    for (let z = start + 3; z < rearEdge - 3; z += 9) strip(gx + d * 2 * off, z, 0.18, 4);
    for (const k of [1, 3]) arrow(gx + d * k * off, mid, d < 0 ? 0 : Math.PI);
    // The mouth is wider than the crossing painted on the rear road.
    box(
      gx + d * (0.75 * R + 0.5),
      0.13,
      G.rear - G.rearWidth / 4,
      R / 2 + 3,
      0.05,
      G.rearWidth / 2 - 0.4,
      asphalt,
    );
  }
  strip(gx - 2 * off, rearEdge - 1.2, R - 1.4, 0.5);
  strip(gx + R + 2.6, G.rear - G.rearWidth / 4, 0.5, G.rearWidth / 2 - 1.4);
  const tools = { G, box, beam, group, cylinder, sign, arrow, strip, lamps, stop },
    { type } = G.plan.gate,
    draw = { portal, canopy, exchange: portal }[type] ?? booths,
    gates = draw(tools);
  offices(tools);
  // Guard rails: a double-wave beam on short posts, with a bright piece at both ends
  for (const line of guardRails(G))
    for (const [k, [x1, z1]] of line.slice(1).entries()) {
      const [x0, z0] = line[k],
        long = Math.hypot(x1 - x0, z1 - z0),
        n = Math.max(1, Math.round(long / 4));
      for (let i = k ? 1 : 0; i <= n; i++) {
        const u = i / n;
        box(x0 + (x1 - x0) * u, 0.46, z0 + (z1 - z0) * u, 0.14, 0.92, 0.14, steel);
      }
      for (const y of [0.55, 0.81]) beam([x0, y, z0], [x1, y, z1], 0.17, 0xc3ccd0);
      beam([x0, 0.68, z0], [x1, 0.68, z1], 0.12, 0x8d9aa1);
      for (const [end, x, z] of [
        [k === 0, x0, z0],
        [k === line.length - 2, x1, z1],
      ])
        if (end) box(x, 0.68, z, 0.36, 0.5, 0.36, amber);
    }
  // From x, z, dx metres along X or dz along Z, never both. Under 5 m there is none.
  function fence(x, z, dx, dz) {
    const len = Math.hypot(dx, dz);
    if (len < 5) return;
    const count = Math.ceil(len / 5);
    for (let k = 0; k <= count; k++)
      box(x + (dx * k) / count, 1.55, z + (dz * k) / count, 0.18, 3.1, 0.18, navy);
    for (let h = 0.3; h < 3; h += 0.45)
      box(x + dx / 2, h, z + dz / 2, Math.abs(dx) || 0.08, 0.09, Math.abs(dz) || 0.08, steel);
  }
  const e = G.half - 1,
    { rail } = G,
    // It ends where a quay begins on that side, or before the crane rails of the main one.
    [west, s] = quayEnds(G.plan.front, G.line, G.R).map((z) => z || -30);
  // The fence opens at the gate and where the railway leaves the terminal.
  const cuts = [[gx - w, gx + w]];
  if (rail) cuts.push([Math.min(...rail.lineX) - 3.2, Math.max(...rail.lineX) + 3.2]);
  let from = -e;
  for (const [a, b] of [...cuts.sort((p, q) => p[0] - q[0]), [e, e]]) {
    fence(from, F, a - from, 0);
    from = b;
  }
  fence(-e, F, 0, west - F);
  fence(e, F, 0, s - F);
  if (G.side) fence(e, s, 45, 0);
  flush();
  // The bar of each gate and its stripes, in a draw call of their own because it turns
  for (const { arm, long = 7.1 } of gates) {
    box(long / 2, 0, 0, long, 0.26, 0.23, white);
    for (let q = 1; q <= long; q++) box(q - 0.4, 0, 0, 0.52, 0.27, 0.25, 0xdb4124);
    flush(arm);
  }
  // On every frame, with t in seconds. An arm starts to rise 2.4 s before a truck leaves the booth
  // and is down 9.5 s after, 12.5 with two trailers. Its light turns green once it is right up.
  return (t) => {
    for (const { arm, lamp, d, k } of gates) {
      let open = 0;
      for (const st of stations) {
        if (st.lane !== k) continue;
        for (const [dir, at] of st.passes) {
          if (dir !== d) continue;
          const u = t + st.phase - at,
            every = st.period * st.boxes,
            v = u - Math.round(u / every) * every;
          open = Math.max(
            open,
            Math.min(1, Math.max(0, (v + 2.4) / 2)) *
              Math.min(1, Math.max(0, (6.5 + 3 * (st.loose ? 1 : st.boxes) - v) / 2)),
          );
        }
      }
      arm.rotation.z = open * 1.52;
      lamp.material = open === 1 ? go : stop;
    }
  };
}
