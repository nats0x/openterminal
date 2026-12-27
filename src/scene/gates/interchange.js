// Exchange of a gate: numbered bays where road trucks back in, each one with an island and a safety cabin
// for its driver, and on the other side the ground of the shuttle carriers, with their road to the
// streets. A fence keeps both apart.
import * as T from "three";
import { t } from "../../i18n/index.js";
import { driverAt, period, shuttleAt, truckAt } from "../../model/exchange.js";
import { bayPitch, fences, spots } from "../../model/gates.js";
import { noise } from "../../model/noise.js";
import { machinery } from "../carriers.js";
import { corner, rounded } from "../ground.js";
import { bake, beam, box, paint as canvas, cylinder, flush, hex, strip, tinted } from "../kit.js";
import { addLight } from "../light.js";
import { carrierOf } from "../makers/carriers.js";
import { hazard } from "../makers/parts.js";
import { G } from "../plan.js";
import { lamps, scene } from "../stage.js";
import { arrow } from "../surroundings.js";
import { roadColors } from "../yard.js";
import {
  bollard,
  camera,
  clear,
  graphite,
  ivory,
  led,
  navy,
  person,
  planter,
  screen,
  sheet,
  teal,
  tree,
} from "./parts.js";

const asphalt = 0x354858,
  concrete = 0x98a3a6,
  line = 0xf0c245,
  grass = 0x8ba05e,
  { cabin, tip } = spots,
  aside = bayPitch / 2; // from the middle of a bay to its island, on the side of the driver

