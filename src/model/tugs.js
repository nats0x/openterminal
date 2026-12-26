// Tugs. Two of them work and another two stay moored: all belong to a pontoon of their own on the
// coast to the west, out of the terminal, where no ship goes. For each manoeuvre the pair sails with the time needed to
// meet the ship and comes back when it is over. Everything is a function of time.
import { creepsAt } from "./basin.js";
import { coastOf } from "./coast.js";
import { accel, place, shift, smooth, tugLength } from "./motion.js";
import { halfBreadth } from "./stowage.js";

export const speed = 5.6; // m/s
const quarter = Math.PI / 2,
  pickup = 0.1, // m/s²
  bend = 25, // radius of the turns, m
  loop = 22, // of the one before the pontoon
  lane = 95, // line of the way along the quay, outside the moored ships
  aside = 7, // metres sideways to leave the pontoon, or to come alongside
  sideways = 20, // seconds of it
  gap = 30, // from the hull to a tug that sails along with the ship
  touch = tugLength / 2 + 1, // the same with the bow against it
  slow = 2.7, // m/s when it starts to come alongside a ship that does not move
  close = 30, // seconds of it
  escort = 60; // and with the ship under way

// The pontoon, from z0 to z1, and the moorings on both sides. The tugs look to the south, so that
// they sail ahead. The coast is nearer the further north it goes: the pontoon lies as close to it as
// the turn of the tugs behind their moorings allows, next to the yard of the harbour services.
export function tugBase(G) {
  const x = -G.half - 120 - G.west,
    land = coastOf(G);
  let z = -14;
  while (land(z - 87) < x - 80) z -= 5;
  return { x, wide: 4, z0: z - 44, z1: z + 12, out: x - 7.6, inner: x + 7.6, z: [z, z - 30] };
}
// Seconds to cover a distance between two speeds, and the distance covered at each moment. `most` is
// the highest speed and `pull` how fast it changes: those of a tug, unless they are given.
export function ride(length, v0, v1, most = speed, pull = pickup) {
  const top = Math.min(most, Math.sqrt(pull * length + (v0 * v0 + v1 * v1) / 2)),
    up = (top - v0) / pull,
    down = (top - v1) / pull,
    even = (length - ((v0 + top) * up + (top + v1) * down) / 2) / top,
    time = up + even + down;
  return {
    time,
    // Metres covered t seconds after the start, with t from 0 to `time`
    at(t) {
      if (t < up) return t * (v0 + (pull * t) / 2);
      const left = time - t;
      if (left < down) return length - left * (v1 + (pull * left) / 2);
      return (up * (v0 + top)) / 2 + top * (t - up);
    },
  };
}
// Track made of straight legs and turns. Headings grow to port and 0 is east.
export function track(x, z, heading) {
  const legs = [];
  let length = 0;
  // Adds a leg of `size` metres and moves the end of the track there. `at` gives the pose s metres
  // into the leg.
  const add = (size, at, r) => {
    legs.push({ from: length, size, r, at });
    length += size;
    ({ x, z, heading } = at(size));
  };
  return {
    legs, // each one with the metres `from` the start, its `size` and the radius `r` of a turn
    // Straight on for d metres. Like turn(), it returns the track, to go on adding legs.
    ahead(d) {
      const [a, b, h] = [x, z, heading];
      add(d, (s) => ({ x: a + s * Math.cos(h), z: b - s * Math.sin(h), heading: h }));
      return this;
    },
    // Quarter turns, to port when they are positive
    turn(quarters, r = bend) {
      const d = Math.sign(quarters),
        h = heading,
        [a, b] = [x - d * r * Math.sin(h), z - d * r * Math.cos(h)];
      add(
        Math.abs(quarters) * quarter * r,
        (s) => {
          const now = h + (d * s) / r;
          return { x: a + d * r * Math.sin(now), z: b + d * r * Math.cos(now), heading: now };
        },
        r,
      );
      return this;
    },
    // Metres of all the legs so far
    get length() {
      return length;
    },
    // Pose s metres from the start. Past the end it goes on along the last leg.
    at(s) {
      const leg = legs.findLast((l) => l.from <= s) ?? legs[0];
      return leg.at(s - leg.from);
    },
  };
}
// Distance covered while the speed goes softly from 0 to v in a time, t seconds after the start
const glide = (t, time, v) => {
  const u = t / time;
  return v * time * u ** 4 * (u * u - 3 * u + 2.5);
};

