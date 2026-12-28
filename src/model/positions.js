// Which block of the plan a position of the TOS is in, with its bay, row and tier. Every TOS numbers
// in its own way, so all of its orders together tell how it does it before a number is called wrong.
import { within } from "./motion.js";
import {
  aboard,
  findPlace,
  flat,
  gates,
  machines,
  nowhere,
  placesOf,
  plain,
  short,
} from "./names.js";

// First words of what is not a place of the yard: machines, trailers, trains and barges
const vehicles = new Set([
  ...Object.values(machines).flat(),
  ..."CHASSIS CHASIS TRAILER REMOLQUE TREN TRAIN RAIL RAILWAY FFCC FERROCARRIL VIA TRACK".split(
    " ",
  ),
  ..."VAGON WAGON BARCAZA BARGE GABARRA TRANSPORTE TRANSPORT CIUDAD CITY".split(" "),
  // Straddle carriers, reach stackers and forklifts
  ..."SC STC STR SHC STRADDLE SHUTTLE RS REACH REACHSTACKER STACKER ECH EMPTYHANDLER".split(" "),
  ..."FLT FORK FORKLIFT TOPLIFT TOPLIFTER TOPLOADER LIFT ALV CARRETILLA APILADORA MT".split(" "),
  ..."MULAFI BOMBCART".split(" "),
  // The quay, the truck lanes and what is beyond the gate
  ..."MUELLE QUAY BERTH ATRAQUE WHARF APRON DOCK CARRIL LANE CARRETERA ROAD".split(" "),
  ..."SALIDA ENTRADA OUT EXTERIOR HINTERLAND CLIENTE CUSTOMER".split(" "),
]);
// What says no place of the yard. The last ones only say that it is in it.
const open = [...nowhere, "YARD", "PATIO", "TERMINAL"];
// What kind of characters a name has, in order: A03 is A99
export const shape = (s) => plain(s).replace(/[A-Z]/g, "A").replace(/\d/g, "9");
// A function that only works the first time that it gets each text. The same few words come back in
// thousands of orders.
export function once(make) {
  const seen = new Map();
  return (text) => {
    let made = seen.get(text);
    if (made === undefined && !seen.has(text)) {
      made = make(text);
      seen.set(text, made);
    }
    return made;
  };
}

// ---- The plan
// Leaves in `lines` of each block the ones that are in line with it, itself included, from one end to
// the other: following their bays or following their rows.
function align(blocks, dim, across, along) {
  const sorted = blocks.toSorted((a, b) => a.angle - b.angle || a[across] - b[across]),
    lines = [];
  for (const [i, b] of sorted.entries()) {
    const last = sorted[i - 1];
    // Blocks that somebody has drawn by hand may be some metres out of line.
    if (last?.angle !== b.angle || b[across] - last[across] > 8) lines.push([]);
    lines.at(-1).push(b);
  }
  for (const line of lines) {
    line.sort((a, b) => a[along] - b[along]);
    for (const b of line) b.lines[dim] = line;
  }
}
// Blocks and zones of a terminal. A block with a crane at each end is two in G.blocks and one here.
export function areasOf(G) {
  const cranes = Map.groupBy(G.blocks, (b) => b.name),
    blocks = G.plan.blocks.map((b) => {
      const parts = cranes.get(b.name) ?? [],
        angle = parts[0]?.frame.angle ?? 0,
        // Its middle, along its bays and across its rows
        at = b.angle ? within({ x: 0, z: 0, angle }, b) : b.turn ? { x: -b.z, z: b.x } : b;
      return {
        name: b.name.trim(),
        // An automatic one with its trucks at the ends has more rows where the rest have the lane.
        rows: b.rows + Math.max(0, ...parts.map((o) => o.extra)),
        tiers: b.tiers,
        bays: parts.reduce((n, o) => n + o.bays.length, 0),
        // Bays of 40 ft that its length takes end to end, and one more: a plan is not that exact.
        most: Math.floor(b.w / 12.2) + 1,
        plugs: b.cargo === "reefer" || Boolean(b.cold?.lo || b.cold?.hi),
        imo: b.cargo === "imo",
        angle,
        u: at.x,
        v: at.z,
        lines: {},
      };
    });
  align(blocks, "bay", "v", "u");
  align(blocks, "row", "u", "v");
  return [...blocks, ...G.zones.map((z) => ({ name: z.name.trim(), use: z.use }))];
}

