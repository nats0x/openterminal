import * as T from "three";
import { shipOf, shipsAt } from "../model/calls.js";
import { fleets as known } from "../model/fleet.js";
import {
  breadthAt,
  coverAt,
  coverFrom,
  deckY,
  funnelParts,
  gearParts,
  houseBox,
  hullForm,
} from "../model/hull.js";
import { boxIn, place } from "../model/motion.js";
import { firsts, funnels, hulls as paints } from "../model/sim.js";
import { half } from "../model/sizes.js";
import { bay, halfBreadth, tier, topOf } from "../model/stowage.js";
import { funnelMark, hullMark } from "./brands.js";
import { container, palettes, storage } from "./containers.js";
import { decals, hull, sheet } from "./hull.js";
import { beam, box, cylinder, dark, flush, group, paint, steel, white } from "./kit.js";
import { port } from "./plan.js";
import { lamps } from "./stage.js";

const ink = 0x17303f,
  black = 0x20272d,
  cream = 0xe6d6b0,
  rust = 0x6d3a30;
// Paintwork of each carrier: hull, bands of the funnel, house, trim of the wheelhouse, breakwater,
// lashing bridges and foremast. `funnel` goes from the casing up, each band with its colour and the
// share of the height where it ends, and the tallest one takes the emblem. `prow` and `visor` are the
// second colour of the bow and that of the wind deflector, for the models that have them. The house,
// the casing, the mast and the deflector are white if nothing is said, and the trim as the hull.
// `tall` is the height of its name on the side, and `middle` puts it amidships.
export const fleets = [
  {
    ...{ hull: paints[0], house: cream, casing: cream, mast: cream, lash: 0x8a3329, tall: 6.2 },
    funnel: [
      [black, 0.28],
      [funnels[0], 0.84],
      [black, 1],
    ],
  },
  {
    ...{ hull: paints[1], casing: funnels[1], trim: 0xe2582c, lash: 0x9a3129 },
    funnel: [
      [funnels[1], 0.8],
      [black, 0.85],
      [funnels[1], 0.9],
      [black, 0.95],
      [funnels[1], 1],
    ],
  },
  {
    ...{ hull: paints[2], trim: funnels[2], visor: funnels[2], mast: 0x82302b, lash: 0x82302b },
    funnel: [
      [funnels[2], 0.94],
      [ink, 1],
    ],
  },
  {
    ...{ hull: paints[3], shield: white, lash: 0x5d6b76 },
    funnel: [
      [white, 0.28],
      [funnels[3], 0.9],
      [white, 0.95],
      [funnels[3], 1],
    ],
  },
  {
    ...{ hull: paints[4], lash: 0xb3afa0 },
    funnel: [
      [funnels[4], 0.88],
      [paints[4], 1],
    ],
  },
  {
    ...{ hull: paints[5], prow: 0x17936b, visor: 0x17936b, lash: 0xcdc6b5 },
    funnel: [
      [paints[5], 0.3],
      [funnels[5], 0.74],
      [paints[5], 0.93],
      [black, 1],
    ],
  },
  {
    ...{ hull: paints[6], casing: cream, trim: 0xc8382f, lash: 0xb4252d },
    funnel: [
      [cream, 0.24],
      [funnels[6], 0.94],
      [black, 1],
    ],
  },
  {
    ...{ hull: paints[7], trim: 0xd8432b, text: 0xe11e2e, lash: 0x8f979c, middle: true },
    funnel: [
      [funnels[7], 0.95],
      [black, 1],
    ],
  },
];
// Port of registry on the stern, in the same order.
const registry = [
  "KØBENHAVN",
  "PANAMA",
  "HAMBURG",
  "SINGAPORE",
  "PANAMA",
  "MARSEILLE",
  "HONG KONG",
  "HONG KONG",
];
const imo = {
  "Barcelona Express": 9626053,
  "Maersk Namsos": 1036109,
  "Berlin Express": 9540118,
  ...Object.fromEntries(known.flat().map((s) => [s.name, s.imo])),
};
// CSS colour of a number, for the canvas. The same as the one of kit.js
const hex = (c) => `#${c.toString(16).padStart(6, "0")}`;
const globe = new T.SphereGeometry(0.5, 10, 6);

// Box of a part of the model, whose `from` and `to` are heights
const solid = ({ x, z, long, wide, from, to }, color) =>
  box(x, (from + to) / 2, z, long, to - from, wide, color);
