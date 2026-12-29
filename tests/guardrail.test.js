import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { turnsIn, wideTurn } from "../src/model/drawing.js";
import { exchange, period, truckAt } from "../src/model/exchange.js";
import { guardRails } from "../src/model/guardrail.js";
import { preset, terminal } from "../src/model/layout.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { compose } from "../src/model/shapes.js";
import { bodies, craneTrucks, dispatch, stationTrucks } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";
import { angled, fenced, gated } from "./outlines.js";

const away = ([px, pz], [ax, az], [bx, bz]) => {
  const dx = bx - ax,
    dz = bz - az,
    u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - u * dx, pz - az - u * dz);
};
const withLanes = (lanes, type) => {
  const plan = preset();
  Object.assign(plan.gate, { lanes, type });
  if (type) plan.rail = 0; // to leave room for it
  return plan;
};
for (const [name, plan] of [
  ...[1, 2, 3, 4, 5, 6].map((n) => [`una puerta de ${n} carriles`, withLanes(n)]),
  ...[1, 2, 3, 4, 5, 6].map((n) => [
    `una puerta de ${n} carriles con intercambio`,
    withLanes(n, "exchange"),
  ]),
  ["la terminal con varios muelles", waterside()],
  ...Object.entries(gated).map(([name, make]) => [`varias puertas, ${name}`, make()]),
  ...Object.entries(fenced).map(([name, make]) => [`los muelles hasta la valla, ${name}`, make()]),
])
  test(`Ningún camión roza los quitamiedos de ${name}`, () => {
    const G = terminal(plan),
      rails = guardRails(G).flatMap((l) => l.slice(1).map((b, k) => [l[k], b])),
      traffic = dispatch(G),
      { stations } = traffic,
      trucks = exchange(G, traffic)?.trucks ?? [];
    let least = Infinity,
      where;
    const look = (pose, who) => {
      if (Math.abs(pose.z - G.gate.portal) > 160) return;
      for (const c of bodies(pose))
        for (let i = 0; i < c.length; i += 2)
          for (const [a, b] of rails) {
            const d = away([c[i], c[i + 1]], a, b);
            if (d < least) [least, where] = [d, [who, c[i], c[i + 1] - G.gate.portal]];
          }
    };
    for (const st of stations)
      for (let t = 0; t < st.period * st.boxes; t += 0.5)
        for (const { pose } of stationTrucks(st, t)) look(pose, st.block.name);
    // Those that go to the exchange
    for (const [i, truck] of trucks.entries())
      for (let t = 0; t < period; t += 0.5) {
        const pose = truckAt(truck, t);
        if (pose) look(pose, `intercambio ${i + 1}`);
      }
    for (const [i, g] of G.gates.entries())
      for (const d of [-1, 1])
        assert.ok(
          rails.some((l) => l.every(([x]) => Math.abs(x - g.x - (d * g.width) / 2) < 1)),
          `la puerta ${i + 1} no tiene`,
        );
    // Half a truck is 1.3 m wide.
    assert.ok(least > 1.6, `Pasan a ${least.toFixed(2)} m en ${where}`);
    assert.ok(least < 6);
    if (plan.gate.type === "exchange") assert.ok(trucks.length > 3, "faltan camiones");
  });

for (const [name, make] of [
  ["la de Róterdam", rotterdam],
  ["la de varios muelles", waterside],
  ["la automática", automated],
  ...["en bisel", "en uve", "que vuelve hacia atrás"].map((k) => [k, () => compose(angled[k]())]),
])
  test(`Ningún camión se sale por fuera de una esquina curva, ${name}`, () => {
    const G = terminal(make()),
      { cranes, stations } = dispatch(G),
      turns = turnsIn(G).map(({ r, c, sx, sz }) => ({
        ...{ sx, sz },
        x: c.at + sx * (c.width / 2 - wideTurn),
        z: r.at + sz * (r.width / 2 - wideTurn),
      }));
    let near = 0,
      least = Infinity;
    const look = (pose) => {
      for (const b of bodies(pose))
        for (let i = 0; i < b.length; i += 2)
          for (const { x, z, sx, sz } of turns) {
            const [u, v] = [(b[i] - x) * sx, (b[i + 1] - z) * sz];
            if (u < 0 || v < 0 || u > wideTurn + 3 || v > wideTurn + 3) continue;
            near++;
            least = Math.min(least, wideTurn - Math.hypot(u, v));
          }
    };
    for (const s of stations)
      for (let t = 0; t < s.period * s.boxes; t++)
        for (const { pose } of stationTrucks(s, t)) look(pose);
    for (const lane of cranes)
      if (lane) for (let t = 0; t < 4000; t++) for (const pose of craneTrucks(lane, t)) look(pose);
    assert.ok(turns.length && near > 100, `${turns.length} esquinas, ${near} pasos`);
    assert.ok(least > 0, `${name}: ${least.toFixed(2)} m`);
  });
