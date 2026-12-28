// Blocks and streets that are not square to the front.
import assert from "node:assert/strict";
import test from "node:test";
import { checkShape, problems } from "../src/model/drawing.js";
import { draw, preset, terminal } from "../src/model/layout.js";
import { place, within } from "../src/model/motion.js";
import { dispatch, stationTrucks } from "../src/model/traffic.js";

const tilt = 14,
  rad = (tilt * Math.PI) / 180;
// A plan with a yard turned round a point behind its last street: two streets at an angle, from that one
// to a new one by the gate, with two blocks between them
function skewed() {
  const plan = draw(preset()),
    rear = Math.min(...plan.roads.flatMap((r) => r.z ?? [])),
    far = rear - 330,
    middle = { x: 200, z: rear - 210, angle: rad },
    // The street that goes across the blocks `u` metres from their middle
    street = (u) => {
      const { x, z } = place(middle, u, 0),
        [from, to] = [far, rear].map((at) => (at - z) / Math.cos(rad));
      return { x, z, angle: tilt - 90, from, to, width: 16 };
    },
    block = (name, v, dir) => {
      const { x, z } = place(middle, 0, v),
        own = { name, x, z, w: 150, rows: 6, tiers: 5, dir, turn: 0 };
      return { ...own, mode: "remote", angle: tilt };
    };
  plan.quay = 1000;
  plan.gate.z -= 360;
  plan.rail.tracks = 0;
  plan.zones = [];
  plan.roads.push(street(-100), street(100), { z: far, from: -20, to: 400, width: 16 });
  plan.blocks.push(block("X01", 0, 1), block("X02", 40, -1));
  return plan;
}

test("Un patio girado se abre, con la calle de cada extremo a la misma distancia", () => {
  const plan = skewed();
  checkShape(plan);
  const G = terminal(plan),
    own = G.blocks.filter((b) => b.name.startsWith("X"));
  assert.deepEqual(
    problems(G).filter((p) => p.stop),
    [],
  );
  assert.equal(own.length, 2);
  for (const b of own) {
    assert.ok(b.open, `${b.name} no tiene calle en los dos extremos`);
    for (const end of [b.lo, b.hi]) {
      assert.ok(Math.abs(end.gap - 17) < 0.01, `${b.name}: ${end.gap} m hasta la calle`);
      // Its trucks come in by a point of the middle of that street.
      const { x, z } = within(
        { ...end.road, angle: rad - Math.PI / 2 },
        { x: end.point[0], z: end.point[1] },
      );
      assert.ok(Math.abs(z) < 0.01 && x > end.road.from && x < end.road.to);
    }
    const centre = b.at((b.x0 + b.x1) / 2, (b.top + b.bottom) / 2),
      drawn = plan.blocks[b.index];
    assert.ok(Math.hypot(centre.x - drawn.x, centre.z - drawn.z) < 1e-6);
    assert.ok(Math.abs(centre.angle - rad) < 1e-9);
  }
});

test("Los camiones de la puerta entran rectos en un bloque girado", () => {
  const G = terminal(skewed()),
    traffic = dispatch(G),
    served = traffic.stations.filter((s) => s.block?.name.startsWith("X"));
  assert.ok(served.length, "ningún camión va al patio girado");
  for (const s of served) {
    const at = s.block.at(s.block.x, s.block.lane),
      poses = Array.from({ length: 900 }, (_, i) => stationTrucks(s, i).map((v) => v.pose)).flat(),
      near = poses.filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < 0.5);
    assert.ok(near.length, `${s.block.name}: ningún camión llega a su sitio`);
    for (const p of near) {
      const off = Math.abs(Math.sin(p.angle - rad));
      assert.ok(off < 0.03, `${s.block.name}: el camión queda a ${off}`);
    }
  }
});

test("Dos bloques girados que solo se tocan no se pisan, y uno encima de otro sí", () => {
  const plan = skewed(),
    [a, b] = plan.blocks.slice(-2),
    deep = 18.3 + 3 * a.rows,
    move = (v) => Object.assign(b, place({ x: a.x, z: a.z, angle: rad }, 0, v), { angle: tilt }),
    faults = () => problems(terminal(plan)).filter((p) => p.stop && p.kind === "blocks");
  move(deep);
  assert.deepEqual(faults(), []);
  move(deep - 2);
  assert.equal(faults().length, 1);
});
