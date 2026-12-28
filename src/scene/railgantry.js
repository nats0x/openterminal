import * as T from "three";
import { reelTurn } from "../model/cable.js";
import { reach } from "../model/railyard.ts";
import { bake, beam, box, cylinder, dark, polished, tinted, yellow } from "./kit.js";
import { craneColour } from "./makers/colores.js";
import {
  black,
  drum,
  floor,
  glass,
  handrail,
  hazard,
  iron,
  ladder,
  panel,
  pipe,
  prismX,
  prismZ,
  stairs,
  zinc,
} from "./makers/parts.js";
import { stairTower } from "./makers/rails.js";
import * as reels from "./makers/reels.js";
import { lamps, scene } from "./stage.js";
import { stretch, telescopes } from "./telescope.js";

// Cranes of a rail yard: a double box girder over all the tracks, with a cantilever over the stack
// and the truck lanes, that rides on two rails. The trolley goes along the girders and its ropes
// come down between them, so the container goes between the legs too.
const paint = 0xffffff, // replaced by the colour of each instance
  half = 8.5, // from the middle to the girders and the legs, along the rails
  low = 15.9, // underside of the girders
  high = 18.6,
  deck = high + 0.2, // head of the trolley rails
  tail = 5; // of the girders behind the back rail
// The cable reel, for reels.js, with its Z from the back rail
export const reel = { x: -3.4, y: 6.3, z: -2.3, R: 2.3, c: 0xe3e8e8, side: -1, back: 1 };
const disc = new T.CylinderGeometry(0.5, 0.5, 1, 14);

