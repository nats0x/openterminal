import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { fleet } from "../src/scene/yard.js";

const geometry = new T.BoxGeometry(),
  material = new T.MeshBasicMaterial();
const models = (cabs, trailers) => ({
  cabs: Array.from({ length: cabs }, () => ({ body: geometry, geometry, map: material })),
  trailers: Array.from({ length: trailers }, (_, i) => ({ geometry, reefer: i === 2 })),
});
const make = (count) =>
  fleet({
    scene: new T.Scene(),
    tinted: material,
    terminal: models(3, 2),
    road: models(9, 4),
    steered: geometry,
    count,
  });

test("cada camión se dibuja una sola vez, con su dueño y en su sitio", () => {
  const trucks = make(40);
  for (let i = 0; i < 40; i++) {
    trucks.add({ lane: i }, 0xffffff, i % 2 === 1);
    trucks.set(i, { x: i * 10, z: 0, angle: 0 });
  }
  trucks.commit();
  const m = new T.Matrix4(),
    seen = { cab: [], trailer: [] };
  for (const mesh of trucks.meshes)
    for (let j = 0; j < mesh.count; j++) {
      const { lane } = trucks.ownerOf(mesh, j);
      mesh.getMatrixAt(j, m);
      // The tractor stands on the kingpin, 5 m ahead of the centre of the load.
      const x = m.elements[12] - lane * 10;
      assert.ok(x === 0 || x === -5, `${x}`);
      seen[x ? "cab" : "trailer"].push(lane);
    }
  for (const list of Object.values(seen))
    assert.deepEqual(
      list.sort((a, b) => a - b),
      Array.from({ length: 40 }, (_, i) => i),
    );
});

test("la terminal y la carretera llevan modelos distintos", () => {
  const trucks = make(6);
  for (let i = 0; i < 6; i++) trucks.add(null, 0xffffff, i > 1);
  const used = trucks.meshes.map((m) => m.count);
  assert.deepEqual(used, [1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((i) => Boolean(trucks.reefer(i))),
    [false, false, false, false, true, false],
  );
});
