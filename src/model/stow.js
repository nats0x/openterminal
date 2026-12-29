// Stowage plan of a call: what each container of the ship does during its stay, which crane
// moves it and when. It is an example made up from the ship and its moves, always the same.
import { bottomAt, breadthAt, deckY } from "./hull.js";
import { noise } from "./noise.js";
import { pairsIn } from "./sizes.js";
import { bayNumber, box, firstTier, row, tier, water } from "./stowage.js";

const below = 16.1, // depth of the hull lines under the water, before setting the draught
  margin = 1.6, // side tanks and double bottom
  hatch = deckY - 0.6 - box.height / 2; // centre of the highest container of the hold
// The sea hides the bottom in the terminal, so its lines are the same for every ship. Here
// they take the draught of its length.
export const draught = ({ stern, bow }) => Math.min(below, Math.max(6, (bow - stern) * 0.044));
// Under the water, from a height of the ship to the same one in the lines of hull.js
const stretch = (d, y) => (y < water ? water + ((y - water) * below) / draught(d) : y);
// breadthAt() with that draught
export const breadthIn = (d, y, x) => breadthAt(d, stretch(d, y), x);
// and bottomAt(), the Y of the bottom on the centre line
export const floorAt = (d, x) => {
  const y = bottomAt(d, x) - water;
  return water + (y < 0 ? (y * draught(d)) / below : y);
};

// Bays, rows and tiers are written with two digits at least.
const two = (n) => String(n).padStart(2, "0");

// Containers of the ship, from the first to come off to the last in each bay: the deck from the
// top down and, once the hatches are clear, the hold. Bays count from the bow, and rows from the
// middle with the odd ones to starboard.
function cells(ship, visit) {
  const { design: d } = ship,
    levels = Math.floor((hatch + box.height / 2 - (water - draught(d) + margin)) / tier),
    middle = Number.isInteger(Math.round(((25 - d.centre) / row) * 2) / 2),
    loadOf = new Map(d.load.map((c) => [`${c.x}/${c.z}/${c.y}`, c])),
    // Carrier, from 0 to 7, of a container of the hold: that of the ship for more than half of them
    partner = (...key) =>
      noise(visit, ...key) < 0.55 ? ship.line : Math.floor(noise(...key, visit) * 8);
  // Number of the row at z: 00 in the middle, when there is one, odd to starboard and even to port
  const rowOf = (z) => {
    const off = (z - d.centre) / row,
      n = middle ? 2 * Math.abs(Math.round(off)) : 2 * Math.ceil(Math.abs(off));
    return two(n && off > 0 ? n - 1 : n);
  };
  const bays = new Map();
  for (const s of d.stacks) {
    const list = bays.get(s.col) ?? [];
    bays.set(s.col, list);
    // `level` is the number of the tier: from 82 up on deck and from 02 up in the hold.
    const add = (y, level, hold) =>
      list.push({
        ...{ x: s.x, y, z: s.z, hold },
        ...{ bay: two(bayNumber(ship, s.col)), row: rowOf(s.z), tier: two(level) },
        line: loadOf.get(`${s.x}/${s.z}/${y}`)?.line ?? partner(s.col, s.z, y),
        // Whatever takes the place of a container has its size.
        feet: loadOf.get(`${s.x}/${s.z}/${y}`)?.feet ?? 40,
      });
    for (let k = 0; k < s.levels; k++) add(firstTier + k * tier, 82 + 2 * k, false);
    const under = list.length;
    for (let k = 0; k < levels; k++) {
      const y = hatch - (levels - 1 - k) * tier,
        foot = y - box.height / 2,
        ends = [-1, 1].map((e) => s.x + (e * box.length) / 2),
        room = Math.min(...ends.map((x) => breadthIn(d, foot, x)));
      if (ends.some((x) => foot < floorAt(d, x) + margin)) continue;
      if (Math.abs(s.z - d.centre) + box.width / 2 <= room - margin) add(y, 2 + 2 * k, true);
    }
    const hold = list.slice(under);
    for (const c of hold.slice(0, pairsIn(hold.length, visit, s.col, s.z))) c.feet = 20;
  }
  return [...bays]
    .sort(([a], [b]) => a - b)
    .map(([col, list]) => ({ col, list: list.sort((a, b) => b.y - a.y || a.z - b.z) }));
}

// Adds up a list of numbers
const sum = (list) => list.reduce((a, b) => a + b, 0);
// How many containers of each bay are worked, up to `total`. Some bays are worked down to the
// hold and others only on top.
function depths(bays, total, visit) {
  // Containers worked in each bay for a factor k. A greater one never gives fewer.
  const take = (k) =>
    bays.map(({ col, list }) =>
      Math.min(list.length, Math.floor(list.length * k * (0.05 + noise(visit, col) ** 3))),
    );
  let [low, high] = [0, 40];
  for (let i = 0; i < 40; i++) {
    const k = (low + high) / 2;
    if (sum(take(k)) > total) high = k;
    else low = k;
  }
  const worked = take(low);
  for (let left = total - sum(worked), i = 0; left; i = (i + 1) % bays.length)
    if (worked[i] < bays[i].list.length) {
      worked[i]++;
      left--;
    }
  return worked;
}

