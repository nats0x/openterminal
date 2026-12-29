// Containers that fall from the deck of a ship into the water. The load of a crane goes down into its
// place, the trolley moves on with it and pushes the ones beside it over the side. Then a launch marks
// out the water, a tug lays a boom with it and a crane on a barge takes them out, one by one.
import { t } from "../../i18n/index.js";
import { pilotsAt, tugsAt } from "../calls.js";
import { deckY } from "../hull.js";
import { place, smooth, tugLength, within } from "../motion.js";
import { noise } from "../noise.js";
import { cycleSeconds, jobAt, jobs, splitAt, stsAt } from "../sim.js";
import { half, longOf } from "../sizes.js";
import { box, firstTier, tier, topOf, workLevels, workRows } from "../stowage.js";
import { ride } from "../tugs.js";
import {
  busyPair,
  figures,
  lanesAt,
  lasting,
  quayEffect,
  quayOf,
  shipRate,
  shipThen,
  shot,
} from "./common.js";
import { way } from "./crew.js";
import { acts, swing, track } from "./hours.js";
import { jam } from "./jam.js";
import { cranes } from "./quay.js";
import { after, axesOf, leaning, tumble } from "./tumble.js";
import { calm, course, level, sail, waterOf } from "./water.js";

const low = 269.4, // second of the crane clock at which the load is a palm over its place
  last = Math.max(...workRows), // V of the row on which it goes
  height = firstTier + workLevels * tier, // of the ones that fall
  outer = 4, // number of the place of that row in the fourth tier, for jobAt()
  quarter = Math.PI / 2;
// What the barge is like, in metres from its middle, with its bow at +X
export const barge = {
  ...{ long: 40, wide: 17, deck: 1.5 }, // height of the deck over the water
  crane: 12, // X of the axis of its crane
  heel: 4.6, // height of the foot of the jib over the water
  jib: 34,
  slots: [-4.7, -1.55, 1.55, 4.7], // Z of each container on its deck, all of them at the same X
  aft: -4.6,
};
const sling = 5.6, // metres from the hook to the middle of a container
  high = 12, // height of the hook over the water as the crane turns
  lift = 300; // seconds of each one
// The boom, from the stern of the tug to that of the launch, round the containers, in the same axes
const boom = [
  [-34, 14],
  [-29, 0, 12],
  [-22, -13, 12],
  [-8, -19, 12],
  [8, -19, 12],
  [24, -13, 12],
  [34, 2, 12],
];

// The containers that the load of the crane at x would push over the side of a ship: those of the
// fourth tier between its place and the sea, as { u, v, feet }, and the edge of the outer one. Null
// with none, with only one or when they are too many for a crane to push.
function brink({ design }, x) {
  const beyond = design.stacks
      .filter((s) => Math.abs(s.x - x) < 1 && s.z > last + 1)
      .sort((a, b) => a.z - b.z),
    lower = beyond.findIndex((s) => s.levels <= workLevels),
    boxes = (lower < 0 ? beyond : beyond.slice(0, lower)).flatMap(({ z, levels, pairs }) =>
      pairs === levels
        ? [half, -half].map((d) => ({ u: x + d, v: z, feet: 20 }))
        : [{ u: x, v: z, feet: 40 }],
    );
  if (beyond.length > 3 || boxes.length < 2 || boxes.length > 4) return null;
  return { boxes, edge: beyond.at(-1).z + box.width / 2 };
}
// Whether the crane i has a ship like that at some time of the week
const reaches = ({ G, port, traffic }, i) =>
  !splitAt(traffic.cranes[i], jobs.findIndex((j) => j.load && j.slot === outer) - 6) &&
  port.berths[traffic.cranes[i].berth].ships.some((ship) => brink(ship, G.cranes[i].x));
