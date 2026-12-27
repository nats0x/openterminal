import * as T from "three";
import { bake, beam, box, cylinder, dark, steel, tinted, white } from "./kit.js";
import { iron, zinc } from "./makers/parts.js";
import { G } from "./plan.js";
import { scene } from "./stage.js";

export const gauge = 1.67 / 2,
  ballast = 0x6f6a63,
  sleeper = 0x9a968c;
const red = 0xc8372d;

// Ballast, rails and sleepers between two distances of a line given as a function, in straight
// pieces of `step` metres at most.
export function lay(point, from, to, step) {
  const n = Math.max(1, Math.ceil((to - from) / step));
  for (let i = 0; i < n; i++) {
    const p = point(from + ((to - from) * i) / n),
      q = point(from + ((to - from) * (i + 1)) / n),
      length = Math.hypot(p.x - q.x, p.z - q.z) + 0.05,
      x = (p.x + q.x) / 2,
      z = (p.z + q.z) / 2,
      angle = Math.atan2(-(q.z - p.z), q.x - p.x);
    // Piece as long as the stretch, `off` metres to one side and centred at height y
    const part = (off, y, h, w, c) => {
      box(x + off * Math.sin(angle), y, z + off * Math.cos(angle), length, h, w, c).rotation.y =
        angle;
    };
    part(0, 0.1, 0.2, 3.1, ballast);
    for (const e of [-gauge, gauge]) part(e, 0.36, 0.14, 0.12, steel);
    const ties = Math.max(1, Math.round(length / 1.6));
    for (let k = 0; k < ties; k++) {
      const f = (k + 0.5) / ties;
      box(p.x + (q.x - p.x) * f, 0.24, p.z + (q.z - p.z) * f, 0.32, 0.12, 2.5, sleeper).rotation.y =
        angle;
    }
  }
}
// Buffers at the end of a track, that look to +X with their front 0.47 m from the origin: the ones of a
// yard, which slide on the rails and have a red lamp on a post, or those of a terminal of a few tracks
export function buffers({ yard, dir }) {
  if (yard) {
    box(-1.4, 1.3, 1.5 * dir, 0.08, 1.9, 0.08, zinc);
    box(-1.36, 2.2, 1.5 * dir, 0.2, 0.3, 0.3, dark);
    for (const s of [-1, 1]) {
      const z = s * gauge;
      beam([0, 0.4, z], [-0.1, 1.5, z], 0.26, red);
      beam([-0.1, 1.45, z], [-2.1, 0.42, z], 0.2, red);
      box(-1, 0.5, z, 2.6, 0.14, 0.34, iron);
      box(0.42, 1.06, s * 0.88, 0.1, 0.5, 0.5, iron);
      box(0.2, 1.06, s * 0.88, 0.5, 0.2, 0.2, iron);
    }
    box(0, 1.12, 0, 0.28, 0.56, 2.5, red);
    for (const z of [-0.8, 0, 0.8]) box(0.15, 1.12, z, 0.02, 0.54, 0.36, white);
  } else {
    for (const z of [-0.85, 0.85]) {
      box(0.12, 0.95, z, 0.35, 1.5, 0.3, red);
      beam([0.12, 1.4, z], [-1.68, 0.2, z], 0.24, red);
    }
    box(0.32, 1.3, 0, 0.3, 0.5, 2.5, white);
  }
  return bake();
}
// Puts them on all the tracks, once the batch is empty. Gives the function that at t leaves out the ones that
// the train of a simulated incident has torn off, { track, from }.
export function bufferStops(r) {
  const m = new T.InstancedMesh(buffers(r), tinted, r.tracks),
    o = new T.Object3D();
  m.castShadow = !r.yard;
  m.receiveShadow = true;
  scene.add(m);
  o.rotation.y = r.dir < 0 ? Math.PI : 0;
  let gone;
  return (t, torn) => {
    const track = torn && t >= torn.from ? torn.track : null;
    if (track === gone) return;
    gone = track;
    m.count = 0;
    for (const [k, z] of r.trackZ.entries()) {
      if (k === track) continue;
      o.position.set(r.end + r.dir * (r.yard ? 1 : -0.72), 0, z);
      o.updateMatrix();
      m.setMatrixAt(m.count++, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    m.boundingSphere = null;
  };
}
// Lights of the level crossing with the frontage road. They wait for flush().
export function mainland(r) {
  const x0 = Math.min(...r.lineX) - 3.4,
    x1 = Math.max(...r.lineX) + 3.4;
  const road = G.front;
  for (const d of [-1, 1]) {
    const x = d < 0 ? x0 - 1.4 : x1 + 1.4,
      z = road - d * 6.6;
    box(x, 1.7, z, 0.16, 3.4, 0.16, steel, null, cylinder);
    for (const a of [-0.75, 0.75]) box(x, 3.3, z, 0.1, 0.24, 1.9, 0xd63a2f).rotation.x = a;
    box(x, 2.3, z, 0.3, 0.45, 1.1, dark);
  }
}

// Bar of 1 m along X that only has a top and two sides, for sleepers and rails: nobody sees the
// rest. `lean` is how much narrower it is at the top.
export function bar(lean = 0) {
  const a = 0.5,
    b = 0.5 - lean / 2,
    g = new T.BufferGeometry(),
    faces = [
      [
        [-a, a, b],
        [a, a, b],
        [a, a, -b],
        [-a, a, -b],
      ],
      [
        [-a, -a, a],
        [a, -a, a],
        [a, a, b],
        [-a, a, b],
      ],
      [
        [a, -a, -a],
        [-a, -a, -a],
        [-a, a, -b],
        [a, a, -b],
      ],
    ];
  g.setAttribute("position", new T.Float32BufferAttribute(faces.flat(2), 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(24), 2));
  g.setIndex([0, 4, 8].flatMap((i) => [i, i + 1, i + 2, i, i + 2, i + 3]));
  g.computeVertexNormals();
  return g;
}
export const slim = bar();
