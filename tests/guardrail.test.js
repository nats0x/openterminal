import assert from "node:assert/strict";
import test from "node:test";
import { guardRails } from "../src/model/guardrail.js";
import { preset, terminal } from "../src/model/layout.js";
import { bodies, dispatch, stationTrucks } from "../src/model/traffic.js";

const away = ([px, pz], [ax, az], [bx, bz]) => {
  const dx = bx - ax,
    dz = bz - az,
    u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - u * dx, pz - az - u * dz);
};
for (const lanes of [1, 2, 3, 4])
  test(`Ningún camión roza los quitamiedos de una puerta de ${lanes} carriles`, () => {
    const plan = preset();
    plan.gate.lanes = lanes;
    const G = terminal(plan),
      rails = guardRails(G).flatMap((l) => l.slice(1).map((b, k) => [l[k], b]));
    let least = Infinity,
      where;
    for (const st of dispatch(G).stations)
      for (let t = 0; t < st.period * st.boxes; t += 0.5)
        for (const { pose } of stationTrucks(st, t)) {
          if (Math.abs(pose.z - G.gate.portal) > 160) continue;
          for (const c of bodies(pose))
            for (let i = 0; i < c.length; i += 2)
              for (const [a, b] of rails) {
                const d = away([c[i], c[i + 1]], a, b);
                if (d < least) [least, where] = [d, [c[i] - G.gate.x, c[i + 1] - G.gate.portal]];
              }
        }
    // Half a truck is 1.3 m wide.
    assert.ok(least > 1.6, `Pasan a ${least.toFixed(2)} m en ${where}`);
    assert.ok(least < 6);
  });
