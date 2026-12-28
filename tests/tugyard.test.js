// The yard of the tugs and the pilots: what it has in the water stays out of the way of what sails
import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { pilotsAt, portCalls, tugLength, tugsAt } from "../src/model/calls.js";
import { serviceOf } from "../src/model/coast.js";
import { waterOf } from "../src/model/incidents/water.js";
import { preset, terminal, validate } from "../src/model/layout.js";
import { pilotSize } from "../src/model/pilot.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { dispatch } from "../src/model/traffic.js";
import { tugBase } from "../src/model/tugs.js";
import { waterside } from "../src/model/waterside.js";

for (const [name, plan] of [
  ["la de ejemplo", preset()],
  ["la automática", automated()],
  ["la de varios muelles", waterside()],
  ["la de Róterdam", rotterdam()],
])
  test(`Base de remolcadores, ${name}: nadie pasa por su espigón, sus pantalanes ni su muelle`, () => {
    const G = terminal(validate(plan)),
      port = portCalls(G, dispatch(G)),
      { mole, basin, quay } = serviceOf(G, tugBase(G)),
      wet = [mole, basin, quay];
    let sailed = 0;
    for (let t = 1766379600; t < 1766379600 + 4 * 86400; t += 7)
      for (const [list, long, wide] of [
        [tugsAt(port, t), tugLength, 10],
        [pilotsAt(port, t), pilotSize.length, pilotSize.wide],
      ])
        for (const { x, z, angle } of list) {
          if (x > basin[2] + 40 || z > quay[3] + 40) continue;
          sailed++;
          const [c, s] = [Math.cos(angle), Math.sin(angle)];
          for (const u of [-0.5, 0, 0.5])
            for (const v of [-0.5, 0.5]) {
              // An angle of 0 looks to -Z.
              const [a, b] = [x + v * wide * c - u * long * s, z - v * wide * s - u * long * c],
                hit = wet.find((w) => a > w[0] - 2 && a < w[2] + 2 && b > w[1] && b < w[3]);
              assert.ok(!hit, `a las ${t}, en ${Math.round(a)}, ${Math.round(b)}`);
            }
        }
    assert.ok(sailed > 1000, `${sailed}`);
    // The craft of an incident look for their way around them.
    const free = waterOf({ G, port }, 1766379600);
    for (const [x0, z0, x1, z1] of wet)
      assert.ok(!free([(x0 + x1) / 2, (z0 + z1) / 2], 1), `${x0}, ${z0}`);
    assert.ok(free([basin[2] + 10, (basin[1] + basin[3]) / 2], 3));
  });
