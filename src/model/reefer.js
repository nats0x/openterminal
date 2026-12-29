// Reefers stand in pairs of bays with their machinery face to face, and a rack between them where
// somebody plugs them in.
import { place } from "./motion.js";
import { noise } from "./noise.js";
import { longOf } from "./sizes.js";

const long = longOf(40), // of a container
  aisle = 2.8, // from one machinery to the other, with the rack in the middle
  back = 0.36; // between the doors of two pairs

// Bays of a block w metres long, around u = 0, with its racks. `working` gives the bay of the crane
// among n and `heading` is the way that its trucks go: the machinery travels in front, so the bays
// that take turns with that one look there and the rest look back. `face` has the way of each one.
// A bay left without a pair has a rack for itself.
export function coldBays(w, heading, working) {
  let n = Math.floor(w / 13),
    face,
    length;
  do {
    const at = working(n);
    face = Array.from({ length: n }, (_, i) => ((i - at) % 2 ? -heading : heading));
    // Racks: one between two bays that look at each other and one at each end that looks out
    const alone = (face[0] < 0) + (face.at(-1) > 0),
      pairs = (n - alone) / 2;
    length = n * long + (pairs + alone) * aisle + (n - 1 - pairs) * back;
  } while (length > w && --n);
  const bays = [],
    racks = [];
  let u = -length / 2;
  for (const [i, look] of face.entries()) {
    if (look < 0) {
      if (i) racks.at(-1).bays.push(i);
      else racks.push({ u: u + aisle / 2, bays: [0] });
    }
    if (look < 0) u += aisle;
    else if (i) u += back;
    bays.push(u + long / 2);
    u += long;
    if (look > 0) racks.push({ u: u + aisle / 2, bays: [i] });
  }
  return { bays, face, racks };
}

// Bays of a block w metres long, around u = 0, with `lo` bays of reefers at its first end, `hi` at the
// other one and general cargo in between: as many bays as there are with one every `pitch` metres, `step`
// metres from one to the next. The reefers go in pairs from the
// inside out, so the odd one of an end is the last one. `face` has nothing for the general cargo.
export function coldEnds(w, { lo = 0, hi = 0 }, pitch, step = pitch) {
  // Metres of n bays of reefers with their racks
  const deep = (n) =>
      n * long + Math.ceil(n / 2) * aisle + Math.max(0, Math.ceil(n / 2) - 1) * back,
    rest = Math.max(0, Math.floor((w - deep(lo) - deep(hi)) / pitch + 1e-6)),
    half = (deep(lo) + rest * step + deep(hi)) / 2,
    bays = [],
    face = [],
    racks = [];
  // From an end inwards: `d` is the way in and `first` the number of its outermost bay
  const line = (n, d, first) => {
    let u = -d * half;
    for (let i = 0; i < n; i++) {
      // Bays that are left up to the general cargo. The one next to it looks out, to its rack.
      const look = (n - i) % 2 ? -d : d,
        bay = first + d * i;
      if (look === -d) {
        if (i) racks.at(-1).bays.push(bay);
        else racks.push({ u: u + (d * aisle) / 2, bays: [bay] });
        u += d * aisle;
      } else if (i) u += d * back;
      bays[bay] = u + (d * long) / 2;
      face[bay] = look;
      u += d * long;
      if (look === d) racks.push({ u: u + (d * aisle) / 2, bays: [bay] });
    }
  };
  line(lo, 1, 0);
  for (let i = 0; i < rest; i++) bays[lo + i] = deep(lo) - half + (i + 0.5) * step;
  line(hi, -1, lo + rest + hi - 1);
  for (const r of racks) r.bays.sort((a, b) => a - b);
  return { bays, face, racks: racks.sort((a, b) => a.u - b.u) };
}
// Height of the roof of a rack. The girders of an RTG go by at 15.9 m.
export const roofOf = ({ tiers }) => Math.min(tiers * 2.64 + 0.75, 15.1);
export const roofLamps = 0.3; // metres of its boards and lamps, over the roof
// Whether a bay of a block has reefers
export const isCold = (b, bay) => b.face?.[bay] !== undefined;

const way = 16, // between the doors of two pairs of a zone, where the carriers turn in
  step = 4.2; // from one row of a zone to the next, as the legs of a carrier go between them

// Racks of a zone, for the shuttles and the rest of machines that take a container by its doors. It
// has what plugAt(), visitAt() and workerAt() read of a block, but no crane. The rows run along the
// longest side and the stairs of the racks are at the front. Too small a zone gets no racks.
export function coldYard({ name, x, z, w, d, h }) {
  const turn = d > w ? 1 : 0,
    [wide, deep] = turn ? [d, w] : [w, d],
    frame = { x, z, angle: (turn * Math.PI) / 2 },
    rows = Math.max(0, Math.floor((deep - 2.5) / step)),
    pair = 2 * long + aisle,
    free = wide - 2 - pair,
    n = Math.floor((wide - 2 + way) / (pair + way)),
    lane = deep / 2 + 2.6; // row 0 is 6.5 m from it, as in a block
  let bays = [],
    racks = [];
  if (rows && n > 0) {
    racks = Array.from({ length: n }, (_, i) => ({
      u: n > 1 ? (i / (n - 1) - 0.5) * free : 0,
      bays: [2 * i, 2 * i + 1],
    }));
    bays = racks.flatMap(({ u }) => [-1, 1].map((e) => u + (e * (aisle + long)) / 2));
  } else if (rows && wide > long + aisle + 2) {
    racks = [{ u: long / 2, bays: [0] }];
    bays = [-aisle / 2];
  }
  const tiers = Math.max(1, Math.min(5, Math.floor(h / 2.64)));
  return {
    name,
    cargo: "reefer",
    turn,
    frame,
    x: Number.NEGATIVE_INFINITY,
    stops: [],
    bays,
    face: bays.map((_, i) => (i % 2 ? -1 : 1)),
    racks: racks.map((r) => ({ ...r, tiers })),
    rows,
    fore: 0,
    tiers,
    step,
    lane,
    dir: -1,
    // Place in the terminal of a point along the zone and across it
    at: (u, v) => place(frame, u, v),
    // Z of row k, counted from the lane
    rowZ: (k) => lane - 6.5 - step * k,
  };
}

