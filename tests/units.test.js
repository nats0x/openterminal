// The equipment whose position comes from outside, as the page moves it. The socket, the clock of the
// page, the labels and the meshes are stand-ins.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const stands = {
  "scene/outsiders.js": `export const made = { now: 0, ever: 0 };
    export const kindOf = (type) => ({ top: 9, still: type === "STS" });
    export const outsider = () => (made.now++, made.ever++, { set() {}, remove: () => made.now-- });`,
  "ui/tags.js": `export const tag = () => ({ el: { classList: { toggle() {} } }, pos: { set() {} } }), untag = () => {};`,
  "ui/dom.js": `export const $ = () => ({ checked: true }), text = () => {};`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
let ms = 0; // of the page
performance.now = () => ms;
Date.now = () => 1.8e12 + ms;
globalThis.location = { protocol: "https:", host: "" };
globalThis.setInterval = () => {};
let socket;
globalThis.WebSocket = class {
  constructor() {
    socket = this;
  }
};
const { units, updateFeed } = await import("../src/ui/feed.js"),
  { made } = await import("../src/scene/outsiders.js"),
  hour = () => Date.now() / 1000,
  send = (...positions) =>
    socket.onmessage({ data: JSON.stringify({ time: hour(), positions, simulated: true }) }),
  frame = () => updateFeed(hour());
// Each test begins with all the equipment gone.
const alone = (name, fn) =>
  test(name, () => {
    ms += 60000;
    frame();
    assert.equal(units.size, 0);
    fn();
  });

alone(
  "Un equipo lento que no dice su rumbo mira hacia donde va, también con cuatro mensajes por segundo",
  () => {
    for (let k = 0; k < 40; k++) {
      // Towards the water at 0.8 m/s
      send({ id: "A", x: 5, z: 0.2 * k, ts: hour(), type: "TT" });
      ms += 250;
      frame();
    }
    const { pose, headed } = units.get("A");
    assert.ok(headed);
    assert.ok(Math.abs(pose.angle - Math.PI / 2) < 1e-6, `${pose.angle}`);
  },
);
alone("El que se ha quitado no vuelve con la misma posición, que el servidor aún repite", () => {
  const old = { id: "A", x: 5, z: 0, ts: hour(), type: "STS" },
    before = made.ever;
  for (let k = 0; k < 160; k++) {
    send(old);
    frame();
    ms += 250;
  }
  assert.equal(units.size, 0);
  assert.equal(made.ever, before + 1);
});
alone("Con la página oculta no se juntan más equipos de los que caben", () => {
  // No frame runs, and the hundred of the server are others every 40 s
  for (let s = 0; s < 400; s++) {
    ms += 1000;
    send(
      ...Array.from({ length: 100 }, (_, i) => ({
        id: `${Math.floor(s / 40)}-${i}`,
        x: i,
        z: 0,
        ts: hour(),
      })),
    );
    assert.ok(units.size <= 100, `${units.size}`);
  }
  // Those of now, once the others are forgotten
  assert.ok(units.has("9-0"));
  assert.equal(made.now, units.size);
});
alone("Un equipo que salta de sitio no dice que va a miles de kilómetros por hora", () => {
  const ts = hour();
  send({ id: "A", x: -300, z: 0, ts });
  send({ id: "A", x: 300, z: 0, ts: ts + 0.5 });
  assert.equal(units.get("A").speed, 0);
  assert.equal(units.get("A").pose.x, 300);
  send({ id: "A", x: 303, z: 0, ts: ts + 1.5 });
  assert.equal(units.get("A").speed, 3);
});
alone("Un mensaje sin el tipo no cambia la forma del equipo", () => {
  const before = made.ever;
  for (let k = 0; k < 10; k++) {
    send({ id: "A", x: k, z: 0, ts: hour(), ...(k % 2 === 0 && { type: "SHC" }) });
    ms += 1000;
    frame();
  }
  assert.equal(units.get("A").type, "SHC");
  assert.equal(made.ever, before + 1);
});
