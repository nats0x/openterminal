// The open sea around the ship of the load, without a browser
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { stemAt } from "../src/model/hull.js";
import { breadthIn } from "../src/model/stow.js";
import { water } from "../src/model/stowage.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), ctrl = {},
    skyLight = { day: { value: 1 }, warmth: { value: 0 }, sunlight: { value: new T.Vector3() } };`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
const { ocean } = await import("../src/scene/ocean.js"),
  open = ocean({ sunlight: { value: new T.Vector3(0, 1, 0) } }),
  { uniforms } = open.material;

test("La espuma sigue el casco de cada barco donde lo corta el agua", () => {
  for (const [length, beam] of [
    [100, 16],
    [172, 27.6],
    [260, 32.2],
    [400, 61.5],
  ]) {
    const d = { stern: 40 - length / 2, bow: 40 + length / 2, beam, centre: beam / 2 + 2 };
    open.fit(d);
    const [from, to] = uniforms.ends.value.toArray(),
      { x: middle, z: centre } = open.position,
      { value: outline } = uniforms.outline,
      last = outline.length - 1;
    assert.ok(Math.abs(middle + from - d.stern) < 1e-9);
    assert.ok(Math.abs(middle + to - stemAt(d, water).x) < 1e-9);
    assert.equal(centre, d.centre);
    for (const [i, half] of outline.entries()) {
      const x = middle + from + ((to - from) * i) / last;
      assert.ok(Math.abs(half - breadthIn(d, water, x)) < 1e-4, `${length} m, x ${x}: ${half}`);
    }
    assert.ok(Math.max(...outline) > beam * 0.48);
    assert.ok(outline[last] < 0.01);
  }
});

test("El barco avanza, se para poco a poco y el mar no acumula números en semanas", () => {
  const { way, run, swell, flow, wide } = uniforms,
    all = () => [way.value, run.value, wide.value, ...flow.value, ...swell.value.map((s) => s.w)];
  let t = 1.7e9;
  const sail = (seconds, dt, going) => {
    for (let k = Math.round(seconds / dt); k--; t += dt) open.sail(t, dt, going);
  };
  sail(1, 0.05, 1);
  const before = run.value;
  sail(1, 0.05, 1);
  assert.ok(Math.abs(run.value - before - 10) < 0.1, "10 metros en un segundo");
  for (let k = 0; k < 200; k++) {
    const { value } = way;
    sail(0.05, 0.05, 0);
    assert.ok(way.value <= value && value - way.value < 0.1, "se para de golpe");
  }
  assert.ok(way.value < 0.001);
  // Three weeks, at a tenth of a second a frame
  sail(3 * 7 * 24 * 3600, 0.1, 1);
  for (const v of all()) assert.ok(Math.abs(v) <= 60000, String(v));
  for (const s of swell.value) assert.ok(Math.abs(s.w) <= 2 * Math.PI);
});
