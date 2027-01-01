// The empty spreader of an automatic yard crane over the racks of reefers, with the racks as they are
// drawn and without a browser
import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { registerHooks } from "./hooks.js";

const stands = {
  "ui/live.js": `import { waterside } from "../model/waterside.js";
    export const real = false, plan = waterside(), fleet = null, zone = "Europe/Madrid";`,
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v), r = { shadowMap: {} },
    skyLight = { day: { value: 1 }, warmth: { value: 0 }, sunlight: { value: V(0, 1, 0) } };`,
  // Without the stacks, only the racks are drawn.
  "scene/blocks.js": `import { G } from "./plan.js"; export const gantries = G.blocks;`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
globalThis.Path2D = class {
  addPath() {}
};
// A canvas where nothing is painted
const data = new Uint8ClampedArray(2 ** 24),
  ink = new Proxy(
    {},
    { get: () => () => ({ width: 99, data, addColorStop() {} }), set: () => true },
  );
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
const { G, traffic } = await import("../src/scene/plan.js"),
  { scene } = await import("../src/scene/stage.js"),
  { automated } = await import("../src/model/automated.js"),
  { readLayout } = await import("../src/model/layout.js"),
  { within } = await import("../src/model/motion.js"),
  { worldOf } = await import("../src/model/world.js"),
  { motionsOf } = await import("./motions.js"),
  { craneOf } = await import("../src/scene/makers/yard.js"),
  { painted } = await import("../src/scene/makers/colores.js"),
  { portal, trolley: plainTrolley } = await import("../src/scene/gantry.js"),
  { makers } = await import("../src/model/makers.js");
await import("../src/scene/reefers.js");

const start = Date.parse("2026-12-28T06:00:00Z") / 1000,
  tiers = 5;
// Height of the highest thing of a rack as it is drawn, with the boards of its lamps
function topOf(b, { u }) {
  const m = new T.Matrix4(),
    p = new T.Vector3();
  let top = 0;
  for (const o of scene.children) {
    if (!o.isInstancedMesh) continue;
    const { position } = o.geometry.attributes;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      const at = within(b.frame, { x: m.elements[12], z: m.elements[14] });
      if (Math.abs(at.x - u) > 2 || at.z < b.top - 8 || at.z > b.bottom + 8) continue;
      for (let k = 0; k < position.count; k++)
        top = Math.max(top, p.fromBufferAttribute(position, k).applyMatrix4(m).y);
    }
  }
  return top;
}
const racked = G.blocks.flatMap((b) =>
    (b.racks ?? []).filter((r) => r.tiers === tiers).map((r) => [b, r]),
  ),
  [top] = racked.map(([b, r]) => topOf(b, r));

test("Un rack de cinco alturas acaba en las tablillas de sus luces, a 14,30 m", () => {
  assert.ok(Math.abs(top - 14.3) < 0.03, `${top.toFixed(3)} m`);
});

test("El spreader vacío pasa por encima de las tablillas de los racks de cinco que cruza", () => {
  const over = new Map();
  for (const world of [{ G, traffic }, worldOf(readLayout(automated()), "Europe/Madrid", false)])
    for (const { b, at } of motionsOf(world)) {
      const racks = b.mode === "auto" && b.racks?.filter((r) => r.tiers === tiers);
      if (!racks?.length) continue;
      const key = `${b.name.trim()}${{ "-1": "<", 1: ">" }[b.end] ?? ""}`;
      for (let t = start; t < start + 7200; t += 0.25) {
        const { dx, trolley, height, locked } = at(t);
        // The racks begin 2.9 m from the lane, or as many rows further out as they have in its place. They
        // are 2.7 m wide, and the spreader is 2.44 m wide and 12.19 m long.
        if (trolley < 1.68 - 3 * b.fore) continue;
        if (!racks.some((r) => Math.abs(b.x + dx - r.u) < 6.1 + 1.35)) continue;
        over.set(key, Math.min(over.get(key) ?? 99, height + (locked ? -1.31 : 1.31) - top));
      }
    }
  for (const key of ["A10<", "A03", "A04", "D03", "D04"])
    assert.ok(over.has(key), `${key} no cruza ninguno: ${[...over.keys()]}`);
  for (const [key, gap] of over) assert.ok(gap > 0.2, `${key}: a ${gap.toFixed(2)} m`);
});

test("Con el gancho arriba, el spreader de una automática no toca su carro ni su pórtico", () => {
  // Half of the length and of the width of each part of the spreader, and its top over the middle of a
  // container: the frame, the headblock and the sheaves
  const parts = [
      [6.1, 1.22, 1.97],
      [1.8, 0.55, 2.36],
      [1.73, 0.43, 2.75],
    ],
    hook = Math.max(...motionsOf({ G, traffic }).map(({ at }) => at(start).height)),
    face = new T.Triangle();
  assert.ok(hook > 13);
  // Whether a piece has something in a box
  const touches = ({ index, attributes: { position } }, box) => {
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      const at = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
      face.setFromAttributeAndIndices(position, ...at);
      if (box.intersectsTriangle(face)) return true;
    }
    return false;
  };
  for (const maker of [undefined, ...makers.asc])
    for (const rows of [5, 10]) {
      const back = -6.6 - 3 * rows,
        crane = craneOf({ mode: "auto", maker }),
        own = (name, build) => painted(crane.kind, crane.maker, name, build),
        [tower, cart] = crane
          ? [
              own(`tower ${rows}`, (paint) => crane.tower([6, back], paint)),
              own("trolley false", (paint) => crane.trolley(paint, false)),
            ]
          : [portal([6, back], true, true), plainTrolley(false)];
      for (const [x, z, high] of parts) {
        const room = (y, from, to) =>
          new T.Box3(new T.Vector3(-x, y, from - z), new T.Vector3(x, y + 0.2, to + z));
        assert.ok(!touches(cart, room(hook + high - 15.6, 0, 0)), `${maker}: carro`);
        // From the lane to the last row
        assert.ok(!touches(tower, room(hook + high, back + 3.1, 0)), `${maker}: pórtico`);
      }
    }
});
