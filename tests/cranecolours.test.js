// The colour of the cranes: a field of the plan that nobody has to fill in.
import assert from "node:assert/strict";
import test from "node:test";
import { inkOn, swatches } from "../src/model/colours.js";
import { checkShape } from "../src/model/drawing.js";
import { draw, planLink, preset, sharedPlan, validate } from "../src/model/layout.js";

const blue = "#1f55a5",
  green = "#1F7A4D",
  // Both kinds of plan: by rows and columns, and drawn piece by piece
  plans = [preset, () => draw(preset())],
  painted = (make, colours) => Object.assign(make(), { colours });

test("Un plano puede decir el color de las grúas de muelle y de patio, juntas o por separado", () => {
  for (const make of plans)
    for (const colours of [
      undefined,
      {},
      { sts: blue },
      { yard: green },
      { sts: blue, yard: green },
    ])
      validate(painted(make, colours));
  checkShape(painted(plans[1], { sts: blue }));
});
test("Un color que no es #rrggbb no se acepta", () => {
  for (const make of plans)
    for (const colours of [
      null,
      blue,
      [],
      { sts: "blue" },
      { sts: "#12345" },
      { yard: "#1234567" },
      { yard: 0x1f55a5 },
      { sts: null },
      { yard: "#1f55a5;color:red" },
      { yard: ["#1f55a5"] },
    ])
      assert.throws(
        () => validate(painted(make, colours)),
        /incorrecto/,
        JSON.stringify(colours) ?? "",
      );
  assert.throws(() => checkShape(painted(plans[1], { sts: 1 })), /incorrecto/);
});
test("El color no se pierde al medir el plano ni al mandarlo en la dirección", () => {
  const colours = { sts: blue, yard: green };
  assert.deepEqual(draw(painted(preset, colours)).colours, colours);
  for (const make of plans)
    assert.deepEqual(sharedPlan(planLink(painted(make, colours))).colours, colours);
  // Without it the plan is the one of always.
  assert.ok(!("colours" in draw(preset())));
});
test("Los colores de la lista son válidos y distintos, y su letra se lee encima", () => {
  assert.equal(new Set(swatches.map(([c]) => c)).size, swatches.length);
  const light = (hex) => {
      const [r, g, b] = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    },
    contrast = (a, b) => {
      const [p, q] = [light(a), light(b)].sort((x, y) => y - x);
      return (p + 0.05) / (q + 0.05);
    };
  for (const [c, name] of swatches) {
    validate(painted(preset, { sts: c }));
    assert.ok(name);
    assert.ok(contrast(c, inkOn(c)) > 3, `${name}: ${contrast(c, inkOn(c))}`);
  }
  for (const c of ["#ffffff", "#ffff00", "#7f7f7f", "#000000", "#00ff00"])
    assert.ok(contrast(c, inkOn(c)) > 3, c);
});
