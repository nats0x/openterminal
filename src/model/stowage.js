// Ship designs taken from real container ships, and the load each one carries. Everything
// follows from the berth, so the same plan always gives the same ship.
import { noise } from "./noise.js";
import { models } from "./shipmodels.js";
import { deck, source } from "./sim.js";
import { lashing, long, pairsIn } from "./sizes.js";

// Beams in metres, as published for the reference ship of each class. The deck keeps the
// 2.7 m rows of the STS model, so the widest ships carry two rows less than the real ones. They are
// for the ships without a model, and what they say is as in shipmodels.js.
const classes = [
  // Sietas 168, 134.4 x 22.5 m
  { name: "Feeder", upTo: 155, beam: 22.5, tiers: 4, eye: 27, house: "aft" },
  // Tsuneishi 1,900 TEU, 172 x 28.4 m
  { name: "Bangkokmax", upTo: 200, beam: 28.4, tiers: 5, eye: 28, house: "aft" },
  // Barcelona Express, 228 x 37 m
  { name: "Manga ancha", upTo: 255, beam: 37, tiers: 5, eye: 29, house: "aft" },
  // Limits of the old Panama locks, 294.1 x 32.3 m
  { name: "Panamax", upTo: 305, beam: 32.2, tiers: 5, eye: 28, house: "single", at: [0.29] },
  // OOCL Shenzhen, 323 x 42.8 m
  { name: "Post-Panamax", upTo: 345, beam: 42.8, tiers: 6, eye: 29, house: "single", at: [0.29] },
  // Maersk Elba, 366 x 48.2 m, bridge at a third from the bow
  ...[
    { name: "Neo-Panamax", upTo: 385, beam: 48.2, tiers: 6, eye: 34 },
    { name: "Megamax", upTo: Infinity, beam: 61.5, tiers: 7, eye: 37 },
  ].map((c) => ({ ...c, house: "twin", at: [0.67, 0.25] })),
];
// Largest class of each carrier: Triple E, MSC Gülsün, Hamburg Express, ONE Innovation,
// Ever Ace, CMA CGM Jacques Saadé, COSCO Shipping Universe and OOCL Hong Kong.
const flagships = [
  ["Triple E", 58.6],
  ["Gülsün", 61.5],
  ["Hamburg Express", 61],
  ["ONE Innovation", 61.4],
  ["Evergreen A", 61.5, "pair"],
  ["Jacques Saadé", 61.3],
  ["Universe", 58.6],
  ["OOCL G", 58.8],
];
// Class of a ship of so many metres. Over 385 it also needs its carrier, from 0 to 7, which gives
// the name, the beam and the funnels.
export function shipClass(length, line) {
  const c = classes.find((k) => length <= k.upTo);
  if (c.name !== "Megamax") return c;
  const [name, beam, funnels] = flagships[line];
  return { ...c, name, beam, funnels };
}

export const bay = 12.8,
  row = 2.7,
  tier = 2.64,
  firstTier = 7.65, // centre of the lowest container on deck
  water = -2.6,
  box = { length: long[40], height: 2.62, width: 2.44 };
const jib = 27; // of the cranes of a ship
export const workRows = [0, 2, 4].map(source);
// Y of the top of a stack of so many containers on deck
export const topOf = (levels) => firstTier + (levels - 1) * tier + box.height / 2;
// Cells below the ones that the STS handles.
export const workLevels = Math.round((deck - firstTier) / tier);
// Metres from the bow in which the deck narrows
export const taper = (beam) => Math.max(34, beam * 0.9);
// Half the breadth of the deck at a given x: full amidships, rounded towards the bow.
export function halfBreadth({ stern, bow, beam }, x) {
  const fore = Math.min(1, Math.max(0, (bow - x) / taper(beam))),
    aft = Math.min(1, Math.max(0, (x - stern) / 10));
  return (beam / 2) * (1 - (1 - fore) ** 1.9) * (0.86 + 0.14 * aft);
}

// SOLAS: the sea must be visible from two ship lengths or 500 m ahead of the bow.
export const blindLimit = (length) => Math.min(2 * length, 500);
// Tallest stack at x that keeps that line of sight.
function sightLimit(hull, bridge, eye, x) {
  const reach = hull.bow - bridge + blindLimit(hull.bow - hull.stern),
    height = water + ((eye - water) * (reach - (x + box.length / 2 - bridge))) / reach;
  return Math.floor((height - box.height / 2 - firstTier) / tier) + 1;
}

