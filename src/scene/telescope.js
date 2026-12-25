// Spreaders that open and close. Their arms slide in the shader, so all those of a kind still go in
// one draw call: a vertex says whether it is on an arm, and an instance how far the arms are out.
import * as T from "three";
import { long } from "../model/sizes.js";
import { tinted } from "./kit.js";

const inner = 2.72, // half of the frame in the middle, which never moves
  top = 2.06, // nothing over it slides either
  slide = `transformed.x+=arm*grip.x;transformed.y+=pin*(1.-grip.y);`;
// Makes a material move the arms, before anything else reads where the vertex is.
const sliding = (material, key) => {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    before.call(material, shader, r);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec2 grip;attribute float arm;attribute float pin;",
      )
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${slide}`);
  };
  material.customProgramCacheKey = () => key;
  return material;
};
const material = tinted.clone();
material.onBeforeCompile = tinted.onBeforeCompile;
sliding(material, "telescope");
const shadow = sliding(
  new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }),
  "telescope-shadow",
);
// Instances of a spreader drawn open for 40 ft, around the middle of the container. The pins are
// its twistlocks of the middle, at less than half a metre from there, and go up when they are not
// in use.
export function telescopes(geometry, count) {
  // The same buffers with three more. Whoever paints the geometry again also paints this one.
  const own = new T.BufferGeometry().setIndex(geometry.index),
    { position } = geometry.attributes,
    arm = new Float32Array(position.count),
    pin = new Float32Array(position.count);
  for (const [name, a] of Object.entries(geometry.attributes)) own.setAttribute(name, a);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    if (Math.abs(x) > inner && y < top) arm[i] = Math.sign(x);
    if (Math.abs(x) < 0.5 && y < 1.6) pin[i] = 0.3;
  }
  own.setAttribute("arm", new T.BufferAttribute(arm, 1));
  own.setAttribute("pin", new T.BufferAttribute(pin, 1));
  own.setAttribute(
    "grip",
    new T.InstancedBufferAttribute(new Float32Array(2 * count), 2).setUsage(T.DynamicDrawUsage),
  );
  const m = new T.InstancedMesh(own, material, count);
  m.customDepthMaterial = shadow;
  m.userData.source = geometry;
  return m;
}
// Sets spreader i to what the model says: `open` metres between its ends, and `twin` for the pins.
export function stretch(m, i, { open = long[40], twin = 0 }) {
  const { grip } = m.geometry.attributes;
  grip.setXY(i, (open - long[40]) / 2, twin);
  grip.needsUpdate = true;
}
