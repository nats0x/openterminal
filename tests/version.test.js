import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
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

test("una versión nueva que llega con un error no se instala ni borra la copia buena", async () => {
  // public/sw.js with the caches of a browser, where put() takes any answer and addAll() only good ones
  const install = async (page) => {
    const stores = new Map([["openterminal-vieja", new Map([["./", "la buena"]])]]),
      on = {},
      get = async (path) => (path === "./" ? page.clone() : new Response("ok"));
    vm.runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
      URL,
      location: { href: "https://pagina.test/sw.js?v=nueva" },
      fetch: get,
      skipWaiting() {},
      clients: { claim() {} },
      addEventListener: (name, fn) => (on[name] = fn),
      caches: {
        keys: async () => [...stores.keys()],
        delete: async (name) => stores.delete(name),
        async open(name) {
          const store = stores.get(name) ?? new Map();
          stores.set(name, store);
          return {
            put: async (path, answer) => store.set(path, await answer.text()),
            async addAll(paths) {
              for (const path of paths) store.set(path, await (await get(path)).text());
            },
          };
        },
      },
    });
    let work;
    for (const step of ["install", "activate"]) {
      on[step]({ waitUntil: (p) => (work = p) });
      if (!(await work.then(() => true).catch(() => false))) break;
    }
    return stores;
  };
  const html = '<script src="./a.js"></script>',
    good = await install(new Response(html));
  assert.deepEqual([...good.keys()], ["openterminal-nueva"]);
  assert.deepEqual([...good.get("openterminal-nueva").keys()], ["./", "./a.js"]);
  const bad = await install(new Response("Service Unavailable", { status: 503 }));
  assert.equal(bad.get("openterminal-vieja").get("./"), "la buena");
});
