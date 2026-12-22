import assert from "node:assert/strict";
import { test } from "node:test";
import { newer } from "../src/model/version.ts";

test("solo avisa si la versión publicada es posterior", () => {
  for (const [other, own, expected] of [
    ["1.1.0", "1.0.0", true],
    ["1.10.0", "1.9.3", true],
    ["2.0.0", "1.9.9", true],
    ["1.1.0", "1.1.0", false],
    ["1.0.9", "1.1.0", false],
    ["0.9.9", "1.0.0", false],
  ])
    assert.equal(newer(other, own), expected, `${other} frente a ${own}`);
});
test("una respuesta rara no se enseña", () => {
  for (const odd of [undefined, null, 2, "", "2", "2.0", "2.0.0-beta", "2.0.0<b>", ["2.0.0"], {}])
    assert.equal(newer(odd, "1.0.0"), false);
});
