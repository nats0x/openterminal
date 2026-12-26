// A ship with its side open, to see its holds: the plating that the camera looks at is taken
// away in front of them. It can also be cut across, ahead of one of its bays.
import * as T from "three";
import { deckY } from "../model/hull.js";
import { breadthIn, floorAt } from "../model/stow.js";
import { bay, row, box as size, water } from "../model/stowage.js";
import { hull } from "./hull.js";
import { beam, box, cube, flush, group, mat, tinted } from "./kit.js";
import { build, dismantle } from "./ships.js";

const inside = 0x33424b,
  walls = 0x8d9ba0,
  edge = 0xf3f6f6,
  steel = 0xaebbc1, // of the double hull
  lid = 0x8a4a3c,
  thick = 0.6, // of a hatch cover
  strake = deckY - 0.8, // plating left under the deck
  far = 1e5;
// A copy that can be cut without cutting everything else painted with it
const own = (m) =>
  Object.assign(m.clone(), {
    onBeforeCompile: m.onBeforeCompile,
    customProgramCacheKey: m.customProgramCacheKey,
  });
// Takes the sea away from the front of what it covers: it goes before the sea, without colour
// and as if it were against the camera.
const veil = (geometry) => {
  const m = new T.Mesh(geometry, new T.MeshBasicMaterial({ transparent: true, colorWrite: false }));
  // Its depth goes to just behind the near plane. The clipping still takes its real place.
  m.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <clipping_planes_vertex>",
      "#include <clipping_planes_vertex>\ngl_Position.z=-.999*gl_Position.w;",
    );
  };
  m.renderOrder = 1;
  return m;
};
// n + 1 values from a to b, evenly spaced
const steps = (n, a, b) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// The holds of a ship: where they are, the bottom of each of their stacks and when they are open.
// The covers come off after the last container of the deck and go back before the first.
function holdsOf(d, cells) {
  const holds = new Map();
  for (const c of cells) {
    const h = holds.get(c.x) ?? { x: c.x, half: 0, stacks: new Map(), opens: 0, shuts: 0 };
    holds.set(c.x, h);
    if (c.hold) {
      h.half = Math.max(h.half, Math.abs(c.z - d.centre) + size.width / 2 + 0.2);
      h.stacks.set(c.z, Math.min(h.stacks.get(c.z) ?? 9, c.y - size.height / 2));
      h.shuts = Math.max(h.shuts, c.on ?? 0);
    } else h.opens = Math.max(h.opens, c.off ?? 2);
  }
  return [...holds.values()].filter((h) => h.half).sort((a, b) => a.x - b.x);
}

