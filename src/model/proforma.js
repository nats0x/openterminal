// Weekly berth plan, repeated like that of a regular service. The same terminal always gets
// the same one. Berthings and departures fall on the hour or the half hour and no two of them
// share a time, so there is never more than one ship under way.
export const week = 7 * 24 * 3600,
  step = 1800;
const slots = week / step,
  shortest = 18, // 9 hours
  longest = 52, // 26 hours
  between = 5; // from a departure to the next berthing
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mod = (n, k) => ((n % k) + k) % k;

// berths: [{ length, cranes, main, slow }]. Nothing else moves half an hour before or after a
// slow one, whose way in is long. Returns the calls of each one, as seconds of the week.
export function proforma(berths) {
  let seed = 2166136261;
  for (const v of berths.flatMap((b) => [b.length, b.cranes]))
    seed = Math.imul(seed ^ Math.round(v), 16777619) >>> 0;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const taken = new Set(),
    // Half hours in which the first berth of Muelle 1 has its cranes at work
    working = new Set();
  const first = berths.findIndex((b) => b.main),
    second = berths.findIndex((b, i) => b.main && i > first);
  const covered = (a, b) => {
    for (let s = a; s < b; s++) if (!working.has(mod(s, slots))) return false;
    return true;
  };
  function attempt({ length, cranes, slow }, relieves) {
    const mean = clamp((9 * length) / (24 * cranes), 22, 44),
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
      busy = (s) => near.some((k) => taken.has(mod(s + k, slots))) || own.has(mod(s, slots)),
      free = (s) => {
        while (busy(s)) s++;
        return s;
      };
    const calls = [];
    let etb = free(Math.floor(random() * slots));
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
        if (next - etd < between - 1 || (relieves && !covered(etd - 1, next + 1))) continue;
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
  return berths.map((berth, i) => {
    let found = null;
    // Room is never that short. If it were, the second berth would stop relieving the first.
    for (let k = 0; !found; k++) found = attempt(berth, i === second && k < 4000);
    for (const s of found.own)
      for (const k of berth.slow ? [-1, 0, 1] : [0]) taken.add(mod(s + k, slots));
    if (i === first)
      for (const [a, b] of found.calls)
        for (let s = a + 1; s < b - 1; s++) working.add(mod(s, slots));
    return found.calls
      .map(([a, b]) => ({ etb: mod(a, slots) * step, stay: (b - a) * step }))
      .sort((a, b) => a.etb - b.etb);
  });
}
