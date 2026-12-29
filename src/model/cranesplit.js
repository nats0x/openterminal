// How the cranes of a ship share its work again when some of them stop, so that it leaves as soon as it can:
// the quay crane scheduling problem. They go along the same rails, so they never pass each other, two that
// work are `apart` bays from each other or more, and one that has stopped stays where it is and nobody can
// work in the bays around it. Two cranes may share the moves of a bay, one after the other. Each time that
// one goes to work among the bays of another, or comes back, it loses `hop` seconds.
//
// The cranes go in order along the quay, and the hours are seconds from the first stop:
//   home    bay where it stands. The numbers of the bays grow along the quay
//   from    hour at which it begins, when it is not at work yet
//   back    hour at which it works again, when it has stopped
//   leaves  whether its crew goes before the ship does. It has time for what it had, and for no more
//   pace    seconds that each of its moves takes, whoever makes it
//   bays    [bay, moves] of what it has left, in order
const whisker = 1e-6, // seconds that are only an error of the sums
  // The ways in which a crane goes over its bays: towards the end of the ship or towards its beginning
  ways = [
    [1, 0],
    [-1, 0],
  ],
  // And with those of others after its own ones, 1, or before them, -1
  manners = [...ways, [1, 1], [-1, 1], [1, -1], [-1, -1]],
  tries = 8, // times that the moves are passed along each chain, each one for a later hour
  most = 60; // times that timed() may run, for the page to wait for less than a tenth of a second

// The cranes with their moves, their hours of work, `starts`, when they can begin, and `done`, when each
// one ends if nobody helps anybody
const measured = (cranes) =>
  cranes.map((c, n) => {
    const moves = c.bays.reduce((sum, [, n]) => sum + n, 0),
      starts = Math.max(c.from ?? 0, c.back ?? 0);
    return { ...c, n, moves, starts, work: moves * c.pace, done: starts + moves * c.pace };
  });
// Seconds that a crane has until an hour
const room = (c, end) => Math.max(0, (c.leaves ? Math.min(end, c.done) : end) - c.starts);
// The first hour between two, to the second, from which something that stays true is true
function first(from, to, test) {
  if (test(from)) return from;
  while (to - from > 1) {
    const half = (from + to) / 2;
    if (test(half)) to = half;
    else from = half;
  }
  return to;
}

// An hour before which no way of sharing the work can end, be it one of those of split() or not. A crane that
// does not hop only makes its own moves, one that does loses that time, and no move is made by halves. In
// `apart` bays in a row there is room for one crane, and for none while another one has stopped among them.
function floorOf(cranes, { apart, hop }, alone) {
  const all = cranes.reduce((sum, c) => sum + c.moves, 0),
    quick = Math.min(...cranes.filter((c) => c.moves).map((c) => c.pace)),
    bays = cranes.flatMap((c) => c.bays.map(([bay, n]) => [bay, n * c.pace]));
  let least = 0;
  for (const [a] of bays)
    for (let b = a; b < a + apart; b++) {
      const load = bays.reduce((sum, [bay, s]) => sum + (bay >= a && bay <= b ? s : 0), 0),
        shut = cranes.filter((c) => c.back && a > c.home - apart && b < c.home + apart);
      if (load) least = Math.max(least, load + Math.max(0, ...shut.map((c) => c.back)));
    }
  return first(Math.min(least, alone), alone, (end) => {
    let [spare, short, moves] = [0, 0, 0];
    for (const c of cranes) {
      const has = room(c, end) + whisker;
      spare += Math.max(0, has - c.work - hop);
      short += Math.max(0, c.work - has);
      moves += Math.max(
        Math.min(c.moves, Math.floor(has / c.pace)),
        Math.floor((has - hop) / quick),
      );
    }
    return spare >= short && moves >= all;
  });
}