// Builds the ship of a call with its holds, from the cells of stowPlan(). Returns its group, which
// has to stay at the origin because the clipping planes are in the world, and face(), cut() and
// hatches() to move the opening, the cut and the covers. `glass` paints the water in front of them.
export function cutaway(ship, fleet, cells, glass) {
  const d = ship.design,
    holds = holdsOf(d, cells),
    // Stretches of holds with nothing between them, such as the engine room
    runs = [],
    // Keeps the points of the world where x * X + y * Y + z * Z + w is above 0
    plane = (x, y, z, w) => new T.Plane(new T.Vector3(x, y, z), w).normalize();
  for (const { x } of holds) {
    if (x - bay > (runs.at(-1)?.to ?? -far)) runs.push({ from: x - bay / 2 });
    runs.at(-1).to = x + bay / 2;
  }
  const { from } = runs[0],
    { to } = runs.at(-1),
    // Towards the stern the hull rises and its holds with it. The lower edge of the opening
    // goes right under them.
    foot = (h) => Math.min(...h.stacks.values()) - 0.05,
    bottom = Math.min(...holds.map(foot)),
    slope = Math.min(...holds.slice(1).map((h) => (foot(h) - foot(holds[0])) / (h.x - holds[0].x))),
    lift = foot(holds[0]) - slope * from,
    // Lower edge of the opening at x: level, but for its climb towards the stern
    low = (x) => Math.max(bottom, slope * x + lift);
  // What is on the wrong side of all the planes of the opening is not drawn. Of the rest, what
  // is on the wrong side of any.
  const side = plane(0, 0, -1, 0),
    start = plane(-1, 0, 0, from),
    edges = [plane(0, 1, 0, -strake), plane(0, -1, 0, bottom), plane(slope, -1, 0, lift)],
    opening = [side, start, plane(1, 0, 0, -to), ...edges],
    closed = opening.map((p) => p.constant),
    slice = plane(-1, 0, 0, far),
    behind = plane(0, 0, -1, 0),
    // Planes that keep what lies between two x
    within = (a, b) => [plane(1, 0, 0, -a), plane(-1, 0, 0, b)],
    lining = new T.MeshStandardMaterial({ color: inside, roughness: 0.9, side: T.BackSide });
  lining.clippingPlanes = [slice, behind, ...within(from, to), plane(0, -1, 0, deckY)];
  let shell;
  const body = build(ship, fleet, (...args) => {
    shell = hull(...args, true);
    shell.material = own(tinted);
    const back = new T.Mesh(shell.geometry, lining);
    back.receiveShadow = true;
    shell.parent.add(back);
  });
  const open = body.children.filter((m) => !m.isInstancedMesh && m.material !== lining);
  for (const m of open)
    Object.assign(m.material, {
      clippingPlanes: opening,
      clipIntersection: true,
      clipShadows: true,
    });
  // Its side stays between the stretches
  for (const [i, { from: b }] of runs.slice(1).entries()) {
    const m = new T.Mesh(shell.geometry, own(tinted));
    Object.assign(m.material, {
      clippingPlanes: [slice, ...within(runs[i].to, b)],
      clipShadows: true,
    });
    m.castShadow = m.receiveShadow = true;
    open.push(m);
    body.add(m);
  }

  // Half the breadth of the hull at a height and an x, less an inset, and never under 0.01
  const half = (y, x, inset = 0) => Math.max(0.01, breadthIn(d, y, x) - inset),
    // Closed shape from the outline of one side, as [u, v] with u from the middle line
    both = (list) =>
      new T.Shape(
        [...list, ...list.toReversed().map(([u, v]) => [-u, v])].map((p) => new T.Vector2(...p)),
      );
  // Adds a mesh on the middle line of the ship, one draw call. Its shared material is swapped
  // further down for a copy that the cut can clip.
  const solid = (geometry, color, x = 0, y = 0) => {
    const m = new T.Mesh(geometry, mat(color));
    m.position.set(x, y, d.centre);
    m.castShadow = m.receiveShadow = true;
    body.add(m);
    return m;
  };
  // Half the outline of some stacks from the bottom up, with a step for each one that ends higher. It
  // goes by the side of the quay, as on the other one the cranes of the ship take the place of some.
  const outline = (stacks) => {
    const list = [];
    for (const [z, y] of stacks.filter(([z]) => z <= d.centre).sort(([a], [b]) => b - a)) {
      if (list.length) list.push([list.at(-1)[0], y]);
      list.push([d.centre - z + row / 2, y]);
    }
    return [...list, [list.at(-1)[0], deckY - 0.05]];
  };
  // The hull at a height, as a flat sheet between two stations
  const sheet = (y, a, b, inset, color, holes = []) => {
    // Closer together towards the ends, where the shape changes
    const at = steps(64, 0, Math.PI).map((v) => a + ((b - a) * (1 - Math.cos(v))) / 2),
      shape = both(at.map((x) => [half(y, x, inset), -x]));
    shape.holes = holes;
    return solid(
      new T.ShapeGeometry(shape).rotateX(-Math.PI / 2).rotateY(Math.PI / 2),
      color,
      0,
      y,
    );
  };
  // Hole of the deck over a hold, in the axes of sheet(): across the ship and minus x
  const hatch = ({ x, half: h }) =>
    new T.Path(
      [
        [-h, -6.2],
        [h, -6.2],
        [h, 6.2],
        [-h, 6.2],
      ].map(([u, v]) => new T.Vector2(u, v - x)),
    );
  sheet(deckY, d.stern, d.bow, 0, 0x7d4338, holds.map(hatch));
  // Top of the double bottom
  const floor = new T.PlaneGeometry(1, 1, 1, 60);
  for (const [i, x] of steps(60, from, to).entries())
    for (const [k, s] of [1, -1].entries())
      floor.attributes.position.setXYZ(2 * i + k, x, low(x), s * half(low(x), x, 0.1));
  floor.computeVertexNormals();
  solid(floor, inside);
  // Keeps the sea out of the open hull: it hides what is drawn after it. Higher than the waves
  const dry = sheet(water + 0.05, d.stern, d.bow, 0, inside);
  dry.position.y += 3.5;
  dry.material = new T.MeshBasicMaterial({ transparent: true });
  dry.material.colorWrite = dry.castShadow = dry.receiveShadow = false;
  dry.renderOrder = 1;

  // Bulkheads: as wide as the stacks at both sides, and of the whole ship at both ends
  const wall = (list, x, color) =>
    solid(
      new T.ExtrudeGeometry(both(list), { depth: 0.26, bevelEnabled: false }).rotateY(Math.PI / 2),
      color,
      x - 0.13,
    );
  const ends = runs.flatMap((s) => [s.from, s.to]);
  for (const x of ends)
    wall(
      steps(14, low(x), deckY - 0.05).map((y) => [half(y, x, 0.1), y]),
      x,
      inside,
    );
  for (const [i, h] of holds.entries()) {
    const next = holds[i + 1];
    if (!next || next.x - h.x > bay + 1) continue;
    const shared = [...h.stacks].filter(([z]) => next.stacks.has(z));
    wall(
      outline(shared.map(([z, y]) => [z, Math.max(y, next.stacks.get(z))])),
      h.x + bay / 2,
      walls,
    );
  }
  // Cell guides at both ends of every stack
  const high = deckY - thick - 0.1;
  for (const { x, stacks } of holds)
    for (const [z, y] of stacks)
      for (const e of [-1, 1])
        for (const s of [-1, 1])
          box(x + e * 6.17, (y + high) / 2, z + (s * row) / 2, 0.14, high - y, 0.14, walls);
  flush(body);
  // Hatch covers, three to a hold. While it is open they lie on the quay.
  const covers = new T.InstancedMesh(cube, mat(lid), 3 * holds.length),
    at = new T.Matrix4(),
    scale = new T.Matrix4();
  covers.castShadow = covers.receiveShadow = true;
  covers.frustumCulled = false;
  body.add(covers);
  const copies = new Map();
  for (const m of body.children) {
    if (open.includes(m) || m.material === lining) continue;
    if (!copies.has(m.material))
      copies.set(m.material, Object.assign(own(m.material), { clipShadows: true }));
    m.material = copies.get(m.material);
  }

  // White line around the opening, which changes side with it, or around the cut
  const line = (list) => {
    for (const [i, p] of list.slice(1).entries()) beam(list[i], p, 0.36, edge);
  };
  const rim = group(body);
  rim.position.z = d.centre;
  for (const { from: a, to: b } of runs)
    for (const y of [() => strake, low])
      line(steps(Math.ceil((b - a) / 5), a, b).map((x) => [x, y(x), half(y(x), x)]));
  for (const x of ends) line(steps(16, low(x), strake).map((y) => [x, y, half(y, x)]));
  flush(rim);
  const near = plane(0, 0, 1, 0),
    clear = group(body);
  for (const { from: a, to: b } of runs) {
    const pair = [veil(shell.geometry), new T.Mesh(shell.geometry, own(glass))];
    for (const { material } of pair)
      material.clippingPlanes = [near, ...within(a, b), ...edges.map((p) => p.clone().negate())];
    clear.add(...pair);
  }
  let ring = null;
  return {
    body,
    // Opens the side that the camera looks at, from its Z. With the ship cut it does nothing.
    face(z) {
      if (ring) return;
      const s = z < d.centre ? -1 : 1;
      for (const p of [side, behind]) p.set(p.normal.set(0, 0, -s), s * d.centre);
      near.copy(side).negate();
      rim.scale.z = s;
    },
    // Takes away all that is ahead of x, or with null puts the ship together again
    cut(x) {
      if (ring) {
        dismantle(ring);
        ring = null;
      }
      rim.visible = clear.visible = x === null;
      slice.constant = x ?? far;
      for (const m of copies.values()) m.clippingPlanes = x === null ? null : [slice];
      for (const [i, p] of opening.entries()) p.constant = x === null ? closed[i] : -far;
      if (x === null) return;
      start.constant = x;
      behind.constant = far;
      ring = group(body);
      ring.position.z = d.centre;
      const ys = steps(28, 0, 1).map((v) => floorAt(d, x) + (deckY - floorAt(d, x)) * v ** 1.6),
        // One side of the hull at the cut, from the bottom up
        curve = (s) => ys.map((y) => [x, y, s * half(y, x)]);
      line([...curve(1).toReversed(), ...curve(-1)]);
      flush(ring);
      // Double hull around the hold, if there is one there
      const hold = holds.find((h) => Math.abs(h.x - x) < bay / 2),
        tanks = ys.map((y) => [half(y, x), y]);
      const face = new T.Mesh(
        new T.ShapeGeometry(
          both([...tanks, ...(hold ? outline([...hold.stacks]).toReversed() : [])]),
        ).rotateY(Math.PI / 2),
        mat(steel),
      );
      face.receiveShadow = true;
      const front = veil(new T.ShapeGeometry(both(tanks)).rotateY(Math.PI / 2)),
        wet = new T.Mesh(front.geometry, glass);
      face.position.x = x;
      front.position.x = wet.position.x = x + 0.05;
      ring.add(face, front, wet);
    },
    // Puts the covers over their holds or on the quay. u is the moment of the stay, from 0 to 1.
    hatches(u) {
      for (const [k, { x, half: h, opens, shuts }] of holds.entries())
        for (const i of [0, 1, 2]) {
          const off = u > 0 && u >= opens && u < shuts,
            wide = (2 * h) / 3;
          scale.makeScale(12.16, thick, wide - 0.12);
          at.makeTranslation(
            x,
            off ? 0.4 + i * (thick + 0.15) : deckY - thick / 2,
            off ? -27 - wide / 2 : d.centre + (i - 1) * wide,
          );
          covers.setMatrixAt(3 * k + i, at.multiply(scale));
        }
      covers.instanceMatrix.needsUpdate = true;
    },
  };
}
