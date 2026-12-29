import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { validate } from "../src/model/layout.js";
import { rotterdam } from "../src/model/rotterdam.js";

registerHooks({
  load: (url, context, next) =>
    url.endsWith("/src/ui/live.js")
      ? {
          format: "module",
          source: 'export const real = false, plan = undefined, zone = "Europe/Madrid";',
          shortCircuit: true,
        }
      : next(url, context),
});

test("la demo abre con la terminal de Róterdam, y la instalada con la de ejemplo", async () => {
  globalThis.__DEMO__ = true;
  assert.deepEqual((await import("../src/scene/plan.js?demo")).layout, validate(rotterdam()));
  globalThis.__DEMO__ = false;
  assert.equal((await import("../src/scene/plan.js?app")).layout.quay, 620);
});
