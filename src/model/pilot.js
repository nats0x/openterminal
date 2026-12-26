// The pilot boats. The two of them lie at a pontoon of their own next to that of the tugs, and take
// turns. One meets each ship that comes in out at sea and puts the pilot aboard with both under way.
// When a ship leaves, the boat waits for it past the end of the terminal and takes the pilot off.
// Everything is a function of time.
import { channel, place, smooth } from "./motion.js";
import { halfBreadth } from "./stowage.js";
import { ride, track } from "./tugs.js";

export const pilotSize = { length: 14, wide: 4.8 };
const quarter = Math.PI / 2,
  most = 14, // m/s
  pull = 0.5, // m/s²
  hard = 1.3, // m/s² sideways in a turn
  bend = 35, // radius of the turns out at sea, m
  tight = 13, // and of the last one, next to the pontoon
  gap = 24, // from the hull before coming alongside, out on the side of the sea
  inshore = 52, // on that of the land, from the middle of the fairway
  touch = pilotSize.wide / 2 + 0.4, // the same alongside
  aside = 16, // seconds to come alongside, and to leave
  aboard = 24; // seconds that the pilot takes on the ladder

// The middle of the pontoon, the X of the walkway that comes to it from the north, and where the two boats lie, side by side with the bow to the south
export function pilotBase(base) {
  const x = base.x + 16,
    z = base.z[0];
  return {
    x,
    z,
    wide: 3,
    long: 20,
    walk: x - 1.6,
    boats: [4.2, 9.9].map((u) => ({ x: x + u, z })),
  };
}

