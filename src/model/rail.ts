// Rail terminal: parallel tracks behind the yard, a curve and a viaduct to the
// mainland. Every pose is a function of time, so any past moment can be replayed.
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
const approach = 90;

export interface RailSite {
  tracks: number;
  wagons: number;
  dir: 1 | -1; // from the buffers towards the curve, along X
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

export function railSite(
  tracks: number,
  site: {
    half: number;
    edge: number;
    gate: GateLike;
    side: boolean;
    dir?: 1 | -1;
    city: number;
  },
): RailSite | null {
  if (!tracks) return null;
  const { half, edge, gate, city } = site;
  const radius = Array.from(
    { length: tracks },
    (_, k) => 40 + trackGap * (Math.max(tracks, 2) - 1 - k),
  );
  const room = (dir: number) => half - 10 - radius[0] - (dir * gate.x + gate.width / 2 + 8);
  // The side berth takes the right-hand edge of the plot.
  const dir = site.dir ?? (site.side || room(-1) >= room(1) ? -1 : 1);
  const wagons = Math.min(14, Math.floor((room(dir) - front - 4) / wagonPitch));
  if (wagons < 2) return null;
  const trackZ = radius.map((_, k) => edge - 22.5 - trackGap * k);
  // Everything beyond the tracks moves back when there is a run-around track.
  const spur = tracks === 1 ? { z: trackZ[0] - trackGap, radius: radius[0] - trackGap } : null,
    back = spur ? spur.z : trackZ[tracks - 1];
  const cx = dir * (half - 10 - radius[0]);
  return {
    tracks,
    wagons,
    dir,
    end: gate.x + dir * (gate.width / 2 + 8),
    curve: { x: cx, z: trackZ[0] - radius[0] },
    trackZ,
    radius,
    rows: [10.5, 13.5, 16.5].map((d) => edge - d),
    legs: [edge - 6, back - 5],
    lineX: radius.map((r) => cx + dir * r),
    tunnel: city - 6,
    bottom: back - 9,
    spur,
  };
}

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
export const straightOf = (r: RailSite) => Math.abs(r.curve.x - r.end);
const arcEnd = (r: RailSite, k: number) => straightOf(r) + (lineOf(r, k).radius * Math.PI) / 2;
// Where the run-around route of track k uses its two crossovers.
export const crossovers = (r: RailSite, k: number) => {
  const far = arcEnd(r, sideTrack(k)) + 4;
  return [
    [lead, lead + cross],
    [far, far + cross],
  ];
};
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
const wagonAt = (i: number) => front + wagonPitch * (i + 0.5);
export const wagonX = (r: RailSite, i: number) => r.end + r.dir * wagonAt(i);
const outside = (r: RailSite) =>
  Math.abs(r.curve.x - r.end) + r.radius[0] * 1.6 + r.curve.z - r.tunnel + 20;

const mod = (n: number, k: number) => ((n % k) + k) % k;
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * u * (u * (6 * u - 15) + 10);
};
export const workSeconds = (r: RailSite) => r.wagons * moveSeconds;
export const trainPeriod = (r: RailSite) => workSeconds(r) + (r.tracks === 1 ? 240 : 100);

export interface Train {
  turn: number;
  track: number;
  shift: number;
  loading: boolean;
  s: number; // seconds since it stopped
}
// Even trains are unloaded into the stack and odd ones take those containers away.
export const isLoading = (turn: number) => mod(turn, 2) === 1;

export function trains(r: RailSite, t: number): Train[] {
  const period = trainPeriod(r),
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
  return list;
}
// Stages of the run-around while the crane works: into the headshunt, round the wagons
// and back onto the other end. The pauses are for the couplings and the turnouts.
const pace = 4.5;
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
export const roundSeconds = (r: RailSite, k: number) =>
  roundTrip(r, k).moves.reduce((a, m) => a + m.wait + m.seconds, 0);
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
  const point = (u: number) => (route ? roundPoint(r, n.track, u) : along(r, n.track, u));
  const a = point(q - bogie),
    b = point(q + bogie);
  return {
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    angle: Math.atan2(-(b.z - a.z) * r.dir, (b.x - a.x) * r.dir),
  };
}
export const wagonPose = (r: RailSite, n: Train, i: number) =>
  along(r, n.track, wagonAt(i) + n.shift);

// Containers that never move give the working slots something to stand on.
export const baseTiers = (i: number, row: number) => (i * 5 + row * 3) % 3;
export const slotOf = (r: RailSite, i: number) => ({
  x: wagonX(r, i),
  z: r.rows[2 - (i % 3)],
  y: groundY + baseTiers(i, 2 - (i % 3)) * tierHeight,
});
const wagonOf = (r: RailSite, m: number, loading: boolean) => (loading ? r.wagons - 1 - m : m);
export const railUnit = (turn: number, i: number) =>
  600000 + mod(turn - (isLoading(turn) ? 1 : 0), 10000) * 16 + i;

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
export function railCrane(r: RailSite, t: number): RailCrane {
  const period = trainPeriod(r),
    turn = Math.floor(t / period),
    s = t - turn * period,
    _loading = isLoading(turn);
  const m = Math.min(r.wagons, Math.floor(s / moveSeconds));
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
    p = (a: number, b: number) => smooth((u - a) / (b - a)),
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
}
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
          n: 590000 + i * 27 + row * 9 + l,
          place: "Pila del tren",
        });
  for (const train of trains(r, t))
    for (let i = 0; i < r.wagons; i++) {
      const m = train.loading ? r.wagons - 1 - i : i;
      const done = train.turn < crane.turn || (train.turn === crane.turn && m < crane.move);
      const busy = train.turn === crane.turn && m === crane.move;
      if (busy || done !== train.loading) continue;
      list.push({
        ...wagonPose(r, train, i),
        y: deckY,
        n: railUnit(train.turn, i),
        place: `Vía ${train.track + 1}`,
      });
    }
  for (let m = 0; m < r.wagons; m++) {
    const i = wagonOf(r, m, loading);
    if (m === crane.move) {
      const u = mod(t, trainPeriod(r)) - m * moveSeconds,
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
