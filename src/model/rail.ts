// Rail terminal: parallel tracks behind the yard, a curve and a viaduct to the
// mainland. Every pose is a function of time, so any past moment can be replayed.
import { headingOf, mouth, type RailYard, sideOf, yardFrom, yardSite } from "./railyard.ts";
import { firsts } from "./sim.js";

export const wagonPitch = 14.6;
export const moveSeconds = 90;
export const deckY = 2.5; // centre of a container standing on a wagon
export const groundY = 1.38;
export const tierHeight = 2.64;
export const travelY = 12.6;
const locoLength = 22;
const lead = 22; // headshunt between the buffers and the first turnout
const front = lead + locoLength; // where the wagons start
const cross = 30; // length of a crossover between neighbouring tracks
const bogie = 6;
export const trackGap = 5;
const cruise = 9; // average speed of the way in or out, in m/s

export interface RailSite {
  tracks: number;
  wagons: number;
  dir: 1 | -1; // from the buffers towards the curve, along X
  side: 1 | -1; // of the gate on which they are
  end: number; // X of the buffers
  curve: { x: number; z: number };
  trackZ: number[];
  radius: number[];
  rows: number[]; // buffer stack next to the tracks
  legs: [number, number];
  lineX: number[]; // the same tracks once they run inland
  tunnel: number;
  bottom: number;
  spur: { z: number; radius: number } | null; // run-around track of a single-track terminal
  yard?: RailYard; // from four tracks on, and then the operation is that of railyard.ts
  held?: Held; // only in the copy that a simulated incident makes of it
}
// What an incident changes: the hour at which the trains go or, with its number, a crane, and how a
// train goes at t
export interface Held {
  hour(t: number, crane?: number): number;
  // For the trucks of the trains: the hour at which a crane stops and the one at which it does what it
  // had to do at another one or, when all the road stops, the hour of all of them
  cut?(crane: number): number;
  real?(hour: number, crane: number): number;
  road?(t: number): number;
  train<N extends Train>(n: N, t: number): N;
}
export interface Pose {
  x: number;
  z: number;
  angle: number;
}
interface GateLike {
  x: number;
  width: number;
}

// Geometry of the rail terminal in metres of the world, or null without tracks or without room for
// two wagons. `half` is half the width of the terminal, `edge` the Z from which the tracks are laid
// inland and `shore` the Z of the water behind it, which the line crosses in a tunnel. `ends` are the X of
// the buffers and of the curve, which otherwise go from the gate to the side of the terminal.
export function railSite(
  tracks: number,
  site: {
    half: number;
    edge: number;
    gate: GateLike;
    side: boolean;
    dir?: 1 | -1;
    ends?: [number, number];
    shore: number;
    cranes?: number; // of a yard
  },
): RailSite | null {
  if (!tracks) return null;
  if (tracks >= yardFrom) return yardSite(tracks, site.cranes, site);
  const { half, edge, gate, shore } = site;
  const radius = Array.from(
    { length: tracks },
    (_, k) => 40 + trackGap * (Math.max(tracks, 2) - 1 - k),
  );
  // Metres of straight track that fit on one side of the gate
  const room = (dir: number) => half - 10 - radius[0] - (dir * gate.x + gate.width / 2 + 8);
  // The side berth takes the right-hand edge of the plot.
  const dir = headingOf(site) ?? (site.side || room(-1) >= room(1) ? -1 : 1),
    [end, cx] = site.ends ?? [gate.x + dir * (gate.width / 2 + 8), dir * (half - 10 - radius[0])];
  const wagons = Math.min(14, Math.floor((dir * (cx - end) - front - 4) / wagonPitch));
  if (wagons < 2) return null;
  const trackZ = radius.map((_, k) => edge - 22.5 - trackGap * k);
  // Everything beyond the tracks moves back when there is a run-around track.
  const spur = tracks === 1 ? { z: trackZ[0] - trackGap, radius: radius[0] - trackGap } : null,
    back = spur ? spur.z : trackZ[tracks - 1];
  return {
    tracks,
    wagons,
    dir,
    side: sideOf(site, dir),
    end,
    curve: { x: cx, z: trackZ[0] - radius[0] },
    trackZ,
    radius,
    rows: [10.5, 13.5, 16.5].map((d) => edge - d),
    legs: [edge - 6, back - 5],
    lineX: radius.map((r) => cx + dir * r),
    tunnel: shore + mouth,
    bottom: back - 9,
    spur,
  };
}

