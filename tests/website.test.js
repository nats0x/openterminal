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
const any = new Proxy(() => {}, {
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

test("Cada plano del blog dice lo que se ve en los dos idiomas y tiene siempre cámara", async () => {
  const { planos } = await import("../src/web/planos.js"),
    // The least that the shots ask of the scene: machines that stay still, but for the first lift
    e = {
      arrival: () => 0,
      crane: () => ({ y: 10, z: 0 }),
      carriers: () => [0, 0, 0].map(() => ({ x: 0, z: 0 })),
      railCrane: (t) => ({ x: 0, z: -640, locked: t > 90 }),
      trains: () => [{ track: 0, s: 1, shift: 1 }],
      G: { rail: { trackZ: [-690] } },
    };
  for (const [name, { ve, segundos, toma }] of Object.entries(planos)) {
    assert.match(name, /^[a-z]+(-[a-z]+)*$/);
    for (const text of [ve.es, ve.en]) assert.match(text, /^[A-Z].+\.$/, name);
    assert.ok(segundos >= 4 && segundos <= 6, name);
    for (const u of [0, 0.5, 0.99]) {
      const { t, hour, eye, to, fov } = toma(e, u);
      assert.ok([t, hour, fov, ...eye, ...to].every(Number.isFinite), `${name} en ${u}`);
      assert.equal(eye.length + to.length, 6, name);
    }
  }
});
