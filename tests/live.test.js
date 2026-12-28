import assert from "node:assert/strict";
import test from "node:test";

// The page as live.js sees it, in a browser that keeps nothing: what is open in it, what the
// connector says and how many times it has loaded again.
const parts = {},
  part = (q) => (parts[q] ??= { hidden: true, getAttribute: () => "index-1.js" }),
  every = {},
  said = { plan: { quay: 600 }, zone: "Europe/Madrid" };
let loads = 0;
Object.assign(globalThis, {
  __DEMO__: false,
  location: { protocol: "https:", search: "?lang=es", reload: () => loads++ },
  // There is no simulation open.
  document: {
    querySelector: (q) => (q === "#incident" ? null : part(q)),
    querySelectorAll: () => [],
  },
  setInterval: (f, ms) => (every[ms] = f),
  fetch: async (url) =>
    url === "./"
      ? new Response('<script type="module" src="index-1.js"></script>')
      : Response.json(url === "/api/plan" ? said.plan : { ...said, revision: 1, ships: [] }),
});
Object.defineProperty(globalThis, "sessionStorage", {
  configurable: true,
  get() {
    throw new DOMException("", "SecurityError");
  },
});
const { clock } = await import("../src/ui/clock.js");
await import("../src/ui/live.js");

test("Aunque el navegador no deje guardar nada, la pantalla se pone al día sola y no se recarga sin parar", async (t) => {
  let age = 0;
  t.mock.method(performance, "now", () => age);
  loads = 0;
  said.zone = "America/Mexico_City";
  await every[5000]();
  assert.equal(loads, 0, "acaba de cargarse");
  age = 600_001;
  await every[5000]();
  assert.equal(loads, 1);
  said.zone = "Europe/Madrid";
});
test("Con un plano nuevo, la pantalla espera a que acabe lo que alguien está haciendo en ella", async () => {
  loads = 0;
  said.plan = { quay: 700 };
  for (const doing of [
    ["#editor"],
    ["#cargo"],
    ["#setup", "#setup ol"],
    ["#berthing", "#berthTry"],
    ["#tos", "#fileForm"],
    ["#clearFile"],
  ]) {
    for (const q of doing) part(q).hidden = false;
    await every[60000]();
    for (const q of doing) part(q).hidden = true;
    assert.equal(loads, 0, doing.join());
  }
  Object.assign(clock, { window: [0, 3600], time: 1800 });
  await every[60000]();
  assert.equal(loads, 0, "en mitad de una reproducción");
  // Neither the end of one nor an open panel stops it.
  clock.time = 3600;
  part("#berthing").hidden = false;
  await every[60000]();
  assert.equal(loads, 1);
});