// What a plug can say: nothing connected, with power, connected without it, and a reefer that
// somebody still has to plug in.
export const plug = { free: 0, on: 1, off: 2, out: 3 };
// And how the card says it, in the same order
export const plugNames = [
  "",
  "Reefer con corriente",
  "Reefer sin corriente",
  "Reefer sin enchufar",
];
const round = 1500, // s from one visit of a block to the next
  stay = 480, // s that somebody is at the rack
  leave = 40, // s of those to go down and out
  climb = 0.15, // share of the time on a tier that goes in reaching it
  crane = 8.5; // half the width of an RTG along its lane
// Racks of a block that the crane never goes over, where somebody can walk in at any time
function quiet(b) {
  const reach = [0, ...b.stops].map((dx) => b.x + dx),
    [from, to] = [Math.min(...reach) - crane - long / 2, Math.max(...reach) + crane + long / 2];
  return b.racks.flatMap((r, i) =>
    r.bays.every((k) => b.bays[k] < from || b.bays[k] > to) ? [i] : [],
  );
}
// Second at which visit k of a block begins
const begins = (b, k) => (k + noise("visita", b.name)) * round;
// Number of the visit that a block is in at second t
const visitNumber = (t, b) => Math.floor(t / round - noise("visita", b.name));
// Who is plugging in at second t: the rack of the block, which stays closed, and when it began and
// ends. It is null between two visits, and always if the crane goes over every rack.
export function visitAt(t, b) {
  const racks = quiet(b);
  if (!racks.length) return null;
  const k = visitNumber(t, b),
    from = begins(b, k);
  return t < from + stay ? { rack: racks[k % racks.length], from, to: from + stay } : null;
}
// Somebody goes over a rack tier by tier, with as many seconds for each one. The stairs are next to
// the lane, before the first row. They go along one bay to the last row and come back along the other.
// Rows of a rack, with the `fore` ones that some have before row 0
export const rowsOf = (b) => b.rows + b.fore;
const perTier = (b) => (stay - leave) / b.tiers,
  // Seconds from the start of the visit until a plug gets its turn. `side` is 0 or 1, as in `bays`.
  turnOf = (b, side, row, tier) => {
    const n = rowsOf(b),
      far = side ? 2 * n - 1 - b.fore - row : row + b.fore + 1;
    return perTier(b) * (tier + climb + ((1 - climb) * far) / (2 * n));
  };
// Where whoever plugs in is at second t: the rack, the side they work on, the row and the tier. The
// row has decimals and is the one before the first at the stairs, and the tier only has them there. It
// is null between two visits.
export function workerAt(t, b) {
  const v = visitAt(t, b);
  if (!v) return null;
  const s = t - v.from,
    { rack } = v,
    n = rowsOf(b),
    foot = -b.fore - 1,
    out = (s - stay + leave) / leave; // from 0 to 1 while they go down
  if (out > 0) return { rack, side: 1, row: foot, tier: (b.tiers - 1) * (1 - out) };
  const tier = Math.min(b.tiers - 1, Math.floor(s / perTier(b))),
    here = s / perTier(b) - tier,
    far = (Math.max(0, here - climb) / (1 - climb)) * 2 * n,
    side = far > n ? 1 : 0;
  return {
    rack,
    side,
    row: foot + (side ? 2 * n - far : far),
    tier: tier && tier - 1 + Math.min(1, here / climb),
  };
}
// What the plug of a reefer says at second t, from its place in the block. Some come without power
// between two visits of their rack, and in the next one they are plugged in one by one, tier by
// tier. The power also goes now and then, of one container or of a whole rack.
export function plugAt(t, b, rack, bay, row, tier) {
  const place = [b.name, bay, row, tier],
    racks = quiet(b),
    m = racks.length,
    own = racks.indexOf(rack);
  if (own >= 0) {
    // The visit to this rack that goes on or comes next
    const now = visitNumber(t, b);
    let k = now + ((((own - now) % m) + m) % m);
    if (t >= begins(b, k) + stay) k += m;
    const from = begins(b, k),
      empty = m * round - stay; // s since the last visit
    if (
      noise("llega", ...place, k) < 0.2 &&
      t >= from - noise("cuando", ...place, k) * empty &&
      t < from + turnOf(b, b.racks[rack].bays.indexOf(bay), row, tier)
    )
      return plug.out;
  }
  // Whether something fails, for `share` of the time in one of every so many stretches
  const fails = (key, long, odds, share) => {
    const u = t / long + noise(...key);
    return u % 1 < share && noise(...key, Math.floor(u)) < odds;
  };
  return fails(["rack", b.name, rack], 7200, 0.1, 0.07) ||
    fails(["toma", ...place], 5400, 0.025, 0.6)
    ? plug.off
    : plug.on;
}