// ---- A text as a place
// A text up to its first separator, in capitals
const headOf = (text) => /^[^-. /_:]*/.exec(text)[0].toUpperCase();
// Gives a function that reads an end of an order. It answers { area, rest }, the block or the zone and
// the parts that come after its name; { none } when it says no place; { away } for what is not in the
// yard, be it "ship", "gate" or "other"; or { key }, what names a place that is not on the plan.
// `ships` are the names of the ships, and `left` those of the places that somebody settled by hand.
export function reader(plan, areas, ships, left = []) {
  const others = [...left, ...plan.quays.map((q) => q.name)],
    all = [...others.map((name) => ({ name, away: "other" })), ...areas],
    own = new Map(all.map((a) => [a.name, a])),
    // The places for findPlace(), by the first letter of their names
    spots = Map.groupBy(
      placesOf({ ...plan, zones: [...plan.zones, ...others] }).map((spot) => ({
        spot,
        code: spot.name.toUpperCase(),
        head: headOf(spot.name),
      })),
      (o) => o.code[0],
    ),
    aloud = new Set(ships.map((s) => s.toUpperCase())),
    vessels = new Set(ships.map(plain)),
    shapes = new Set(plan.blocks.map(shape)),
    lengths = [...new Set([...shapes].map((s) => s.length))].sort((a, b) => b - a),
    // Parts of a text, and the most that a name has
    cut = (text) =>
      flat(text)
        .split(/[^A-Z0-9]+/)
        .filter(Boolean),
    most = Math.max(...all.map((a) => cut(a.name).length));
  // The names by plain() and by short(). Two that read the same are nobody.
  const [whole, bare] = [plain, short].map((as) => {
    const at = new Map();
    for (const a of all) at.set(as(a.name), at.has(as(a.name)) ? undefined : a);
    return at;
  });
  const look = once((name) => whole.get(name) ?? bare.get(short(name))),
    like = once((name) => shapes.has(shape(name))),
    // The places that a text may begin with, by its head, and the only one of them if it is the head
    near = once((head) => {
      const list = (spots.get(head[0]) ?? []).filter(
        (o) => o.head === head || head.startsWith(o.code),
      );
      return {
        list: list.map((o) => o.spot),
        only: list.length === 1 && list[0].code === head ? list[0].spot : undefined,
      };
    });
  // The same as findPlace() among all the places
  function find(text) {
    const { list, only } = near(headOf(text));
    return only ?? findPlace(text, list);
  }
  // The answer for a place that has been found, or undefined for none
  const at = (one, rest) => one && (one.away ? { away: one.away } : { area: one, rest });
  // A text that does not begin with a name as the plan writes it
  const guess = once((text) => {
    const parts = cut(text),
      s = parts.join(""),
      [first = "", second = ""] = parts,
      // Navis writes a letter before the name, with what the place is: T-TT104 is a truck.
      named = /^[A-Z]$/.test(first) && /^[A-Z]{2}/.test(second) ? second : first,
      word = /^[A-Z]*/.exec(named)[0];
    if (!s || open.includes(s)) return { none: true };
    if (vessels.has(s) || aboard.includes(first)) return { away: "ship" };
    if (gates.includes(word)) return { away: "gate" };
    // a-03, A3-08-02 and A-03-08-02 are in A03.
    for (const n of [parts.length, 1, 2]) {
      const one = (n < 3 || n <= most) && look(parts.slice(0, n).join(""));
      if (one) return at(one, parts.slice(n));
    }
    if (vehicles.has(word)) return { away: "other" };
    if (first === "V" && named === second) return { away: "ship" };
    // A030804 and A0308B.4 are in A03, though nobody has said how to cut the rest.
    const n = lengths.find((k) => like(first.slice(0, k)) && /^\d\d/.test(first.slice(k)));
    if (n) return at(whole.get(first.slice(0, n)), []) ?? { key: first.slice(0, n) };
    // Z99-08-03 is Z99 and BLK 7-08-03 is BLK 7, but DEPOT 3 and YARD EXT are whole names.
    const ends = [...text.matchAll(/[^-. /_:]+/g)].map((m) => m.index + m[0].length),
      take = /\d/.test(first) ? 1 : parts.length > 2 && /\d/.test(second) ? 2 : parts.length;
    return { key: text.slice(0, ends[take - 1]) };
  });
  return (text) => {
    if (aloud.has(text.toUpperCase())) return { away: "ship" };
    const spot = find(text);
    if (!spot) return guess(text);
    const rest = text.slice(spot.name.length).split(/[-. /_:]+/);
    return (
      at(own.get(spot.name), rest.filter(Boolean)) ?? {
        away: plan.ships.includes(spot.name) ? "ship" : "gate",
      }
    );
  };
}

