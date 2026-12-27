// Ground with another use: truck aprons, empty depots, reefers, dangerous goods, buildings and car
// parks.
import * as T from "three";
import { t } from "../i18n/index.js";
import { classAt } from "../model/imo.js";
import { place } from "../model/motion.js";
import { noise } from "../model/noise.js";
import { coldYard } from "../model/reefer.js";
import { longOf } from "../model/sizes.js";
import { onAisle } from "../model/staff.js";
import { around } from "./around.js";
import { building, finish } from "./buildings/index.js";
import { container, storage } from "./containers.js";
import { marks, placards, tank } from "./danger.js";
import { asphalt } from "./ground.js";
import {
  beam,
  box,
  cylinder,
  dark,
  flush,
  group,
  random,
  sign,
  steel,
  strip,
  tinted,
  white,
  yellow,
} from "./kit.js";
import { addLight } from "./light.js";
import { G } from "./plan.js";
import { lamps, scene } from "./stage.js";
import { arrow } from "./surroundings.js";

const parked = [], // road trucks at rest, as [x, z, way]: 1 faces +X and -1 faces -X
  coldZones = [], // zones of reefers, as coldYard() gives them
  // Of the dangerous goods: the containers with their class, the tanks and the marks on the ground
  tagged = [],
  tanks = [],
  painted = [],
  cold = 0x2f7fd0;