// Moves that go from each crane to the one before it, or to the one after it when they are negative, for all
// of them to end by an hour, or null when they cannot. As few as they can be.
// From the first crane to the last, each one takes as many as it can from the next one, so if that
// is not enough nothing is.
function passes(cranes, end, hop) {
  const last = cranes.length - 1,
    spare = cranes.map((c) => room(c, end) - c.work + whisker),
    // Seconds that crane k wins with the n moves between it and the one before, and with those after it
    before = (k, n) => (n > 0 ? n * cranes[k].pace : n && n * cranes[k - 1].pace - hop),
    after = (k, n) => (n < 0 ? -n * cranes[k].pace : n && -n * cranes[k + 1].pace - hop),
    most = [];
  for (const [k, c] of cranes.entries()) {
    const n = most[k - 1] ?? 0,
      left = spare[k] + before(k, n);
    if (k === last) {
      if (left < 0) return null;
    } else if (left < 0) {
      const gives = Math.ceil(-left / c.pace);
      if (gives > c.moves - Math.max(0, n)) return null;
      most.push(-gives);
    } else {
      const takes = Math.floor((left - hop) / cranes[k + 1].pace);
      most.push(Math.min(cranes[k + 1].moves, Math.max(0, takes)));
    }
  }
  const list = [];
  for (let k = last; k > 0; k--) {
    const left = spare[k] + (k < last ? after(k, list[0]) : 0);
    list.unshift(Math.min(most[k - 1], left < 0 ? Math.ceil(-left / cranes[k].pace) : 0));
  }
  return list;
}
// What each crane has to do after passes(), as [{ bay, of, moves }] in order along the quay. `of` is the crane
// that had them. The ones that change hands are those at that end of its bays.
function parts(cranes, list) {
  const own = cranes.map((c) =>
      c.bays.filter(([, n]) => n).map(([bay, moves]) => ({ bay, of: c.n, moves })),
    ),
    // Takes so many moves from one end of the bays of a crane
    cut = (jobs, n, at) => {
      const taken = [];
      for (let left = n; left > 0; ) {
        const job = jobs.at(at),
          moves = Math.min(left, job.moves);
        taken.push({ ...job, moves });
        job.moves -= moves;
        left -= moves;
        if (!job.moves) jobs.splice(at, 1);
      }
      return taken;
    },
    extra = cranes.map(() => []);
  for (const [k, n] of list.entries()) if (n > 0) extra[k].push(...cut(own[k + 1], n, 0));
  for (const [k, n] of list.entries()) if (n < 0) extra[k + 1].push(...cut(own[k], -n, -1));
  return own.map((jobs, k) => [...jobs, ...extra[k]]);
}

// The hours of all those jobs, as { ends, jobs }, or null when they do not end before `limit`. The cranes are
// set one by one, by `order`, each one clear of the ones before. The first one goes over its bays as `way` says
// and the rest in whichever way ends sooner, and each one does what it can while a job has to wait. Until the
// hour `rest` they stay with their own ones, the nearest first, as they were doing.
function timed(cranes, shares, order, way, { apart, hop }, rest, limit) {
  const held = cranes.map((c) => (c.back ? [{ bay: c.home, from: 0, to: c.back }] : [])),
    // Hours at which crane k can be in a bay, as [from, to], clear of the ones that are set
    clear = (k, bay) => {
      const near = held
          .flatMap((list, j) =>
            list.filter(
              (o) => j !== k && (o.bay - bay) * Math.sign(j - k) < apart * Math.abs(j - k),
            ),
          )
          .sort((a, b) => a.from - b.from),
        list = [];
      let from = 0;
      for (const o of near) {
        if (o.from > from + whisker) list.push([from, o.from]);
        from = Math.max(from, o.to);
      }
      return [...list, [from, Infinity]];
    },
    // The hours of crane k, or null
    set = (k, [d, others]) => {
      const c = cranes[k],
        jobs = [],
        left = shares[k]
          .map((o) => ({ ...o, away: Number(o.of !== k), free: clear(k, o.bay) }))
          .sort((a, b) => others * (a.away - b.away) || d * (a.bay - b.bay));
      let [t, at, among] = [c.starts, c.home, k];
      // The next job that it can do from t on, and how many of its moves. It only goes to the bays of
      // another crane for all of them, if there is such a job.
      const choose = () => {
        const can = left
          .map((job) => {
            const begins = t + (job.of === among ? 0 : hop),
              { pace } = cranes[job.of],
              to = job.free.find((o) => o[0] <= t + whisker && o[1] > t + whisker)?.[1] ?? 0,
              moves = Math.min(job.moves, Math.floor((to - begins + whisker) / pace));
            return { job, moves, begins, ends: begins + moves * pace };
          })
          .filter((o) => o.moves > 0 && (t >= rest - whisker || !o.job.away));
        if (t < rest - whisker)
          can.sort(({ job: a }, { job: b }) => Math.abs(a.bay - at) - Math.abs(b.bay - at));
        return can.find((o) => !o.job.away || o.moves === o.job.moves) ?? can[0];
      };
      while (left.length) {
        const next = choose();
        if (!next) {
          // Until somebody goes away
          const later = [rest, ...left.flatMap((o) => o.free.map(([from]) => from))];
          t = Math.min(...later.filter((from) => from > t + whisker));
          if (t > limit) return null;
          continue;
        }
        const { job, moves, begins, ends } = next;
        if (ends > limit) return null;
        jobs.push({ bay: job.bay, of: job.of, moves, leaves: t, from: begins, to: ends });
        job.moves -= moves;
        if (!job.moves) left.splice(left.indexOf(job), 1);
        [t, at, among] = [ends, job.bay, job.of];
      }
      return c.leaves && jobs.length && t > c.done + 1 ? null : { jobs, ends: jobs.length ? t : 0 };
    },
    // Whether it takes something from another one or gives it something
    moved = (k) => shares.some((l, j) => l.some((o) => o.of !== j && (o.of === k || j === k))),
    all = [];
  for (const [i, k] of order.entries()) {
    const [best] = (i ? (moved(k) ? manners : ways) : [way])
      .map((d) => set(k, d))
      .filter(Boolean)
      .sort((a, b) => a.ends - b.ends);
    if (!best) return null;
    all[k] = best;
    held[k].push(...best.jobs.map((o) => ({ bay: o.bay, from: o.leaves, to: o.to })));
  }
  return { ends: Math.max(...all.map((o) => o.ends)), jobs: all.map((o) => o.jobs) };
}

