import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { kingpin, wheelbase } from "../src/model/traffic.js";
import { fleet } from "../src/scene/yard.js";

const geometry = new T.BoxGeometry(),
  material = new T.MeshBasicMaterial();
const models = (cabs, trailers) => ({
  cabs: Array.from({ length: cabs }, () => ({ body: geometry, geometry, map: material })),
  trailers: Array.from({ length: trailers }, (_, i) => ({ geometry, reefer: i === 2 })),
});
const make = (count, scene = new T.Scene()) =>
  fleet({
    scene,
    tinted: material,
    terminal: models(3, 2),
    road: { ...models(9, 4), short: geometry },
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
  assert.deepEqual(used, [1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0]);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((i) => Boolean(trucks.reefer(i))),
    [false, false, false, false, true, false],
  );
});

test("un camión con el remolque de 20 pies no enseña el largo, y al revés", () => {
  const trucks = make(1),
    p = { x: 3, z: 4, angle: 0.2, hitch: 0.3 },
    behind = { x: 5, z: 6, angle: 0.4, hitch: 0.1 },
    m = new T.Matrix4(),
    // Where the long trailer and the short one are, or nothing if they are hidden
    seen = () =>
      trucks.meshes
        .filter((mesh) => mesh.count)
        .slice(1)
        .map((mesh) => {
          mesh.getMatrixAt(0, m);
          return m.determinant() ? [m.elements[12], m.elements[14]] : null;
        });
  const i = trucks.add(null, 0xffffff, true, false, true);
  trucks.set(i, behind, true);
  assert.deepEqual(seen(), [null, [5, 6]]);
  trucks.set(i, p);
  assert.deepEqual(seen(), [[3, 4], null]);
  trucks.set(i, null);
  assert.deepEqual(seen(), [null, null]);
});

test("un camión que gira lleva en su sitio la cabeza, el rótulo y las ruedas, y al irse no queda nada", () => {
  const scene = new T.Scene(),
    trucks = make(1, scene),
    pose = { x: 10, z: 20, angle: Math.PI / 2, hitch: 0.4, steer: 0.3 };
  trucks.add({ lane: 0 }, 0xffffff);
  const drawn = scene.children.filter((m) => m.count),
    [wheels, body, livery, trailer] = drawn;
  // The same truck with objects of three.js. That angle turns it from -X towards +Z.
  const load = new T.Object3D(),
    tractor = new T.Object3D(),
    sides = [1, -1].map((side) => {
      const wheel = new T.Object3D();
      wheel.position.set(-wheelbase, 0.66, side * 1.07);
      wheel.rotation.y = pose.steer + (side < 0 ? Math.PI : 0);
      tractor.add(wheel);
      return wheel;
    });
  load.position.set(pose.x, 0, pose.z);
  load.rotation.y = pose.angle;
  tractor.position.set(pose.x, 0, pose.z + kingpin);
  tractor.rotation.y = pose.angle + pose.hitch;
  for (const o of [load, tractor]) o.updateMatrixWorld();
  for (const m of drawn) m.computeBoundingSphere();
  const versions = drawn.map((m) => m.instanceMatrix.version),
    m = new T.Matrix4(),
    check = (mesh, i, want) => {
      mesh.getMatrixAt(i, m);
      m.elements.forEach((v, k) => assert.ok(Math.abs(v - want.elements[k]) < 1e-5));
    };
  trucks.set(0, pose);
  trucks.commit();
  check(trailer, 0, load.matrixWorld);
  for (const mesh of [body, livery]) check(mesh, 0, tractor.matrixWorld);
  for (const [i, o] of sides.entries()) check(wheels, i, o.matrixWorld);
  // The card gets what has a new version, and the pointer looks for trucks in a new sphere.
  for (const [i, mesh] of drawn.entries()) {
    assert.ok(mesh.instanceMatrix.version > versions[i]);
    assert.equal(mesh.boundingSphere, null);
  }
  trucks.set(0, null);
  const none = new T.Matrix4().makeScale(0, 0, 0);
  for (const mesh of drawn) for (let i = 0; i < mesh.count; i++) check(mesh, i, none);
});
