// What a late ship or a broken crane does to the berth plan, minute by minute. Every ship
// berths in order of arrival as soon as its metres of quay are free, and leaves when its cranes
// have made the moves of its call. Without changes the result is the plan.
const minute = 60,
  hour = 60 * minute,
  lines = 15 * minute, // to make fast before the first move and to let go after the last one
  horizon = 14 * 24 * hour;
export const apart = hour; // between a ship and the next one on the same metres

const meet = (a, b) => a.quay === b.quay && a.from < b.to && b.from < a.to;
// Whether the plan already has them at the same time
const together = (a, b) => a.etb < b.etd && b.etb < a.etd;

// calls: placed ones, { id, quay, from, to, etb, etd, cranes }. changes, by call: { late, down }
// in seconds, `extra` for one more crane while the quay has a free one, and `after`, the call
// that goes before. total: cranes of each quay. Returns the new times by call.
export function replan(calls, changes, now, total = []) {
  const ships = calls
    .map((c) => {
      const change = changes[c.id] ?? {},
        n = c.cranes?.length || 1,
        margin = Math.min(lines, (c.etd - c.etb) / 4);
      return {
        c,
        n,
        margin,
        change,
        due: c.etb + (c.etb > now ? (change.late ?? 0) : 0),
        left: (c.etd - c.etb - 2 * margin) * n, // crane seconds
        down: change.down ?? 0,
        helped: 0,
      };
    })
    .sort((a, b) => a.due - b.due || a.c.etb - b.c.etb);
  for (const [i, s] of ships.entries()) s.turn = i;
  const rivals = new Map(
      ships.map((s) => [s, ships.filter((o) => o !== s && meet(o.c, s.c) && !together(o.c, s.c))]),
    ),
    by = new Map(ships.map((s) => [s.c.id, s]));
  const gap = (o, s) => (o.c.etd <= s.c.etb ? Math.min(apart, s.c.etb - o.c.etd) : apart),
    clear = (s, t) =>
      rivals
        .get(s)
        .every((o) =>
          o.etb === undefined ? o.due > t || !before(o, s) : o.etd + gap(o, s) <= t,
        ) &&
      (!s.change.after || by.get(s.change.after)?.etd + apart <= t),
    before = (o, s) => (o.change.after === s.c.id ? false : o.turn < s.turn);
  const first = Math.min(...ships.map((s) => s.due));
  let open = ships.length;
  for (let t = first; open && t < first + horizon; t += minute) {
    for (const s of ships)
      if (s.etb === undefined && s.due <= t && clear(s, t)) {
        s.etb = s.due > t - minute ? s.due : t;
        s.etd = Infinity;
      }
    const moored = ships.filter((s) => s.etd === Infinity);
    for (const s of moored) {
      if (t < s.etb + s.margin) continue;
      const hurt = s.down > 0 && t >= now ? 1 : 0,
        busy = s.change.extra
          ? moored.reduce((sum, o) => sum + (o.c.quay === s.c.quay ? o.n : 0), 0)
          : 0,
        help = s.change.extra && busy < (total[s.c.quay] ?? 0) ? 1 : 0,
        rate = s.n - hurt + help;
      if (hurt) s.down -= minute;
      if (help) s.helped += minute;
      s.left -= rate * minute;
      if (rate && s.left <= 0) {
        s.etd = t + minute + s.left / rate + s.margin;
        open--;
      }
    }
  }
  return new Map(
    ships.map(({ c, due, etb = due, etd = Infinity, helped }) => [
      c.id,
      { due, etb, etd, helped, wait: etb - due, slip: etd - c.etd },
    ]),
  );
}
// Hours of delay at departure of all the ships together, in seconds
export const cost = (times) => [...times.values()].reduce((sum, s) => sum + Math.max(0, s.slip), 0);

// Single decisions that take delay away, the best ones first: a free crane for a ship, or a
// ship that lets the next one go first. most(call) is how many cranes it admits.
export function remedies(calls, changes, now, total, most) {
  const times = replan(calls, changes, now, total),
    whole = cost(times);
  if (whole < 15 * minute) return [];
  const options = calls.flatMap((c) => {
    const { slip, wait, etd } = times.get(c.id),
      out = [];
    if (etd <= now) return out;
    // A ship on time may also make room for the one behind.
    if (!changes[c.id]?.extra && c.cranes?.length < most(c))
      out.push({ kind: "extra", id: c.id, set: { extra: true } });
    if (wait > 0 && slip > 0)
      for (const o of calls)
        if (
          o !== c &&
          meet(o, c) &&
          !together(o, c) &&
          !changes[o.id]?.after &&
          !changes[c.id]?.after &&
          times.get(o.id).etb > now &&
          times.get(o.id).etb < times.get(c.id).etb
        )
          out.push({ kind: "after", id: o.id, first: c.id, set: { after: c.id } });
    return out;
  });
  return options
    .map((o) => {
      const next = { ...changes, [o.id]: { ...changes[o.id], ...o.set } };
      return { ...o, saves: whole - cost(replan(calls, next, now, total)) };
    })
    .filter((o) => o.saves >= 15 * minute)
    .sort((a, b) => b.saves - a.saves)
    .slice(0, 3);
}