// As many as fit, evenly spaced around the middle
const spots = (length, step) => {
  const n = Math.floor(length / step);
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);
};
// Draws a zone in its own frame, with its longest side along X and the front towards +Z. What waits in
// the batch goes to the scene first, with the containers of the zone, which stand in the world.
function own({ x, z }, turned, draw) {
  flush(scene, storage);
  draw();
  const g = group();
  g.position.set(x, 0, z);
  g.rotation.y = turned ? Math.PI / 2 : 0;
  flush(g);
}
// Snowflake painted on the ground, `size` metres wide
function flake(x, z, size) {
  // A painted line that starts at u, v from the middle
  const line = (u, v, angle, long, wide) => {
    const [dx, dz] = [(Math.cos(angle) * long) / 2, (Math.sin(angle) * long) / 2];
    strip(x + u + dx, z + v + dz, long, wide, cold).rotation.y = -angle;
  };
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      [u, v] = [Math.cos(a) * size * 0.28, Math.sin(a) * size * 0.28];
    line(0, 0, a, size / 2, size * 0.07);
    for (const e of [-1, 1]) line(u, v, a + e * 0.9, size * 0.17, size * 0.055);
  }
}
// Fire monitor on its hydrant, with its red box
function monitor(x, z) {
  const c = 0xc4262b;
  box(x, 0.7, z, 0.26, 1.4, 0.26, c, null, cylinder);
  box(x, 1.4, z, 0.42, 0.24, 0.42, c, null, cylinder);
  beam([x, 1.45, z], [x + 0.9, 2.1, z], 0.18, c);
  beam([x + 0.8, 2.03, z], [x + 1.2, 2.32, z], 0.26, dark);
  box(x, 0.85, z - 0.9, 0.85, 1.5, 0.45, c);
}
// Emergency shower and eye bath, under a green sign
function shower(x, z) {
  const c = 0x1d9b4b;
  box(x, 1.25, z, 0.12, 2.5, 0.12, c);
  box(x + 0.3, 2.5, z, 0.7, 0.08, 0.08, c);
  box(x + 0.6, 2.42, z, 0.4, 0.1, 0.4, yellow, null, cylinder);
  box(x + 0.28, 1, z, 0.44, 0.1, 0.44, yellow, null, cylinder);
  box(x, 0.1, z, 1.5, 0.06, 1.5, steel);
  box(x, 2.95, z, 0.7, 0.7, 0.06, c);
  for (const [w, h] of [
    [0.42, 0.12],
    [0.12, 0.42],
  ])
    box(x, 2.95, z, w, h, 0.09, white);
}
// Trailer without its tractor, which would be on the side of `way`: a closed one, one with a load or
// only its chassis, from the number k
function trailer(x, z, way, k) {
  const n = Math.floor(k * 1000) % 7;
  box(x, 1.2, z, 12.8, 0.35, 2.4, 0x3a444a);
  box(x - way * 4.2, 0.52, z, 3.4, 1, 2.4, 0x14191d);
  if (n > 1)
    box(x, 2.75, z, 12.4, 2.7, 2.48, [0xe9eceb, 0x2f5d8a, 0xd9dfe2, 0xb23c2e, 0x2f6f62][n - 2]);
  return x + way * 6.4;
}
// Plain tractor in front of a trailer that ends at x. A wide apron takes these: the ones of `parked` cost
// as much as a crane.
function tractor(x, z, way) {
  box(x + way * 1.6, 2, z, 2.3, 2.7, 2.5, 0xd8452f);
  box(x + way * 2.76, 2.6, z, 0.06, 1, 2.2, dark);
  box(x + way * 0.6, 0.55, z, 4, 1, 2.36, 0x14191d);
}
const kinds = {
  // Racks with a bay of reefers on each side. The carriers come in between their doors.
  reefer(zone) {
    const { x, z, w, d } = zone,
      name = zone.name.trim(),
      b = coldYard({ ...zone, name });
    box(x, 0.03, z, w, 0.07, d, 0x7b888f);
    b.levels = [];
    for (const [i, u] of b.bays.entries())
      for (let k = 0; k < b.rows; k++) {
        const p = b.at(u, b.rowZ(k)),
          levels = Math.max(1, Math.round(b.tiers * (0.4 + 0.6 * noise("pila", name, i, k))));
        b.levels.push(levels);
        for (let l = 0; l < levels; l++) {
          const line = Math.floor(8 * noise("naviera", name, i, k, l)),
            m = container(p.x, 1.38 + l * 2.64, p.z, line, null, name, undefined, true);
          m.rotation.y = p.angle + (b.face[i] > 0 ? Math.PI : 0);
          m.userData.cargo.angle = p.angle;
          m.userData.cargo.plug = [b, b.racks.findIndex((r) => r.bays.includes(i)), i, k, l];
        }
      }
    // The ground of the zone: the outline of each stack and what feeds each rack
    own(zone, b.turn, () => {
      for (const u of b.bays)
        for (let k = 0; k <= b.rows; k++) strip(u, b.rowZ(k - 0.5), 12.4, 0.12, cold);
      for (const [i, { u }] of b.racks.entries()) {
        // Substation that feeds the rack, next to its stairs
        const at = u + (i % 2 ? -4.4 : 4.4),
          v = b.lane - 3.9;
        box(at, 1.3, v, 4.2, 2.4, 1.9, 0x5b8f6a);
        box(at, 2.6, v, 4.5, 0.2, 2.2, 0xc3cbcc);
        for (const e of [-1.3, -0.2]) box(at + e, 1.2, v + 0.97, 0.95, 1.9, 0.04, 0x7f8c92);
        box(at - 1.3, 1.55, v + 1, 0.36, 0.36, 0.03, 0xf2b51d);
        if (i) flake((u + b.racks[i - 1].u) / 2, 0, 5);
      }
    });
    coldZones.push(b);
  },
  // Dangerous goods behind a curb, each group of its own class and with a free space between them. The
  // class is painted before each one, and some groups are tank containers.
  imo(zone) {
    const { x, z, w, d } = zone,
      name = zone.name.trim(),
      turned = d > w,
      [W, D] = turned ? [d, w] : [w, d],
      frame = { x, z, angle: turned ? Math.PI / 2 : 0 },
      columns = D < 13 ? [] : spots(W - 3, 17.6),
      sides = D < 34 ? [-1] : [-1, 1],
      deep = D / 2 - 6.4, // from the middle of the zone to the one of a group of three rows
      groups = sides.flatMap((side) => columns.map((u) => [side, u]));
    box(x, 0.03, z, w, 0.07, d, 0x8d9599);
    for (const [i, [side, u]] of groups.entries()) {
      const n = classAt({ name }, i),
        front = place(frame, u, side * (deep - 6.2));
      painted.push([front.x, front.z, frame.angle + (side < 0 ? 0 : Math.PI), n]);
      for (let k = 0; k < 3; k++) {
        const v = side * deep + (k - 1) * 2.75;
        if (i % 3 === 1) {
          for (const e of [-3.1, 3.1])
            tanks.push([place(frame, u + e, v), noise("cisterna", name, i, k, e), n]);
          continue;
        }
        const p = place(frame, u, v),
          levels = 1 + Math.floor(2.5 * noise("pila", name, i, k));
        for (let l = 0; l < levels; l++) {
          const line = Math.floor(8 * noise("naviera", name, i, k, l)),
            m = container(p.x, 1.38 + l * 2.64, p.z, line, null, name);
          m.rotation.y = m.userData.cargo.angle = p.angle;
          m.userData.cargo.imo = n;
          tagged.push([m, n]);
        }
      }
    }
    // The kerb and the orange band around the zone, its monitors and its shower
    own(zone, turned, () => {
      for (const e of [-1, 1]) {
        for (const [out, high, wide, color] of [
          [0.5, 0.24, 0.3, 0xc9cec9],
          [1.2, 0.14, 0.16, 0xf07a1c],
        ]) {
          box(0, high / 2, e * (D / 2 - out), W - 2 * out + wide, high, wide, color);
          box(e * (W / 2 - out), high / 2, 0, wide, high, D - 2 * out - wide, color);
        }
        monitor(e * (W / 2 - 2.6), D / 2 - 2.6);
      }
      shower(3 - W / 2, 0);
    });
  },
  // Asphalt with bays 20 m long on both sides of a drive aisle, and in the middle too when it is wide:
  // one on each side has a road truck and most of them a trailer. The least deep have only one row of
  // bays, and the narrowest none.
  apron({ name, x, z, w, d }) {
    box(x, 0.03, z, w, 0.07, d, 0x55636c);
    if (w < 22) return;
    const deep = d / 2 - 6,
      columns = spots(Math.max(w - 16, 20), 20),
      wide = deep > 18;
    for (const s of deep < 7 ? [1] : [-1, 1]) {
      const at = deep < 7 ? 0 : deep,
        truck = Math.floor(noise("camión", name, s) * columns.length);
      for (const [i, u] of columns.entries()) {
        for (const e of [-10, 10]) strip(x + u + e, z + s * at, 0.2, Math.min(10, d));
        for (const e of d < 10 ? [0] : [-3, 1.6]) {
          const k = random();
          if (i === truck && e < 1)
            if (wide) tractor(trailer(x + u, z + s * (at + e), s, 0.002), z + s * (at + e), s);
            else parked.push([x + u, z + s * (at + e), s]);
          else if (k < 0.7) trailer(x + u, z + s * (at + e), s, k);
        }
        if (!wide) continue;
        for (const e of [-10, 10]) strip(x + u + e, z + s * 2.4, 0.2, 4.8);
        const k = noise("remolque", name, u, s);
        if (k < 0.5) trailer(x + u, z + s * 2.4, s, k);
      }
      if (at) arrow(x - s * Math.min(20, w / 2 - 3), z + s * (wide ? 10 : 2), (s * Math.PI) / 2);
    }
  },
  // Empty containers, in piles of up to four rows with an aisle for the handler
  empties({ name, x, z, w, d, h }) {
    box(x, 0.03, z, w, 0.07, d, 0x707c81);
    if (w < 13) return; // no container fits
    const tiers = Math.max(1, Math.min(6, Math.floor(h / 2.64))),
      rows = Math.min(4, Math.floor(d / 2.7));
    for (const v of spots(Math.max(d - 4, 20), 20))
      for (const u of spots(Math.max(w - 4, 12.7), 12.7))
        for (let k = 0; k < rows; k++) {
          const levels = Math.max(1, tiers - Math.floor(random() * 3));
          for (let l = 0; l < levels; l++)
            container(
              x + u,
              1.38 + l * 2.64,
              z + v + (k - (rows - 1) / 2) * 2.6,
              undefined,
              null,
              name.trim(),
            );
        }
  },
  // Its doors and its name face the quay, on +Z, or the street of the staff that comes to it. The lowest
  // and the narrowest have no name.
  building(zone, i) {
    const { name, x, z, w, d, h, style } = zone,
      { streets, paths } = around.staff,
      turn = streets.find((s) => s.zone === i)?.turn ?? 0,
      s = turn ? -1 : 1;
    if (style) return building(style, { ...zone, turn, shut: paths.some((p) => p.zone === i) });
    box(x, 0.12, z, w, 0.24, d, 0xb3bfc0);
    const [W, D] = [w - Math.min(4, w / 5), d - Math.min(4, d / 5)];
    box(x, h / 2, z, W, h, D, 0xe7eeed);
    box(x, h + 0.2, z, W + 0.6, 0.5, D + 0.6, 0x119689);
    for (const u of spots(W - 14, 16)) box(x + u, h + 0.9, z, 4, 1.2, Math.min(5, D / 3), steel);
    // Doors on the front. Over 9 m tall, windows under the roof on the other side.
    for (const u of spots(W - 4, 7)) {
      box(x + u, Math.min(2.4, h * 0.4), z + (s * D) / 2, 4.6, Math.min(4.6, h * 0.75), 0.16, dark);
      if (h > 9) box(x + u, h - 1.8, z - (s * D) / 2, 5, 1.4, 0.16, random() < 0.5 ? lamps : dark);
    }
    if (h > 5 && W > 10) {
      const wide = Math.min(24, W * 0.7),
        tall = Math.min(2.4, h * 0.24);
      box(x, h - tall, z + s * (D / 2 + 0.1), wide + 0.6, tall + 0.4, 0.3, white);
      sign(name.trim(), x, h - tall, z + s * (D / 2 + 0.3), wide, tall, 0x123752, white, turn);
    }
  },
  // Pairs of rows of spaces, each 3 m wide, or only one row. Almost half have a car. The rows open for
  // the aisle that crosses them, in line with the street that comes in, and for the ones that go on.
  parking({ x, z, w, d }, i) {
    const park = around.staff.parks.find((p) => p.zone === i);
    box(x, 0.03, z, w, 0.07, d, asphalt);
    for (const v of spots(Math.max(d - 1, 17), 17))
      for (const s of d < 18 ? [0] : [-1, 1])
        for (const u of spots(w - 2, 3)) {
          const at = z + v + s * 5.4,
            free = random() < 0.55,
            color = free ? 0 : [0xd9dfe2, 0x7d1f22, 0x25405c, 0x30363b][Math.floor(random() * 4)];
          if (onAisle(park, x + u, at)) continue;
          strip(x + u - 1.5, at, 0.12, 5.4);
          if (free) continue;
          box(x + u, 0.75, at, 1.8, 0.7, 4.3, color);
          box(x + u, 1.35, at + 0.2, 1.6, 0.7, 2.3, 0x1b2c38);
          for (const e of [-1.35, 1.35])
            box(x + u, 0.41, at + e, 0.64, 1.94, 0.64, 0x14191d, null, cylinder).rotation.z =
              Math.PI / 2;
        }
  },
};
for (const [i, zone] of G.zones.entries()) {
  kinds[zone.use](zone, i);
  if (zone.use !== "building")
    for (const u of spots(Math.max(zone.w, 60), 60))
      for (const v of spots(Math.max(zone.d, 60), 60)) addLight(zone.x + u, zone.z + v, 44);
}
// The offices of the gate, which look to the avenue. Without a style, offices.js draws them.
if (G.plan.offices)
  for (const [i, d] of G.offices.entries()) {
    const { x, portal: P, width } = G.gate;
    building(G.plan.offices, {
      name: t(d < 0 ? "CONTROL DE ACCESOS" : "OPERACIONES"),
      x: x + d * (width / 2 + 38),
      z: P + 3,
      w: 60,
      d: 47,
      h: 19,
      turn: Math.PI,
      lone: i > 0, // one control tower is enough
    });
  }
finish();
flush(scene, storage);
if (tanks.length) {
  const m = new T.InstancedMesh(tank(), tinted, tanks.length);
  for (const [i, [p, k, n]] of tanks.entries()) {
    const o = new T.Mesh();
    o.position.set(p.x, 1.36, p.z);
    o.rotation.y = p.angle;
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, new T.Color([0x2f62a8, 0xd9dfe0, 0xb8432f, 0x3a4a5a][Math.floor(4 * k)]));
    // Its diamonds go on the shape of a container of 20 feet.
    o.scale.set(longOf(20), 2.62, 2.44);
    tagged.push([o, n, longOf(20)]);
  }
  m.castShadow = m.receiveShadow = true;
  // A click goes through.
  m.raycast = () => {};
  m.userData.inventory = [];
  storage.add(m);
}
if (tagged.length) {
  storage.add(placards(tagged));
  scene.add(marks(painted, 2.8));
}

export { coldZones, parked };
