import assert from "node:assert/strict";
import test from "node:test";
import { held, hinge, mast, onBoom, stayAt, stays, top } from "../src/model/boom.js";

const far = (a, b) => Math.hypot(a.y - b.y, a.z - b.z);
const angles = Array.from({ length: 161 }, (_, i) => (i / 160) * top);

test("Los tirantes no se estiran y quedan rectos con la pluma bajada", () => {
  for (const s of stays) {
    const whole = far(mast, { y: held, z: s.z });
    for (const a of angles) {
      const { joint, end } = stayAt(s, a);
      assert.ok(Math.abs(far(mast, joint) - s.upper) < 1e-6);
      assert.ok(Math.abs(far(mast, joint) + far(joint, end) - whole) < 1e-6);
    }
    const { end } = stayAt(s, 0);
    assert.ok(Math.abs(far(mast, end) - whole) < 1e-6);
  }
});
test("Los tirantes se pliegan entre el mástil y la pluma, sin salir al aire ni cruzarla", () => {
  for (const s of stays)
    for (const a of angles) {
      const { joint } = stayAt(s, a),
        own = onBoom(joint.y, joint.z, -a); // seen from the boom
      assert.ok(joint.y < mast.y, `la junta sube por encima del mástil: ${joint.y}`);
      assert.ok(own.y > held + 1, `la junta cruza la pluma: ${own.y}`);
    }
});
test("Con la pluma arriba, los tirantes quedan recogidos a su lado", () => {
  for (const s of stays) {
    const { joint } = stayAt(s, top),
      own = onBoom(joint.y, joint.z, -top);
    assert.ok(own.y - hinge.y < 5, `la junta queda a ${own.y - hinge.y} m de la pluma`);
  }
});