// Draws the exchange of the model and returns what moves its trucks, its drivers and its shuttles, on
// every frame with t in UTC seconds. It adds its trucks to `trucks`, a fleet(), and leaves in `rig` of
// each one of the model which it is. Their owner is the block that they go to, after the ones of the
// other `stations`.
export function interchange(yard, trucks, stations) {
  const { d, at, bays, low, high, road } = yard;
  // The pieces below go by u, metres from the lanes, and v, metres towards the yard. Their size goes
  // along the same axes.
  const put = (u, y, v, w, h, l, c, geo) => {
      const p = at(u, v);
      return box(p.x, y, p.z, w, h, l, c, null, geo);
    },
    paint = (u, v, w, l, c) => {
      const p = at(u, v);
      return strip(p.x, p.z, w, l, c);
    },
    point = (u, y, v) => {
      const p = at(u, v);
      return [p.x, y, p.z];
    },
    // Numbers of the bays and of the stands, as the quads of sheet(). Whoever looks outwards from the
    // lanes reads them: `row` is the one of the picture, and h goes along u on the ground, or up.
    plates = [],
    plate = (k, row, u, y, v, w, h, upright) => {
      const corner = (e, f) =>
        upright
          ? point(u, y + (f * h) / 2, v + (d * e * w) / 2)
          : point(u + (f * h) / 2, y, v + (d * e * w) / 2);
      plates.push([[corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], 8 * row + k]);
    };
  const top = bays[0] + aside + 1, // ends of the row of bays
    bottom = bays.at(-1) - 21, // and of the ground of the shuttles
    row = spots.mouth - 1, // where it begins
    // Middle of its road and its edges
    own = road ? Math.abs(road.x - at(0, 0).x) : spots.road,
    [near, far] = [own - 9.8, own + 9.8];

  // Ground: concrete for the shuttles and asphalt for the trucks, which goes round it as from afar the
  // one below would come out
  for (const [u0, u1, v0, v1] of [
    [G.R - G.gate.width / 2, 0, 24, high],
    [0, row, low, high],
    [row, spots.far, low, bottom],
    [row, spots.far, top, high],
    [far, spots.far, bottom, top],
  ])
    put((u0 + u1) / 2, 0.04, (v0 + v1) / 2, u1 - u0, 0.08, v1 - v0, asphalt);
  put((row + far) / 2, 0.06, (top + bottom) / 2, far - row, 0.05, top - bottom, concrete);
  for (let u = row + 6; u < far - 1; u += 8)
    paint(u, (top + bottom) / 2, 0.06, top - bottom - 1, 0x7f8b90).position.y -= 0.01;
  // The aisle: its edge, the way of the trucks that arrive and that of the ones that leave. Nothing else
  // is painted where they manoeuvre, but for the lines of each bay, which come out to guide them.
  paint(4.2, -14, 0.16, 72);
  for (const v of [30, -14]) {
    const [a, b] = [at(spots.down, v), at(spots.up, v - 8)];
    arrow(a.x, a.z, Math.PI);
    arrow(b.x, b.z, 0);
  }
  for (const v of bays)
    for (const e of [-1, 1])
      for (const u of [1.6, 4.4]) paint(tip - u, v + e * 1.9, 1.6, 0.14, line);
  // Green between the lanes of the gate and the aisle, before the bays and past the fence
  {
    const p = at(1.75, -15);
    planter(p.x, p.z, 2.5, 68);
    for (let v = -46; v < 18; v += 8)
      tree(at(1.75, v).x, at(1.75, v).z, 4.6 + 1.2 * noise("aseo", v));
  }
  for (const [u0, u1, v0, v1, every] of [
    [tip + 6.2, near - 1.4, top + 5, high, 7.5],
    [far + 0.3, spots.far, low, high, 9],
  ]) {
    put((u0 + u1) / 2, 0.1, (v0 + v1) / 2, u1 - u0 - 0.04, 0.2, v1 - v0 - 0.04, 0xbcc4be);
    put((u0 + u1) / 2, 0.12, (v0 + v1) / 2, u1 - u0 - 0.5, 0.2, v1 - v0 - 0.5, grass);
    for (let u = u0 + 3.4; u < u1; u += every)
      for (let v = v0 + 4; v < v1 - 2; v += every) {
        const [e, f] = [0, 1].map((k) => noise("aseo", u, v, k) - 0.5),
          q = at(u + e, v + 4 * f);
        tree(q.x, q.z, 5 + 2 * e);
      }
  }

  // Bays: guides for the wheels, their number and the island with the cabin of the driver
  for (const [k, v] of bays.entries()) {
    for (const e of [-1, 1]) {
      paint(tip + 3.2, v + e * 2.95, 6.4, 0.14, line);
      put(tip + 3.8, 0.2, v + e * 1.62, 6, 0.22, 0.14, 0xd9dedc);
      put(tip + 0.8, 0.2, v + e * 1.62, 0.3, 0.34, 0.24, line);
    }
    plate(k, 1, tip - 3, 0.12, v, 2.3, 1.7);
    plate(k, 2, spots.mouth + 3.5, 0.12, v, 2.3, 1.7);
    // Red and white stripes where the ground of the shuttles begins
    for (let i = -3; i <= 3; i++) paint(row, v + i * 0.72, 0.7, 0.36, i % 2 ? 0xffffff : 0xd0342c);
    serve(k, v + d * aside);
  }
  {
    const edge = d > 0 ? bays.at(-1) - aside : bays[0] + aside;
    isle(edge);
    lamp(edge);
  }
  function isle(v) {
    const [a, b] = [at(tip, v).x, at(tip + 7.8, v).x].sort((p, q) => p - q),
      z = at(0, v).z;
    // Like island(), but along X
    box((a + b) / 2, 0.15, z, b - a - 1.2, 0.2, 1.2, 0xbcc4be);
    for (const x of [a + 0.6, b - 0.6]) box(x, 0.15, z, 1.2, 0.2, 1.2, 0xbcc4be, null, cylinder);
    // Beyond it there is only paint, because the shuttles go along both sides.
    paint(tip + 13.4, v, 10.6, 0.16);
    put(tip + 7.3, 0.75, v, 0.3, 1, 0.9, graphite);
    hazard(...point(tip + 7.48, 0.8, v), 0.9, 0.5, (d * Math.PI) / 2);
    bollard(at(tip + 0.3, v).x, z);
  }
  // Island of bay k: safety cabin, number, signals and light
  function serve(k, v) {
    isle(v);
    const c = at(cabin, v),
      w = 2.2,
      l = 1.35;
    box(c.x, 0.36, c.z, w + 0.1, 0.22, l + 0.1, graphite);
    box(c.x, 0.85, c.z, w, 0.76, l, k % 2 ? ivory : 0xf2f4f3);
    box(c.x, 0.85, c.z - d * (l / 2 + 0.012), w, 0.14, 0.02, line);
    box(c.x, 1.85, c.z, w - 0.06, 1.25, l - 0.06, clear);
    for (const e of [-1, 0, 1])
      for (const f of [-1, 1])
        box(
          c.x + (e * (w - 0.08)) / 2,
          1.85,
          c.z + (f * (l - 0.08)) / 2,
          0.07,
          1.26,
          0.07,
          graphite,
        );
    box(c.x, 2.56, c.z, w + 0.5, 0.16, l + 0.3, teal);
    box(c.x, 2.46, c.z, 1.2, 0.04, 0.3, lamps);
    box(c.x + d * 0.7, 1.45, c.z, 0.1, 0.34, 0.5, screen);
    box(c.x, 0.75, c.z + d * 0.42, 1.2, 0.08, 0.34, 0x7f5a3c); // bench
    // Post with the number, over the cars and seen from the aisle
    const p = at(tip + 0.65, v);
    box(p.x, 2.7, p.z, 0.15, 5.2, 0.15, graphite, null, cylinder);
    box(p.x - d * 0.13, 4.6, p.z, 0.22, 1.24, 1.64, graphite);
    plate(k, 0, tip + 0.4, 4.6, v, 1.4, 1, true);
    camera(p.x, 5.35, p.z, [d, 0]);
    if (k % 2 === 0) lamp(v);
  }
  // Mast with two lamps over the bays on its sides
  function lamp(v) {
    const p = at(tip + 3.2, v);
    box(p.x, 7, p.z, 0.26, 14, 0.26, 0x7c8a92, null, cylinder);
    box(p.x, 13.9, p.z, 0.16, 0.14, 3.4, 0x7c8a92);
    for (const e of [-1.5, 1.5]) box(p.x, 13.8, p.z + e, 0.6, 0.16, 0.9, lamps);
    addLight(p.x + d * 6, p.z, 26, false, 0.85, [p.x, 13.7, p.z]);
  }

  // Fence that keeps people and trucks out of the ground of the shuttles, over a kerb of concrete
  for (const points of fences({ exchange: yard }))
    for (const [k, b] of points.slice(1).entries()) {
      const a = points[k],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        m = Math.max(1, Math.round(long / 3));
      for (let i = k ? 1 : 0; i <= m; i++)
        box(
          a[0] + ((b[0] - a[0]) * i) / m,
          1.35,
          a[1] + ((b[1] - a[1]) * i) / m,
          0.1,
          2.1,
          0.1,
          navy,
        );
      beam([a[0], 0.3, a[1]], [b[0], 0.3, b[1]], 0.42, 0xc9cfcc);
      for (const y of [0.85, 1.35, 1.85, 2.35])
        beam([a[0], y, a[1]], [b[0], y, b[1]], y > 2 ? 0.09 : 0.045, y > 2 ? navy : 0x8f9ca2);
    }
  // Lights of the ground of the shuttles, from the other side of the fence
  for (const v of [bottom + 6, -14, 12, 38, high - 2]) {
    const [p, q] = [at(far + 1.1, v), at(far - 2.4, v)];
    box(p.x, 7, p.z, 0.26, 14, 0.26, 0x7c8a92, null, cylinder);
    box((p.x + q.x) / 2, 13.9, p.z, 3.5, 0.14, 0.16, 0x7c8a92);
    box(q.x, 13.8, q.z, 0.9, 0.16, 0.6, lamps);
    addLight(at(own, v).x, p.z, 30, false, 0.85, [q.x, 13.7, q.z]);
  }
  // Where each shuttle waits, past the bays
  for (const [k, e] of [-1, 1].entries()) {
    const [u, v] = [own + e * spots.aside, bays.at(-1) - 13];
    for (const f of [-1, 1]) {
      paint(u + f * 3.3, v, 0.16, 11.6, 0xffffff);
      for (const g of [-1, 1]) paint(u + f * 2.62, v + g * 5.7, 1.2, 0.3, line);
    }
    plate(k, 3, u, 0.12, v, 3, 2.2);
  }
  lounge();
  if (road) street();
  flush();

  // Road of the shuttles up to the street, which goes on when it ended before
  function street() {
    const [[a, z0, b, z1], ...more] = road.boxes;
    box((a + b) / 2, 0.04, (z0 + z1) / 2, b - a, 0.08, z1 - z0, asphalt);
    for (const [e, f, g, h] of more)
      box((e + g) / 2, 0.04, (f + h) / 2, g - e, 0.08, h - f, asphalt);
    // Its corners with the street, and those and the edges of what has been added to it
    const side = more.map((o) => (o[2] === b ? 1 : -1));
    for (const e of [-1, 1])
      if (!side.includes(e)) rounded(e > 0 ? b : a, road.edge, e > 0 ? 0 : 1);
    for (const [i, [e, f, g, h]] of more.entries()) {
      const turn = side[i] * corner;
      rounded(side[i] > 0 ? e : g, h, side[i] > 0 ? 3 : 2);
      strip((e + g + turn) / 2, h - 0.4, g - e - corner, 0.16);
      strip(side[i] > 0 ? b - 0.4 : a + 0.4, (f + h) / 2, 0.16, h - f);
    }
    const [from, to] = [at(0, top + 10).z, road.edge];
    for (const e of [-1, 1]) {
      strip(road.x + e * 9, (from + to) / 2 - 2, 0.16, to - from - 4);
      // They leave by one lane and come back by the other
      for (const f of [0.3, 0.75])
        arrow(road.x + e * spots.aside, from + (to - from) * f, e < 0 ? 0 : Math.PI);
    }
    for (let z = from + 2; z < to - 6; z += 9) strip(road.x, z, 0.18, 4);
    strip(road.x - spots.aside, to - 1.4, 7.6, 0.5);
  }
  // Where the drivers wait their turn: a small building with a porch and trees
  function lounge() {
    const c = at(tip + 8.7, bays.at(-1) - 16.5);
    box(c.x, 0.13, c.z, 17, 0.2, 13, 0xc3c9c6);
    box(c.x, 2, c.z - 0.6, 13, 3.6, 6.4, ivory);
    box(c.x, 2.1, c.z + 2.66, 12, 2.5, 0.12, clear);
    box(c.x, 2.1, c.z + 2.6, 12, 2.5, 0.04, 0x33515f);
    for (let i = -6; i <= 6; i += 2) box(c.x + i, 2.1, c.z + 2.74, 0.08, 2.6, 0.08, graphite);
    box(c.x, 3.98, c.z + 0.7, 15, 0.28, 10.4, 0x3a4a54);
    box(c.x, 3.82, c.z + 0.7, 14.6, 0.06, 10, 0xb88a5c);
    for (const i of [-6.6, -2.2, 2.2, 6.6]) box(c.x + i, 2, c.z + 5.3, 0.16, 3.7, 0.16, 0xb88a5c);
    for (const i of [-4.4, 0, 4.4]) box(c.x + i, 3.76, c.z + 3.6, 1.6, 0.05, 0.3, lamps);
    box(c.x - 4, 4.5, c.z - 1, 2.4, 0.8, 1.8, 0xc9d1d1);
    for (const i of [-3.6, 3]) {
      box(c.x + i, 0.6, c.z + 4.2, 2, 0.08, 0.5, 0x7f5a3c);
      for (const e of [-0.8, 0.8]) box(c.x + i + e, 0.4, c.z + 4.2, 0.1, 0.4, 0.4, graphite);
    }
    person(c.x - 1.3, 0.23, c.z + 4.6, 0.5, 0x2f6f9a);
    person(c.x - 0.5, 0.23, c.z + 5.1, -2.2, 0xd84232);
    led(t("ESPERE SU TURNO"), c.x, 3.1, c.z + 5.45, 4.6, 0.8, 0);
    addLight(c.x, c.z + 4, 18, true, 0.8);
  }

  const signs = canvas(1024, 384, (g) => {
    for (const [row, [back, front, name]] of [
      ["#0a1014", "#fff", "0"],
      [hex(asphalt), "#fff", "0"],
      [hex(concrete), "#24343f", "0"],
      [hex(concrete), "#24343f", "S"],
    ].entries()) {
      g.fillStyle = back;
      g.fillRect(0, 96 * row, 1024, 96);
      g.fillStyle = front;
      g.font = "bold 72px Arial";
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (let k = 0; k < bays.length; k++)
        g.fillText(name + (k + 1), (k + 0.5) * 128, 96 * row + 52);
    }
  });
  signs.roughness = 0.8; // as the ground, or its edges would show
  sheet(plates, signs, 8, 4);

  // What moves: the shuttles, the trucks with their drivers and the signals
  const { shuttles, trucks: visits, loads } = yard;
  if (!visits.length) return () => {};
  const maker = G.plan.carrier?.maker ?? "kalmar",
    machines = machinery(carrierOf({ type: "shuttle", maker }), shuttles.length);
  for (let i = 0; i < shuttles.length; i++) machines.add(null);
  person(0, 0, 0, 0);
  const people = new T.InstancedMesh(bake(), tinted, visits.length);
  people.castShadow = true;
  people.frustumCulled = false;
  scene.add(people);
  // A lamp for the truck of each bay and another one for its shuttle
  const signals = new T.InstancedMesh(
      new T.BoxGeometry(0.06, 0.62, 0.4),
      new T.MeshBasicMaterial(),
      2 * bays.length,
    ),
    red = new T.Color(0xff4031),
    green = new T.Color(0x42ff9b),
    m = new T.Matrix4(),
    states = [];
  for (const [k, v] of bays.entries())
    for (const [i, u] of [tip + 0.38, tip + 7.3].entries()) {
      const p = at(u, v + d * aside),
        y = i ? 3.7 : 2.9;
      if (i) box(p.x - d * 0.06, 2.1, p.z, 0.16, 3.6, 0.16, graphite, null, cylinder);
      box(p.x + d * (i ? 0.02 : 0.12), y, p.z, 0.2, 0.86, 0.6, 0x15191c);
      signals.setMatrixAt(2 * k + i, m.makeTranslation(p.x + d * (i ? 0.14 : -0.02), y, p.z));
      signals.setColorAt(2 * k + i, i ? red : green);
    }
  flush();
  scene.add(signals);
  for (const [i, v] of visits.entries()) {
    const { crane } = loads.find((l) => l.from === v || l.to === v);
    v.rig = trucks.add(
      { station: stations + crane },
      roadColors[(3 * i + 4) % roadColors.length],
      true,
    );
  }
  const door = 3.2 + 5 - 0.4; // from the centre of the container to the door of the cab
  return (now) => {
    // What an open incident changes
    const { held } = yard;
    for (let i = 0; i < shuttles.length; i++)
      machines.set(i, held ? held.shuttle(i, now) : shuttleAt(yard, i, now));
    machines.commit();
    let changed = false;
    for (const [i, v] of visits.entries()) {
      const p = held ? held.truck(i, now) : truckAt(v, now);
      trucks.set(v.rig, p);
      // From the door of the cab to the cabin, and hidden while driving
      const f = held ? held.driver(i, now) : driverAt(v, now),
        q = at(
          spots.bay - door + (cabin - spots.bay + door) * f,
          bays[v.bay] + d * (1.6 + (aside - 1.7) * f),
        );
      // A truck that has been pushed has its door somewhere else.
      if (p) q.x += (p.x - at(spots.bay, 0).x) * (1 - f);
      if (f > 0)
        m.makeRotationY(d > 0 ? 0 : Math.PI).setPosition(
          q.x,
          0.05 + 0.4 * Math.max(0, 2 * f - 1),
          q.z,
        );
      else m.makeScale(0, 0, 0);
      people.setMatrixAt(i, m);
      // Red for the truck from when it stops until its shuttle has gone, and the other way round
      const own = held ? held.hour("visit", i, now) : now,
        s = (((own - v.start) % period) + period) % period,
        state = held?.closed(now) ? 1 : s < v.parked || s > v.free ? 0 : f === 1 ? 2 : 1;
      if (state === states[i]) continue;
      states[i] = state;
      signals.setColorAt(2 * v.bay, state ? red : green);
      signals.setColorAt(2 * v.bay + 1, state === 2 ? green : red);
      changed = true;
    }
    people.instanceMatrix.needsUpdate = true;
    if (changed) signals.instanceColor.needsUpdate = true;
  };
}
