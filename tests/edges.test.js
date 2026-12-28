// The edges of the ground: a quay only where ships berth, and rocks along the rest
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";

const stands = {
  "scene/plan.js": `import { terminal, validate } from "../model/layout.js";
    import { rotterdam } from "../model/rotterdam.js";
    export const G = terminal(validate(rotterdam()));`,
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  "scene/surroundings.js": "export const windows = [], arrow = () => {};",
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = true;
const ink = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
const { G } = await import("../src/scene/plan.js"),
  { scene } = await import("../src/scene/stage.js"),
  { yellow } = await import("../src/scene/kit.js"),
  { boulder } = await import("../src/scene/rocks.js");
await import("../src/scene/ground.js");

// What is drawn along each stretch, 3 m or less from its edge: how many yellow pieces, which are its
// coping and its bollards, and how far along it every rock lies
const spot = new T.Matrix4(),
  tint = new T.Color(),
  sides = G.stretches.map((q) => ({ q, painted: 0, rocks: [] }));
scene.updateMatrixWorld(true);
scene.traverse((m) => {
  if (!m.isInstancedMesh || !m.instanceColor) return;
  const stony =
    m.geometry.attributes.position.count === boulder.attributes.position.count &&
    m.geometry.type === boulder.type;
  for (let i = 0; i < m.count; i++) {
    m.getMatrixAt(i, spot);
    const { x, y, z } = new T.Vector3().setFromMatrixPosition(spot.premultiply(m.matrixWorld));
    m.getColorAt(i, tint);
    for (const side of sides) {
      const { frame, length } = side.q,
        [dx, dz] = [x - frame.x, z - frame.z],
        u = dx * Math.cos(frame.angle) - dz * Math.sin(frame.angle),
        v = dx * Math.sin(frame.angle) + dz * Math.cos(frame.angle);
      if (Math.abs(v) > 3 || u < 3 || u > length - 3) continue;
      if (stony) side.rocks.push(u);
      else if (y > 0 && tint.getHex() === yellow) side.painted++;
    }
  }
});

test("Donde no atraca nadie hay una orilla de rocas y no un muelle", () => {
  const shores = sides.filter(({ q }) => !q.berth);
  assert.ok(shores.length);
  for (const { q, painted, rocks } of shores) {
    assert.equal(painted, 0, `${q.length} m`);
    const along = [0, ...rocks.sort((a, b) => a - b), q.length];
    for (const [i, u] of along.entries())
      if (i) assert.ok(u - along[i - 1] < 8, `sin rocas de ${along[i - 1]} a ${u}`);
  }
});

test("Los muelles tienen su canto y sus bolardos, y ninguna roca", () => {
  for (const { q, painted, rocks } of sides.filter((s) => s.q.berth)) {
    assert.ok(painted > q.length / 10, `${painted} en ${q.length} m`);
    assert.equal(rocks.length, 0);
  }
});