// Two-wheel bogies under a corner, with a beam that shares the load among them
function corner(x, z, d) {
  for (const k of [-1.9, -0.75, 0.75, 1.9]) {
    box(x + k, 0.66, z, 0.8, 0.44, 0.8, polished, null, disc).rotation.x = Math.PI / 2;
    box(x + k, 0.66, z, 0.28, 0.52, 0.28, yellow, null, cylinder).rotation.x = Math.PI / 2;
  }
  for (const k of [-1.32, 1.32])
    prismZ(paint, z - 0.36, z + 0.36, [
      [x + k - 1.05, 0.84],
      [x + k + 1.05, 0.84],
      [x + k + 1.0, 0.98],
      [x + k + 0.35, 1.45],
      [x + k - 0.35, 1.45],
      [x + k - 1.0, 0.98],
    ]);
  prismZ(paint, z - 0.44, z + 0.44, [
    [x - 1.7, 1.35],
    [x + 1.7, 1.35],
    [x + 1.55, 1.85],
    [x + 0.6, 2.25],
    [x - 0.6, 2.25],
    [x - 1.55, 1.85],
  ]);
  // Motor, buffer and the brush that clears the rail
  box(x - d * 1.32, 0.95, z + 0.62, 0.9, 0.5, 0.5, iron);
  pipe(iron, [x + d * 2.3, 1.1, z], [x + d * 3.6, 1.1, z], 0.15);
  pipe(black, [x + d * 3.6, 1.1, z], [x + d * 4, 1.1, z], 0.26);
  hazard(x + d * 2.4, 1.05, z + 0.05, 0.5, 0.7, (d * Math.PI) / 2, 0.8);
}
// The whole frame, for a crane whose rails are at front and back, z0 the first track and so many
// metres of `long` between the ends of its girders
function frame([front, back], z0) {
  const tip = z0 + reach,
    end = back - tail,
    mid = (tip + end) / 2,
    long = tip - end;
  for (const d of [-1, 1]) {
    const x = d * half;
    for (const z of [front, back]) corner(x + d * 0.6, z, d);
    // Fixed leg on the side of the stack, wide at the girder, and a slender one on the other side
    prismX(paint, x - 0.62, x + 0.62, [
      [front - 0.6, 3.1],
      [front + 0.6, 3.1],
      [front + 1.25, low - 3.2],
      [front + 2.9, low + 0.1],
      [front - 2.9, low + 0.1],
      [front - 1.25, low - 3.2],
    ]);
    prismX(paint, x - 0.5, x + 0.5, [
      [back - 0.75, 3.1],
      [back + 0.75, 3.1],
      [back + 0.42, low - 0.75],
      [back - 0.42, low - 0.75],
    ]);
    // Its hinge under the girder
    box(x, low - 0.42, back, 1.3, 0.7, 0.5, iron);
    for (const z of [front, back]) box(x, 3.05, z, 1.6, 0.14, 1.7, 0x76858d);
    // Box girder, thinner towards the end of the cantilever
    prismX(paint, x - 0.6, x + 0.6, [
      [end, low + 0.7],
      [back - 1.6, low],
      [front + 3.4, low],
      [tip, high - 1.35],
      [tip, high],
      [end, high],
    ]);
    for (const y of [high + 0.04]) box(x, y, mid, 1.5, 0.08, long, paint);
    box(x - d * 0.35, high + 0.14, mid, 0.12, 0.14, long - 1, 0x9aa5aa);
    // Stiffeners on the outer side
    for (let z = end + 2; z < tip - 2; z += 4)
      box(x + d * 0.62, high - 0.75, z, 0.07, 1.3, 0.12, paint);
    // Walkway with its brackets, all along
    const w = x + d * 1.25;
    floor(w, high - 0.1, mid, 1.05, long - 0.4);
    handrail(
      [
        [w - d * 0.5, high - 0.1, end + 0.3],
        [w + d * 0.5, high - 0.1, end + 0.3],
        [w + d * 0.5, high - 0.1, tip - 0.3],
        [w - d * 0.5, high - 0.1, tip - 0.3],
      ],
      zinc,
      { every: 2.4 },
    );
    for (let z = end + 1.5; z < tip; z += 4)
      beam([x + d * 0.6, high - 1, z], [w + d * 0.45, high - 0.16, z], 0.09, paint);
    // Conduit of the lights
    box(x + d * 0.68, low + 1.1, (front + back) / 2, 0.1, 0.12, front - back - 2, iron);
  }
  // Sill beams along both rails, with their walkway
  for (const [z, out] of [
    [front, 1],
    [back, -1],
  ]) {
    box(0, 2.7, z, 2 * half + 2.6, 0.85, 1, paint);
    for (const x of [-half + 2, 0, half - 2]) box(x, 2.7, z, 0.1, 0.95, 1.08, paint);
    handrail(
      [
        [-half + 1, 3.12, z + out * 0.42],
        [half - 1, 3.12, z + out * 0.42],
      ],
      zinc,
      { toe: false, every: 2.2 },
    );
  }
  // Nothing goes under the girders behind the back rail, so those legs are braced to each other.
  pipe(paint, [-half, low - 1.6, back], [half, low - 1.6, back], 0.24);
  for (const d of [-1, 1]) pipe(paint, [d * (half - 0.3), 9.6, back], [0, low - 1.6, back], 0.16);
  // Ties at both ends of the girders
  box(0, high - 0.8, end + 0.45, 2 * half, 1.5, 0.8, paint);
  box(0, high - 0.7, tip - 0.35, 2 * half, 1.1, 0.6, paint);
  for (const [z, out] of [
    [end + 0.45, -1],
    [tip - 0.35, 1],
  ]) {
    floor(0, high + 0.12, z + out * 0.3, 2 * half, 0.9);
    handrail(
      [
        [-half, high + 0.12, z + out * 0.72],
        [half, high + 0.12, z + out * 0.72],
      ],
      zinc,
      { every: 2.1 },
    );
  }
  // Electrical house over the back end, with its coolers and the door
  const e = end + 1.7;
  box(0, high + 1.75, e, 9, 2.7, 2.5, panel);
  box(0, high + 3.16, e, 9.3, 0.14, 2.8, 0xc7cfd0);
  for (let x = -4; x <= 4; x += 1)
    for (const s of [-1, 1]) box(x, high + 1.75, e + s * 1.26, 0.05, 2.4, 0.03, 0xb7bfc1);
  for (const x of [-2.9, -0.9, 1.1]) {
    box(x, high + 3.6, e, 1.3, 0.75, 1.5, 0xc9d0d1);
    box(x, high + 4, e, 0.95, 0.08, 0.95, iron, null, disc);
  }
  box(3.4, high + 1.55, e + 1.27, 0.95, 2.1, 0.04, 0x8d989f);
  // Anemometer and aerials
  pipe(zinc, [-4.2, high + 3.2, e], [-4.2, high + 5.6, e], 0.04);
  box(-4.2, high + 5.6, e, 0.7, 0.05, 0.05, zinc);
  // What holds the cable reel, out of the back sill and clear of the stairs, with its motors
  const { x: u, y: axis } = reel,
    spool = back + reel.z;
  box(u, (axis + 2.7) / 2, back, 0.7, axis - 2.3, 0.7, paint);
  box(u, axis, back - 0.8, 0.6, 0.6, 1.9, iron);
  for (const [a, b] of [
    [-0.5, 0.45],
    [0.5, 0.45],
    [0, -0.6],
  ])
    box(u + a, axis + b, back - 1.05, 0.38, 0.9, 0.38, 0x4f7f9c, null, cylinder).rotation.x =
      Math.PI / 2;
  box(u + 1.3, 4.1, back - 0.1, 1, 1.9, 0.8, panel);
  reels.guide({ ...reel, z: spool }, [2.7, back - 0.45]);
  // Stairs up to the walkway at a back corner, and a ladder at the other one
  const s = back - 1.5,
    x = half + 1.55,
    rise = (high - 0.1 - 3.1) / 8;
  stairTower(x, 3.1, s, -1, rise, 8);
  floor(x, 3.06, s, 3.2, 1);
  stairs([x + 2.9, 0.3, s], [x + 1.5, 3.1, s], 0.7);
  ladder(-half - 0.75, 3.1, back, high - 3.2, -Math.PI / 2, zinc, true);
  // Cabinets of the drives on the front sill, clear of the way of the container
  for (const d of [-1, 1]) {
    box(d * (half - 0.2), 4.15, front + 1.05, 1.5, 1.9, 0.8, panel);
    box(d * (half - 0.2), 5.13, front + 1.05, 1.6, 0.07, 0.9, 0xc7cfd0);
    // Warning lamp and siren over each corner
    box(d * (half + 1.6), 2.6, front, 0.24, 0.42, 0.24, 0xff8a1f, null, cylinder);
    box(d * (half + 1.6), 2.6, back, 0.24, 0.42, 0.24, 0xff8a1f, null, cylinder);
  }
  // Chain of the cables of the trolley, in its tray along one girder
  box(-half - 0.05 + 1.05, high - 0.35, mid, 0.5, 0.08, long - 3, zinc);
  for (let z = end + 3; z < tip - 3; z += 1.5)
    box(-half + 1, high - 0.22, z, 0.36, 0.16, 1.3, black);
  return bake();
}
// X of the pit of each crane, where its cable comes out: the lower end of the part of the trains that
// it works, so the cable never reaches that of the next one
export const pits = (r) => {
  const { first, part, cranes } = r.yard,
    end = (j) => r.end + r.dir * (first + j * part);
  return Array.from({ length: cranes }, (_, j) => Math.min(end(j), end(j + 1)) - 5);
};
// Channel of the cables beside the back rail, with the pits. They wait for flush().
export function cableWay(r) {
  const z = r.legs[1] + reel.z,
    [a, b] = r.yard.runway.map((u) => r.end + r.dir * u).sort((p, q) => p - q);
  reels.channel(a, b, z);
  for (const x of pits(r)) reels.pit(x, z, 1);
}
// Trolley, with y 0 on its rails: a frame from one girder to the other, the winches and the machine
// house over it, and the cab under its floor, behind the container.
function trolley() {
  for (const d of [-1, 1]) {
    const x = d * (half - 0.35);
    box(x, 0.55, 0, 0.5, 0.55, 6.4, dark);
    for (const z of [-2.6, 2.6]) {
      box(x, 0.33, z, 0.66, 0.16, 0.66, 0x9aa5aa, null, disc).rotation.z = Math.PI / 2;
      box(x, 0.33, z, 0.24, 0.5, 0.24, iron, null, cylinder).rotation.z = Math.PI / 2;
      pipe(black, [x, 0.55, Math.sign(z) * 3.2], [x, 0.55, Math.sign(z) * 3.6], 0.14);
    }
    handrail(
      [
        [x, 1.15, -3.1],
        [x, 1.15, 3.1],
      ],
      zinc,
      { toe: false },
    );
  }
  for (const z of [-2.9, -1.5, 1.5, 2.9]) box(0, 0.7, z, 2 * half - 0.9, 0.75, 0.42, paint);
  for (const z of [-2.2, 2.2]) floor(0, 1.14, z, 2 * half - 0.86, 1.7);
  for (const z of [-3.05, 3.05])
    handrail(
      [
        [-half + 0.6, 1.14, z],
        [half - 0.6, 1.14, z],
      ],
      zinc,
      { every: 2.4 },
    );
  // Two winches, with the sheaves of the ropes under them
  for (const d of [-1, 1]) {
    drum(d * 2.6, 1.55, 0, 0.55, 2.6);
    box(d * 4.4, 1.5, 0, 1, 0.9, 0.9, 0x2c6f8f);
    box(d * 5.5, 1.5, 0, 1.2, 0.75, 0.75, 0x59666d, null, cylinder).rotation.z = Math.PI / 2;
    for (const z of [-0.55, 0.55])
      box(d * 1.5, 0.35, z, 0.8, 0.12, 0.8, iron, null, disc).rotation.x = Math.PI / 2;
  }
  // Machine house on the back half
  box(-0.6, 2.5, -2.15, 8.6, 2.5, 1.8, panel);
  box(-0.6, 3.8, -2.15, 8.9, 0.12, 2.1, 0xc7cfd0);
  for (let x = -4.4; x <= 3.4; x += 0.98) box(x, 2.5, -3.06, 0.05, 2.2, 0.03, 0xb7bfc1);
  box(5.6, 1.95, -2.2, 1.6, 1.5, 1.3, panel);
  // Cab with glass on all its sides and on the floor
  const x = 5.4,
    z = 3.15;
  for (const a of [-0.85, 0.85])
    for (const b of [-0.8, 0.8]) box(x + a, -1.1, z + b, 0.12, 3.4, 0.12, paint);
  box(x, -2.9, z, 2, 2.1, 1.9, panel);
  box(x, -2.75, z, 2.06, 1.25, 1.96, glass);
  for (const a of [-0.98, 0, 0.98])
    for (const b of [-0.96, 0.96]) box(x + a, -2.75, z + b, 0.09, 1.3, 0.09, panel);
  box(x, -1.8, z, 2.3, 0.14, 2.2, 0xc7cfd0);
  box(x, -3.98, z, 1.9, 0.08, 1.8, 0x1c4a5e);
  box(x, -1.45, z - 0.2, 1.2, 0.5, 1, 0xc9d0d1);
  stairs([x - 3.1, 1.1, z - 0.2], [x - 1.4, -1.7, z - 0.2], 0.7);
  // Cameras and scanners that look at the container
  for (const d of [-1, 1]) {
    box(d * 3.6, -0.1, 1.8, 0.35, 0.3, 0.5, panel);
    box(d * 3.6, -0.32, 1.8, 0.22, 0.14, 0.22, 0x1c5a78, null, cylinder);
  }
  return bake();
}
// Spreader open for 40 ft, with y 0 at the centre of the container that hangs. Its lamps are white,
// so they take the colour of the instance.
function spreader() {
  const yellow = 0xf2b51d,
    arm = 5.8;
  box(0, 1.76, 0, 5.4, 0.5, 1.5, yellow);
  for (const z of [-0.5, 0.5]) box(0, 1.7, z, 2 * arm, 0.36, 0.34, 0xd99a0e);
  for (const a of [-arm, arm]) {
    box(a, 1.62, 0, 0.44, 0.5, 2.44, yellow);
    for (const b of [-1.1, 1.1]) {
      box(a, 1.43, b, 0.3, 0.24, 0.24, iron);
      // Flaps that guide it onto the corners
      const m = box(a + Math.sign(a) * 0.32, 1.45, b, 0.07, 0.75, 0.4, iron);
      m.rotation.z = Math.sign(a) * 0.35;
    }
  }
  // Headblock and its sheaves
  box(0, 2.22, 0, 3.7, 0.4, 1.2, iron);
  for (const a of [-1.5, 1.5])
    for (const z of [-0.42, 0.42])
      box(a, 2.55, z, 0.78, 0.12, 0.78, 0x9aa5aa, null, disc).rotation.x = Math.PI / 2;
  box(0, 2.5, 0, 1.3, 0.35, 0.7, panel);
  for (const b of [-0.8, 0.8]) for (const a of [-1.9, 1.9]) box(a, 2.1, b, 0.3, 0.2, 0.12, paint);
  return bake();
}
// Cable from the reel down to the ground, where it bends towards +X, with X 0 where it falls
function fall() {
  reels.fall({ ...reel, x: -reels.dropOf({ ...reel, x: 0 }), z: 0 }, 1);
  return bake();
}
function ropes() {
  for (const a of [-1.5, 1.5])
    for (const b of [-0.42, 0.42])
      for (const e of [-0.38, 0.38]) box(a + e, -0.5, b, 0.045, 1, 0.045, iron);
  return bake();
}
const free = new T.Color(0xff8a1f),
  locked = new T.Color(0x00ff91),
  o = new T.Object3D();

