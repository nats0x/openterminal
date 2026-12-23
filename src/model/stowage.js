// Ship designs taken from real container ships, and the load each one carries. Everything
// follows from the berth, so the same plan always gives the same ship.
import { deck, source } from "./sim.js";

// Beams in metres, as published for the reference ship of each class. The deck keeps the
// 2.7 m rows of the STS model, so the widest ships carry two rows less than the real ones.
const classes = [
  // Sietas 168, 134.4 x 22.5 m
  { name: "Feeder", upTo: 155, beam: 22.5, tiers: 4, eye: 27, house: "aft" },
  // Tsuneishi 1,900 TEU, 172 x 28.4 m
  { name: "Bangkokmax", upTo: 200, beam: 28.4, tiers: 5, eye: 28, house: "aft" },
  // Barcelona Express, 228 x 37 m
  { name: "Manga ancha", upTo: 255, beam: 37, tiers: 5, eye: 29, house: "aft" },
  // Limits of the old Panama locks, 294.1 x 32.3 m
  { name: "Panamax", upTo: 305, beam: 32.2, tiers: 5, eye: 28, house: "single" },
  // OOCL Shenzhen, 323 x 42.8 m
  { name: "Post-Panamax", upTo: 345, beam: 42.8, tiers: 6, eye: 29, house: "single" },
  // Maersk Elba, 366 x 48.2 m, bridge at a third from the bow
  { name: "Neo-Panamax", upTo: 385, beam: 48.2, tiers: 6, eye: 34, house: "twin" },
  { name: "Megamax", upTo: Infinity, beam: 61.5, tiers: 7, eye: 37, house: "twin" },
];
// Largest class of each carrier: Triple E, MSC Gülsün, Hamburg Express, ONE Innovation,
// Ever Ace, CMA CGM Jacques Saadé, COSCO Shipping Universe and OOCL Hong Kong.
const flagships = [
  ["Triple E", 58.6],
  ["Gülsün", 61.5],
  ["Hamburg Express", 61],
  ["ONE Innovation", 61.4],
  ["Evergreen A", 61.5],
  ["Jacques Saadé", 61.3],
  ["Universe", 58.6],
  ["OOCL G", 58.8],
];
export function shipClass(length, line) {
  const c = classes.find((k) => length <= k.upTo);
  if (c.name !== "Megamax") return c;
  const [name, beam] = flagships[line];
  return { ...c, name, beam };
}

export const bay = 12.8,
  row = 2.7,
  tier = 2.64,
  firstTier = 7.65, // centre of the lowest container on deck
  water = -2.6,
  box = { length: 12.12, height: 2.62, width: 2.44 };
export const workRows = [0, 2, 4].map(source);
export const topOf = (levels) => firstTier + (levels - 1) * tier + box.height / 2;
// Cells below the ones that the STS handles.
export const workLevels = Math.round((deck - firstTier) / tier);
export const taper = (beam) => Math.max(34, beam * 0.9);
// Half the breadth of the deck at a given x: full amidships, rounded towards the bow.
export function halfBreadth({ stern, bow, beam }, x) {
  const fore = Math.min(1, Math.max(0, (bow - x) / taper(beam))),
    aft = Math.min(1, Math.max(0, (x - stern) / 10));
  return (beam / 2) * (1 - (1 - fore) ** 1.9) * (0.86 + 0.14 * aft);
}
// Repeatable noise between 0 and 1.
function noise(...values) {
  let h = 2166136261;
  for (const ch of values.join("|")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// SOLAS: the sea must be visible from two ship lengths or 500 m ahead of the bow.
export const blindLimit = (length) => Math.min(2 * length, 500);
// Tallest stack at x that keeps that line of sight.
function sightLimit(hull, bridge, eye, x) {
  const reach = hull.bow - bridge + blindLimit(hull.bow - hull.stern),
    height = water + ((eye - water) * (reach - (x + box.length / 2 - bridge))) / reach;
  return Math.floor((height - box.height / 2 - firstTier) / tier) + 1;
}

// Last bay with containers, towards the bow, and number of a bay counting from there: 02, 06…
const lastBay = ({ bow, x }) => Math.floor((bow - 18 - box.length / 2 - x) / bay);
export const bayNumber = (ship, col) => 2 + 4 * (lastBay(ship) - col);

export function shipDesign(ship) {
  const { stern, bow, x, line, columns, vessel } = ship,
    length = bow - stern,
    cls = shipClass(length, line),
    hull = { stern, bow, beam: ship.beam ?? cls.beam };
  const at = (col) => x + col * bay;
  const breadth = (col) =>
    Math.min(...[-1, 1].map((d) => halfBreadth(hull, at(col) + (d * box.length) / 2)));
  // Half steps of the row grid put the ship next to the fenders with the STS cells on board.
  const outer = Math.max(...workRows) + box.width / 2 + 0.3;
  let half = -12;
  const fits = (z) => z - hull.beam / 2 >= 3.5 && columns.every((c) => z + breadth(c) >= outer);
  while (!fits(25 + (half * row) / 2)) half++;
  const centre = 25 + (half * row) / 2;

  const first = Math.ceil((stern + 4 + box.length / 2 - x) / bay),
    last = lastBay(ship);
  // Deckhouses stand on bays without a crane, clear of its boom.
  const near = (col) => Math.min(...columns.map((c) => Math.abs(c - col)));
  const place = (share) => {
    let best = null;
    for (let c = first + 1; c < last; c++)
      if (near(c) > 1 && (best === null || miss(c) < miss(best))) best = c;
    function miss(c) {
      return Math.abs(at(c) - stern - share * length);
    }
    return best;
  };
  let { house } = cls,
    bridge = stern + 14,
    funnel = stern + 5;
  const closed = new Set();
  if (house !== "aft") {
    const aft = place(house === "twin" ? 0.25 : 0.29),
      fore = house === "twin" ? place(0.67) : aft;
    if (aft === null || (house === "twin" && fore <= aft)) house = "aft";
    else {
      const back = house === "twin" ? aft : aft - 1;
      bridge = at(fore);
      funnel = at(back);
      closed.add(fore).add(back);
    }
  }
  const eye = house === "aft" ? Math.min(cls.eye, 29) : cls.eye;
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
      const wing = side > room - row ? 1 : 0,
        gap = noise(vessel, col, k) < 0.22 ? 1 : 0,
        handled = workRows.some((w) => Math.abs(w - z) < 0.01);
      let levels = Math.max(1, Math.min(limit, planned - wing - gap));
      if (work) levels = handled ? workLevels : Math.min(levels, workLevels + 1);
      stacks.push({ col, x: at(col), z, levels, work });
    }
  }
  const load = stacks.flatMap((s) =>
    Array.from({ length: s.levels }, (_, k) => ({
      x: s.x,
      y: firstTier + k * tier,
      z: s.z,
      // More than half of the boxes belong to the carrier, the rest to its partners.
      line:
        noise(vessel, s.col, s.z, k) < 0.55
          ? line
          : Math.floor(noise(k, s.z, s.col, vessel, "p") * 8),
    })),
  );
  return { ...hull, class: cls.name, centre, house, bridge, funnel, eye, stacks, load };
}