// The best way to share the work again, as { ends, alone, floor, takes, jobs }:
//   ends    hour of the last move
//   alone   the same when each crane goes on with its own work
//   floor   hour before which nobody could end. When it is `ends`, to the second, there is no better way
//   takes   [{ by, of, moves, at }], the moves that a crane takes from another one and from which hour on.
//           They are their places in the list. Empty when nothing is better than going on as before
//   jobs    of each crane, [{ bay, of, moves, from, to }]. Undefined without `takes`
// `rest` is the hour until which the cranes stay with their own work, unless the ship leaves later for it.
export function split(list, { apart, hop, rest = 0 }) {
  const cranes = measured(list),
    alone = Math.max(0, ...cranes.filter((c) => c.moves).map((c) => c.done));
  if (!alone) return { ends: 0, alone, floor: 0, takes: [] };
  const rules = { apart, hop },
    floor = floorOf(cranes, rules, alone),
    step = Math.min(...cranes.filter((c) => c.moves).map((c) => c.pace)) / 2,
    // From each crane to the ones that are farther and farther away
    orders = cranes.map((_, k) =>
      [...cranes.keys()].sort((a, b) => Math.abs(a - k) - Math.abs(b - k)),
    ),
    stay = cranes.filter((c) => !c.leaves),
    seen = new Set();
  let best = { ends: alone },
    left = most;
  const has = parts(cranes, cranes.slice(1).fill(0)),
    // The moves may go from one crane to the next one or, beyond the ones that leave, to the next one that
    // stays. When both sides can help the one that comes first does, so it is tried from both ends.
    chains = (stay.length < cranes.length ? [cranes, stay] : [cranes])
      .filter((chain) => passes(chain, alone, hop))
      .map((chain) => ({ chain, least: first(floor, alone, (end) => passes(chain, end, hop)) }))
      .flatMap(({ chain, least }) => [
        { chain, least, to: (end) => passes(chain, end, hop) },
        {
          ...{ chain, least },
          to: (end) =>
            passes(chain.toReversed(), end, hop)
              ?.toReversed()
              .map((n) => -n),
        },
      ]);
  for (let k = 0; k < tries; k++)
    for (const until of [rest, 0])
      for (const { chain, least, to } of chains) {
        const end = least + (2 ** k - 1) * step;
        if (best.ends <= end + 1) continue;
        const pass = to(end),
          key = `${until} ${chain.length} ${pass}`;
        if (!pass || seen.has(key)) continue;
        seen.add(key);
        const shares = [...has];
        for (const [i, jobs] of parts(chain, pass).entries()) shares[chain[i].n] = jobs;
        for (const way of ways)
          for (const order of orders) {
            if (best.ends <= end + 1 || !left) break;
            left--;
            const found = timed(cranes, shares, order, way, rules, until, best.ends - 1);
            if (found) best = found;
          }
      }
  const takes = (best.jobs ?? []).flatMap((jobs, by) =>
    [...new Set(jobs.map((o) => o.of))]
      .filter((of) => of !== by)
      .map((of) => {
        const those = jobs.filter((o) => o.of === of);
        return { by, of, moves: those.reduce((sum, o) => sum + o.moves, 0), at: those[0].from };
      }),
  );
  return { ...best, alone, floor, takes };
}