// Z and radius of track k. The number after the last track is that of the spur.
const lineOf = (r: RailSite, k: number) =>
  k === r.tracks && r.spur ? r.spur : { z: r.trackZ[k], radius: r.radius[k] };
// Pose at a distance u from the buffers along track k. The spur comes after the last one.
export function along(r: RailSite, k: number, u: number): Pose {
  const { z, radius } = lineOf(r, k);
  const straight = Math.abs(r.curve.x - r.end);
  if (u <= straight) return { x: r.end + r.dir * u, z: z, angle: 0 };
  const arc = (radius * Math.PI) / 2;
  const a = Math.min(u - straight, arc) / radius;
  return {
    x: r.curve.x + r.dir * radius * Math.sin(a),
    z: r.curve.z + radius * Math.cos(a) - Math.max(0, u - straight - arc),
    angle: r.dir * a,
  };
}
// The engine runs round its wagons on the neighbouring track, which is empty meanwhile.
export const sideTrack = (k: number) => (k ? k - 1 : 1);
// Metres from the buffers to the curve
export const straightOf = (r: RailSite) => Math.abs(r.curve.x - r.end);
// Metres from the buffers to the end of the curve, along track k
const arcEnd = (r: RailSite, k: number) => straightOf(r) + (lineOf(r, k).radius * Math.PI) / 2;
// Where the run-around route of track k uses its two crossovers.
export const crossovers = (r: RailSite, k: number) => {
  const far = arcEnd(r, sideTrack(k)) + 4;
  return [
    [lead, lead + cross],
    [far, far + cross],
  ];
};
// Share of the sideways move at a share t of a crossover, 0 before it and 1 after it
const ease = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2;
};
// Run-around route of track k: headshunt, side track, curve and back to the line of k.
export function roundPoint(r: RailSite, k: number, q: number) {
  const side = along(r, sideTrack(k), q);
  if (q < straightOf(r)) {
    const own = along(r, k, q);
    return { x: own.x, z: own.z + (side.z - own.z) * ease((q - lead) / cross) };
  }
  const own = r.curve.x + r.dir * lineOf(r, k).radius;
  return {
    x: side.x + (own - side.x) * ease((q - crossovers(r, k)[1][0]) / cross),
    z: side.z,
  };
}
// Metres from the buffers to the middle of wagon i, with the train at rest
const wagonAt = (i: number) => front + wagonPitch * (i + 0.5);
// X of the middle of wagon i, with the train at rest
export const wagonX = (r: RailSite, i: number) => r.end + r.dir * wagonAt(i);
// Metres that a train moves from its place until all of it is inside the tunnel
const outside = (r: RailSite) =>
  Math.abs(r.curve.x - r.end) + r.radius[0] * 1.6 + r.curve.z - r.tunnel + 20;

// Remainder from 0 to k - 1, also when n is negative
const mod = (n: number, k: number) => ((n % k) + k) % k;
// Soft start and end from 0 to 1, still outside of them
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * u * (u * (6 * u - 15) + 10);
};
// Seconds of the crane with a train: one move for each wagon
export const workSeconds = (r: RailSite) => r.wagons * moveSeconds;
// Seconds that a train takes to come in, and the same to leave.
const approachOf = (r: RailSite) => Math.max(90, Math.round(outside(r) / cruise));
// With one track, the next train waits until the last one is out.
export const trainPeriod = (r: RailSite) =>
  workSeconds(r) + (r.tracks === 1 ? 2 * approachOf(r) + 60 : approachOf(r) + 10);

export interface Train {
  turn: number;
  track: number;
  shift: number;
  loading: boolean;
  s: number; // seconds since it stopped
  off?: number; // first wagons that it has lost, which an incident draws with its engine
}
// Even trains are unloaded into the stack and odd ones take those containers away.
export const isLoading = (turn: number) => mod(turn, 2) === 1;

