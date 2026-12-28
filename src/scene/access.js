import * as T from "three";
import { quayEnds } from "../model/front.js";
import { guardRails } from "../model/guardrail.js";
import { around } from "./around.js";
import { finish } from "./buildings/site.js";
import { arch } from "./gates/arch.js";
import { booths } from "./gates/booths.js";
import { bridge } from "./gates/bridge.js";
import { canopy } from "./gates/canopy.js";
import { crates } from "./gates/crates.js";
import { offices } from "./gates/offices.js";
import { portal } from "./gates/portal.js";
import { pregate } from "./gates/pregate.js";
import { sails } from "./gates/sails.js";
import { sawtooth } from "./gates/sawtooth.js";
import { tiled } from "./gates/tiled.js";
import { addLight } from "./light.js";

export const designs = {
  booths,
  ...{ portal, canopy, arch, sails, sawtooth, tiled, bridge, crates },
  exchange: portal,
};
// The gates with their booths, the offices beside the first one and the fence. Trucks belong to the
// yard stations.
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
  const go = new T.MeshBasicMaterial({ color: 0x42ff9b }),
    stop = new T.MeshBasicMaterial({ color: 0xff4031 });
  const bars = [];
  // The trucks that go under a barrier, with the moment when each one leaves its stop
  const under = (list, leaves, d = 1) =>
    list.map((s) => ({
      station: s,
      due: s.due && ((t) => s.due(d, t)), // of those that do not come every time
      at: leaves(s) - s.phase,
      every: s.period * s.boxes,
      stay: 6.5 + 3 * (s.loose ? 1 : s.boxes),
    }));
  // The ground of a gate, from the avenue to the yard, and what stands on it
  function open(gate) {
    const { x: gx, portal: P, width: W, type } = gate,
      rearEdge = gate.rear - gate.rearWidth / 2,
      w = W / 2;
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
        ...(gate === G.gate && G.exchange?.d === d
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
        gate.rear - gate.rearWidth / 4,
        R / 2 + 3,
        0.05,
        gate.rearWidth / 2 - 0.4,
        asphalt,
      );
    }
    strip(gx - 2 * off, rearEdge - 1.2, R - 1.4, 0.5);
    strip(gx + R + 2.6, gate.rear - gate.rearWidth / 4, 0.5, gate.rearWidth / 2 - 1.4);
    const draw = designs[type ?? "booths"],
      here = G.gates.indexOf(gate);
    for (const bar of draw({ gate, box, beam, group, sign, arrow, strip, lamps, stop }))
      bars.push({
        ...bar,
        // Some come in by one gate and go out by another.
        own: under(
          stations.filter((s) =>
            bar.d > 0 ? s.gate === here && s.lane === bar.k : s.exit === here && s.out === bar.k,
          ),
          (s) => s.passes.find(([dir]) => dir === bar.d)[1],
          bar.d,
        ),
      });
  }
  for (const gate of G.gates) open(gate);
  // The pre-gates: those by a bridge and the ones of the plan. `users` are the gates whose trucks stop
  // there, each one with the place of that stop on its way.
  const controls = [
    ...G.bridges.flatMap((x) => {
      const users = G.gates.flatMap((g, i) => (g.pregate && g.bridge === x ? [[i, 0]] : []));
      return users.length ? [{ x, z: G.gates[users[0][0]].pregate, h: [0, 1], users }] : [];
    }),
    ...G.pregates.map((p) => ({
      ...p,
      users: p.gates.map((i) => {
        const g = G.gates[i];
        return [i, (g.pregate ? 1 : 0) + g.stops.indexOf(p)];
      }),
    })),
  ];
  for (const { users, ...place } of controls)
    for (const [k, bar] of (users.length ? pregate(place, { arrow, stop }) : []).entries())
      bars.push({
        ...bar,
        own: users.flatMap(([i, n]) =>
          under(
            // The inner lane is that of the first half of the lanes of the gate.
            stations.filter((s) => s.gate === i && (2 * s.lane < G.gates[i].lanes ? 0 : 1) === k),
            (s) => s.checked[n],
          ),
        ),
      });
  offices({ G, box, cylinder, sign, strip, lamps });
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
    { fence: F } = G.gate,
    { rail } = G,
    // It ends where a quay begins on that side, or before the crane rails of the main one.
    [west, s] = quayEnds(G.plan.front, G.line, G.R).map((z) => z || -30);
  // The fence opens at the gates, where the railway leaves the terminal and at the streets of the staff.
  const cuts = G.gates.map(({ x, width }) => [x - width / 2, x + width / 2]);
  if (rail) cuts.push([Math.min(...rail.lineX) - 3.2, Math.max(...rail.lineX) + 3.2]);
  for (const x of around.staff.doors) cuts.push([x - 5.3, x + 5.3]);
  // Round the yard that goes further back, on one side
  const [w0, deep, w1] = G.wing ?? [e, F, e],
    left = w0 < -e,
    [a0, a1] = left ? [w1, e] : [-e, G.wing ? w0 : e];
  let from = a0;
  for (const [a, b] of [...cuts.sort((p, q) => p[0] - q[0]), [a1, a1]]) {
    fence(from, F, a - from, 0);
    from = b;
  }
  if (G.wing) {
    const x = left ? a0 : a1;
    fence(x, deep, 0, F - deep);
    fence(x, deep, (left ? -e : e) - x, 0);
  }
  fence(-e, left ? deep : F, 0, west - (left ? deep : F));
  fence(e, left ? F : deep, 0, s - (left ? F : deep));
  if (G.side) fence(e, s, 45, 0);
  finish(); // the glass of the gates that are buildings
  flush();
  // The bar of each lane and its stripes, in a draw call of their own because it turns
  for (const { arm, long = 7.1 } of bars) {
    box(long / 2, 0, 0, long, 0.26, 0.23, white);
    for (let q = 1; q <= long; q++) box(q - 0.4, 0, 0, 0.52, 0.27, 0.25, 0xdb4124);
    flush(arm);
  }
  // On every frame, with t in seconds. An arm starts to rise 2.4 s before a truck leaves the booth
  // and is down 9.5 s after, 12.5 with two trailers. Its light turns green once it is right up.
  const animate = (t) => {
    for (const { arm, lamp, own } of bars) {
      let open = 0;
      for (const { at, every, stay, due } of own) {
        const u = t - at,
          v = u - Math.round(u / every) * every;
        if (due && !due(t - v)) continue;
        open = Math.max(
          open,
          Math.min(1, Math.max(0, (v + 2.4) / 2)) * Math.min(1, Math.max(0, (stay - v) / 2)),
        );
      }
      arm.rotation.z = open * 1.52;
      lamp.material = open === 1 ? go : stop;
    }
  };
  return Object.assign(animate, { bars });
}