// First and last bay with containers, counted from the middle one of the ship towards the bow. The
// deck is free at both ends, or taken by a deckhouse that stands there.
export function bayRange({ stern, bow, x, model }) {
  const { house, at, depth, funnels, cowl } = models[model] ?? {},
    aft = house === "aft" ? (depth ?? 21) : funnels === "corner" ? 15 : 4,
    // Metres from the bridge to the bow, when it is there
    ahead = house === "bow" ? (1 - at[0]) * (bow - stern) : 0,
    fore = cowl ? 1.4 * ahead : ahead ? ahead + 6 : 18;
  return [
    Math.ceil((stern + aft + box.length / 2 - x) / bay),
    Math.floor((bow - fore - box.length / 2 - x) / bay),
  ];
}
// Number of a bay, counting from the bow: 02, 06…
// `col` is 0 in the middle bay of the ship and grows towards the bow.
export const bayNumber = (ship, col) => 2 + 4 * (bayRange(ship)[1] - col);

// Where the deckhouse, the funnel and the cranes of a ship stand, clear of the bays of `columns`, where
// the STS work. `closed` are the bays that they take, and `feet` the ones just astern of its cranes.
export function fittings(ship) {
  const { stern, bow, x, columns } = ship,
    length = bow - stern,
    cls = models[ship.model] ?? shipClass(length, ship.line),
    { depth = 21, funnels } = cls,
    // X of the middle of a bay
    at = (col) => x + col * bay;
  const [first, last] = bayRange(ship);
  // Deckhouses stand on bays without a crane, clear of its boom.
  const near = (col) => Math.min(...columns.map((c) => Math.abs(c - col)));
  // Free bay nearest to a share of the length from the stern, or null when there is none
  const place = (share) => {
    let best = null;
    for (let c = first + 1; c < last; c++)
      if (near(c) > 1 && (best === null || miss(c) < miss(best))) best = c;
    // Metres between a bay and that place
    function miss(c) {
      return Math.abs(at(c) - stern - share * length);
    }
    return best;
  };
  let { house } = cls,
    bridge = stern + depth - 7,
    funnel = stern + Math.max(5, depth - 18);
  const closed = new Set();
  if (house === "bow") {
    bridge = stern + cls.at[0] * length;
    funnel = stern + 8;
    if (funnels !== "corner") {
      const back = place(cls.at[1]);
      funnel = at(back);
      closed.add(back);
    }
  } else if (house !== "aft") {
    const aft = place(cls.at.at(house === "twin" ? 1 : 0)),
      fore = house === "twin" ? place(cls.at[0]) : aft;
    if (aft === null || (house === "twin" && fore <= aft)) house = "aft";
    else {
      const back = house === "twin" ? aft : aft - 1;
      bridge = at(fore);
      funnel = at(back);
      closed.add(fore).add(back);
    }
  }
  // Its own cranes: each one stands between two bays, on the side of the sea and where no STS works
  const feet = [];
  for (const share of cls.gear ?? []) {
    const miss = (c) => Math.abs(at(c + 0.5) - stern - share * length);
    let best = null;
    for (let c = first; c < last; c++)
      if (
        near(c) &&
        near(c + 1) &&
        !(closed.has(c) && closed.has(c + 1)) &&
        (house !== "aft" || at(c) - box.length / 2 > bridge + 7) &&
        feet.every((o) => Math.abs(o - c) > 1) &&
        (best === null || miss(c) < miss(best))
      )
        best = c;
    if (best !== null) feet.push(best);
  }
  return { first, last, house, bridge, funnel, closed, feet };
}

