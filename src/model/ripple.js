// What a late ship or a broken crane does to the berth plan, minute by minute. Every ship
// berths in order of arrival as soon as its metres of quay are free, and leaves when its cranes
// have made the moves of its call. Without changes the result is the plan.
const minute = 60,
  hour = 60 * minute,
  lines = 15 * minute, // to make fast before the first move and to let go after the last one
  horizon = 14 * 24 * hour;
export const apart = hour; // between a ship and the next one on the same metres

// Whether two calls take the same metres of the same quay, at any time
const meet = (a, b) => a.quay === b.quay && a.from < b.to && b.from < a.to;
// Whether the plan already has them at the same time
const together = (a, b) => a.etb < b.etd && b.etb < a.etd;

// calls: placed ones, { id, quay, from, to, etb, etd, cranes }. changes, by call: { late, down }
// in seconds, `extra` for one more crane while the quay has a free one, even if it helps another
// ship, and `after`, the call that goes before. total: cranes by quay. Returns the times by call.
export function replan(calls, changes, now, total = []) {
  const ships = calls
    .map((c) => {
      // A ship of the simulation: when it is `due` and the work that it has left, in crane seconds
      const change = changes[c.id] ?? {},
        n = c.cranes?.length || 1,
        // The clock goes back two weeks at most, whatever the list says of a ship.
        past = Math.max(0, now - horizon - c.etb),
        stay = c.etd - c.etb - past,
        margin = Math.min(lines, stay / 4);
      return {
        c,
        n,
        margin,
        change,
        past,
        due: c.etb + past + (c.etb > now ? (change.late ?? 0) : 0),
        left: (stay - 2 * margin) * n, // crane seconds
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
  // Who gives way goes right behind the other one for everybody. If not, a third ship in between
  // would leave the three of them waiting for each other, as may still happen when the other one
  // gives way too.
  for (const s of ships)
    s.turn = by.has(s.change.after) ? by.get(s.change.after).turn + 0.5 : s.turn;
  // Seconds from the departure of o until s may berth: an hour, or less if the plan has them closer
  const gap = (o, s) => (o.c.etd <= s.c.etb ? Math.min(apart, s.c.etb - o.c.etd) : apart),
    // Whether s can berth at t: its metres are free, nobody that has already come goes before and
    // the one that it gives way to, come or not, left an hour ago.
    clear = (s, t) =>
      rivals
        .get(s)
        .every((o) =>
          o.etb === undefined ? o.due > t || !before(o, s) : o.etd + gap(o, s) <= t,
        ) &&
      (!by.has(s.change.after) || by.get(s.change.after).etd + apart <= t),
    // Whether the turn of o comes before that of s. Never if o gives way to it
    before = (o, s) => (o.change.after === s.c.id ? false : o.turn < s.turn);
  const first = Math.min(...ships.map((s) => s.due)),
    last = Math.max(...ships.map((s) => s.due));
  let open = ships.length,
    waiting = [],
    moored = [],
    next = 0; // the first one that is not due yet
  for (let t = first; open && t < last + horizon; t += minute) {
    // Nothing happens until the next arrival when nobody waits nor works.
    if (!waiting.length && !moored.length && ships[next]?.due > t)
      t += Math.floor((ships[next].due - t) / minute) * minute;
    while (ships[next]?.due <= t) waiting.push(ships[next++]);
    let changed = false;
    for (const s of waiting)
      if (clear(s, t)) {
        s.etb = s.due > t - minute ? s.due : t;
        s.etd = Infinity;
        changed = true;
      }
    if (changed) {
      waiting = waiting.filter((s) => s.etb === undefined);
      moored = ships.filter((s) => s.etd === Infinity);
      changed = false;
    }
    // Cranes at work at each quay, with those that already help another ship
    const busy = new Map();
    for (const s of moored) busy.set(s.c.quay, (busy.get(s.c.quay) ?? 0) + s.n);
    for (const s of moored) {
      if (t < s.etb + s.margin) continue;
      const hurt = s.down > 0 && t >= now ? 1 : 0,
        help = s.change.extra && busy.get(s.c.quay) < (total[s.c.quay] ?? 0) ? 1 : 0,
        rate = s.n - hurt + help;
      if (hurt) s.down -= minute;
      if (help) {
        s.helped += minute;
        busy.set(s.c.quay, busy.get(s.c.quay) + 1);
      }
      s.left -= rate * minute;
      if (rate && s.left <= 0) {
        s.etd = t + minute + s.left / rate + s.margin;
        open--;
        changed = true;
      }
    }
    if (changed) moored = moored.filter((s) => s.etd === Infinity);
  }
  return new Map(
    ships.map(({ c, past, due, etb = due, etd, helped }) => {
      // The panel writes these times, so they are always a date. Who has not left by then stays as
      // long as in the plan.
      const out = Number.isFinite(etd) ? etd : etb - past + c.etd - c.etb;
      return [
        c.id,
        {
          due: due - past,
          etb: etb - past,
          etd: out,
          helped,
          wait: etb - due,
          slip: out - c.etd,
          stuck: etd === undefined ? 1 : 0, // it never berths, and its times are made up
        },
      ];
    }),
  );
}
// Seconds of delay at departure of all the ships together. One that leaves early takes none off.
export const cost = (times) => [...times.values()].reduce((sum, s) => sum + Math.max(0, s.slip), 0);

// Single decisions that take delay away, the best ones first: a free crane for a ship, or a
// ship that lets the next one go first. most(call) is how many cranes it admits.
export function remedies(calls, changes, now, total, most) {
  const times = replan(calls, changes, now, total),
    whole = cost(times);
  if (whole < 15 * minute) return [];
  const late = calls.filter((c) => times.get(c.id).slip > 0);
  // What is worth trying. Each one costs a whole replan(), so the hopeless ones stay out.
  const options = calls.flatMap((c) => {
    const { slip, wait, etd } = times.get(c.id),
      out = [];
    if (etd <= now) return out;
    // A ship on time may also make room for a late one behind.
    if (
      !changes[c.id]?.extra &&
      c.cranes?.length < most(c) &&
      late.some((o) => o === c || meet(o, c))
    )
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
      const next = { ...changes, [o.id]: { ...changes[o.id], ...o.set } },
        then = replan(calls, next, now, total),
        // Ships that would wait for each other
        circle = calls.some((c) => then.get(c.id).stuck > times.get(c.id).stuck);
      return { ...o, saves: circle ? 0 : whole - cost(then) };
    })
    .filter((o) => o.saves >= 15 * minute)
    .sort((a, b) => b.saves - a.saves)
    .slice(0, 3);
}