// Sails a track from a speed to another one, no faster in a turn than its radius allows. `slow` is
// the most in its second leg, if it has to go slower there.
function sails(way, v0, v1, slow = most) {
  const { legs } = way,
    caps = legs.map((l, i) => Math.min(i === 1 ? slow : most, l.r ? Math.sqrt(hard * l.r) : most)),
    // Speed at the start of each leg and at the end of the last one
    v = [v0, ...caps.slice(1).map((c, i) => Math.min(c, caps[i])), v1];
  for (let i = 1; i < v.length - 1; i++)
    v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * pull * legs[i - 1].size));
  for (let i = v.length - 2; i > 0; i--)
    v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * pull * legs[i].size));
  let time = 0;
  // Each leg, with the second it starts at and how the boat speeds up and slows down along it
  const parts = legs.map((l, i) => {
    const part = {
      from: time,
      l,
      go: ride(l.size, v[i], v[i + 1], Math.max(caps[i], v[i], v[i + 1]), pull),
    };
    time += part.go.time;
    return part;
  });
  return {
    time,
    // Place of the boat t seconds after it sets off
    at(t) {
      const { from, l, go } = parts.findLast((p) => p.from <= t) ?? parts[0];
      return way.at(l.from + go.at(Math.min(go.time, Math.max(0, t - from))));
    },
  };
}
// Trip of a boat, 0 or 1, in a manoeuvre: a function of the seconds from its hour, as mission() of
// the tugs. `end` is the X where the terminal ends.
export function pilotTrip({ base, end }, boat, { design: d, ship, leaving }) {
  const home = pilotBase(base).boats[boat],
    middle = (d.stern + d.bow) / 2,
    // Middle of the ship
    centre = (t) => {
      const pose = ship(t);
      return pose && place(pose, middle, d.centre);
    };
  // The moment when the middle of the ship passes by an x. It only goes east.
  const passes = (x) => {
    // Out of sight it has not come yet, or it has gone.
    const at = (t) => centre(t)?.x ?? (leaving ? Infinity : -Infinity);
    let [before, after] = leaving ? [0, 1500] : [-1500, 0];
    // From the far end of a very large terminal it takes longer.
    while (leaving && at(after) < x) after += 1500;
    while (!leaving && at(before) > x) before -= 1500;
    while (after - before > 0.01) {
      const t = (before + after) / 2;
      if (at(t) < x) before = t;
      else after = t;
    }
    return after;
  };
  const berth = leaving && centre(0).x,
    meets = passes(leaving ? Math.max(end + 420, berth + 520) : base.x - 900),
    free = meets + 2 * aside + aboard,
    // It takes the side of the land, or that of the sea if the ship goes out close to the coast.
    side = centre(meets).z > 90 ? -1 : 1,
    lane = side < 0 ? centre(meets).z : channel, // the line that it follows along the terminal
    hull = halfBreadth(d, middle),
    away = side < 0 ? inshore - hull : gap,
    // Place beside the hull at second t, `off` metres away from it
    beside = (t, off) => ({
      ...place(ship(t), middle, d.centre + side * (hull + off)),
      heading: 0,
    }),
    [from, to] = [beside(meets, away), beside(free, away)],
    // Metres per second that the ship makes at second t
    speedAt = (t) => centre(t + 0.5).x - centre(t - 0.5).x,
    v = speedAt(meets);

  // Out to where it waits for the ship, and the run to go as fast as the ship does
  const run = (v * v) / (2 * pull) + 25,
    out = track(home.x, home.z, -quarter);
  if (leaving) {
    const share = 0.5,
      // Metres sideways and ahead of the two turns that change its line
      [over, on] = [
        2 * bend * (1 - Math.cos(share * quarter)),
        2 * bend * Math.sin(share * quarter),
      ],
      left = lane - from.z - over;
    out
      .ahead(lane - bend - home.z)
      .turn(1, bend)
      .ahead(from.x - run - 30 - on - left / Math.tan(share * quarter) - home.x - bend)
      .turn(share, bend)
      .ahead(left / Math.sin(share * quarter))
      .turn(-share, bend)
      .ahead(30);
  } else {
    const r = 20,
      west = from.z - 2 * r;
    out
      .ahead(west - r - home.z)
      .turn(-1, r)
      .ahead(home.x - r - (from.x - run))
      .turn(2, r);
  }
  const go = sails(out, 0, 0),
    dash = ride(run, 0, v, most, pull),
    ready = meets - dash.time - 20,
    // It goes past the berth before the ship comes out to the fairway.
    leaves = (leaving ? Math.min(ready, -200) : ready) - go.time;
  // Back behind the ship to the pontoon, where it turns round to lie with its bow to the south
  const back = track(to.x, to.z, 0),
    inward = home.x + 2 * tight,
    // It lets the ship go ahead before it turns behind it.
    crawl = 5,
    brake = Math.max(1, (speedAt(free) ** 2 - crawl ** 2) / (2 * pull));
  let row = to.z;
  if (leaving) {
    row = Math.max(lane + 6, to.z + 2 * bend);
    back
      .ahead(brake)
      .ahead(330)
      .turn(-1, bend)
      .ahead(row - to.z - 2 * bend)
      .turn(-1, bend)
      .ahead(to.x + brake + 330 - inward - bend)
      .turn(-1, bend);
  } else back.ahead(inward - bend - to.x).turn(1, bend);
  back
    .ahead(row - bend - (home.z - 24))
    .turn(2, tight)
    .ahead(24);
  const come = sails(back, speedAt(free), 0, leaving ? crawl : most),
    // Pose with the bow to -Z when the angle is 0, like the tugs
    turned = ({ x, z, heading }) => ({ x, z, angle: heading - quarter });
  return (t) => {
    if (t < leaves || t > free + come.time) return { ...home, angle: -2 * quarter };
    if (t < meets - dash.time) return turned(go.at(Math.min(go.time, t - leaves)));
    if (t < meets)
      return turned({ x: from.x - run + dash.at(t - meets + dash.time), z: from.z, heading: 0 });
    if (t < free) {
      const near = smooth((t - meets) / aside) - smooth((t - free + aside) / aside);
      return turned(beside(t, away + (touch - away) * near));
    }
    return turned(come.at(t - free));
  };
}