// Trains at time t: on their way in, at work or on their way out. `shift` is how many metres they
// are from their place, towards the tunnel.
export function trains(r: RailSite, time: number): Train[] {
  const { held } = r,
    t = held?.hour(time) ?? time,
    period = trainPeriod(r),
    approach = approachOf(r),
    now = Math.floor(t / period),
    list: Train[] = [];
  for (let turn = now - 1; turn <= now + 1; turn++) {
    const s = t - turn * period,
      far = outside(r);
    if (s < -approach || s > workSeconds(r) + approach) continue;
    const shift =
      s < 0 ? far * (1 - smooth(1 + s / approach)) : far * smooth((s - workSeconds(r)) / approach);
    list.push({ turn, track: mod(turn, r.tracks), shift, loading: isLoading(turn), s });
  }
  return held ? list.map((n) => held.train(n, time)) : list;
}
// Stages of the run-around while the crane works: into the headshunt, round the wagons
// and back onto the other end. The pauses are for the couplings and the turnouts.
const pace = 4.5;
// `from` and `to` are metres from the buffers to the middle of the engine: along the run-around
// route with `route`, or else along track k. `tail` is where it couples again.
function roundTrip(r: RailSite, k: number) {
  const away = crossovers(r, k)[1][1] + bogie + 3,
    tail = front + wagonPitch * r.wagons + locoLength / 2,
    back = away - arcEnd(r, sideTrack(k)) + arcEnd(r, k);
  const moves = [
    { from: front - locoLength / 2, to: 12, route: false, wait: 12, seconds: 14 },
    { from: 12, to: away, route: true, wait: 6, seconds: (away - 12) / pace },
    { from: back, to: tail, route: false, wait: 6, seconds: Math.max(16, (back - tail) / 3.6) },
  ];
  return { moves, tail };
}
// Seconds of the whole run-around, with its pauses
export const roundSeconds = (r: RailSite, k: number) =>
  roundTrip(r, k).moves.reduce((a, m) => a + m.wait + m.seconds, 0);
// Whether the engine is already at the end that leaves first
export const locoAhead = (r: RailSite, n: Train) => n.s >= roundSeconds(r, n.track);
// Both bogies stay on the rails.
export function locoPose(r: RailSite, n: Train): Pose {
  const { moves, tail } = roundTrip(r, n.track);
  let q = moves[0].from + n.shift,
    route = false,
    s = n.s;
  if (locoAhead(r, n)) q = tail + n.shift;
  else
    for (const m of moves) {
      if (s < 0) break;
      q = m.from + (m.to - m.from) * smooth((s - m.wait) / m.seconds) + n.shift;
      route = m.route;
      s -= m.wait + m.seconds;
    }
  // Point u metres from the buffers, on the line where the engine is now
  const point = (u: number) => (route ? roundPoint(r, n.track, u) : along(r, n.track, u));
  const a = point(q - bogie),
    b = point(q + bogie);
  return {
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    angle: Math.atan2(-(b.z - a.z) * r.dir, (b.x - a.x) * r.dir),
  };
}
// Pose of the end of a train that comes in first, where its engine is then, at any other moment
export const headPose = (r: RailSite, n: Train): Pose =>
  along(r, n.track, front - locoLength / 2 + n.shift);
// Whether something at z is still to be seen: the tunnel takes the rest.
export const inSight = (r: RailSite, z: number) => z > r.tunnel - 26;
// Pose of wagon i, counted from the buffers
export const wagonPose = (r: RailSite, n: Train, i: number) =>
  along(r, n.track, wagonAt(i) + n.shift);

// Containers that never move give the working slots something to stand on.
export const baseTiers = (i: number, row: number) => (i * 5 + row * 3) % 3;
// Place of the container of wagon i in the stack, on top of the ones that never move
export const slotOf = (r: RailSite, i: number) => ({
  x: wagonX(r, i),
  z: r.rows[2 - (i % 3)],
  y: groundY + baseTiers(i, 2 - (i % 3)) * tierHeight,
});
// Wagon of move m. A train is unloaded from the buffers on, and loaded the other way round.
const wagonOf = (r: RailSite, m: number, loading: boolean) => (loading ? r.wagons - 1 - m : m);
// Number for code() of the container of wagon i. A train that is loaded takes the containers of the
// one before it, so both give the same numbers.
export const railUnit = (turn: number, i: number) =>
  firsts.rail + mod(turn - (isLoading(turn) ? 1 : 0), 10000) * 16 + i;

// Engines that come to a terminal of up to three tracks, in turns, by their name in operators.js. There
// is no wire, so they are all diesels.
export const visitors = ["Renfe 333", "Medway 335", "Alsa 333", "Captrain 335", "Logitren 335"];
// The one of a train
export const visitorOf = (turn: number) => Math.abs(turn) % visitors.length;