// Hull, deckhouses and load on deck of a ship, in the frame of its berth: x along the quay and z
// from its edge. `columns` are the bays of its cranes, and a known `beam` goes before that of its
// model or its class. It makes up to some 3,000 boxes, so whoever calls keeps the result.
export function shipDesign(ship) {
  const { stern, bow, x, line, columns, vessel } = ship,
    length = bow - stern,
    cls = models[ship.model] ?? shipClass(length, line),
    { depth = 21, block, funnels, stem, shield, cowl, prow, legs } = cls,
    hull = { stern, bow, beam: ship.beam ?? cls.beam };
  // X of the middle of a bay
  const at = (col) => x + col * bay;
  // Half the breadth of the deck that a bay can use: that of its narrower end
  const breadth = (col) =>
    Math.min(...[-1, 1].map((d) => halfBreadth(hull, at(col) + (d * box.length) / 2)));
  // Half steps of the row grid put the ship next to the fenders with the STS cells on board.
  const outer = Math.max(...workRows) + box.width / 2 + 0.3;
  let half = -12;
  // Where its own cranes stand, 2 m from the side of the sea, with their jibs along the ship
  const rail = hull.beam / 2 - 2;
  // Whether, centred at z, it clears the quay by 3.5 m and has the cells of the STS on board, with the
  // jibs of its own cranes farther out
  const fits = (z) =>
    z - hull.beam / 2 >= 3.5 &&
    columns.every((c) => z + breadth(c) >= outer) &&
    (!cls.gear || z + rail >= outer + 0.8);
  while (!fits(25 + (half * row) / 2)) half++;
  const centre = 25 + (half * row) / 2;

  const { first, last, house, bridge, funnel, closed, feet } = fittings(ship),
    // Bays from one to the nearest one with a crane
    near = (col) => Math.min(...columns.map((c) => Math.abs(c - col)));
  const eye = house === "aft" ? Math.min(cls.eye, 29) : cls.eye;
  // They rest their jib along the ship, on the side without the deckhouse and up to the next crane.
  const gear = feet.map((col) => {
    const x = at(col + 0.5),
      way = [bridge, funnel].some((h) => h > x && h < x + jib + 6) ? -1 : 1,
      next = feet.map((o) => way * (o - col) * bay - 4).filter((v) => v > 0);
    return { col, x, z: centre + rail, tip: x + way * Math.min(jib, ...next) };
  });
  const stacks = [];
  for (let col = first; col <= last; col++) {
    if (closed.has(col) || (house === "aft" && at(col) - box.length / 2 < bridge + 7)) continue;
    const work = columns.includes(col),
      room = breadth(col),
      limit = at(col) > bridge ? sightLimit(hull, bridge, eye, at(col)) : cls.tiers,
      planned = cls.tiers - Math.floor(noise(vessel, col) * 2.4);
    for (let k = -14; k <= 14; k++) {
      const z = 25 + k * row,
        side = Math.abs(z - centre) + box.width / 2;
      if (side > room) continue;
      const foot = gear.some((g) => (g.col === col || g.col === col - 1) && z > g.z - 3.3);
      if (foot) continue;
      const wing = side > room - row ? 1 : 0,
        gap = noise(vessel, col, k) < 0.22 ? 1 : 0,
        handled = workRows.some((w) => Math.abs(w - z) < 0.01);
      let levels = Math.max(1, Math.min(limit, planned - wing - gap));
      if (work) levels = handled ? workLevels : Math.min(levels, workLevels + 1);
      // Next to the cell where the cranes put the ones of 45 ft, nothing is as high.
      else if (near(col) === 1 && Math.abs(z - workRows[1]) < 0.01)
        levels = Math.min(levels, workLevels);
      // Two of 20 ft take a place under those of 40, and those of the crane stand on them.
      const pairs = work && handled ? levels : pairsIn(levels, vessel, col, k);
      stacks.push({ col, x: at(col), z, levels, work, pairs, top: 40 });
    }
  }
  // One of 45 ft goes on top of some stacks, over the lashing bridges, where both ends are free:
  // with no crane at work beside it, no house, and the stacks of the next bays lower than it.
  const stackAt = new Map(stacks.map((s) => [`${s.col}/${s.z}`, s]));
  for (const s of stacks) {
    if (s.levels < lashing(length) + 2 || s.pairs === s.levels || near(s.col) < 2) continue;
    const beside = [-1, 1].map((d) => stackAt.get(`${s.col + d}/${s.z}`));
    if (beside.every((o) => o && o.levels < s.levels) && noise("45", vessel, s.col, s.z) < 0.5)
      s.top = 45;
  }
  // Every container on deck, with one entry for two of 20 ft. stow.js finds each one by its x, z
  // and y.
  const load = stacks.flatMap(
    (s) =>
      Array.from({ length: s.levels }, (_, k) => ({
        x: s.x,
        y: firstTier + k * tier,
        z: s.z,
        feet: k < s.pairs ? 20 : k === s.levels - 1 ? s.top : 40,
        // More than half of the boxes belong to the carrier, the rest to its partners.
        line:
          noise(vessel, s.col, s.z, k) < 0.55
            ? line
            : Math.floor(noise(k, s.z, s.col, vessel, "p") * 8),
      })), // one for each tier, from the deck up
  );
  return {
    ...{ ...hull, class: cls.name, centre, house, bridge, funnel, eye, stacks, load },
    ...{ depth, block, funnels, stem, shield, cowl, prow, legs, gear },
  };
}
