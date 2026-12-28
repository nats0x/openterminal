// The line of time of the lower edge, on a page with just what it uses
import assert from "node:assert/strict";
import test from "node:test";

process.env.TZ = "Europe/Madrid"; // the hours of the terminal

class Part extends EventTarget {
  hidden = false;
  value = "";
  textContent = "";
  clientWidth = 0; // without room, the chart is not drawn
  classes = new Set();
  classList = {
    toggle: (name, on) => (on ? this.classes.add(name) : this.classes.delete(name)),
    contains: (name) => this.classes.has(name),
  };
  content = {}; // of a template, for the icons
  children = [];
  replaceChildren(...list) {
    this.children = list;
  }
  prepend(e) {
    this.children.unshift(e);
  }
  getAttribute() {}
}
const parts = {},
  part = (q) => (parts[q] ??= new Part());
Object.assign(globalThis, {
  __DEMO__: true,
  location: { protocol: "https:", search: "?lang=es", reload() {} },
  localStorage: { getItem: () => null, setItem() {} },
  document: {
    body: new Part(),
    querySelector: (q) => (q === "#incident" ? null : part(q)),
    querySelectorAll: () => [],
    createElement: () => new Part(),
  },
  requestIdleCallback() {},
});
part("#speed").value = "4";
const { clock, serverNow } = await import("../src/ui/clock.js"),
  { timeline } = await import("../src/ui/timeline.js");
let left = 0;
const line = timeline({ onPast: () => left++ }),
  day = 24 * 3600,
  near = (a, b) => assert.ok(Math.abs(a - b) < 5, `${a} y ${b}`),
  // Takes the handle to a place of the line, from 0 to 1000, and lets go of it
  pull = (value) => {
    part("#timeAt").onpointerdown();
    part("#timeAt").value = value;
    part("#timeAt").oninput();
    part("#timeAt").dispatchEvent(new Event("pointerup"));
  };

test("En directo no hay velocidades ni pausa, y la hora es la de ahora", () => {
  line.frame();
  assert.deepEqual([clock.live, clock.scale], [true, 1]);
  assert.ok(part("#speed").hidden && part("#timePlay").hidden && part("#timeLive").disabled);
  assert.equal(part("#timeLive span").textContent, "En directo");
  assert.equal(part("#timeAt").value, 1000);
});
test("Al llevarla hacia atrás se ve esa hora, con velocidad y pausa, y espera mientras se arrastra", () => {
  part("#timeAt").onpointerdown();
  part("#timeAt").value = 500;
  part("#timeAt").oninput();
  near(clock.time, serverNow() - day / 2);
  assert.deepEqual([clock.live, clock.scale, left], [false, 0, 1]);
  part("#timeAt").dispatchEvent(new Event("pointerup"));
  assert.equal(clock.scale, 4);
  assert.ok(!part("#speed").hidden && !part("#timePlay").hidden && !part("#timeLive").disabled);
  assert.equal(part("#timeLive span").textContent, "Volver al directo");
  part("#timePlay").onclick();
  assert.equal(clock.scale, 0);
  part("#timePlay").onclick();
  assert.equal(clock.scale, 4);
});
test("Se vuelve al directo con el botón, al llegar al final de la línea y al alcanzarlo", () => {
  const back = [
    () => part("#timeLive").onclick(),
    () => pull(1000),
    () => {
      clock.time = serverNow();
      line.frame();
    },
  ];
  for (const go of back) {
    pull(300);
    assert.equal(clock.live, false);
    go();
    assert.deepEqual([clock.live, clock.scale, clock.window], [true, 1, null]);
  }
});
test("Una hora de hace días se ve en su ventana y se para al acabar", () => {
  const from = serverNow() - 5 * day;
  line.replay(from + 60, [from, from + 3600]);
  assert.deepEqual([clock.live, clock.window, clock.scale], [false, [from, from + 3600], 4]);
  clock.time = from + 3600;
  line.frame();
  assert.deepEqual([clock.live, clock.scale], [false, 0]);
  // And from its end it begins again.
  part("#timePlay").onclick();
  assert.deepEqual([clock.time, clock.scale], [from, 4]);
  part("#timeLive").onclick();
});
test("Cada día tiene su botón: se ve a la misma hora, en una línea que va de medianoche a medianoche", () => {
  const { children: days } = line.days(),
    now = new Date(serverNow() * 1000),
    // Midnight of so many days ago
    midnight = (ago) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago) / 1000;
  assert.equal(days.length, 7);
  assert.deepEqual(
    days.slice(-2).map((b) => b.textContent),
    ["Ayer", "Hoy"],
  );
  const seen = () => days.findIndex((b) => b.ariaPressed === "true");
  line.frame();
  assert.equal(seen(), 6);
  for (const ago of [1, 6]) {
    days[6 - ago].onclick();
    line.frame();
    assert.equal(clock.live, false);
    near(clock.window[0], midnight(ago));
    near(clock.window[1], midnight(ago - 1));
    const at = new Date(clock.time * 1000);
    near(clock.time - midnight(ago), at.getHours() * 3600 + at.getMinutes() * 60 + at.getSeconds());
    assert.ok(Math.abs(at.getHours() - now.getHours()) <= 1);
    assert.equal(seen(), 6 - ago);
  }
  // Today goes to the present, and its line begins at midnight.
  days[6].onclick();
  assert.equal(clock.live, true);
  pull(0);
  near(clock.window[0], Math.min(midnight(0), serverNow() - 60));
  part("#timeLive").onclick();
});