// First hour from `now` on at which the load of a crane goes down beside such a row, with no ship under
// way in the harbour. fits(hour) can refuse some of them.
function firstHour(world, i, now, fits, more = 0) {
  const lane = world.traffic.cranes[i];
  return busyPair(world, i, now, { at: low, before: 600, after: 3000 + more }, (hour) => {
    const cycle = Math.floor((hour + lane.phase) / cycleSeconds),
      { slot } = jobAt(cycle, lane.calls);
    return (
      slot === outer &&
      !splitAt(lane, cycle) &&
      brink(shipThen(world, lane.berth, hour).ship, world.G.cranes[i].x) &&
      calm(world, hour - 180, hour + 3600 + more) &&
      fits(hour)
    );
  });
}
// What is left of the turn of a container when that part of its way is left: first it goes away from
// the others and then it turns.
const turning = (near) => near * (2 - near);
// How a container goes on in the water from the hour `from`, at which it is as `was`, until it is where
// the boats keep it, `rest` = [x, z, angle]. It floats as deep as its weight makes it, one end a bit deeper
// than the other, and takes in some water. Gives its angles too, for whoever lifts it.
function afloat(was, rest, from, k, { size, mass }) {
  const [ahead, up, side] = axesOf(was.q),
    roll = quarter * Math.round(Math.atan2(-side[1], up[1]) / quarter),
    tall = Math.round(roll / quarter) % 2 ? box.width : box.height,
    angle = Math.atan2(-ahead[2], ahead[0]),
    // What is left of its last swing
    left = after(
      was.q,
      leaning(angle, 0, roll).map((v, i) => (i < 3 ? -v : v)),
    ),
    sign = left[3] < 0 ? -1 : 1,
    turn = 2 * Math.acos(Math.min(1, sign * left[3])),
    axis = left.slice(0, 3).map((v) => (sign * v) / (Math.sin(turn / 2) || 1)),
    first = 0.5 + (level - was.y) / tall,
    // What it goes down is the water that weighs as much as it does, with what gets in by its doors in some
    // minutes: from a fifth to two fifths of its weight, a guess.
    sinks =
      (mass * (1.2 + 0.2 * noise("deep", k))) /
      (1025 * size[0] * (tall === size[1] ? size[2] : size[1])),
    deep = sinks / tall,
    // Its cargo is some 30 to 90 cm from its middle, another guess, which a long box hardly feels.
    lean = ((k % 2 ? -1 : 1) * 12 * sinks * (0.3 + 0.6 * noise("lean", k))) / size[0] ** 2,
    beat = 0.9 + 0.3 * noise("beat", k);
  return {
    ...{ roll, tall },
    at(time) {
      const s = Math.max(0, time - from),
        near = Math.exp(-s / 150),
        rough = Math.exp(-s / 6),
        full = Math.exp(-s / 420),
        yaw = swing(rest[2], angle, turning(near)),
        pitch = lean * (1 - full) + 0.012 * (1 - rough) * Math.sin(beat * time + k),
        heel = roll + 0.02 * (1 - rough) * Math.sin(0.8 * beat * time + 2 * k),
        sway = Math.sin((turn * rough) / 2);
      return {
        x: rest[0] + (was.x - rest[0]) * near,
        y:
          level +
          tall * (0.5 - deep + (deep - first) * full) +
          0.05 * (1 - rough) * Math.sin(1.1 * beat * time + 3 * k),
        z: rest[1] + (was.z - rest[1]) * near,
        ...{ yaw, pitch },
        q: after(
          [...axis.map((v) => v * sway), Math.cos((turn * rough) / 2)],
          leaning(yaw, pitch, heel),
        ),
      };
    },
  };
}
// Where the containers end up, as [x, z, angle], in the middle of the boom: as they are in the water,
// `list`, but farther from each other, so none of them runs into another one on its way.
function spreadOut(list, pose, angle) {
  const n = list.length,
    mean = place(
      { x: 0, z: 0, angle: 0 },
      ...["x", "z"].map((k) => list.reduce((v, p) => v + p[k], 0) / n),
    ),
    // Along the quay and out from it
    from = list.map((p) => within({ ...mean, angle }, p)),
    most = (k) => Math.max(...from.map((p) => Math.abs(p[k]))),
    [wide, deep] = [
      most("x") > 1.5 ? Math.min(2.4, 7.5 / most("x")) : 1,
      Math.min(2.6, 8 / most("z")),
    ];
  return from.map((p, k) => {
    const side = k % 2 ? 1 : -1,
      { x, z } = pose(p.x * wide + side * (1.2 + 2 * noise("aside", k)), p.z * deep - 1),
      [ahead] = axesOf(list[k].q);
    return [x, z, Math.atan2(-ahead[2], ahead[0]) + side * (0.14 + 0.2 * noise("turn", k))];
  });
}
// The boats that answer, for a middle of the boom at u, v of a quay: where each one waits, how it comes
// and when. Null when one of them has no way or no room.
function boats(world, { quay, u, v, at }) {
  const { G, port } = world,
    free = waterOf(world, at),
    { angle } = quay.frame,
    [out, back] = [angle - quarter, angle + quarter], // headings to the sea and to the quay
    // Pose at a, b of the axes of the boom
    pose = (a, b, heading = 0) => {
      const { x, z } = place(quay.frame, u + a, v + b);
      return { x, z, angle: heading };
    },
    clear = (a, b, r) => {
      const { x, z } = pose(a, b);
      return free([x, z], r);
    };
  if (!clear(0, 2, 24) || !clear(-34, 26, 15) || !clear(34, 22, 12) || !clear(0, 44, 38))
    return null;
  // The tug and the launch that lie farther out at their pontoons, as they are moored
  const moored = (list) =>
      list
        .map((p, n) => ({ ...p, n, angle: p.angle + quarter }))
        .reduce((a, b) => (b.z > a.z + 1 || (b.z > a.z - 1 && b.x > a.x) ? b : a)),
    [tug, launch] = [tugsAt(port, at), pilotsAt(port, at)].map(moored);
  // A barge at anchor behind the breakwater, some minutes away
  const tip = G.sea?.tip ?? 276,
    wide = (G.sea?.wide ?? Math.max(416, G.half + 106)) - 60,
    goal = pose(0, 90);
  let home = null;
  for (let x = -wide; x <= wide; x += 40) {
    const d = Math.hypot(x - goal.x, tip - 58 - goal.z);
    if (d < 260 || (home && d > home.d) || !free([x, tip - 58], 38)) continue;
    home = { x, z: tip - 58, angle: x > goal.x ? Math.PI : 0, d };
  }
  if (!home) return null;
  const trips = [
    sail(free, launch, pose(24, 24, back), { r: 9, most: 7.2, pull: 0.3, leaves: at + 180 }),
    sail(free, tug, pose(-34, 26.5, back), { r: 15, most: 5.2, pull: 0.12, leaves: at + 330 }),
    sail(free, home, pose(0, 33, back), {
      ...{ r: 34, most: 2.6, pull: 0.04, leaves: at + 600 },
      ...{ ahead: 50, astern: 70, bend: 60 },
    }),
  ];
  if (trips.includes(null)) return null;
  return { pose, out, back, trips, tug, launch };
}
// Path through some places of the axes of the boom, [a, b, r]
const path = (pose, list) =>
  way(
    list.map(([a, b, r]) => {
      const { x, z } = pose(a, b);
      return [x, z, r];
    }),
  );
