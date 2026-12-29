// The incidents that can be simulated, in the order in which they are shown. Each one has
//   key       its name in the code
//   title()   its name on the screen
//   asks      what its places are: "cranes" of the quay, of which several can be chosen, one "crane"
//             or a "ship" that berths that day. Without it, any other thing
//   times     what lasting() gives for each time that can be chosen: `comes`, the seconds that those who
//             answer take to get there, `mends`, the ones that the repair takes, or `long`, how late the ship
//             comes or how long the wind blows
//   loads(world, id, now)  the containers with which it can happen at one of its places around the hour
//             `now`, as { at, from, unit, line, size }: its hour, the one that make() needs to find it, its
//             number, its carrier and its feet
//   places(world, now)  { list, why }: the places { id, name } where it can happen or, without any, what
//             the terminal lacks. The ships are those of the day that begins at `now`, with their hour `at`
//   first(world, now)  the ids of those places, the ones that are seen better first
//   make(world, id, now, { ids, comes, mends, long })  the incident at one of them, the first time that it
//             can be from the hour `now` on, or null. `ids` are all the cranes, with `id` first. Without a time
//             it takes as little as it can
// where `world` is { G, port, traffic }, the terminal, its ships and its traffic. An incident is a
// function of the hour, so it is the same forwards and backwards:
//   at, window  the hour at which it happens and those at which its line of time begins and ends
//   unit      number of the container with which it happens, when `loads` gives them
//   stops, delay  what jam() gives, who waits and since when, and the seconds that all of them wait
//   phases    [key, hour] of each one, from the beginning of the window
//   ends      name of the last phase, when it is not that all goes on as always
//   names     those of other phases, by their keys
//   starts()  what it changes in the terminal while it is open. Gives what puts it back
//   plan      { id, set }, the call of the berth plan that it delays and what berthing.js tries on it
//   marks     [hour, words] of its milestones
//   lane(i, t, own)  the lane of a crane at its own hours, or undefined when it goes on as always. With
//             `yard`, the state of its yard crane, when that one does something else
//   cranes    [{ block, at(t) }], the yard cranes without vehicles that do something else, with their state
//   hour(t)   when all of the terminal stops, the own hour of what has no name in `stops`
//   boom(i, t)  how far up it puts the boom of a crane of the quay, from 0 to 1
//   vehicles, people  [{ kind, at(t) }], with its pose { x, z, angle } or null, and `color` or
//             `vest`. The boats are `afloat` and give their `y` too
//   props     [{ kind, x, z, angle, from, to }], what is put on the ground and the hours between which
//             it is there. One that moves has at(t) instead, with `y`, `pitch` and `roll`
//   boxes     [{ feet, color, at(t), dented, deep }], the containers that fall, with their pose
//             { x, y, z, q }, the hour from which the end that hit first is crushed and its metres
//   dust      [{ t, x, z, speed }], when and where something hits the ground
//   rods      [{ kind, wide, color, at(t) }], ropes and bars, or tape, with their two ends or null
//   splashes  [{ t, x, z, angle, long, speed }], when and where something falls into the water
//   hides     what those take the place of: `ship` with `stowed`, points of its frame, `load`, the box
//             { lane, cycle, color, until } that hangs from a crane, until it falls if it does, the
//             numbers of `tugs` and `boats`, and `rest`, the places { x, z, angle, long, wide } of the
//             yard whose containers are among the `boxes`
//   rail      the terminal of trains as the incident leaves it: a copy of its site with `held`, of rail.ts
//   exchange  what loadsAt() takes as `held`, with driver(i, t), as driverAt(), and closed(t), whether
//             nobody may go into its bays
//   passes    [{ at(t) }], the trucks that go through a gate out of their time, when they do
//   engines   [at(t)], the poses of the railway engines that it draws
//   lamps     [{ color, size, floor, at(t) }], with the point of a lamp that flashes or null, and the
//             metres of the pool of light that it leaves at the height `floor`
//   beacons   [{ crane, from, to }], the cranes of the quay whose own lamps flash between two hours.
//             That of the yard has its `block` instead, and at(d, w, y) gives where a point of it is at t
//   effect(t) [number, words] of each figure of what it costs
//   rate(t)   moves per hour without the incident and with it, of what `scope` says
//   views     [{ key, name, icon, tied, afar, at(t) }], its cameras as { eye, look }. A tied one moves
//             with t, and stays where it is on a tall screen unless it looks from `afar`
import { rammed } from "./bays.js";
import { dropped } from "./drop.js";
import { gale } from "./gale.js";
import { late } from "./late.js";
import { toppled } from "./pile.js";
import { breakdown } from "./quay.js";
import { overboard } from "./sea.js";
import { runaway } from "./train.js";
import { takeover } from "./twin.js";

export const scenarios = [
  breakdown,
  late,
  takeover,
  dropped,
  toppled,
  rammed,
  runaway,
  gale,
  overboard,
];