// One manoeuvre: `ship` gives the pose of the ship at each time from its hour, at which it makes
// fast or lets go. The result gives the two tugs that work. `dock` is how long the ship takes
// between its berth in a dock and the open water, `along` the metres of that way that go along its
// quay and `haste` how many times faster than usual the tugs sail on their own.
export function mission(base, { frame, design: d, ship, leaving, dock, along = 0, haste = 1 }) {
  const exit = base.out - aside,
    middle = (d.stern + d.bow) / 2,
    side = Boolean(dock || frame.angle),
    // Quarters from the course of the ship to the one of the tugs when they come to it. To a berth
    // in a dock they come from the sea, or along its quay when the ship leaves that way. Outside
    // they go like the ship. When they leave it they go the opposite way.
    course = !dock ? 0 : along ? (along > 0 ? 2 : 0) : 1 - frame.angle / quarter,
    [came, went] = leaving ? [course, 0] : [0, course],
    // The one astern first
    places = [-1, 1].map((e) => {
      const along = middle + e * 0.26 * (d.bow - d.stern);
      return { along, hull: d.centre + halfBreadth(d, along) };
    });
  // Pose next to the ship. turn: quarters from its own course, 1 with the bow against the hull.
  const beside = (t, { along, hull }, off, turn, ahead = 0) => {
    const pose = ship(t);
    return {
      ...place(pose, along + ahead, hull + off),
      heading: pose.angle + turn * quarter,
    };
  };
  // It meets a ship that comes in when both make the same speed.
  const [slows, clears] = dock
      ? [dock + speed / accel, dock + 2]
      : side
        ? [creepsAt(d, speed), 172]
        : [shift.in + speed / accel, shift.out + 2],
    meets = leaving ? -20 - close : -slows,
    fast = leaving ? -20 : meets + escort,
    free = leaving ? clears : 12,
    gone = free + close;
  // Metres from the hull before coming alongside and after casting off. Next to a ship at a
  // quay of the front they are those of the way along the quay.
  const [near, far] = [leaving, !leaving].map((along) =>
    places.map(({ hull }) => (along && !side ? lane - hull : gap)),
  );
  // Pose of a tug that has `m` metres to go on the course q, or has gone them on the opposite one.
  // `k` is its share of the way sideways, from the hull to `wide` metres off it.
  const apart = (t, p, q, m, k, wide, turn) => {
    const [cos, sin] = [Math.cos(q * quarter), Math.sin(q * quarter)];
    return beside(t, p, touch + (wide - touch) * k * Math.abs(cos) + m * sin, turn, -m * cos);
  };
  // A tug that comes to the ship, s seconds before it pushes, and one that has left it for s
  const comes = (p, i, t) => {
    const s = fast - t,
      k = smooth(s / (fast - meets)),
      m = leaving ? glide(s, close, slow) : 0;
    return apart(t, p, came, m, k, near[i], 1 - (1 - came) * k);
  };
  // Measured from where the ship was when it let go
  const goes = (p, i, s) => {
    const k = smooth(s / close),
      // The shortest way round
      turn = went < 1 ? went + 1 : went - 3;
    return apart(free, p, went, glide(s, close, slow), k, far[i], 1 + turn * k);
  };
  const [goals, ends] = [
    places.map((p, i) => comes(p, i, meets)),
    places.map((p, i) => goes(p, i, close)),
  ];
  // They cross the fairway well ahead of the ship. When they meet it far enough to the east they
  // go there straight away, and otherwise they go west towards it and turn back.
  const east = goals[0].x - exit - bend,
    there = ship(meets - (east + quarter * bend + 20) / (speed * haste)),
    straight = leaving || (east > 0 && !(there?.x + d.bow > exit - 40)),
    back = Math.min(exit - bend - 80, goals[0].x - 40);
  // At a quay at an angle, the tug that is further out may be as far to the east too. Then both would
  // get to the line of the way at once, and that one takes another line further out.
  const size = places[1].along - places[0].along,
    [east2, out2] = [size * Math.cos(frame.angle), -size * Math.sin(frame.angle)],
    clash = dock && east2 * out2 > 1 && Math.abs(Math.abs(east2) - Math.abs(out2)) < 35,
    // Metres that the line of each one is further out
    lines = [east2 < 0, east2 > 0].map((v) => (clash && v ? 40 : 0));
  // Where the way of a tug to the berth leaves the line, as the x and the z of its last corner, that
  // line and, for a ship that goes along its quay, the quarters and the metres after the corner
  const corner = (i, { x, z }) => {
    let [turn, cut, rest] = [0, 0, 0];
    if (along) {
      const { along: u, hull } = places[i];
      ({ x, z } = place(frame, u + along, hull + gap));
      // Quarters from north, between -2 and 2
      turn = ((((frame.angle / quarter + course + 1) % 4) + 4) % 4) - 2;
      cut = bend * Math.tan((Math.abs(turn) * quarter) / 2);
      rest = Math.abs(along) - (slow * close) / 2 - cut;
    }
    return { x, z: z + cut, row: Math.max(lane, z + cut + bend) + lines[i], turn, rest };
  };
  // Track from the mooring at z to the place where the tug begins to come alongside the ship
  const first = (i, z) => {
    const way = track(exit, z, -quarter),
      { x, z: row } = goals[i];
    if (leaving && side) {
      const c = corner(i, goals[i]);
      way
        .ahead(c.row - bend - z)
        .turn(1)
        .ahead(c.x - exit - 2 * bend)
        .turn(1)
        .ahead(c.row - bend - c.z);
      return along ? way.turn(c.turn).ahead(c.rest) : way;
    }
    if (straight)
      return way
        .ahead(row - bend - z)
        .turn(1)
        .ahead(x - exit - bend);
    return way
      .ahead(row + bend - z)
      .turn(-1)
      .ahead(exit - bend - back)
      .turn(-2)
      .ahead(x - back);
  };
  // Track back to the mooring at z, from the place where the tug is clear of the ship
  const last = (i, z) => {
    const north = exit - 2 * loop,
      top = base.z[1] - 14;
    let { x, z: row } = ends[i],
      way;
    if (side && !leaving) {
      const c = corner(i, ends[i]);
      way = track(x, row, (c.turn - 1) * quarter);
      if (along) way.ahead(c.rest).turn(-c.turn);
      way.ahead(c.row - bend - c.z).turn(-1);
      [x, row] = [c.x - bend, c.row];
    } else {
      way = track(x, row, Math.PI);
      if (side && !dock) {
        way
          .turn(1)
          .ahead(lane - 2 * bend - row)
          .turn(-1);
        [x, row] = [x - 2 * bend, lane];
      }
    }
    return way
      .ahead(x - bend - north)
      .turn(-1)
      .ahead(row - bend - top)
      .turn(-2, loop)
      .ahead(z - top);
  };
  // The first to sail is the one that goes further, nearly always that of the bow, and the first to
  // come back is the other one. They take the mooring at the front, so that none has to pass by the
  // other.
  const further = (list, inside) => {
    const [a, b] = list.map(({ x, z }, i) => x - z + (inside ? 2 * lines[i] : 0));
    return b > a ? 1 : 0;
  };
  const [sails, stays] = [further(goals, leaving), further(ends, !leaving)];
  const tugs = places.map((p, i) => {
    const out = first(i, base.z[i === sails ? 0 : 1]),
      home = last(i, base.z[i === stays ? 1 : 0]),
      [top, pull] = [speed * haste, pickup * haste],
      go = ride(out.length, 0, leaving ? slow : speed, top, pull),
      come = ride(home.length, slow, 0, top, pull);
    return { p, i, out, home, go, come, start: meets - go.time, end: gone + come.time };
  });
  // Pose of a tug t seconds after the hour of the manoeuvre, or before it with a negative t. It is
  // moored until it sails and once it is back.
  const pose = ({ p, i, out, home, go, come, start, end }, t) => {
    if (t <= start) return { ...out.at(0), x: base.out };
    if (t >= end) return { ...home.at(home.length), x: base.out };
    if (t < meets) {
      const at = out.at(go.at(t - start));
      return { ...at, x: at.x + aside * (1 - smooth((t - start) / sideways)) };
    }
    if (t < fast) return comes(p, i, t);
    if (t < free) return beside(t, p, touch, 1);
    if (t < gone) return goes(p, i, t - free);
    const at = home.at(come.at(t - gone));
    return { ...at, x: at.x + aside * smooth(1 - (end - t) / sideways) };
  };
  return (t) => tugs.map((v) => pose(v, t));
}
// The four at a moment of a manoeuvre, as frames whose bow looks to -Z when the angle is 0.
export function fleetAt({ inner, z }, work, t) {
  return [...work(t), ...z.map((v) => ({ x: inner, z: v, heading: -quarter }))].map((p) => ({
    x: p.x,
    z: p.z,
    angle: p.heading - quarter,
  }));
}
