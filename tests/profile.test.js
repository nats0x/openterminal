// The ship from the side in the view of the load, without a browser: the canvas takes note of the
// rectangles and of the outline of the hull.
import assert from "node:assert/strict";
import test from "node:test";
import { coverAt, funnelParts, gearParts } from "../src/model/hull.js";
import { craneColumns } from "../src/model/layout.js";
import { models } from "../src/model/shipmodels.js";
import { shipDesign } from "../src/model/stowage.js";

let boxes = [],
  rim = [];
const g = new Proxy(
  { fillRect: (...box) => boxes.push(box) },
  { get: (own, name) => own[name] ?? (() => {}), set: () => true },
);
globalThis.__DEMO__ = false;
globalThis.document = {
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => ({ getContext: () => g, style: {}, dataset: {} }),
};
globalThis.devicePixelRatio = 1;
globalThis.Path2D = class {
  constructor() {
    rim = [];
  }
  lineTo(x, y) {
    rim.push([x, y]);
  }
};
const { profile } = await import("../src/ui/profile.js");

test("El barco de costado lleva las chimeneas, las grúas y la proa de su modelo", () => {
  const host = { style: {}, clientWidth: 4000, replaceChildren() {}, append() {} },
    view = profile(host, () => {});
  for (const [model, { length }] of Object.entries(models)) {
    const [, l] = length,
      columns = craneColumns(l, 1, model),
      ship = { stern: -l / 2, bow: l / 2, x: 0, line: 0, columns, vessel: "Prueba", model },
      d = shipDesign(ship);
    boxes = [];
    view.open(d, []);
    view.draw(() => ({}), [], 0, "#123456", "#000");
    for (const { x, long, from, to } of [...funnelParts(d), ...gearParts(d)])
      assert.ok(
        boxes.some(([a, b, w, h]) =>
          [x - long / 2 - a, from - b, long - w, to - from - h].every((v) => Math.abs(v) < 0.4),
        ),
        `${model}: ${[x, from, to]}`,
      );
    // What rises over the bow is part of the outline.
    for (const x of [d.bow - 8, d.bow - 14])
      if (coverAt(d, x))
        assert.ok(
          rim.some(([a, y]) => Math.abs(a - x) < l / 60 && Math.abs(y - coverAt(d, a)) < 0.01),
          model,
        );
  }
});
