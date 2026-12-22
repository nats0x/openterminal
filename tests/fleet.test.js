import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { fleet } from "../src/scene/yard.js";

const geometry = new T.BoxGeometry(),
  material = new T.MeshBasicMaterial(),
  cabs = Array.from({ length: 6 }, () => ({ body: geometry, geometry, map: material }));

test("cada camión se dibuja una sola vez, con su dueño y en su sitio", () => {
  const trucks = fleet({
    scene: new T.Scene(),
    tinted: material,
    trailer: geometry,
    cabs,
    count: 20,
  });
  for (let i = 0; i < 20; i++) {
    trucks.add({ lane: i }, 0xffffff);
    trucks.set(i, { x: i * 10, z: 0, angle: 0 });
  }
  trucks.commit();
  const [trailers, ...bodies] = trucks.meshes,
    m = new T.Matrix4(),
    seen = [];
  assert.equal(trailers.count, 20);
  for (const body of bodies)
    for (let j = 0; j < body.count; j++) {
      const { lane } = trucks.ownerOf(body, j);
      body.getMatrixAt(j, m);
      assert.equal(m.elements[12], lane * 10 - 5);
      assert.deepEqual(trucks.ownerOf(trailers, lane), { lane });
      seen.push(lane);
    }
  assert.deepEqual(
    seen.sort((a, b) => a - b),
    Array.from({ length: 20 }, (_, i) => i),
  );
});

test("un plano con menos camiones que marcas no deja huecos", () => {
  const trucks = fleet({
    scene: new T.Scene(),
    tinted: material,
    trailer: geometry,
    cabs,
    count: 2,
  });
  trucks.add(null, 0xffffff);
  trucks.add(null, 0xffffff);
  trucks.commit();
  assert.deepEqual(
    trucks.meshes.map((m) => m.count),
    [2, 1, 1, 0, 0, 0, 0],
  );
});