const steps: [number, string][] = [
  [16, "Aproximación"],
  [28, "Descenso"],
  [32, "Bloqueo"],
  [44, "Izado"],
  [60, "Traslado"],
  [72, "Descenso"],
  [75, "Desbloqueo"],
  [90, "Retorno"],
];
export interface RailCrane {
  x: number;
  z: number;
  y: number;
  locked: boolean;
  stage: string;
  move: number;
  turn: number;
}
// Crane of the trains at time t. `y` is the height of the centre of the container, and `move` the
// wagons that it has finished: all of them while it waits for the next train.
export function railCrane(r: RailSite, time: number): RailCrane {
  const t = r.held?.hour(time, 0) ?? time,
    period = trainPeriod(r),
    turn = Math.floor(t / period),
    s = t - turn * period;
  const m = Math.min(r.wagons, Math.floor(s / moveSeconds));
  // Where move k of train q takes its container and where it leaves it
  const ends = (q: number, k: number) => {
    const back = isLoading(q),
      i = wagonOf(r, k, back),
      slot = slotOf(r, i),
      train = { x: slot.x, z: r.trackZ[mod(q, r.tracks)], y: deckY };
    return back ? [slot, train] : [train, slot];
  };
  const last = m > 0 ? ends(turn, m - 1)[1] : ends(turn - 1, r.wagons - 1)[1];
  if (m === r.wagons)
    return { x: last.x, z: last.z, y: travelY, locked: false, stage: "En espera", move: m, turn };
  const u = s - m * moveSeconds,
    [from, to] = ends(turn, m),
    // Share done of the part of the move between seconds a and b
    p = (a: number, b: number) => smooth((u - a) / (b - a)),
    // From a, when k is 0, to b, when it is 1
    mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const go = p(0, 16),
    over = p(44, 60);
  return {
    x: mix(last.x, from.x, go),
    z: mix(mix(last.z, from.z, go), to.z, over),
    y:
      travelY +
      (from.y - travelY) * (p(16, 28) - p(32, 44)) +
      (to.y - travelY) * (p(60, 72) - p(75, 88)),
    locked: u >= 30 && u < 73.5,
    stage: steps.find(([end]) => u < end)?.[1] ?? "",
    move: m,
    turn,
  };
}

export interface Unit extends Pose {
  y: number;
  n: number;
  place: string;
  // Only in a yard: 20 when it is not a 40 ft container, what it is, the train that carries it with
  // its number there, and the crane from which it hangs
  feet?: number;
  cargo?: string;
  ride?: { turn: number; id: number };
  crane?: number;
}
// Every container of the rail terminal at time t: in the stack, on the wagons and under the crane.
// It is made again on each frame.
export function railCargo(r: RailSite, t: number): Unit[] {
  const list: Unit[] = [],
    crane = railCrane(r, t),
    loading = isLoading(crane.turn);
  for (let i = 0; i < r.wagons; i++)
    for (let row = 0; row < 3; row++)
      for (let l = 0; l < baseTiers(i, row); l++)
        list.push({
          x: wagonX(r, i),
          z: r.rows[row],
          y: groundY + l * tierHeight,
          angle: 0,
          n: firsts.rail + 160000 + i * 27 + row * 9 + l, // after the ones of the trains
          place: "Pila del tren",
        });
  for (const train of trains(r, t))
    for (let i = train.off ?? 0; i < r.wagons; i++) {
      const m = train.loading ? r.wagons - 1 - i : i;
      const done = train.turn < crane.turn || (train.turn === crane.turn && m < crane.move);
      const busy = train.turn === crane.turn && m === crane.move;
      if (busy || done !== train.loading) continue;
      const pose = wagonPose(r, train, i);
      if (!inSight(r, pose.z)) continue;
      list.push({
        ...pose,
        y: deckY,
        n: railUnit(train.turn, i),
        place: `Vía ${train.track + 1}`,
      });
    }
  for (let m = 0; m < r.wagons; m++) {
    const i = wagonOf(r, m, loading);
    if (m === crane.move) {
      const u = mod(r.held?.hour(t, 0) ?? t, trainPeriod(r)) - m * moveSeconds,
        at =
          u < 30 === loading || (u >= 73.5 && !loading)
            ? slotOf(r, i)
            : { x: wagonX(r, i), y: deckY, z: r.trackZ[mod(crane.turn, r.tracks)] };
      list.push({
        ...(crane.locked ? { x: crane.x, y: crane.y, z: crane.z } : at),
        angle: 0,
        n: railUnit(crane.turn, i),
        place: "Grúa del tren",
      });
    } else if (m < crane.move !== loading)
      list.push({ ...slotOf(r, i), angle: 0, n: railUnit(crane.turn, i), place: "Pila del tren" });
  }
  return list;
}