// `moves` is how many come off, or all if there are fewer, and as many go on. In every bay the
// first ones of its list come off and their places are filled again from the bottom. Each crane
// has its stretch of the ship and goes from the stern to the bow at a steady pace. Times go from 0, at
// the berthing, to 1, on leaving. `cranes` are { id, from, to }, with the part of the stay that each one
// works, and what it does is in proportion to it, unless there is less in its stretch.
export function stowPlan(ship, visit, moves, cranes) {
  const bays = cells(ship, visit),
    // Containers in some bays
    size = (list) => sum(list.map((b) => b.list.length)),
    room = size(bays),
    teams = cranes.map((c) => ({ ...c, own: [], steps: [] }));
  let before = 0;
  // A ship without cranes keeps its load on board.
  for (const b of teams.length ? bays : []) {
    teams[Math.floor(((before + b.list.length / 2) / room) * teams.length)].own.push(b);
    before += b.list.length;
  }
  const long = ({ from, to }) => to - from;
  let left = Math.min(moves, room),
    rest = sum(teams.map(long)); // of the stay of the ones that are still to have their share
  // The ones with less room first, so that the rest take what they cannot
  for (const team of teams.toSorted((a, b) => size(a.own) - size(b.own))) {
    const share = Math.min(size(team.own), Math.floor((left * long(team)) / rest + 1e-6));
    left -= share;
    rest -= long(team);
    if (!share) continue;
    for (const [k, n] of depths(team.own, share, visit).entries()) {
      const out = team.own[k].list.slice(0, n);
      team.steps.push(
        ...out.map((cell) => ({ cell, on: false })),
        ...out.toReversed().map((cell) => ({ cell, on: true })),
      );
    }
  }
  for (const { id, from, to, steps } of teams)
    for (const [k, { cell, on }] of steps.entries()) {
      cell.crane = id;
      cell[on ? "on" : "off"] = from + ((to - from) * (k + 1)) / steps.length;
      if (on)
        cell.next =
          noise(visit, cell.x, cell.z, cell.y, "on") < 0.55
            ? ship.line
            : Math.floor(noise("on", cell.z, cell.y, cell.x, visit) * 8);
    }
  return { cells: bays.flatMap((b) => b.list), cranes: teams.filter((c) => c.steps.length) };
}
// What there is in a cell at a moment: a container that stays, one that is still to come off,
// the place of one that is still to come, or one already loaded.
export const stateOf = ({ off, on }, u) =>
  off === undefined ? "stay" : u < off ? "off" : u < on ? "due" : "on";
// Part of the work of a crane that is done at a moment of the stay
const partOf = ({ from, to }, u) => Math.min(1, Math.max(0, (u - from) / (to - from)));
// What a crane is doing: the cell of its move, whether it is loading, the moves done and total, and
// whether it is at work or has not begun or has finished.
export function craneAt(crane, u) {
  const { steps } = crane,
    part = partOf(crane, u),
    done = Math.min(steps.length, Math.floor(part * steps.length + 1e-9)),
    step = steps[Math.min(done, steps.length - 1)];
  return {
    ...{ done, total: steps.length, cell: step.cell, loading: step.on },
    busy: part > 0 && done < steps.length,
  };
}
// Where the hoist of a crane is: the cell that it serves, how far from it, up to 1 on the quay,
// whether it carries the container, `goes`, the cell of the one that it carries or goes for, and
// `was`, that of the one that it carried before. What comes off leaves its cell and the crane goes
// back for the next one, and what goes on ends in its own. With `every` only one trip of so many is
// shown, and it lasts as long as all of them.
export function hoistAt(crane, u, every = 1) {
  const { steps } = crane,
    trips = Math.ceil(steps.length / every),
    at = Math.min((partOf(crane, u) * steps.length) / every, trips - 1e-6),
    k = Math.floor(at),
    part = 2 * (at - k);
  // Move that stands for trip i, or undefined before the first one and after the last
  const trip = (i) =>
    steps[i * every]?.on ? steps[Math.min((i + 1) * every, steps.length) - 1] : steps[i * every];
  const { cell, on } = trip(k);
  if (on === part > 1)
    return { cell, on, out: on ? 2 - part : part, full: true, goes: cell, was: cell };
  const other = trip(on ? k - 1 : k + 1);
  if (other?.on !== on)
    return { cell, on, out: 1, full: false, goes: other && !on ? other.cell : cell, was: cell };
  return {
    cell: other.cell,
    on,
    out: on ? part : 2 - part,
    full: false,
    goes: on ? cell : other.cell,
    was: on ? other.cell : cell,
  };
}
