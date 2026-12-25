import assert from "node:assert/strict";
import test from "node:test";
import { gestures } from "../src/ui/gestures.js";

// What it sees in some events, [where, type, { data }]
function seen(events, typing = false) {
  const page = new EventTarget(),
    canvas = new EventTarget(),
    out = [];
  gestures({ page, canvas, ignored: () => typing, done: (step) => out.push(step) });
  for (const [where, type, data] of events)
    (where === "page" ? page : canvas).dispatchEvent(Object.assign(new Event(type), data));
  return [...new Set(out)];
}
const at = (type, id, x, y, kind, button = 0) => [
  "canvas",
  type,
  { pointerId: id, clientX: x, clientY: y, pointerType: kind, button },
];

test("Con teclado y ratón reconoce moverse, girar y acercar", () => {
  assert.deepEqual(seen([["page", "keydown", { code: "KeyA" }]]), ["move"]);
  for (const code of ["KeyQ", "KeyE", "KeyR", "KeyF"])
    assert.deepEqual(seen([["page", "keydown", { code }]]), ["turn"]);
  assert.deepEqual(seen([["page", "keydown", { code: "KeyA" }]], true), []);
  assert.deepEqual(seen([["page", "keydown", { code: "KeyP" }]]), []);
  assert.deepEqual(seen([["page", "keydown", { code: "KeyS", ctrlKey: true }]]), []);
  assert.deepEqual(seen([["canvas", "wheel", { deltaY: 3 }]]), ["zoom"]);
  const drag = (button) => [
    at("pointerdown", 1, 100, 100, "mouse", button),
    at("pointermove", 1, 160, 100, "mouse"),
    at("pointerup", 1, 160, 100, "mouse", button),
  ];
  assert.deepEqual(seen(drag(0)), ["turn"]);
  assert.deepEqual(seen(drag(2)), ["move"]);
});
test("Un clic o mover el ratón sin pulsar no es arrastrar", () => {
  assert.deepEqual(
    seen([
      at("pointermove", 1, 10, 10, "mouse"),
      at("pointerdown", 1, 100, 100, "mouse"),
      at("pointermove", 1, 103, 101, "mouse"),
      at("pointerup", 1, 103, 101, "mouse"),
      at("pointermove", 1, 300, 300, "mouse"),
    ]),
    [],
  );
});
test("Con los dedos: uno gira, dos mueven y al separarlos se acerca", () => {
  assert.deepEqual(
    seen([at("pointerdown", 1, 100, 100, "touch"), at("pointermove", 1, 100, 160, "touch")]),
    ["turn"],
  );
  const two = [at("pointerdown", 1, 100, 100, "touch"), at("pointerdown", 2, 200, 100, "touch")];
  assert.deepEqual(
    seen([
      ...two,
      at("pointermove", 1, 100, 110, "touch"),
      at("pointermove", 2, 200, 110, "touch"),
      at("pointermove", 1, 100, 150, "touch"),
      at("pointermove", 2, 200, 150, "touch"),
    ]),
    ["move"],
  );
  assert.deepEqual(
    seen([
      ...two,
      at("pointermove", 1, 80, 100, "touch"),
      at("pointermove", 2, 220, 100, "touch"),
      at("pointermove", 1, 60, 100, "touch"),
      at("pointermove", 2, 240, 100, "touch"),
    ]),
    ["zoom"],
  );
});