// The cranes of yard r. `meshes` are what a click may hit, and set(j, x, z, y, locked, open) moves
// crane j, where y is the height of the centre of the container and `open` that of
// model/railyard.ts. commit() goes after the last one.
export function gantries(r) {
  const n = r.yard.cranes,
    z0 = r.trackZ[0],
    // Adds a mesh with n instances
    layer = (geometry, material = tinted) => add(new T.InstancedMesh(geometry, material, n)),
    add = (m) => {
      m.castShadow = m.material !== lamps;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(m);
      return m;
    };
  // Floodlights under the girders and over the stack
  for (const d of [-1, 1])
    for (let z = r.legs[1] + 5; z < z0 + reach - 2; z += 9)
      if (Math.abs(z - r.legs[0]) > 4) box(d * (half - 0.95), low - 0.02, z, 0.6, 0.12, 0.9, dark);
  const lights = bake(),
    body = layer(frame(r.legs, z0)),
    head = layer(trolley()),
    hook = add(telescopes(spreader(), n)),
    wire = layer(ropes()),
    glow = layer(lights, lamps),
    // The reel, what hangs from it to the ground, bent towards +X, and what lies on the ground
    drum = layer(reels.wheel(reel, { second: dark }, 14, 4)),
    hanging = layer(fall()),
    lying = layer(reels.metre()),
    outlet = pits(r),
    track = r.legs[1] + reel.z;
  for (const m of [body, head])
    for (let j = 0; j < n; j++) m.setColorAt(j, new T.Color(craneColour.rtg));
  for (let j = 0; j < n; j++) hook.setColorAt(j, free);
  const all = [body, head, hook, wire, glow, drum, hanging, lying];
  // Puts instance j of a mesh, or hides it with a size of 0
  const put = (m, j, x, y, z, wide = 1, tall = wide) => {
    o.position.set(x, y, z);
    o.scale.set(wide, tall, wide);
    o.updateMatrix();
    m.setMatrixAt(j, o.matrix);
  };
  // Lays the cable of crane j, at x, from its reel to its pit
  const unwind = (j, x) => {
    const { d, x: from, y, long } = reels.laid(x + reels.dropOf(reel), outlet[j]);
    o.scale.set(1, 1, 1);
    o.position.set(x + reel.x, reel.y, track);
    o.rotation.set(0, 0, reelTurn(long, reels.wound(reel), reel.side));
    o.updateMatrix();
    drum.setMatrixAt(j, o.matrix);
    o.rotation.set(0, d < 0 ? Math.PI : 0, 0);
    o.position.x = x + reels.dropOf(reel);
    o.updateMatrix();
    hanging.setMatrixAt(j, o.matrix.setPosition(o.position.x, 0, track));
    o.position.set(from, y, track);
    o.scale.x = long;
    o.updateMatrix();
    lying.setMatrixAt(j, o.matrix);
    o.rotation.set(0, 0, 0);
  };
  return {
    meshes: [body, head],
    set(j, x, z, y, shut, open) {
      put(body, j, x, 0, 0);
      put(glow, j, x, 0, 0);
      put(head, j, x, deck, z);
      put(hook, j, x, y, z);
      hook.setColorAt(j, shut ? locked : free);
      stretch(hook, j, { open });
      unwind(j, x);
      const top = deck + 0.3;
      put(wire, j, x, top, z, 1, top - y - 2.55);
    },
    commit() {
      for (const m of all) {
        m.instanceMatrix.needsUpdate = true;
        m.boundingSphere = null;
      }
      hook.instanceColor.needsUpdate = true;
    },
  };
}