// ---- The numbers of a position
const digits = (part) => (/^\d{1,3}$/.test(part) ? Number(part) : undefined);
// A row as a number. A letter counts by its turn without I and O, which some leave out.
function rowOf(part) {
  if (!/^[A-Z]$/i.test(part)) return digits(part);
  const n = part.toUpperCase().charCodeAt(0) - 64;
  return n - (n > 9) - (n > 15);
}
const unread = {};
// Bay, row and tier of the parts that come after the name of a block, as far as they can be told: 08-3
// has no tier, and 0803-1 or 083 may be cut in several ways.
export function seatOf(parts) {
  const bay = digits(parts[0]);
  if (bay === undefined || parts.length > 3 || (parts.length < 3 && parts[0].length > 2))
    return unread;
  return { bay, row: rowOf(parts[1]), tier: digits(parts[2]) };
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
// How a TOS numbers, out of all its positions: a list of { area, bay, row, tier, feet }. bay(), row()
// and tier() read a number as if it counted one by one.
export function numbering(seats) {
  // How many of 20 and of 40 ft stand on even and on odd bays, in each block and in all of them
  const counts = new Map(),
    total = { 20: [0, 0], 40: [0, 0] },
    tiers = new Set();
  let bays = 0,
    rows = 0,
    high = 0;
  for (const { area, bay, row, tier, feet } of seats) {
    if (bay) {
      if (!counts.has(area))
        counts.set(area, { 20: [0, 0], 40: [0, 0], lo: Infinity, hi: -Infinity });
      const own = counts.get(area);
      own.lo = Math.min(own.lo, bay);
      own.hi = Math.max(own.hi, bay);
      if (total[feet]) {
        own[feet][bay % 2]++;
        total[feet][bay % 2]++;
      }
    }
    if (tier !== undefined) tiers.add(tier);
    bays = gcd(bays, bay ?? 0);
    rows = gcd(rows, row ?? 0);
    high = gcd(high, tier ?? 0);
  }
  const often = (n, rest) => n > 2 && n >= (n + rest) / 5,
    list = [...tiers],
    // On deck the tiers begin at 82, and in the hold they are 2, 4 and 6.
    deck = list.every((v) => v >= 80),
    pairs = list.every((v) => v % 2 === 0),
    // Some count by tens, as in 10, 20 and 30.
    by = (n) => (n > 4 ? n : 1);
  return {
    // Blocks whose bays go one after another. In the usual way 20 ft has the odd numbers, and 40 ft the
    // even ones in between or the odd one of its first half.
    each: new Set(
      [...counts].flatMap(([area, n]) =>
        often(n[20][0], n[20][1]) && often(n[40][1], n[40][0]) ? [area] : [],
      ),
    ),
    // Whether two of 20 ft in a place of 40 have a number each: their sizes never share one, and some
    // block has many more numbers than places of 40 ft.
    single:
      total[20][1] > 4 &&
      !total[20][0] &&
      total[40][0] > 2 &&
      !total[40][1] &&
      [...counts].some(([area, { lo, hi }]) => (hi - lo) / by(bays) > 2 * area.most),
    // Whether the last number says something, and is not the same in every order
    tiered: tiers.size > 1,
    bay: (v) => v / by(bays),
    row: (v) => v / by(rows),
    tier: (v) => (deck ? (v - 80) / (pairs ? 2 : 1) : v / (by(high) > 1 || !pairs ? by(high) : 2)),
  };
}
