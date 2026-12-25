import assert from "node:assert/strict";
import test from "node:test";
import { held, hinge, mast, onBoom, stay, stayAt, stays, top } from "../src/model/boom.js";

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
test("Un tirante desde cualquier mástil a cualquier punto de la pluma no se estira y se pliega sobre ella", () => {
  for (const head of [mast, { y: 53.3, z: -3 }])
    for (const [y, z, over] of [
      [36, 19],
      [36, 46],
      [39.4, 27, -3.4],
      [35, 80], // of a boom made longer for a wide ship
    ]) {
      const s = stay(head, y, z, over),
        whole = far(head, s);
      for (const a of angles) {
        const { joint, end } = stayAt(s, a);
        assert.ok(Math.abs(far(head, joint) + far(joint, end) - whole) < 1e-6);
        assert.ok(joint.y < head.y, `la junta sube por encima del mástil: ${joint.y}`);
      }
      const { joint } = stayAt(s, top),
        own = onBoom(joint.y, joint.z, -top);
      assert.ok(Math.abs(own.y - y - (over ?? 1)) < 1e-3, `${own.y}`);
      assert.ok(own.z < z);
    }
});
