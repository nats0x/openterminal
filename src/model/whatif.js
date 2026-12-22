// What happens to a discharge when a yard crane fails, under different decisions. Unlike the
// 3D animation, which repeats a fixed cycle, this is a queueing simulation: every truck waits
// for its quay crane and its yard crane. Times are in minutes from the start of the discharge.
// Runs with the same seed share boxes, handling times and gate arrivals, so any difference
// between them comes from the decision.
export const base = {
  seed: 1,
  boxes: 800,
  cranes: 4,
  yards: 8,
  trucks: 24,
  quay: 2.4, // minutes per move of an STS, 25 an hour
  yard: 2.5, // minutes per move of an RTG
  trip: 4, // minutes between quay and block on a clear road
  gate: 5, // road trucks an hour at each RTG
  lane: 4, // trucks that fit beside an RTG; the rest stand on the road
  jam: 25, // trucks standing on the road that double the trip
  fail: 60, // minute of the failure
  repair: 120, // how long it lasts
  react: 20, // minutes from the failure to the decision
  extra: 0, // trucks added then
  spread: false, // whether the boxes for that block go to the others
};
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function run(options = {}) {
  const o = { ...base, ...options },
    rnd = random(o.seed),
    vary = () => 0.7 + 0.6 * rnd(),
    broken = 0,
    boxes = Array.from({ length: o.boxes }, () => ({
      yard: Math.floor(rnd() * o.yards),
      quay: vary(),
      work: vary(),
      other: 1 + Math.floor(rnd() * (o.yards - 1)),
    })),
    cranes = Array.from({ length: o.cranes }, (_, i) => ({
      left: boxes.filter((_, j) => j % o.cranes === i),
      queue: [],
      coming: 0,
      busy: false,
    })),
    yards = Array.from({ length: o.yards }, () => ({ queue: [], busy: false, down: false })),
    trips = [], // what each truck does: { truck, from, to, kind, crane, yard }
    done = [], // minute of every box taken off the ship
    events = [];
  let now = 0,
    trucks = 0,
    moved = false;
  function at(t, act) {
    let i = events.length;
    while (i > 0 && events[i - 1].t < t) i--;
    events.splice(i, 0, { t, act });
  }
  const open = (truck, kind, place) => {
      truck.now = { truck: truck.id, from: now, to: Infinity, kind, gate: !!truck.gate, ...place };
      trips.push(truck.now);
    },
    close = (truck) => {
      truck.now.to = now;
    },
    trip = () => {
      const standing = yards.reduce((n, y) => n + Math.max(0, y.queue.length - o.lane), 0);
      return o.trip * (1 + standing / o.jam);
    };
  function toQuay(truck) {
    // Pooled trucks: each goes where fewest trucks are waiting or on their way.
    const free = cranes.filter((c) => c.left.length > c.queue.length + c.coming);
    if (!free.length) return;
    const c = free.reduce((a, b) =>
      b.queue.length + b.coming < a.queue.length + a.coming ? b : a,
    );
    c.coming++;
    open(truck, "back", { crane: cranes.indexOf(c), yard: truck.yard ?? -1 });
    at(now + trip(), () => {
      close(truck);
      c.coming--;
      open(truck, "quay", { crane: cranes.indexOf(c) });
      c.queue.push(truck);
      load(c);
    });
  }
  function load(c) {
    if (c.busy || !c.queue.length || !c.left.length) return;
    const truck = c.queue.shift(),
      box = c.left.shift();
    c.busy = true;
    at(now + o.quay * box.quay, () => {
      c.busy = false;
      done.push(now);
      truck.box = box;
      close(truck);
      toYard(truck, cranes.indexOf(c), -1);
      load(c);
    });
  }
  function toYard(truck, crane, from) {
    const target = moved && truck.box.yard === broken ? truck.box.other : truck.box.yard;
    open(truck, "go", { crane, yard: target, origin: from });
    at(now + (from < 0 ? trip() : trip() / 2), () => {
      close(truck);
      truck.yard = target;
      arrive(truck, target);
    });
  }
  function arrive(truck, i) {
    open(truck, "yard", { yard: i });
    yards[i].queue.push(truck);
    serve(i);
  }
  function serve(i) {
    const y = yards[i];
    if (y.busy || y.down || !y.queue.length) return;
    const truck = y.queue[0];
    y.busy = true;
    at(now + o.yard * truck.box.work, () => {
      y.busy = false;
      y.queue.shift();
      close(truck);
      if (!truck.gate) toQuay(truck);
      serve(i);
    });
  }
  const addTruck = () => toQuay({ id: trucks++ });
  for (let i = 0; i < o.trucks; i++) at(i * 0.4, addTruck);
  for (let i = 0; i < o.yards; i++)
    for (let t = 0; o.gate && t < 1440; ) {
      t += (-Math.log(1 - rnd()) * 60) / o.gate;
      const box = { work: vary() };
      at(t, () => {
        // A road truck for the broken block is sent to another when the plan changes.
        const to = moved && i === broken ? 1 + (Math.floor(t) % (o.yards - 1)) : i;
        arrive({ id: trucks++, gate: true, box }, to);
      });
    }
  if (o.repair) {
    at(o.fail, () => {
      yards[broken].down = true;
    });
    at(o.fail + o.react, () => {
      for (let i = 0; i < o.extra; i++) at(now + i * 0.5, addTruck);
      if (!o.spread) return;
      moved = true;
      const y = yards[broken],
        stuck = y.queue.splice(y.busy ? 1 : 0);
      for (const truck of stuck) {
        close(truck);
        if (truck.gate) arrive(truck, 1 + (truck.id % (o.yards - 1)));
        else toYard(truck, -1, broken);
      }
    });
    at(o.fail + o.repair, () => {
      yards[broken].down = false;
      serve(broken);
    });
  }
  while (events.length && done.length < o.boxes) {
    const e = events.pop();
    now = e.t;
    e.act();
  }
  return { options: o, done, trips, end: done.at(-1) };
}
// Trucks standing at the broken block and moves in the last hour, at a given minute.
export function status(result, t) {
  let count = 0;
  for (const m of result.done) if (m <= t) count++;
  const recent = result.done.filter((m) => m <= t && m > t - 60).length,
    stuck = result.trips.filter(
      (s) => s.kind === "yard" && s.yard === 0 && s.from <= t && s.to > t,
    ).length;
  return { count, rate: Math.round((recent * 60) / Math.min(60, Math.max(t, 1))), stuck };
}