// What goes along a path from the hour `from` on, with its bow ahead
function along(line, from, most, pull) {
  const go = ride(line.long, 0, 0, most, pull);
  return {
    to: from + go.time,
    done: (time) => go.at(Math.min(go.time, Math.max(0, time - from))),
    at(time) {
      const s = this.done(time),
        [p, q] = [line.at(Math.max(0, s - 3)), line.at(Math.min(line.long, s + 3))],
        [x, z] = line.at(s);
      return { x, z, angle: course(p, q) };
    },
  };
}

export const overboard = {
  key: "sea",
  title: () => t("Caen contenedores al mar"),
  asks: "crane",
  times: [lasting("comes", () => t("Grúa flotante en"), [15, 30, 45, 60], 15)],
  // The ones that can be seen sooner go first.
  first(world, now) {
    const hours = new Map(
      this.places(world).list.map(({ id }) => [
        id,
        firstHour(world, id, now, () => true) ?? Infinity,
      ]),
    );
    return [...hours.keys()].sort((a, b) => hours.get(a) - hours.get(b));
  },
  places(world) {
    const list = cranes(world).filter(({ id }) => reaches(world, id));
    return list.length
      ? { list }
      : { list, why: t("Hace falta un muelle con barcos de hasta 33 m de manga") };
  },
  make(world, id, now, { comes: asked = 0 } = {}) {
    const { G, traffic } = world,
      lane = traffic.cranes[id],
      { x: u, ship: berth } = G.cranes[id],
      quay = quayOf(G, berth);
    let stops,
      fleet,
      ledge,
      away,
      tries = 0;
    const seek = (hour) => {
      ledge = brink(shipThen(world, lane.berth, hour).ship, u);
      fleet = null;
      // To one side of the crane or to the other one
      for (away of [24, -24, 38, -38]) {
        fleet ??= boats(world, { quay, u: u + away, v: ledge.edge + 26, at: hour });
        if (fleet) break;
      }
      // A truck that would be on its way to the crane by then has not left its block yet.
      stops = null;
      for (const early of fleet ? [0, 45, 90] : [])
        stops ??= jam(world, {
          at: hour - early,
          first: [[`sts ${id}`, { cut: hour, soft: 0.6 }]],
        });
      // Where it does not fit in several calls it is not going to.
      return stops || ++tries > 8;
    };
    const T = firstHour(world, id, now, seek, Math.max(0, asked - 900));
    if (!stops) return null;
    const { frame } = quay,
      { ship } = shipThen(world, lane.berth, T),
      { design } = ship,
      { boxes, edge } = ledge,
      { pose, out, trips, tug, launch } = fleet,
      n = boxes.length,
      cycle = Math.floor((T + lane.phase) / cycleSeconds),
      // Metres that the trolley goes on, until the nearest one has its middle past the edge
      push = edge + 0.4 - box.width - last,
      stopped = T + 1 + push / 1.9,
      hang = stsAt(low, undefined, lane).hook,
      over = (time) => push * smooth((time - T + 0.3) / (stopped - T + 0.3));

    // The fall, on the stacks that stay and beside the hull
    const block = (x, long, v, wide, from, to) => ({
        size: [long, to - from, wide],
        at: [
          ...Object.values(place(frame, x, v)).slice(0, 1),
          (from + to) / 2,
          place(frame, x, v).z,
        ],
        angle: frame.angle,
      }),
      gone = new Set(boxes.map((b) => b.v)),
      fixed = design.stacks
        .filter((s) => Math.abs(s.x - u) < 14 && s.z > last + 1)
        .map((s) => {
          const levels = Math.abs(s.x - u) < 1 && gone.has(s.z) ? s.levels - 1 : s.levels;
          return block(s.x, box.length, s.z, box.width, deckY, topOf(levels));
        });
    fixed.push(block(u, 90, design.centre, design.beam, -14, deckY));
    const middle = pose(0, 0),
      start = place(frame, u, edge + 3),
      // From 9 to 13 t those of 40 ft and from 6 to 10 those of 20, a guess: what an average one weighs
      falling = boxes.map((b, k) => {
        const { x, z } = place(frame, b.u, b.v);
        return {
          size: [longOf(b.feet), box.height, box.width],
          at: [x, height, z],
          angle: frame.angle,
          mass: (b.feet === 40 ? 9000 : 6000) + 4000 * noise("mass", id, k),
        };
      }),
      fall = tumble({
        boxes: falling,
        fixed,
        movers: [
          {
            size: [box.length, box.height, box.width],
            until: stopped + 1,
            // It hangs a little turned, so they do not go all together.
            at: (time) => ({
              ...place(frame, u, last + over(time)),
              y: hang,
              angle: frame.angle + 0.025,
            }),
          },
        ],
        water: { level, flow: [(middle.x - start.x) / 150, (middle.z - start.z) / 150] },
        from: T - 0.3,
        most: 18,
      });

    // Each one goes on to one of the places inside the boom.
    const ended = boxes.map((_, k) => fall.at(k, fall.ends)),
      rests = spreadOut(ended, pose, frame.angle),
      floats = ended.map((was, k) => afloat(was, rests[k], fall.ends, k, falling[k]));

    // The launch goes round the place and drops a buoy on each side. Then it takes the end of the boom
    // from the tug and lays it, and at the end it takes it in, back by the same way. Both stay there.
    const [comes, tugs, barges] = trips,
      round = along(
        path(pose, [
          [24, 24],
          [24, -17, 9],
          [-24, -17, 9],
          [-24, 14, 9],
          [-18, 44],
        ]),
        comes.to + 5,
        2.2,
        0.2,
      ),
      buoys = [
        [20.4, 6],
        [10, -13.6],
        [-10, -13.6],
        [-20.4, 0],
      ].map(([a, b]) => {
        const at = pose(a, b);
        // Hour at which the launch goes by
        let near = Infinity,
          hour = comes.to;
        for (let time = comes.to; time < round.to; time += 0.5) {
          const p = round.at(time),
            d = Math.hypot(p.x - at.x, p.z - at.z);
          if (d < near) [near, hour] = [d, time];
        }
        return { ...at, from: hour + 1 };
      }),
      set = Math.max(tugs.to + 45, round.to + 25),
      chain = path(pose, [...boom, [34, 14]]),
      laying = along(
        path(pose, [[-18, 44], [-22, 12, 10], [-28, -2, 10], ...boom.slice(2), [34, 21.5]]),
        set,
        1.6,
        0.15,
      ),
      whole = laying.to - set,
      // The barge does not come until the boom is closed.
      wait = Math.max(0, laying.to + 20 - barges.to, T + asked - barges.to),
      tow = { to: barges.to + wait, at: (time) => barges.at(time - wait) },
      begins = tow.to + 60,
      saved = begins + n * lift,
      // The boom comes in once the last one is on deck.
      taken = saved - 10,
      delay = 300 * Math.ceil((Math.max(saved + 150, taken + whole + 20) - T) / 300),
      ends = T + delay,
      window = [T - 120, ends + 300],
      // Hour of the first laying at which the launch was where it is at `time`
      mirror = (time) => (time < taken ? time : laying.to - (time - taken)),
      launchAt = acts([
        [-Infinity, 0, comes.at],
        [comes.to + 5, 0, (time) => round.at(time)],
        [round.to + 2, 20, (time) => laying.at(mirror(time))],
      ]),
      tugAt = acts([
        [-Infinity, 0, tugs.at],
        [tugs.to + 2, 38, () => ({ ...pose(-34, 26.5), angle: out })],
      ]),
      // It goes away by its stern, as it came.
      parts = saved + 90,
      bargeAt = (time) => tow.at(time < parts ? time : tow.to - 0.45 * (time - parts));

    // Its crane, by the turn, the reach and the height of the hook, and which one it has
    const moored = tow.at(tow.to),
      // Turn and reach of the crane to a place of the barge
      polar = (x, z) => [Math.atan2(-z, x - barge.crane), Math.hypot(x - barge.crane, z)],
      turns = [[window[0], 0]],
      reach = [[window[0], 17]],
      hook = [[window[0], high]];
    const jobs = boxes.map((_, k) => {
      // From the one nearer to a side to the other one
      const from = begins + k * lift,
        grab = from + 165,
        p = floats[k].at(grab),
        local = within(moored, p),
        [turn, far] = polar(local.x, local.z),
        slot = barge.slots[k],
        way = turn < 0 ? -1 : 1,
        [deck, near] = polar(barge.aft, slot),
        aft = way * ((((way * deck) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)),
        rest = level + barge.deck + 0.12 + floats[k].tall / 2;
      turns.push([from, turns.at(-1)[1]], [from + 45, turn], [from + 215, turn], [from + 262, aft]);
      reach.push([from, reach.at(-1)[1]], [from + 45, far], [from + 215, far], [from + 262, near]);
      hook.push(
        [from + 40, high],
        [from + 75, p.y - level + sling],
        [grab, p.y - level + sling],
        [from + 220, high],
        [from + 256, high],
        [from + 283, rest - level + sling],
        [from + 287, rest - level + sling],
        [from + 300, high],
      );
      // It lies along the barge, by the shorter turn.
      const lies = moored.angle + Math.PI * Math.round((p.yaw - moored.angle) / Math.PI);
      return { from, grab, down: from + 286, p, slot, rest, lies };
    });
    turns.push([saved, turns.at(-1)[1]], [saved + 60, 0]);
    reach.push([saved, reach.at(-1)[1]], [saved + 60, 17]);
    const [turnAt, reachAt, hookAt] = [turns, reach, hook].map(track),
      // The end of the rope
      hookPoint = (time) => {
        const base = bargeAt(time),
          foot = place(base, barge.crane, 0),
          heading = base.angle + turnAt(time),
          r = reachAt(time);
        return {
          x: foot.x + r * Math.cos(heading),
          y: level + hookAt(time),
          z: foot.z - r * Math.sin(heading),
        };
      };
    // Pose of the container k at any hour
    const boxAt = (k) => (time) => {
      const { grab, down, p, slot, rest, lies } = jobs[k];
      if (time < fall.ends) return fall.at(k, time);
      if (time < grab) return floats[k].at(time);
      if (time >= down) {
        const base = bargeAt(time),
          { x, z } = place(base, barge.aft, slot);
        return { x, y: rest, z, q: leaning(lies + base.angle - moored.angle, 0, floats[k].roll) };
      }
      const { x, y, z } = hookPoint(time),
        level = 1 - smooth((time - grab - 4) / 14),
        turned = smooth((time - grab - 50) / 60);
      return {
        x,
        y: y - sling,
        z,
        q: leaning(p.yaw + (lies - p.yaw) * turned, p.pitch * level, floats[k].roll),
      };
    };
    // Rope, slings and the cables of the jib, as [from, to]
    const tip = (time) => {
        const base = bargeAt(time),
          foot = place(base, barge.crane, 0),
          r = reachAt(time),
          heading = base.angle + turnAt(time);
        return [
          foot.x + r * Math.cos(heading),
          level + barge.heel + Math.sqrt(barge.jib ** 2 - r ** 2),
          foot.z - r * Math.sin(heading),
        ];
      },
      // A point of the crane, `x` metres ahead of its axis, `y` over the water and `z` to its side
      onCrane = (time, x, y, z) => {
        const base = bargeAt(time),
          foot = place(base, barge.crane, 0),
          p = place({ ...foot, angle: base.angle + turnAt(time) }, x, z);
        return [p.x, level + y, p.z];
      },
      rods = [
        {
          ...{ wide: 0.09, color: 0x20262a },
          at(time) {
            const p = hookPoint(time);
            return [tip(time), [p.x, p.y, p.z]];
          },
        },
        ...[-1.1, 1.1].map((z) => ({
          ...{ wide: 0.08, color: 0x20262a },
          at: (time) => [onCrane(time, -3.6, 11.2, z), tip(time)],
        })),
        ...[-1, 1].flatMap((a) =>
          [-1, 1].map((b) => ({
            ...{ wide: 0.07, color: 0xd9a21a },
            at(time) {
              // They hang from the hook, and open to the corners of the container that it lifts.
              const k = jobs.findIndex((j) => time < j.down + 8),
                { x, y, z } = hookPoint(time),
                top = [x, y - 0.5, z],
                loose = [x + 0.3 * a, y - 3, z + 0.2 * b];
              if (k < 0 || time < jobs[k].from + 76) return [top, loose];
              const taut =
                  smooth((time - jobs[k].from - 76) / 14) * (1 - smooth((time - jobs[k].down) / 8)),
                p = boxAt(k)(time),
                long = longOf(boxes[k].feet) / 2 - 0.1,
                axes = axesOf(p.q),
                // Its corners on the side that is up
                flat = Math.abs(axes[1][1]) > Math.abs(axes[2][1]),
                [up, side] = flat ? [axes[1], axes[2]] : [axes[2], axes[1]],
                s = Math.sign(up[1]),
                [h, w] = flat ? [box.height, box.width] : [box.width, box.height],
                corner = [p.x, p.y, p.z].map(
                  (v, i) => v + a * long * axes[0][i] + (s * h * up[i]) / 2 + (b * w * side[i]) / 2,
                );
              return [top, corner.map((v, i) => loose[i] + (v - loose[i]) * taut)];
            },
          })),
        ),
      ];

    // Once the water is clear the crane goes back with its load, over the others.
    const raised = track([
        [saved + 20, 0],
        [saved + 34, 3.2],
        [saved + 52, 3.2],
        [saved + 68, 0],
      ]),
      returns = track([
        [saved + 32, 1],
        [saved + 54, 0],
      ]),
      lanes = lanesAt(world, stops, delay, {
        [id]: (time) => ({ over: over(time) * returns(time), up: raised(time) }),
      }),
      effect = quayEffect(world, stops, delay, T),
      floating = (time) => jobs.filter((j, k) => time >= wet[k] && time < j.grab + 8).length,
      wet = boxes.map((_, k) => fall.hits.find((h) => h.wet && h.i === k)?.t ?? Infinity);
    const colors = [0x8c3b2a, 0x2f6a8f, 0x4b7a4a, 0xa9692c],
      links = Math.floor(chain.long / 1.62),
      // Hour at which the boom reaches s metres from the tug, as it goes out
      laid = (s) => {
        let [a, b] = [set, laying.to];
        for (let k = 0; k < 24; k++) {
          const m = (a + b) / 2;
          if (chain.long - (laying.done(laying.to) - laying.done(m)) < s) a = m;
          else b = m;
        }
        return b;
      };
    return {
      at: T,
      ...{ window, delay, stops },
      lane: lanes,
      phases: [
        ["before", window[0]],
        ["incident", T],
        ["response", T + 60],
        ["clearing", begins],
        ["normal", ends],
      ],
      marks: [
        [T, t("Caen {n} contenedores al mar", { n })],
        [T + 60, t("Aviso al control del puerto")],
        [comes.to, t("Llega la lancha")],
        [round.to, t("Zona balizada")],
        [laying.to, t("Barrera cerrada")],
        [tow.to, t("Llega la grúa flotante")],
        [jobs[0].grab, t("Se iza el primero")],
        [saved, t("Todos recuperados")],
        [ends, t("Vuelve a trabajar")],
      ],
      vehicles: [
        { kind: "launch", afloat: true, at: (time) => ({ ...launchAt(time), y: -2.1 }) },
        { kind: "tug", afloat: true, at: (time) => ({ ...tugAt(time), y: -2.1 }) },
        { kind: "barge", afloat: true, at: (time) => ({ ...bargeAt(time), y: level }) },
        {
          ...{ kind: "tug", afloat: true },
          at(time) {
            const base = bargeAt(time),
              { x, z } = place(base, -(barge.long + tugLength) / 2 - 0.4, 0);
            return { x, z, angle: base.angle, y: -2.1 };
          },
        },
      ],
      people: [],
      props: [
        {
          kind: "slewer",
          at(time) {
            const base = bargeAt(time),
              { x, z } = place(base, barge.crane, 0);
            return { x, y: level + barge.deck, z, angle: base.angle + turnAt(time) };
          },
        },
        {
          kind: "jib",
          at(time) {
            const base = bargeAt(time),
              { x, z } = place(base, barge.crane, 0);
            return {
              ...{ x, z, y: level + barge.heel, angle: base.angle + turnAt(time) },
              pitch: Math.acos(reachAt(time) / barge.jib),
            };
          },
        },
        { kind: "hook", at: (time) => ({ ...hookPoint(time), angle: 0 }) },
        ...buoys.map((b) => ({ ...b, kind: "buoy", y: level })),
        ...Array.from({ length: links }, (_, k) => {
          const s = (k + 0.5) * 1.62,
            [x, z] = chain.at(s),
            hour = laid(s);
          return {
            ...{ kind: "float", x, z, y: level + 0.08 },
            angle: course(chain.at(s - 0.5), chain.at(s + 0.5)),
            from: hour,
            to: taken + laying.to - hour,
          };
        }),
      ],
      rods,
      boxes: boxes.map(({ feet }, k) => ({ feet, color: colors[k], at: boxAt(k) })),
      // Those of the ship that they take the place of, and the load that pushes them
      hides: {
        ship,
        stowed: boxes.map((b) => ({ x: b.u, y: height, z: b.v })),
        load: { lane: id, cycle, color: 0x6f7a80 },
        tugs: [tug.n],
        boats: [launch.n],
      },
      splashes: fall.hits
        .filter((h) => h.wet)
        .map((h) => ({ ...h, long: longOf(boxes[h.i].feet), angle: frame.angle })),
      beacons: [{ crane: id, from: T + 2, to: ends }],
      lamps: [
        ...buoys.map(({ x, z, from }) => ({
          ...{ color: "amber", size: 9, floor: level + 0.08 },
          at: (time) => (time >= from ? [x, level + 1.75, z] : null),
        })),
        ...[
          [launchAt, 0.6, 2.9],
          [tugAt, 1.5, 9.4],
        ].map(([at, ahead, y]) => ({
          ...{ color: "blue", size: 0 },
          at(time) {
            const p = at(time),
              { x, z } = place(p, ahead, 0);
            return time >= T + 150 ? [x, y, z] : null;
          },
        })),
      ],
      effect(time) {
        const { vehicles, moves, sails } = effect(time),
          wetNow = floating(time);
        return [
          [wetNow, wetNow === 1 ? t("contenedor en el agua") : t("contenedores en el agua")],
          ...figures({ cranes: 0, vehicles, moves, sails }).slice(1),
        ];
      },
      scope: t("Movimientos por hora del barco"),
      rate: shipRate(world, lane.berth, stops, delay, window),
      views: [
        {
          key: "wide",
          name: t("General"),
          icon: "wide",
          at: () => shot(quay, [u + away * 4.4, edge + 142, 62], [u + away * 0.75, edge + 22, 0]),
        },
        {
          key: "near",
          name: t("De cerca"),
          icon: "near",
          at: () => shot(quay, [u - away * 0.9, edge + 72, 24], [u + away * 0.55, edge + 14, 2]),
        },
        {
          key: "water",
          name: t("Desde el agua"),
          icon: "sea",
          at: () => shot(quay, [u + away * 2.1, edge + 50, 1.2], [u + away * 0.45, edge + 14, 2]),
        },
      ],
    };
  },
};
