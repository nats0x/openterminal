// The renderer and what it says of the machine, without a browser.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const stands = {
  "ui/live.js": 'export const real = false, plan = undefined, fleet = null, zone = "UTC";',
  "ui/dom.js": "export const notice = () => {}, timer = 0;",
  // three.js with a renderer that draws nothing and gives the name of `globalThis.card`
  three: `export * from "${import.meta.resolve("three")}";
    export class WebGLRenderer {
      domElement = document;
      shadowMap = {};
      debug = {};
      setOpaqueSort(sort) {
        this.sort = sort;
      }
      gl = { getExtension: () => ({}), getParameter: () => card, generateMipmap: (k) => copies.push(k) };
      getContext = () => this.gl;
    }`,
};
registerHooks({
  resolve: (name, context, next) =>
    name === "three" && context.parentURL.includes("/src/scene/stage.js")
      ? { url: "stand:/src/three", shortCircuit: true }
      : next(name, context),
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = true;
// What generateMipmap() has been asked for
const copies = [];
globalThis.copies = copies;
// An element that takes whatever is asked of it
globalThis.document = new Proxy(() => {}, { get: () => document, apply: () => document });

test("reconoce los equipos sin tarjeta gráfica, que dibujan con el procesador", async () => {
  const cards = {
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)": true,
    "llvmpipe (LLVM 19.1.7, 128 bits)": true,
    // Windows in a virtual machine or without the driver of its card
    "ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)": true,
    "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)": false,
    "ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)": false,
  };
  for (const [card, slow] of Object.entries(cards)) {
    globalThis.card = card;
    const { software } = await import(`../src/scene/stage.js?${encodeURIComponent(card)}`);
    assert.equal(software, slow, card);
  }
});

test("pide dos veces las copias pequeñas de cada imagen, que a la primera pueden salir a medias", async () => {
  globalThis.card =
    "ANGLE (AMD, AMD Radeon(TM) 8060S Graphics (0x00001586) Direct3D11 vs_5_0 ps_5_0, D3D11)";
  const { r } = await import("../src/scene/stage.js?dos");
  r.getContext().generateMipmap(7);
  assert.deepEqual(copies, [7, 7]);
});

test("lo que comparte material se dibuja seguido si también comparte programa", async () => {
  globalThis.card = "ANGLE (AMD, AMD Radeon RX 7600 (0x00007480) Direct3D11 vs_5_0 ps_5_0, D3D11)";
  const { r } = await import("../src/scene/stage.js?orden"),
    // Meshes and instances with a colour of their own and without it, mixed from near to far
    list = Array.from({ length: 30 }, (_, i) => ({
      ...{ groupOrder: 0, renderOrder: 0, material: { id: i % 2 }, z: i, id: i },
      object: { isInstancedMesh: i % 3 > 0, instanceColor: i % 3 > 1 ? {} : null },
    }));
  const kinds = list
    .sort(r.sort)
    .map(({ material, object }) =>
      [material.id, object.isInstancedMesh, Boolean(object.instanceColor)].join(),
    );
  assert.equal(kinds.filter((k, i) => k !== kinds[i - 1]).length, new Set(kinds).size);
});
