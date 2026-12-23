// Stowage plan of a call: what each container of the ship does during its stay, which crane
// moves it and when. It is an example made up from the ship and its moves, always the same.
import { bottomAt, breadthAt, deckY } from "./hull.js";
import { bayNumber, box, firstTier, row, tier, water } from "./stowage.js";

const below = 16.1, // depth of the hull lines under the water, before setting the draught
  margin = 1.6, // side tanks and double bottom
  hatch = deckY - 0.6 - box.height / 2; // centre of the highest container of the hold
// The sea hides the bottom in the terminal, so its lines are the same for every ship. Here
// they take the draught of its length.
export const draught = ({ stern, bow }) => Math.min(below, Math.max(6, (bow - stern) * 0.044));
const stretch = (d, y) => (y < water ? water + ((y - water) * below) / draught(d) : y);
export const breadthIn = (d, y, x) => breadthAt(d, stretch(d, y), x);
export const floorAt = (d, x) => {
  const y = bottomAt(d, x) - water;
  return water + (y < 0 ? (y * draught(d)) / below : y);
};

function noise(...values) {
  let h = 2166136261;
  for (const ch of values.join("|")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const two = (n) => String(n).padStart(2, "0");

// Containers of the ship, from the first to come off to the last in each bay: the deck from the
// top down and, once the hatches are clear, the hold. Bays count from the bow, and rows from the
// middle with the odd ones to starboard.
function cells(ship, visit) {
  const { design: d } = ship,
    levels = Math.floor((hatch + box.height / 2 - (water - draught(d) + margin)) / tier),
    middle = Number.isInteger(Math.round(((25 - d.centre) / row) * 2) / 2),
    lineOf = new Map(d.load.map((c) => [`${c.x}/${c.z}/${c.y}`, c.line])),
    partner = (...key) =>
      noise(visit, ...key) < 0.55 ? ship.line : Math.floor(noise(...key, visit) * 8);
  const rowOf = (z) => {
    const off = (z - d.centre) / row,
      n = middle ? 2 * Math.abs(Math.round(off)) : 2 * Math.ceil(Math.abs(off));
    return two(n && off > 0 ? n - 1 : n);
  };
  const bays = new Map();
  for (const s of d.stacks) {
    const list = bays.get(s.col) ?? [];
    bays.set(s.col, list);
    const add = (y, level, hold) =>
      list.push({
        ...{ x: s.x, y, z: s.z, hold },
        ...{ bay: two(bayNumber(ship, s.col)), row: rowOf(s.z), tier: two(level) },
        line: lineOf.get(`${s.x}/${s.z}/${y}`) ?? partner(s.col, s.z, y),
      });
    for (let k = 0; k < s.levels; k++) add(firstTier + k * tier, 82 + 2 * k, false);
    for (let k = 0; k < levels; k++) {
      const y = hatch - (levels - 1 - k) * tier,
        room = Math.min(
          ...[-1, 1].map((e) => breadthIn(d, y - box.height / 2, s.x + (e * box.length) / 2)),
        );
      if (Math.abs(s.z - d.centre) + box.width / 2 <= room - margin) add(y, 2 + 2 * k, true);
    }
  }
  return [...bays]
    .sort(([a], [b]) => a - b)
    .map(([col, list]) => ({ col, list: list.sort((a, b) => b.y - a.y || a.z - b.z) }));
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
// How many containers of each bay are worked, up to `total`. Some bays are worked down to the
// hold and others only on top.
function depths(bays, total, visit) {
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

// `moves` is how many come off, and as many go on. In every bay the first ones of its list come
// off and their places are filled again from the bottom. Each crane has its stretch of the ship
// and the same work as the others, and goes from the stern to the bow at a steady pace. Times go
// from 0, when the ship berths, to 1, when it leaves.
export function stowPlan(ship, visit, moves, cranes) {
  const bays = cells(ship, visit),
    size = (list) => sum(list.map((b) => b.list.length)),
    room = size(bays),
    teams = cranes.map((id) => ({ id, own: [], steps: [] }));
  let before = 0;
  for (const b of bays) {
    teams[Math.floor(((before + b.list.length / 2) / room) * teams.length)].own.push(b);
    before += b.list.length;
  }
  let left = Math.min(moves, room);
  // The ones with less room first, so that the rest take what they cannot
  for (const [i, team] of teams.toSorted((a, b) => size(a.own) - size(b.own)).entries()) {
    const share = Math.min(size(team.own), Math.floor(left / (teams.length - i)));
    left -= share;
    if (!share) continue;
    for (const [k, n] of depths(team.own, share, visit).entries()) {
      const out = team.own[k].list.slice(0, n);
      team.steps.push(
        ...out.map((cell) => ({ cell, on: false })),
        ...out.toReversed().map((cell) => ({ cell, on: true })),
      );
    }
  }
  for (const { id, steps } of teams)
    for (const [k, { cell, on }] of steps.entries()) {
      cell.crane = id;
      cell[on ? "on" : "off"] = (k + 1) / steps.length;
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
// What a crane is doing: its bay, whether it is loading, and the moves done.
export function craneAt({ steps }, u) {
  const done = Math.min(steps.length, Math.floor(u * steps.length + 1e-9)),
    step = steps[Math.min(done, steps.length - 1)];
  return { done, total: steps.length, cell: step.cell, loading: step.on };
}
