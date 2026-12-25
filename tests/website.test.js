// The scene of the website's clips, without a browser: the page takes whatever is asked of it and
// the renderer draws nothing.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { waterside } from "../src/model/waterside.js";

const renderer = `export * from "${import.meta.resolve("three")}";
  export class WebGLRenderer {
    domElement = document.createElement("canvas");
    shadowMap = {};
    debug = {};
    capabilities = { getMaxAnisotropy: () => 1 };
    info = {};
    setOpaqueSort() {}
    setPixelRatio() {}
    setSize() {}
    render() {}
    getContext = () => ({ getExtension: () => null, getParameter: () => "" });
  }`;
registerHooks({
  resolve: (name, context, next) =>
    name === "three" && context.parentURL.includes("/src/scene/stage.js")
      ? { url: "stand:three", shortCircuit: true }
      : next(name, context),
  load: (url, context, next) =>
    url === "stand:three"
      ? { format: "module", source: renderer, shortCircuit: true }
      : next(url, context),
});
const any = new Proxy(function () {}, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : key === "length" ? 0 : any),
  set: () => true,
  apply: () => any,
  construct: () => any,
});
Object.assign(globalThis, {
  __DEMO__: true,
  document: any,
  devicePixelRatio: 1,
  innerWidth: 1280,
  innerHeight: 720,
  addEventListener() {},
  matchMedia: () => any,
  Image: class {},
  Path2D: class {},
});

test("En los vídeos de la web se mueven los camiones y también los shuttles", async () => {
  const { escena } = await import("../src/web/escena.js"),
    { frame } = await escena(waterside()),
    { fleets } = await import("../src/scene/vehicles.js"),
    // How many times the places of the machines have gone to the graphics card
    sent = () => fleets.map(({ meshes }) => meshes[0].instanceMatrix.version),
    view = { hour: 11, eye: [0, 50, 0], to: [0, 0, -50] };
  frame({ t: 0, ...view });
  const before = sent();
  assert.equal(before.length, 2);
  frame({ t: 1, ...view });
  for (const [i, n] of sent().entries()) assert.ok(n > before[i], ["camiones", "shuttles"][i]);
});
