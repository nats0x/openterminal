// The shuttles and the AGV of each maker, measured from their own geometry.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { makers } from "../src/model/makers.js";

const stands = {
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    V = (...v) => new T.Vector3(...v);`,
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
const { carrierOf } = await import("../src/scene/makers/carriers.js"),
  { carrierRopes, carrierSpreader, slack } = await import("../src/scene/makers/carrier-parts.js"),
  { craneOf } = await import("../src/scene/makers/yard.js"),
  { quayCrane } = await import("../src/scene/makers/quay.js"),
  { machinery } = await import("../src/scene/carriers.js"),
  { portal, portalDome } = await import("../src/scene/gantry.js");
const paint = { body: 0x112233, second: 0x445566, hook: 0x778899 },
  box = (x0, x1, y0, y1, z0, z1) =>
    new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1)),
  size = (g) => {
    g.computeBoundingBox();
    return g.boundingBox;
  };
// First corner of a triangle of the geometry that touches a box, as text, or undefined
function touches({ index, attributes }, b) {
  const face = new T.Triangle();
  for (let i = 0; i < index.count; i += 3) {
    face.setFromAttributeAndIndices(
      attributes.position,
      ...[0, 1, 2].map((k) => index.getX(i + k)),
    );
    if (b.intersectsTriangle(face))
      return [face.a, face.b, face.c].map((v) => v.toArray().map((n) => n.toFixed(2))).join(" / ");
  }
}

for (const maker of makers.shuttle) {
  const m = carrierOf({ type: "shuttle", maker }),
    body = m.body(paint);
  test(`Shuttle ${maker}: cabe donde el modelo lo mueve, con la cabina delante a su izquierda`, () => {
    const { min, max } = size(body);
    assert.ok(max.y <= 10.67, `mide ${max.y.toFixed(2)} de alto`);
    assert.ok(min.y >= 0);
    assert.ok(Math.max(-min.z, max.z) <= 2.65, `de ${min.z.toFixed(2)} a ${max.z.toFixed(2)}`);
    assert.ok(-min.x <= 6.3 && max.x <= 5.4, `de ${min.x.toFixed(2)} a ${max.x.toFixed(2)}`);
    // The front is -X, and seen from there the left is +Z.
    assert.ok(touches(body, box(-5.6, -4, 7.8, 9, 0.4, 1.6)));
    assert.equal(touches(body, box(-5.6, -4, 7.8, 9, -1.6, -0.6)), undefined);
  });
  test(`Shuttle ${maker}: el contenedor pasa entre las patas, y también por encima de otro`, () => {
    // One of 40 feet and 9.5 high, from the ground up to 2.6 + 2.9 + 0.3 metres
    assert.equal(touches(body, box(-6.1, 6.1, 0.05, 5.8, -1.22, 1.22)), undefined);
  });
  test(`Shuttle ${maker}: el spreader agarra el contenedor y sus cables llegan al techo`, () => {
    const spreader = carrierSpreader(0, m),
      { min, max } = size(spreader);
    // Over the lid of a container of 2.6 m, with the twistlocks in it
    assert.ok(min.y > 1.1 && min.y < 1.4, `${min.y.toFixed(2)}`);
    assert.ok(max.x <= 6.3 && max.z <= 1.85, `${max.x.toFixed(2)}, ${max.z.toFixed(2)}`);
    const ropes = size(carrierRopes(m, 5));
    assert.ok(Math.abs(ropes.max.y) < 0.08 && ropes.min.y >= -1.03 && ropes.min.y <= -0.98);
    // They come from the roof, and they end on the spreader or in its sheaves.
    assert.ok(m.rope > 8 && m.rope < 10);
    assert.ok(max.y - slack > -0.35 && max.y - slack < 0.6, `${max.y.toFixed(2)}`);
  });
}
for (const maker of makers.agv)
  test(`AGV ${maker}: el contenedor se apoya en la plataforma y entre las guías`, () => {
    const m = carrierOf({ type: "agv", maker }),
      body = m.body(paint),
      { min, max } = size(body);
    assert.ok(-min.x <= 7.53 && max.x <= 7.53 && max.z <= 1.7, `${max.x}, ${max.z}`);
    // The model puts the container at 3.21, and it is 2.6 high.
    assert.equal(touches(body, box(-6.09, 6.09, 1.92, 4.5, -1.21, 1.21)), undefined);
    assert.ok(touches(body, box(-6.09, 6.09, 1.8, 1.95, -1.21, 1.21)));
  });
for (const [type, list] of [
  ["shuttle", makers.shuttle],
  ["agv", makers.agv],
])
  for (const maker of list)
    test(`${type} ${maker}: las ruedas giran con lo que recorre y las de cada punta al revés`, () => {
      const m = carrierOf({ type, maker }),
        fleet = machinery(m, 2),
        pose = { type, x: 100, y: 1.88, z: -20, angle: 0, steer: 0.3, run: 0 },
        wheels = () => {
          const mesh = fleet.wheels,
            at = new T.Matrix4();
          return Array.from({ length: 2 * m.axles.length }, (_, k) => {
            mesh.getMatrixAt(2 * m.axles.length + k, at);
            return at.clone();
          });
        };
      fleet.add({ lane: 4 });
      const i = fleet.add({ lane: 7 });
      fleet.set(i, pose);
      const yaw = (e) => Math.atan2(-e.elements[2], e.elements[0]),
        at = wheels();
      for (const [k, e] of at.entries()) {
        const x = m.axles[k >> 1];
        assert.ok(Math.abs(e.elements[12] - 100 - x) < 1e-4);
        assert.ok(Math.abs(e.elements[13] - m.wheel) < 1e-4);
        const side = k < 2 ? 1 : k >= at.length - 2 ? -1 : 0;
        assert.ok(Math.abs(yaw(e) - 0.3 * side) < 1e-4, `rueda ${k}: ${yaw(e)}`);
      }
      // It rolls towards -X: after a quarter of a turn what was on top is at the front.
      fleet.set(i, { ...pose, steer: 0, run: (m.wheel * Math.PI) / 2 });
      const top = new T.Vector3(0, m.wheel, 0).applyMatrix4(wheels()[0]);
      assert.ok(top.x < 100 + m.axles[0] - 0.9 * m.wheel, `${top.x}`);
      for (const mesh of fleet.meshes) assert.equal(mesh.userData.owners[i].lane, 7);
      fleet.set(i, null);
      assert.equal(fleet.poseOf(i), null);
      assert.ok(wheels().every((e) => e.elements[0] === 0 && e.elements[5] === 0));
    });
test("Un shuttle pasa por el carril de cualquier grúa de patio y por debajo de la de muelle", () => {
  const high = 10.67;
  for (const [mode, list] of [
    ["manual", makers.rtg],
    ["auto", makers.asc],
  ])
    for (const maker of list) {
      const crane = craneOf({ mode, maker });
      for (const back of [-12.6, -21.6, -42.6])
        assert.equal(
          touches(crane.tower([6, back], paint), box(-30, 30, 0.2, high, -2.75, 2.75)),
          undefined,
          `${mode} ${maker}`,
        );
    }
  for (const maker of makers.sts) {
    const tower = quayCrane({ maker }).tower(paint);
    assert.equal(touches(tower, box(-30, 30, 0.2, high, -11.4, -5.6)), undefined, `STS ${maker}`);
    // Where they turn into the road behind, and how far from the middle of the crane the legs go
    assert.equal(touches(tower, box(-30, 30, 0.2, high, -40, -19.05)), undefined, `STS ${maker}`);
    for (const x of [-30, 14.3])
      assert.equal(touches(tower, box(x, x + 15.7, 0.2, high, -40, 0)), undefined, `STS ${maker}`);
  }
});
test("Las luces de una grúa de patio parada van encima de sus vigas", () => {
  for (const [mode, list] of [
    ["manual", makers.rtg],
    ["auto", makers.asc],
  ])
    for (const maker of [undefined, ...list])
      for (const back of [-12.6, -21.6, -42.6]) {
        const crane = craneOf({ mode, maker }),
          body = crane
            ? crane.tower([6, back], paint)
            : portal([6, back], mode === "auto", mode === "auto"),
          [x, y, far = y] = crane?.dome ?? portalDome;
        for (const d of [-x, x])
          for (const [z, high] of [
            [6, y],
            [back, far],
          ]) {
            const at = (from, to) =>
              touches(body, box(d - 0.18, d + 0.18, high + from, high + to, z - 0.18, z + 0.18));
            assert.ok(at(-0.08, 0.04), `${mode} ${maker}: la luz flota`);
            assert.equal(at(0.05, 0.45), undefined, `${mode} ${maker}: la luz no se ve`);
          }
      }
});
