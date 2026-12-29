// The containers of an incident, without the name of any carrier, and those of the scene of which they
// take the place while it is open.
import * as T from "three";
import { longOf } from "../../model/sizes.js";
import { crate, palettes, skins, storage } from "../containers.js";
import { vessels } from "../ships.js";
import { scene } from "../stage.js";

const o = new T.Object3D(),
  tone = new T.Color(),
  none = new T.Matrix4().makeScale(0, 0, 0);
const bell = (x, middle, half) => Math.max(0, 1 - ((x - middle) / half) ** 2) ** 2;
// A container that has fallen on its end at -X: that end has gone in and up at its lower part, some metres
// `deep`, the walls bulge out next to it, the roof sinks and all of it is a bit twisted.
function crushed(deep) {
  const g = new T.BoxGeometry(1, 1, 1, 30, 6, 6),
    { position: p, uv } = g.attributes,
    faces = g.groups.map(({ start }) => g.index.array[start]), // first vertex of each face
    face = (i) => faces.findLastIndex((from) => from <= i),
    sides = Array.from({ length: p.count }, (_, i) => face(i)),
    hard = Math.min(1, deep / 0.7); // share of the most that it is crushed, 70 cm
  // Places in the atlas, between those of the corners of the usual box
  for (const name of ["uv", "uv20", "uv45"]) {
    const corners = crate.attributes[name],
      list = new Float32Array(2 * p.count);
    for (let i = 0; i < p.count; i++)
      for (const k of [0, 1]) {
        const [a, b, c, d] = [0, 1, 2, 3].map((n) => corners.array[2 * (4 * sides[i] + n) + k]),
          [u, v] = [uv.getX(i), uv.getY(i)];
        list[2 * i + k] = (a + (b - a) * u) * v + (c + (d - c) * u) * (1 - v);
      }
    g.setAttribute(name, new T.BufferAttribute(list, 2));
  }
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      end = Math.min(1, Math.max(0, (-0.33 - x) / 0.17)) ** 2,
      low = 0.5 - y,
      swell = bell(x, -0.41, 0.12) * (1 - 3.6 * y * y),
      // Creases of the walls, that fade away from there
      fold = 0.016 * Math.sin(95 * x + 5 * y) * bell(x, -0.44, 0.42);
    p.setXYZ(
      i,
      x + hard * end * (0.012 + 0.034 * low + 0.012 * Math.sin(4 * z + 1)),
      y + hard * (end * 0.13 * low * (0.7 + 0.6 * z) - (y > 0 ? 0.075 * bell(x, -0.36, 0.16) : 0)),
      z + hard * (z * 0.17 * swell + (Math.abs(z) > 0.49 ? Math.sign(z) * fold : 0) + 0.02 * x * y),
    );
  }
  g.computeVertexNormals();
  return g;
}
// Opens some containers, { feet, color, at(t), dented, deep }, with the pose { x, y, z, q } or null, the
// hour from which one is crushed and how many metres. All of them are as crushed as the one that is
// most. `hides` says what they take the place of: `stowed`, the points of the `ship`, `load`, the box of
// a cycle of a lane, that is drawn plain where the scene has it, or until the hour `until`, and `rest`,
// the places of the yard that they fill. frame() needs the lanes of the scene.
export function boxes(list, { ship, stowed = [], load, rest = [] } = {}) {
  const skin = skins(undefined),
    count = list.length + (load ? 1 : 0),
    broken =
      list.some((b) => b.dented) && crushed(Math.max(...list.map((b) => (b.dented ? b.deep : 0)))),
    // As they are and, after a fall, as they end up
    [mesh, wreck] = [crate, broken].map((g) => g && new T.InstancedMesh(g, skin, count));
  for (const m of [mesh, wreck]) {
    if (!m) continue;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    for (const [i, { color }] of [...list, ...(load ? [load] : [])].entries())
      m.setColorAt(i, tone.set(color));
    scene.add(m);
  }
  const put = (i, visible, dented = false) => {
    if (!visible) o.scale.setScalar(0);
    o.updateMatrix();
    mesh.setMatrixAt(i, dented ? none : o.matrix);
    if (wreck) wreck.setMatrixAt(i, dented ? o.matrix : none);
  };
  // Hides the instances of a group for which test(x, y, z) is true, and gives what it takes to show them
  // again, for show().
  const hide = (meshes, test) => {
      const was = [];
      for (const m of meshes) {
        const array = m.instanceMatrix?.array ?? [];
        for (let i = 0; i < array.length; i += 16)
          if (test(array[i + 12], array[i + 13], array[i + 14])) {
            was.push([m, i, array.slice(i, i + 12)]);
            array.fill(0, i, i + 12);
            m.instanceMatrix.needsUpdate = true;
          }
      }
      return was;
    },
    show = (was) => {
      for (const [m, i, values] of was) {
        m.instanceMatrix.array.set(values, i);
        m.instanceMatrix.needsUpdate = true;
      }
    },
    // Those at rest in the yard whose places the list has
    piled =
      rest.length > 0 &&
      hide(storage.children, (x, _, z) =>
        rest.some((r) => {
          const [dx, dz, cos, sin] = [x - r.x, z - r.z, Math.cos(r.angle), Math.sin(r.angle)];
          return (
            Math.abs(dx * cos - dz * sin) < r.long / 2 && Math.abs(dx * sin + dz * cos) < r.wide / 2
          );
        }),
      );
  // The ship on which something is hidden, with what it takes to give it back
  let seen = null;
  function conceal() {
    const v = vessels.find((o) => o.ship === ship);
    if (seen?.v === v) return;
    seen = v && { v, was: [], signs: [] };
    if (!v) return;
    seen.was = hide(v.cargo.children, (x, y, z) =>
      stowed.some(
        (p) => Math.abs(x - p.x) < 0.1 && Math.abs(y - p.y) < 0.1 && Math.abs(z - p.z) < 0.1,
      ),
    );
    // Neither the name of the carrier nor that of the ship
    v.body.traverse((m) => {
      if (m.material?.map && !palettes.includes(m.material) && m.visible) seen.signs.push(m);
    });
    for (const m of seen.signs) m.visible = false;
  }
  function reveal() {
    if (!seen || !vessels.includes(seen.v)) return;
    show(seen.was);
    for (const m of seen.signs) m.visible = true;
  }
  return {
    frame(t, lanes) {
      if (ship) conceal();
      for (const [i, b] of list.entries()) {
        const p = b.at(t);
        if (p) {
          o.position.set(p.x, p.y, p.z);
          o.quaternion.set(...p.q);
          o.scale.set(longOf(b.feet), 2.62, 2.44);
        }
        put(i, p, t >= (b.dented ?? Infinity));
      }
      if (load) {
        const m = lanes[load.lane]?.cargo.get(load.cycle);
        if (m) {
          o.position.copy(m.position);
          o.quaternion.copy(m.quaternion);
          o.scale.copy(m.scale);
          m.visible = false;
        }
        put(list.length, m && t < (load.until ?? Infinity));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (wreck) wreck.instanceMatrix.needsUpdate = true;
    },
    close() {
      reveal();
      if (piled) show(piled);
      scene.remove(mesh);
      mesh.dispose();
      if (wreck) {
        scene.remove(wreck);
        wreck.dispose();
        broken.dispose();
      }
      skin.map.dispose();
      skin.dispose();
    },
  };
}
