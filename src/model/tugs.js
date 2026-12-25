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
// between its berth in a dock and the open water.
export function mission(base, { frame, design: d, ship, leaving, dock }) {
  const exit = base.out - aside,
    middle = (d.stern + d.bow) / 2,
    side = Boolean(dock || frame.angle),
    // Where the bow looks while the tugs are inside: 1 inland, -1 out to sea, 0 along the quay.
    // Outside they always work as with a ship that looks inland.
    looks = dock ? Math.sign(frame.angle) : 1,
    [came, went] = leaving ? [looks, 1] : [1, looks],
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
  // A tug that comes to the ship, s seconds before it pushes, and one that has left it for s. In a
  // dock both point to its bottom to come in and to the sea to go out. With a ship that lies
  // across the dock that means straight ahead, and backwards while they turn round.
  const comes = (p, i, t) => {
    const s = fast - t,
      k = smooth(s / (fast - meets)),
      run = leaving ? glide(s, close, slow) : 0;
    return came
      ? beside(t, p, touch + (near[i] - touch) * k, 1 - came * k, -came * run)
      : beside(t, p, touch + run, 1);
  };
  // Pose of a tug that let go of the ship s seconds ago, measured from where the ship was then
  const goes = (p, i, s) => {
    const k = smooth(s / close),
      run = glide(s, close, slow);
    return went
      ? beside(free, p, touch + (far[i] - touch) * k, 1 + went * k, -went * run)
      : beside(free, p, touch + run, 1 - 2 * k);
  };
  const goals = places.map((p, i) => comes(p, i, meets));
  // They cross the fairway well ahead of the ship. When they meet it far enough to the east they
  // go there straight away, and otherwise they go west towards it and turn back.
  const east = goals[0].x - exit - bend,
    there = ship(meets - (east + quarter * bend + 20) / speed),
    straight = leaving || (east > 0 && !(there?.x + d.bow > exit - 40)),
    back = Math.min(exit - bend - 80, goals[0].x - 40);
  // Track from the mooring at z to the place where the tug begins to come alongside the ship
  const first = ({ x, z: row }, z) => {
    const way = track(exit, z, -quarter);
    if (leaving && side)
      return way
        .ahead(lane - bend - z)
        .turn(1)
        .ahead(x - exit - 2 * bend)
        .turn(1)
        .ahead(lane - bend - row);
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
  const last = (p, i, z) => {
    const from = goes(p, i, close),
      inside = side && !leaving,
      way = track(from.x, from.z, inside ? -quarter : Math.PI),
      north = exit - 2 * loop,
      top = base.z[1] - 14;
    let { x, z: row } = from;
    if (inside || (side && !dock)) {
      if (leaving) {
        way.turn(1);
        x -= bend;
        row += bend;
      }
      way.ahead(lane - bend - row).turn(-1);
      x -= bend;
      row = lane;
    }
    return way
      .ahead(x - bend - north)
      .turn(-1)
      .ahead(row - bend - top)
      .turn(-2, loop)
      .ahead(z - top);
  };
  // The first to sail is the one of the bow, and the first to come back that of the stern. To or
  // from a berth with the bow out to sea it is the other way round. They take the mooring at the
  // front, so that none has to pass by the other.
  const tugs = places.map((p, i) => {
    // With the bow out to sea, the one astern is the one that goes further in.
    const out = first(goals[i], base.z[came < 0 ? i : 1 - i]),
      home = last(p, i, base.z[went < 0 ? 1 - i : i]),
      [go, come] = [ride(out.length, 0, leaving ? slow : speed), ride(home.length, slow, 0)];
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