// What shows of a deckhouse that is inside the plating of the bow: its windows, and a lifeboat on
// each side in its recess
function cowl(d) {
  // Turned along the plating of side s, `off` metres out from it
  const plate = (s, x, y, off, ...rest) => {
    const out = (u) => breadthAt(d, y, u),
      m = box(x, y, d.centre + s * (out(x) + off), ...rest);
    m.rotation.y = Math.atan2(-s * (out(x + 1) - out(x - 1)), 2);
    return m;
  };
  for (const s of [-1, 1]) {
    for (let x = d.bridge - 1; x < d.bridge + 12; x += 3)
      plate(s, x, coverAt(d, x) - 3, 0, 1.2, 0.95, 0.2, dark);
    const x = coverFrom(d) + 5.6;
    plate(s, x, deckY + 7.2, -0.9, 9, 5.4, 2, dark);
    lifeboat(x, deckY + 6.6, d.centre + s * (breadthAt(d, deckY, x) - 0.7), 0);
  }
}
// Accommodation block with the bridge across the full breadth of the ship.
function deckhouse(d, fleet) {
  const { bridge: x, centre: z, beam: across, eye } = d,
    paintwork = fleet.house ?? white,
    aft = d.house === "aft",
    tower = houseBox(d),
    { wide, to: floor } = tower,
    // Under a tower on legs the deck is open.
    base = d.legs ? deckY + 8 : deckY,
    wheel = Math.min(wide, 22),
    wing = across / 2 - 0.4;
  if (d.cowl) cowl(d);
  else solid({ ...tower, from: base }, paintwork);
  if (d.legs)
    for (const s of [-1, 1])
      for (const u of [-3.4, 3.4])
        beam3(
          [x + u, deckY, z + s * (wide / 2 + 4)],
          [x + u, base + 0.6, z + s * (wide / 2 - 1.5)],
          2,
          2,
          paintwork,
        );
  const cabins = Math.floor((wide - 2) / 3.2);
  for (let y = floor - 2; y > base + 2 && !d.cowl; y -= 2.9)
    for (const s of [-1, 1]) {
      for (let k = 0; k < cabins; k++)
        box(x + s * 4.5, y, z + (k - (cabins - 1) / 2) * 3.2, 0.08, 0.95, 0.85, dark);
      // Side galleries with their stairs
      const out = z + s * (wide / 2 + 0.75);
      box(x - 1, y - 1.3, out, 6.4, 0.14, 1.5, paintwork);
      box(x - 1, y - 0.25, out + s * 0.7, 6.4, 0.07, 0.07, white);
      for (const u of [-4.1, 2.1]) box(x + u, y - 0.75, out + s * 0.7, 0.07, 1, 0.07, white);
      beam3([x - 3.4, y - 1.3, out], [x + 0.6, Math.max(deckY, y - 4.1), out], 0.75, 0.16, steel);
      box(x + 2.9, y, z + (s * wide) / 2, 0.8, 0.95, 0.08, dark);
    }
  // Wheelhouse with windows all around, and open wings on brackets
  box(x + 0.6, eye - 1.05, z, 8.4, 0.9, wheel, paintwork);
  box(x + 0.6, eye, z, 8.2, 1.25, wheel - 0.2, dark);
  for (let u = -wheel / 2; u <= wheel / 2 + 0.01; u += wheel / 12)
    for (const s of [-1, 1]) box(x + 0.6 + s * 4.12, eye, z + u, 0.12, 1.3, 0.2, paintwork);
  box(x + 0.6, eye + 0.85, z, 9.4, 0.5, wheel + 1, paintwork);
  box(x + 0.6, eye + 0.78, z, 9.5, 0.3, wheel + 1.1, fleet.trim ?? fleet.hull);
  for (const s of [-1, 1]) {
    const inner = wheel / 2 - 0.5,
      span = wing - inner,
      mid = z + s * (inner + span / 2);
    box(x + 1.6, floor - 0.1, mid, 5, 0.5, span, paintwork);
    for (const u of [-0.8, 4]) box(x + u, floor + 0.6, mid, 0.16, 1.1, span, paintwork);
    box(x + 1.6, floor + 0.6, z + s * wing, 5, 1.1, 0.16, paintwork);
    box(x + 1.6, floor + 1.4, z + s * wing, 0.6, 0.5, 0.5, s < 0 ? 0x00b272 : 0xc42424);
    const foot = Math.min(wide / 2, wing - 3);
    for (const u of d.cowl ? [] : [-0.6, 3.8])
      beam3(
        [x + u, floor - Math.min(5, wing - foot), z + s * (foot - 0.3)],
        [x + u, floor - 0.3, z + s * (wing - 0.6)],
        0.3,
        0.9,
        paintwork,
      );
    // Domes and rail of the top deck
    box(x - 1.6, eye + 1.95, z + s * wheel * 0.36, 1.9, 1.9, 1.9, white, null, globe);
    box(x + 0.6, eye + 2.2, z + s * (wheel / 2 + 0.4), 9, 0.07, 0.07, white);
    box(x + 0.6 + s * 4.5, eye + 2.2, z, 0.07, 0.07, wheel + 0.8, white);
    for (const u of [-4.5, 0, 4.5])
      box(x + 0.6 + u, eye + 1.65, z + s * (wheel / 2 + 0.4), 0.07, 1.1, 0.07, white);
  }
  // Floodlights over the deck, ahead and astern
  for (const [u, v] of [
    [5.4, -0.4],
    [5.4, 0.4],
    [-4, -0.3],
    [-4, 0.3],
  ])
    box(x + u, eye + 1.3, z + v * wheel, 0.4, 0.45, 0.9, lamps);
  box(x + 0.4, eye + 4.1, z, 0.7, 6, 0.7, white);
  box(x + 0.9, eye + 4, z, 1.6, 0.16, 2.4, white);
  box(x + 1.3, eye + 4.2, z, 0.3, 0.3, 3.9, white);
  box(x + 0.4, eye + 6, z, 0.25, 0.25, 3.6, white);
  for (const u of [-1.7, 1.7]) box(x + 0.4, eye + 6.9, z + u, 0.12, 2, 0.12, white);
  box(x + 0.4, eye + 7.3, z, 0.38, 0.5, 0.38, lamps);
  if (aft) {
    // Free-fall lifeboat on its ramp over the stern
    const side = z + across * 0.3;
    // Height of the ramp u metres ahead of the stern. It climbs 1 in 1.5, the 0.588 rad of the boat
    const slope = (u) => 8.2 + (u - 0.6) / 1.5;
    for (const u of [-1, 1])
      beam(
        [d.stern + 0.6, slope(0.6), side + u],
        [d.stern + 8.4, slope(8.4), side + u],
        0.3,
        white,
      );
    for (const u of [1.6, 7.6])
      box(d.stern + u, (deckY + slope(u)) / 2, side, 0.35, slope(u) - deckY, 2.3, white);
    lifeboat(d.stern + 4.6, slope(4.6) + 1.2, side, 0.588);
  } else if (!d.cowl)
    for (const s of [-1, 1]) {
      const side = z + s * (halfBreadth(d, x + 4.3) - 1.9);
      box(x, deckY + 2, side, 8.6, 4, 2.8, white);
      for (const u of [-3.4, 3.4]) box(x + u, deckY + 6, side - s * 1.3, 0.4, 5, 0.4, white);
      for (const u of [-3.4, 3.4]) box(x + u, deckY + 8.4, side, 0.4, 0.4, 3, white);
      // The boat rests on its cradle and hangs from the falls
      for (const u of [-2.6, 2.6]) box(x + u, deckY + 7.1, side, 0.08, 2.6, 0.08, steel);
      box(x, deckY + 8.4, side, 7.2, 0.3, 0.3, white);
      lifeboat(x, deckY + 5.15, side, 0);
    }
}
// Enclosed lifeboat 7.6 m long, centred at x, y, z. `tilt`, in radians, lifts the end at +X.
function lifeboat(x, y, z, tilt) {
  box(x, y, z, 7.6, 2.5, 2.6, 0xee5a24, null, globe).rotation.z = tilt;
  box(x - 0.9, y + 0.7, z, 2.8, 1.2, 1.7, 0xee5a24).rotation.z = tilt;
}
// Beam with a different width and depth.
function beam3(a, b, w, h, color) {
  const [dx, dy, dz] = b.map((v, i) => v - a[i]),
    flat = Math.hypot(dx, dz),
    m = box(...a.map((v, i) => (v + b[i]) / 2), Math.hypot(flat, dy), h, w, color);
  m.rotation.order = "YZX";
  m.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, flat));
}
// Engine casing, stacks with the bands of the carrier and exhaust pipes. The emblem, `badge` times
// wider than high, hangs on both sides from the tallest band.
function funnel(d, fleet, badge, art) {
  const [casing, ...stacks] = funnelParts(d),
    bands = fleet.funnel.map(([color, to], i, all) => ({ color, to, from: all[i - 1]?.[1] ?? 0 }));
  solid(casing, fleet.casing ?? white);
  for (const s of [-1, 1])
    for (let y = casing.to - 1.5; y > casing.from + 1; y -= 2.6)
      box(casing.x, y, casing.z + (s * casing.wide) / 2, casing.long - 3, 1, 0.1, dark);
  for (const stack of stacks) {
    const { x, z, long, wide, from, to: top } = stack,
      at = (share) => from + (top - from) * share;
    for (const { color, ...b } of bands) solid({ ...stack, from: at(b.from), to: at(b.to) }, color);
    for (let k = 0; k < 4; k++)
      box(x - long / 2, top - 3 - k * 0.6, z, 0.1, 0.32, wide * 0.6, dark);
    for (const [u, v, w] of [
      [-0.9, -0.3, 1.5],
      [-0.9, 0.3, 1.5],
      [1.2, -0.12, 0.8],
      [1.2, 0.12, 0.8],
      [1.2, 0.34, 0.6],
    ])
      box(x + u, top + 0.8, z + v * wide, w, 1.8, w, dark, null, cylinder);
  }
  if (!badge) return;
  const { x, long, from, to } = stacks[0],
    { from: low, to: high } = bands.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a)),
    tall = Math.min((to - from) * (high - low) * 0.84, (long - 0.7) / badge),
    y = from + ((to - from) * (low + high)) / 2;
  for (const s of [-1, 1]) {
    const { z, wide } = s < 0 ? stacks[0] : stacks.at(-1);
    art.board(s, x, y, z + s * (wide / 2 + 0.06), tall * badge, tall, areas.emblem);
  }
}
// The cranes that the ship carries, with the jib on its crutch and the cables that lift it
function cranes(d) {
  const parts = gearParts(d);
  for (const [i, { x, z, tip }] of d.gear.entries()) {
    const s = Math.sign(tip - x);
    for (const p of parts.slice(3 * i, 3 * i + 3)) solid(p, white);
    box(x + s * 1.82, 23.1, z, 0.1, 1.2, 2.8, dark);
    box(x - s * 0.7, 25, z, 0.6, 1.7, 2.4, white);
    for (const u of [-0.8, 0.8])
      beam([x - s * 0.7, 25.7, z + u], [x + (tip - x) * 0.7, 22, z + u * 0.8], 0.12, steel);
    // The crutch goes in the gap between two bays, like the foot.
    const rest = Math.floor(Math.abs(tip - x) / bay) * bay;
    box(x + s * rest, (deckY + 20.4) / 2, z, 0.4, 20.4 - deckY, 0.9, white);
  }
}
// Areas of the sheet that holds all the lettering of a ship.
const areas = {
  wordmark: [0, 0, 1024, 180],
  name: [0, 188, 1024, 92],
  stern: [0, 288, 512, 132],
  emblem: [520, 288, 216, 216],
  port: [752, 296, 72, 48],
  load: [752, 356, 72, 72],
  tug: [840, 288, 64, 132],
  draught: [920, 288, 56, 216],
  prow: [0, 424, 512, 86],
};
// Draws in an area of the sheet: fn gets its width and height, with the origin at its top left
// corner. The state of the canvas comes back afterwards, but nothing stops fn at the edges.
const inArea = (g, area, fn) => {
  const [x, y, w, h] = area;
  g.save();
  g.translate(x, y);
  fn(w, h);
  g.restore();
};
// Carrier name, ship name and port of registry, tug, load line and draught marks.
function lettering(d, ship, fleet) {
  const text = hex(fleet.text ?? white);
  // The name of the carrier and its emblem are painted stretched to their areas, and hung with their
  // own proportion.
  let ratio = 1,
    badge = 0,
    nameWide = 0,
    second = 0;
  const vessel = ship.vessel.toUpperCase();
  // All the lettering in one texture, painted once and only for this ship. It also finds `ratio`,
  // `badge`, `nameWide` and `second`, which size the boards.
  const material = paint(...sheet, (g) => {
    // Text squeezed into `wide` pixels if it is longer. Returns the width that it takes.
    const write = (str, x, y, size, wide, font = "bold") => {
      g.font = `${font} ${size}px Arial`;
      g.fillText(str, x, y, wide);
      return Math.min(wide, g.measureText(str).width);
    };
    g.textAlign = "center";
    g.textBaseline = "middle";
    // Nothing is known of the carrier or the port of registry of the ships seen by AIS.
    if (!fleet.plain) {
      inArea(g, areas.wordmark, (w, h) => {
        ratio = hullMark(g, ship.line, w, h, text);
      });
      inArea(g, areas.emblem, (w, h) => {
        badge = funnelMark(g, ship.line, w, h);
      });
    }
    g.fillStyle = hex(fleet.text ? ink : white);
    inArea(g, areas.name, (w, h) => {
      g.letterSpacing = "6px";
      nameWide = write(vessel, w / 2, h / 2 + 4, 84, w - 20);
      g.letterSpacing = "0px";
    });
    inArea(g, areas.stern, (w) => {
      write(vessel, w / 2, 32, 56, w - 10);
      if (fleet.plain) return;
      write(registry[ship.line], w / 2, 82, 36, w - 10);
      if (imo[ship.vessel]) write(`IMO ${imo[ship.vessel]}`, w / 2, 116, 20, w);
    });
    // Load line: a ring crossed by a bar
    inArea(g, areas.load, (w, h) => {
      g.lineWidth = 6;
      g.strokeStyle = g.fillStyle;
      g.beginPath();
      g.arc(w / 2, h / 2, 24, 0, 7);
      g.stroke();
      g.fillRect(2, h / 2 - 3, w - 4, 6);
    });
    // Where a tug can push: the word and an arrow down
    inArea(g, areas.tug, (w) => {
      write("TUG", w / 2, 16, 27, w);
      g.fillRect(w / 2 - 5, 36, 10, 60);
      g.beginPath();
      for (const [x, y] of [
        [10, 92],
        [54, 92],
        [32, 128],
      ])
        g.lineTo(x, y);
      g.fill();
    });
    inArea(g, areas.draught, (w, h) => {
      for (let k = 0; k < 6; k++) write(`${8 + 2 * k}`, w / 2, h - 18 - k * 36, 27, w);
    });
    g.fillStyle = "#10181e";
    inArea(g, areas.port, (w, h) => {
      g.beginPath();
      g.roundRect(3, 3, w - 6, h - 6, 12);
      g.fill();
    });
    // Three stripes of MSC on each side of the bow
    if (ship.line === 1)
      inArea(g, areas.prow, (w) => {
        g.fillStyle = hex(white);
        for (const [k, inset] of [0, 60, 120].entries()) {
          g.beginPath();
          for (const [x, y] of [
            [inset, 30 * k],
            [w - inset, 30 * k],
            [w - inset - 24, 30 * k + 17],
            [inset + 24, 30 * k + 17],
          ])
            g.lineTo(x, y);
          g.fill();
        }
      });
    // The name of ONE again, in its own colour, on the white of the wind deflector
    if (ship.line === 3 && d.shield)
      inArea(g, areas.prow, (w, h) => {
        second = hullMark(g, ship.line, w, h, hex(paints[ship.line]));
      });
  });
  material.transparent = true;
  material.depthWrite = false;
  material.polygonOffset = true;
  material.polygonOffsetFactor = material.polygonOffsetUnits = -4;
  const art = decals(d),
    length = d.bow - d.stern,
    middle = (d.bow + d.stern) / 2,
    big = Math.min((fleet.tall ?? 5.2) * ratio, length * 0.36),
    tall = big / ratio,
    // The name ends before the load line, which is amidships. That of OOCL is there, right before the line.
    word = fleet.middle ? middle : d.stern + Math.min(0.42, 0.48 - big / length / 2) * length,
    line = fleet.middle ? middle - big / 2 - 2.5 : middle,
    // Whether a mark at x has the place to itself
    clear = (x) => Math.abs(x - word) > big / 2 + 1,
    // Metres per pixel of the ship name
    fine = Math.min((1.1 + length / 330) / 92, (length * 0.14) / nameWide),
    f = hullForm(d);
  for (const s of [-1, 1]) {
    art.side(s, word, 2.5, big, tall, areas.wordmark);
    if (ship.line === 1) art.side(s, d.bow - 6.5, deckY + f.rise - 2.6, 9, 1.6, areas.prow);
    if (second) {
      // In the middle of the deflector, between the rail and its top
      const [low, top] = [deckY + f.rise + 1.1, coverAt(d, d.bow)],
        high = (top - low) * 0.55,
        x = (coverFrom(d) + d.bow) / 2 - 1;
      art.side(s, x, (low + top) / 2, second * high, high, areas.prow);
    }
    const x = f.wall - (f.giant ? 13 : 5) - (nameWide * fine) / 2;
    art.side(s, x, 4.6, 1024 * fine, 92 * fine, areas.name);
    art.side(s, line, -0.2, 2, 2, areas.load);
    for (const u of [-0.26, 0.26].map((u) => middle + u * length + 4).filter(clear))
      art.side(s, u, 0.6, 1.5, 3, areas.tug);
    for (const u of [d.stern + length * 0.13, middle + 4, d.bow - length * 0.16].filter(clear))
      art.side(s, u, 0.1, 1, 3.9, areas.draught);
    // Mooring openings at both ends
    for (const u of [2.2, 4.8, 8.6]) art.side(s, d.stern + u, 4.2, 1.9, 1.2, areas.port);
    for (const u of [2, 6.5, 9.5])
      art.side(s, f.wall + u, deckY + f.rise - 0.9, 1.7, 1.1, areas.port);
  }
  const half = d.beam * 0.43 - 2.4;
  for (let k = 0; k < 8; k++) art.stern(((k - 3.5) / 3.5) * half, 4.4, 2.2, 1.3, areas.port);
  const board = Math.min(d.beam * 0.5, 16);
  art.stern(0, 1.7, board, (board * 132) / 512, areas.stern);
  return { art, material, badge };
}
// All that stands on the deck but the house, the funnel and the load, and the anchors at the bow.
// The boxes wait in the batch for the flush() of build().
function deckGear(d, fleet) {
  const { bow, centre: z } = d,
    f = hullForm(d),
    fore = deckY + f.rise,
    // Half the breadth of the deck at x
    side = (x) => halfBreadth(d, x);
  // Lashing bridges at both ends of every loaded bay, taller on the larger ships
  const cols = new Map();
  for (const s of d.stacks) {
    const c = cols.get(s.col) || { x: s.x, from: s.z, to: s.z };
    c.from = Math.min(c.from, s.z);
    c.to = Math.max(c.to, s.z);
    cols.set(s.col, c);
  }
  const { length } = f,
    floors = length < 255 ? 1 : length < 345 ? 2 : length < 385 ? 3 : 4,
    h = floors * tier;
  for (const col of new Set([...cols.keys()].flatMap((c) => [c, c + 1]))) {
    const near = [cols.get(col - 1), cols.get(col)].filter(Boolean),
      x = cols.has(col) ? cols.get(col).x - bay / 2 : cols.get(col - 1).x + bay / 2,
      edge = side(x + 0.3) - 0.3,
      a = Math.max(z - edge, ...near.map((c) => c.from - 1.2)),
      b = Math.min(z + edge, ...near.map((c) => c.to + 1.2));
    for (let k = 1; k <= floors; k++) {
      box(x, deckY + k * tier, (a + b) / 2, 0.56, 0.18, b - a, fleet.lash);
      box(x, deckY + k * tier + 1, (a + b) / 2, 0.08, 0.08, b - a, 0xd9b13c);
    }
    const posts = Math.max(1, Math.round((b - a) / 5.4));
    for (let k = 0; k <= posts; k++) {
      const u = a + ((b - a) * k) / posts,
        end = k === 0 || k === posts;
      box(x, deckY + (h + 1) / 2, u, end ? 0.6 : 0.3, h + 1, end ? 0.5 : 0.24, fleet.lash);
    }
  }
  // Handrail along the side, up to the bulwark
  for (let x = d.stern; x < f.wall - f.ramp; x += 6.4)
    for (const s of [-1, 1]) {
      const [a, b] = [x, x + 6.4].map((u) => [u, 7.4, z + s * (side(u) - 0.08)]);
      beam(a, b, 0.08, white);
      box(a[0], 6.85, a[2], 0.08, 1.1, 0.08, white);
    }
  // Breakwater with its stiffeners, windlasses, chains and foremast
  const wall = 2 * side(f.wall) - 1,
    high = f.rise + (f.giant ? 3 : 4.4);
  // The deckhouse or the wind deflector take the place of the breakwater.
  if (d.house !== "bow" && !d.shield) {
    box(f.wall, deckY + high / 2, z, 0.35, high, wall, fleet.shield ?? fleet.lash);
    for (let u = 1.5; u < wall / 2; u += 3)
      for (const s of [-1, 1])
        beam3(
          [f.wall, deckY + high - 0.4, z + s * u],
          [f.wall + 1.8, fore, z + s * u],
          0.16,
          0.5,
          fleet.shield ?? fleet.lash,
        );
  }
  for (const s of [-1, 1]) {
    const w = z + s * Math.min(4, d.beam * 0.12);
    if (!d.cowl) {
      box(bow - 11, fore + 1.1, w, 2.2, 1.7, 2.2, dark, null, cylinder).rotation.x = Math.PI / 2;
      box(bow - 11, fore + 1.1, w + s * 1.8, 1.8, 2, 1.8, steel, null, cylinder).rotation.x =
        Math.PI / 2;
      box(bow - 11, fore + 0.3, w + s * 0.8, 2.6, 0.6, 4.6, dark);
      beam([bow - 10.5, fore + 0.9, w], [bow - 6.5, fore + 0.2, w + s * 0.6], 0.3, rust);
    }
    // Anchor in its bolster on the flare
    const x = bow - (f.giant ? 13 : 9.5),
      y = 3.4,
      // Half the breadth of the hull u metres ahead of the anchor, at height h
      out = (u, h = y) => breadthAt(d, h, x + u),
      turn = Math.atan2(-s * (out(1) - out(-1)), 2);
    // Box u metres ahead of the anchor, at height v and off metres out, turned along the plating
    const plate = (u, v, off, ...rest) => {
      const m = box(x + u, v, z + s * (out(u, v) + off), ...rest);
      m.rotation.y = turn;
      return m;
    };
    plate(0, y + 0.3, -0.5, 2.7, 2.3, 2.7, fleet.hull, null, globe);
    plate(0, y - 0.6, 0.45, 0.4, 2, 0.35, rust);
    plate(0, y - 1.5, 0.6, 2.4, 0.5, 0.6, rust);
    for (const u of [-1, 1]) plate(u, y - 0.9, 0.65, 0.4, 1.5, 0.35, rust);
  }
  // Mooring winches on the free deck at the stern
  for (const s of d.house === "aft" ? [-1] : [-1, 1])
    for (const u of [0.18, 0.32]) {
      const w = z + s * u * d.beam;
      box(d.stern + 3, 7.3, w, 1.5, 2.2, 1.5, steel, null, cylinder).rotation.x = Math.PI / 2;
      box(d.stern + 3, 6.6, w, 1.9, 0.6, 2.8, dark);
    }
  // A bridge at the bow has its lights on its own mast.
  if (d.house === "bow") return;
  const mast = bow - 7,
    tint = fleet.mast ?? white;
  box(mast, fore + 4.5, z, 0.95, 9, 0.95, tint, null, cylinder);
  box(mast, fore + 9, z, 2.4, 0.2, 2.8, tint);
  box(mast, fore + 9.9, z, 2.4, 0.07, 2.8, tint);
  box(mast, fore + 11.5, z, 0.4, 5, 0.4, tint);
  box(mast, fore + 14, z, 0.38, 0.5, 0.38, lamps);
}
// Places where the mooring lines leave the ship, at the openings of the plating.
const fairleads = (d) => [
  [d.stern + 4.8, 4.2],
  [d.bow - 10, deckY + hullForm(d).rise - 0.9],
];
// Mooring lines leave from the quay side of the hull.
function mooring(d, ship) {
  for (const [k, [end, y]] of fairleads(d).entries())
    for (const u of [-1, 1]) {
      const x = end + u * 1.5,
        at = d.centre - breadthAt(d, y, x) - 0.05,
        b = k ? ship.to : ship.from;
      beam([x, y, at], [b.x, 0.7, -0.75 + u * 0.2], 0.15, 0xc3aa82);
    }
}
// Boxes that the follow camera must not enter, at the berth.
export function volumes(d) {
  const tall = new Map();
  for (const s of d.stacks) {
    const c = tall.get(s.x) || { from: s.z, to: s.z, levels: 0 };
    c.from = Math.min(c.from, s.z);
    c.to = Math.max(c.to, s.z);
    c.levels = Math.max(c.levels, s.levels);
    tall.set(s.x, c);
  }
  // A box for each bay with load, [x0, y0, z0, x1, y1, z1] in the axes of the design, from the
  // level of the quay to the top of its tallest stack
  const list = [...tall].map(([x, c]) => [
    x - 6.1,
    0,
    c.from - 1.3,
    x + 6.1,
    topOf(c.levels),
    c.to + 1.3,
  ]);
  // The bays of the bridge and the funnel up to both sides, as they stand between the containers. In a
  // corner of the stern the funnel only takes its place.
  for (const x of d.funnels === "corner" ? [d.bridge] : new Set([d.bridge, d.funnel]))
    list.push([x - 5, 0, d.centre - d.beam / 2, x + 5, d.eye + 2, d.centre + d.beam / 2]);
  for (const { x, z, long, wide, from, to } of [...funnelParts(d), ...gearParts(d)])
    list.push([x - long / 2, from, z - wide / 2, x + long / 2, to, z + wide / 2]);
  // What rises over the bow, in slices that narrow with it
  const wall = coverFrom(d);
  for (let i = 0; wall !== null && i < 3; i++) {
    const [a, b] = [i, i + 1].map((k) => wall + ((d.bow - wall) * k) / 3),
      side = halfBreadth(d, a);
    list.push([a, 0, d.centre - side, b, coverAt(d, a), d.centre + side]);
  }
  return list;
}
// The ship itself, without its cargo. `plating` draws its hull.
export function build(ship, fleet, plating = hull) {
  const d = ship.design,
    body = group();
  plating(d, fleet, body);
  deckhouse(d, fleet);
  deckGear(d, fleet);
  cranes(d);
  const { art, material, badge } = lettering(d, ship, fleet);
  funnel(d, fleet, badge, art);
  art.build(material, body);
  flush(body);
  return body;
}
// The ships in sight. Each one is built when it comes and taken down when it has gone.
export const vessels = [];
// Their volumes for the follow camera
export const hulls = [];
const perShip = 4000; // more containers than any of them has on deck
// Builds a ship with its load and its mooring lines, some 15 draw calls. Its containers get numbers
// of their own: `perShip` for each ship, with room for 12 ships at each berth.
function make(berth, ship) {
  const d = ship.design,
    body = build(ship, fleets[ship.line]),
    cargo = group(body),
    ropes = group(body);
  mooring(d, ship);
  flush(ropes);
  const first = firsts.deck / 8 + perShip * (12 * berth.index + berth.ships.indexOf(ship));
  let more = d.load.length; // the second ones of 20 ft take their numbers after the rest
  for (const [k, c] of d.load.entries()) {
    const { x, y, z, line, feet } = c,
      add = (at, n) => container(at, y, z, line, null, ship.vessel, first + n, false, feet);
    if (feet === 20) {
      add(x + half, k);
      add(x - half, more++);
    } else add(x, k);
  }
  flush(cargo);
  const base = volumes(d),
    solids = base.map((b) => [...b]);
  hulls.push(...solids);
  return { ship, body, cargo, ropes, base, solids };
}
// Takes a ship off the scene, with all that was made only for it.
export function dismantle(body) {
  body.removeFromParent();
  // Instances free what is only theirs, never a geometry that they share. The skins of the containers
  // are shared too. The cranes of the cargo view also free geometry and textures of the terminal,
  // which three.js uploads again on the next frame.
  body.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    else o.geometry?.dispose();
    if (o.material?.map && !palettes.includes(o.material)) {
      o.material.map.dispose();
      o.material.dispose();
    }
  });
}
// Where a point of a ship is now, such as a container on board.
export function aboard({ pose, body }, p) {
  const at = place(pose, p.x, p.z);
  return new T.Vector3(at.x, p.y + body.position.y, at.z);
}
// Runs on every frame, with t in seconds since 1970: builds the ships that come into sight, takes
// down the ones that have gone, whose pose stays null for whoever follows them, and moves the rest.
// With real ships there are no berths and it does nothing.
export function updateShips(t) {
  const seen = new Map();
  for (const berth of port.berths)
    for (const pose of shipsAt(port, berth, t)) seen.set(shipOf(berth, pose.call), { berth, pose });
  for (const [i, v] of [...vessels.entries()].reverse()) {
    if (seen.has(v.ship)) continue;
    v.pose = null;
    dismantle(v.body);
    vessels.splice(i, 1);
    hulls.splice(0, Infinity, ...hulls.filter((b) => !v.solids.includes(b)));
  }
  for (const [ship, { berth, pose }] of seen) {
    let v = vessels.find((o) => o.ship === ship);
    if (!v) {
      v = make(berth, ship);
      vessels.push(v);
    }
    v.pose = pose;
    v.cargo.visible = storage.visible;
    const { x, z, angle } = pose,
      { body } = v,
      moored = pose.state === "moored";
    body.rotation.y = angle;
    body.position.set(x, moored ? 0 : 0.06 * Math.sin(t * 0.7 + berth.index), z);
    v.ropes.visible = moored;
    if (v.at === x && v.side === z && v.turned === angle) continue;
    v.at = x;
    v.side = z;
    v.turned = angle;
    for (const [i, b] of v.base.entries()) v.solids[i].splice(0, 6, ...boxIn({ x, z, angle }, b));
  }
}
