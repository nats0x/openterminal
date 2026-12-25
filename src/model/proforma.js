// Weekly berth plan, repeated like that of a regular service. The same terminal always gets
// the same one. Berthings and departures fall on the hour or the half hour and no two of them
// share a time unless long docks leave no other plan. So there is at most one ship under way or,
// with docks, sometimes two for a couple of minutes: one going out of sight as the next comes in.
export const week = 7 * 24 * 3600,
  step = 1800;
const slots = week / step,
  shortest = 18, // 9 hours
  longest = 52, // 26 hours
  between = 5; // at least, from a departure to the next berthing, or 4 when the week turns
// Keeps v between a and b
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  // Remainder that is never negative, to go round the week
  mod = (n, k) => ((n % k) + k) % k;

// berths: [{ length, cranes, main, slow }]. Nothing else moves half an hour before or after a
// slow one, whose way in is long. Returns the calls of each one, as seconds of the week.
export function proforma(berths) {
  // Long docks may leave no room for that. Then every berth has fewer and longer calls and, as a
  // last resort, two ships may move at once. The page waits for this, so it must always end.
  return schedule(berths) ?? schedule(berths, true) ?? schedule(berths, true, false);
}
// One plan for all the berths, or null when it finds none.
function schedule(berths, few = false, alone = true) {
  let seed = 2166136261;
  for (const v of berths.flatMap((b) => [b.length, b.cranes]))
    seed = Math.imul(seed ^ Math.round(v), 16777619) >>> 0;
  // Repeatable numbers from 0 to 1. One use more or less changes the plan of every terminal.
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const moves = new Set(), // half hours in which somebody moves
    taken = new Set(), // and also the ones around the slow manoeuvres
    // Half hours in which the first of the `main` berths has its cranes at work
    working = new Set();
  const first = berths.findIndex((b) => b.main),
    second = berths.findIndex((b, i) => b.main && i > first);
  // Whether that berth is at work in every half hour from a until b
  const covered = (a, b) => {
    for (let s = a; s < b; s++) if (!working.has(mod(s, slots))) return false;
    return true;
  };
  // A week for one berth with random stays and gaps, in half hours, or null when it does not work
  // out. With `relieves`, the first of the `main` ones has to be at work while this one is empty.
  function attempt({ length, cranes, slow }, relieves) {
    const mean = few ? 44 : clamp((9 * length) / (24 * cranes), 22, 44),
      n = Math.round((0.73 * slots) / mean),
      share = 0.69 + 0.07 * random(),
      raw = Array.from({ length: n }, () => 0.72 + 0.56 * random()),
      sum = raw.reduce((a, b) => a + b, 0),
      stays = raw.map((r) => clamp(Math.round((r * share * slots) / sum), shortest, longest)),
      spare = slots - stays.reduce((a, b) => a + b, 0) - n * between;
    if (spare < 0) return null;
    const parts = stays.map(() => random() ** 2 + 0.1),
      whole = parts.reduce((a, b) => a + b, 0),
      own = new Set(),
      near = slow ? [-1, 0, 1] : [0],
      others = few && slow ? moves : taken,
      // Whether half hour s is taken, by this berth or by the others. It may go beyond the week.
      busy = (s) =>
        own.has(mod(s, slots)) || (alone && near.some((k) => others.has(mod(s + k, slots)))),
      // First half hour from s on that is not, or null when the whole week is
      free = (s) => {
        for (let k = 0; k < slots; k++) if (!busy(s + k)) return s + k;
        return null;
      };
    const calls = [];
    let etb = free(Math.floor(random() * slots));
    if (etb === null) return null;
    own.add(mod(etb, slots));
    const start = etb;
    for (const [j, stay] of stays.entries()) {
      const gap = between + Math.floor((parts[j] / whole) * spare),
        last = j === n - 1;
      // The nearest departure that, for the berth that relieves the first one, finds it at work.
      let found = null;
      for (let k = 0; k < 2 * longest && !found; k++) {
        const etd = etb + stay + (k % 2 ? 1 + (k >> 1) : -(k >> 1));
        if (etd - etb < shortest || etd - etb > longest || busy(etd)) continue;
        const next = last ? start + slots : free(etd + gap);
        if (next === null || next - etd < between - 1) continue;
        if (relieves && !covered(etd - 1, next + 1)) continue;
        found = [etd, next];
      }
      if (!found) return null;
      calls.push([etb, found[0]]);
      own.add(mod(found[0], slots));
      if (last) break;
      etb = found[1];
      own.add(mod(etb, slots));
    }
    const load = calls.reduce((a, [b, d]) => a + d - b, 0) / slots;
    return load >= 0.65 && load <= 0.8 ? { calls, own } : null;
  }
  const plans = [];
  for (const [i, berth] of berths.entries()) {
    let found = null;
    // When room is short the second berth stops relieving the first.
    for (let k = 0; !found && (k < 5000 || !alone); k++)
      found = attempt(berth, i === second && k < 4000);
    if (!found) return null;
    for (const s of found.own) moves.add(s);
    for (const s of found.own)
      for (const k of berth.slow ? [-1, 0, 1] : [0]) taken.add(mod(s + k, slots));
    if (i === first)
      for (const [a, b] of found.calls)
        for (let s = a + 1; s < b - 1; s++) working.add(mod(s, slots));
    plans.push(
      found.calls
        .map(([a, b]) => ({ etb: mod(a, slots) * step, stay: (b - a) * step }))
        .sort((a, b) => a.etb - b.etb),
    );
  }
  return plans;
}
