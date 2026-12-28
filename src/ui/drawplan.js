import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { besides } from "../model/circuit.js";
import { coastOf } from "../model/coast.js";
import { inkOn } from "../model/colours.js";
import { elbowOf, pointOn, roadBox, wayOf } from "../model/drawing.js";
import { codeOf } from "../model/fleet.js";
import { aside, fences, spots } from "../model/gates.js";
import { boot, deckY, funnelParts, gearParts, keel, rim, stemAt } from "../model/hull.js";
import { craneColumns, draw, limits, preset, terminal } from "../model/layout.js";
import { noise } from "../model/noise.js";
import { cityOf, outskirts } from "../model/outskirts.js";
import { frameOf } from "../model/polygon.js";
import { crossovers, roundPoint } from "../model/rail.ts";
import { lanes, yardPoint } from "../model/railyard.ts";
import { shipDesign, box as steel, water } from "../model/stowage.js";
import { linksOf } from "../model/trainroad.js";
import { wayBoxes } from "../model/ways.js";
import { brush, farFirst } from "./planbrush.js";
import { building } from "./planbuildings.js";
import { gateway, sts, trains, trees, zone } from "./planpieces.js";
import { block, funnelPaint, hullPaint, keep, paint, ship } from "./planstacks.js";
import { fitted, sight } from "./planview.js";
import { control, roadsOutside, waiting } from "./planways.js";

// The 2D plan. The editor and the assistant share it. Its dimensions go in magenta, as on a nautical chart.
export const ink = {
  water: "#a4cfe0",
  land: "#cbd9ac",
  yard: "#eceae2",
  road: "#9ba7ae",
  lane: "#b3bdc2",
  cold: "#8fd0ff", // racks of the reefers
  danger: "#ff8a1f", // around the dangerous goods
  crane: "#f05222",
  gate: "#0b7d6f",
  rail: "#4d5a63",
  mark: "#a01c68", // dimensions and selection
  text: "#142d40",
  fault: "#d9472b",
  doubt: "#e0a11b",
};
// Blocks by the way they work, and zones by their use
export const modeInk = { manual: "#1f5b73", remote: "#8a5a00", auto: "#5a3d91" };
export const zoneInk = {
  apron: "#a5b0b6",
  empties: "#a9b7a0",
  building: "#8d9ba3",
  parking: "#c3c9cf",
  reefer: "#9cc3dc",
  imo: "#e3b98a",
};
const shade = "rgba(12, 26, 38, 0.24)",
  white = "#ffffffd9";
// Metres or square metres written as in the language of the page
const many = (v) => Math.round(v).toLocaleString(locale, { useGrouping: "always" });

// The quays of a terminal, as { frame, length, berth, name }. A plan without a chain has one or two.
export const quaysOf = (G) =>
  G.stretches ?? [
    { frame: { x: -G.half, z: 0, angle: 0 }, length: 2 * G.half + (G.side ? 45 : 0), berth: true },
    ...(G.side
      ? [
          {
            frame: { x: G.half + 45, z: 0, angle: Math.PI / 2 },
            length: G.side.length,
            berth: true,
          },
        ]
      : []),
  ];

// Water with some waves, and the ground that is around the terminal
function surroundings(p, G) {
  const { g, px } = p,
    { half, shore, city } = G,
    { fence } = G.gate,
    { bridges: avenues } = G,
    [gx] = avenues,
    [left, right] = [-half - 14, half + (G.side ? 59 : 14)],
    // The crest of each wave, as [x, part of the way from the city to the open sea, half of its length]
    waves = keep(`olas|${half}`, () =>
      Array.from({ length: 520 }, (_, i) => [
        (noise("ola", i) - 0.5) * (2 * half + 1300),
        noise(i, "ola"),
        3 + 3 * noise("alto", i),
      ]),
    ),
    // Where the ground goes over the water, the waves are under it.
    rocks = keep(["rocas", left, right, avenues].join("|"), () =>
      Array.from({ length: Math.round((right - left) / 3.2) }, (_, i) => [
        left + 3.2 * i,
        1.2 * noise(i, "roca") - 1,
        1.3 + noise("roca", i),
      ]).filter(([x]) => avenues.every((u) => Math.abs(x - u) > 11)),
    );
  g.strokeStyle = "#ffffff70";
  g.lineWidth = Math.max(0.5, 1.1 * px);
  g.beginPath();
  for (const [x, part, s] of waves) {
    const z = shore - 420 + part * (960 - shore);
    g.moveTo(x, z);
    g.quadraticCurveTo(x + s / 2, z - s * 0.45, x + s, z);
    g.quadraticCurveTo(x + 1.5 * s, z + s * 0.45, x + 2 * s, z);
  }
  g.stroke();
  // The shallows along the quays
  g.strokeStyle = "#ffffff24";
  g.lineJoin = "round";
  for (const wide of [76, 44, 20]) {
    g.lineWidth = wide;
    g.beginPath();
    for (const [x, z] of G.line) g.lineTo(x, z);
    g.stroke();
  }
  g.lineJoin = "miter";
  // The mainland: the city behind the water, with its seafront and its blocks where the 3D scene has them,
  // and on the left the coast with its beach
  const { cx, wide } = cityOf(G),
    [from, to] = [cx - wide / 2, cx + wide / 2];
  p.flat([-9999, -9999, 9999, city], ink.land);
  p.flat([from, city - 430, to, city], "#bcc4c0");
  p.flat([from, city - 7, to, city], "#ddd2ba");
  g.fillStyle = "#dcddd3";
  g.beginPath();
  for (let x = 45; x < wide; x += 76)
    for (const at of [gx - x, gx + x].filter((v) => avenues.every((u) => Math.abs(v - u) > 44)))
      for (let r = 0; r < 6 && at > from + 35 && at < to - 35; r++)
        g.rect(at - 31, city - 69 - 64 * r, 62, 50);
  g.fill();
  const land = coastOf(G),
    beach = keep(["costa", left, shore, city, G.west].join("|"), () =>
      Array.from({ length: 81 }, (_, i) => city - 60 + (i * (170 - city)) / 80).map((z) => [
        land(z),
        z,
      ]),
    );
  for (const [inland, color] of [
    [0, "#e6dcb8"],
    [16, ink.land],
  ])
    p.shape(
      [[-9999, city], ...beach.map(([x, z]) => [x - inland, Math.max(z, city)]), [-9999, 110]],
      color,
    );
  p.flat([left, shore, right, fence], ink.land);
  roadsOutside(p, G, [left, right], ink.road, white);
  // Rocks where the grass meets the water
  g.fillStyle = "#8d979b";
  g.beginPath();
  for (const [x, z, r] of rocks) {
    g.moveTo(x + r, shore + z);
    g.arc(x, shore + z, r, 0, 7);
  }
  g.fill();
}
// Ground of the terminal, up to the edge of its quays, with the rails of their cranes
function ground(p, G) {
  const { g, px } = p,
    { half } = G,
    [a, b, c, d] = frameOf(G.land);
  p.shape(G.land, ink.yard);
  if (G.side) {
    // Its road, from the apron to 24 m before the end of this quay, and its links with the yard
    p.flat([half + 10.5, 24 - G.side.length, half + 23.5, G.apronZ + G.R / 2], ink.road);
    for (const x of G.side.links)
      p.flat([half - 5, -x - G.R / 2, half + 11, G.R / 2 - x], ink.road);
  }
  // Joints of its slabs, every 10 m from close by
  const slab = px < 0.4 ? 10 : 50;
  g.strokeStyle = "#dbd8cd";
  g.lineWidth = Math.max(0.12, 0.8 * px);
  g.save();
  g.beginPath();
  for (const q of G.land) g.lineTo(...q);
  g.clip();
  g.beginPath();
  for (let x = Math.ceil(a / slab) * slab; x < c; x += slab) {
    g.moveTo(x, b);
    g.lineTo(x, d);
  }
  for (let z = Math.ceil(b / slab) * slab; z < d; z += slab) {
    g.moveTo(a, z);
    g.lineTo(c, z);
  }
  g.stroke();
  g.restore();
  for (const { frame, length, berth } of quaysOf(G))
    p.within(frame, () => {
      if (p.lean) p.prism([0, -1.4, length, 0], -2.6, 0, "#8a8b84", "#a9aaa2");
      p.flat([0, -1.4, length, 0], "#8a8b84");
      if (!berth) return;
      p.flat([0, -2.3, length, -1.8], "#e2b33c");
      for (const v of [-3.4, -17]) p.flat([0, v - 0.25, length, v + 0.25], "#8f979a");
      if (px > 2) return;
      // Fenders, in the water
      g.fillStyle = "#33424c";
      g.beginPath();
      for (let u = 8; u < length - 4; u += 16) g.rect(u - 0.9, 0, 1.8, 1.7);
      g.fill();
    });
}
// The streets with their lines, which stop at the crossings
function streets(p, G) {
  const { g, px } = p,
    { h, v, o } = G.roads,
    all = [...h, ...v, ...o];
  // Paving of all of them, `more` metres past their edges
  const pave = (color, more) => {
    const wider = (r) => ({ ...r, width: r.width + 2 * more });
    for (const [a, b, c, d] of [...h, ...v].map(roadBox))
      p.flat([a - more, b - more, c + more, d + more], color);
    for (const r of o) {
      const [dx, dz] = r.way,
        out = r.width / 2 + more,
        [[a, b], [c, d]] = [r.lo, r.hi].map((u) => pointOn(r, u));
      p.shape(
        [
          [a - out * dz, b + out * dx],
          [c - out * dz, d + out * dx],
          [c + out * dz, d - out * dx],
          [a + out * dz, b - out * dx],
        ],
        color,
      );
      for (const c of r.cross)
        if (c.elbow) p.shape(elbowOf(wider(r), { ...c, road: wider(c.road) }), color);
    }
  };
  pave("#d6d8d3", 0.8);
  pave(ink.road, 0);
  const line = (r, side, from, to) => {
    if (r.way) {
      const [dx, dz] = wayOf(r);
      for (const [i, u] of [from, to].entries()) {
        const [x, z] = pointOn(r, u);
        g[i ? "lineTo" : "moveTo"](x - side * dz, z + side * dx);
      }
      return;
    }
    const v = r.at + side;
    if (r.axis === "h") {
      g.moveTo(from, v);
      g.lineTo(to, v);
    } else {
      g.moveTo(v, from);
      g.lineTo(v, to);
    }
  };
  for (const middle of [false, true]) {
    g.strokeStyle = middle ? white : "#ffffff9c";
    g.lineWidth = middle ? Math.max(0.35, 0.8 * px) : Math.max(0.2, 0.5 * px);
    g.setLineDash(middle ? [5, 5] : []);
    g.beginPath();
    for (const r of all) {
      if (middle && r.flow) continue;
      // From one crossing to the next
      let from = r.lo;
      for (const c of [...r.cross, null]) {
        const to = c ? c.at - c.width / 2 : r.hi;
        if (to - from > 4)
          for (const side of middle ? [0] : [0.9 - r.width / 2, r.width / 2 - 0.9])
            line(r, side, from + (middle ? 2 : 0), to - (middle ? 2 : 0));
        if (c) from = c.at + c.width / 2;
      }
    }
    g.stroke();
  }
  g.setLineDash([]);
  // Arrows along the ones of one way, between one crossing and the next
  for (const r of all) {
    if (!r.flow) continue;
    let from = r.lo;
    for (const c of [...r.cross, null]) {
      const to = c ? c.at - c.width / 2 : r.hi,
        many = Math.floor((to - from) / 34);
      for (let k = 0; k < many; k++) {
        const u = from + ((k + 0.5) * (to - from)) / many,
          [x, z] = pointOn(r, u),
          [dx, dz] = wayOf(r).map((v) => v * r.flow);
        p.within({ x, z, angle: Math.atan2(-dz, dx) }, () => {
          p.flat([-8, -0.9, 2, 0.9], white);
          p.shape(
            [
              [8, 0],
              [1.5, -3.6],
              [1.5, 3.6],
            ],
            white,
          );
        });
      }
      if (c) from = c.at + c.width / 2;
    }
  }
}
// Middle of each lane of a gate
const lanesOf = ({ x, lanes: many }) =>
  [-1, 1].flatMap((d) => Array.from({ length: many }, (_, k) => x + d * (10 + 10 * k)));
// The ground of the gates, with their lanes and, if there is one, the exchange with the shuttles
function gateGround(p, G) {
  const { g } = p;
  for (const gate of G.gates) {
    const { x: gx, portal, width, rear } = gate;
    p.flat([gx - G.R / 2, portal, gx + G.R / 2, rear], ink.road);
    p.flat([gx - width / 2, portal - 60, gx + width / 2, portal + 24], ink.road);
    // Lanes with their arrows: in on the left of the plan and out on the right
    for (const x of lanesOf(gate)) {
      const s = x < gx ? 1 : -1;
      for (const e of [-3.6, 3.6])
        p.flat([x + e - 0.14, portal - 46, x + e + 0.14, portal + 18], "#ffffffb0");
      for (const z of [portal - 47, portal + 14]) {
        p.flat([x - 0.35, z - 3, x + 0.35, z + 3], white);
        p.shape(
          [
            [x, z + 4.4 * s],
            [x - 1.5, z + 1.6 * s],
            [x + 1.5, z + 1.6 * s],
          ],
          white,
        );
      }
    }
  }
  if (!G.exchange) return;
  // The bays, the aisle and the fence of the shuttles
  const { boxes, at, bays } = G.exchange;
  for (const box of boxes) p.flat(box, ink.lane);
  const a = at(3, 34),
    b = at(spots.tip - 3, -44);
  p.flat(
    [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)],
    ink.road,
  );
  for (const [i, v] of bays.entries()) {
    const [m, n] = [at(spots.tip, v), at(spots.mouth, v)].map((q) => q.x).sort((q, r) => q - r),
      { z } = at(0, v);
    p.flat([m, z - 1.9, n, z + 1.9], "#8f9ba2");
    for (const e of [-2.6, 2.6]) p.flat([m, z + e - 0.4, n - 8, z + e + 0.4], "#e8e6dd");
    p.write(String(i + 1), at(spots.tip + 4, v).x, z, { size: 10, color: "#fff", space: 9 });
  }
  g.strokeStyle = ink.text;
  g.lineWidth = Math.max(0.3, p.px);
  g.beginPath();
  for (const [first, ...rest] of fences(G)) {
    g.moveTo(...first);
    for (const q of rest) g.lineTo(...q);
  }
  g.stroke();
}
// The tracks with their bed, and the ground that their cranes take
function tracks(p, G) {
  const { g } = p,
    { end, curve, trackZ, radius, lineX, dir, yard, tunnel } = G.rail;
  if (yard) {
    // Stack and truck lanes, under the cantilever of the cranes
    const [a, b] = yard.runway.map((u) => end + dir * u).sort((m, n) => m - n);
    p.flat([a, trackZ[0] + 6, b, trackZ[0] + 18], "#8d999f");
    p.flat([a, trackZ[0] + lanes[0] - 2, b, trackZ[0] + lanes[1] + 2], ink.road);
    // The slip roads to its street
    const { from, to, over, z, road, d } = linksOf(G) ?? {};
    for (const [x, e] of road
      ? [
          [from, -d],
          [to, d],
        ]
      : []) {
      const [u, v] = [-3.4, over - road.width / 2],
        at = (w, side) => [x + e * w + side, z + w];
      p.shape([at(u, -7.6), at(v, -7.6), at(v, 7.6), at(u, 7.6)], ink.road);
    }
  }
  // Draws a track from its end to where it goes underground
  const main = (k, z) => {
    g.moveTo(end, z);
    if (!yard) {
      g.lineTo(curve.x, z);
      g.arc(curve.x, curve.z, radius[k], Math.PI / 2, dir < 0 ? Math.PI : 0, dir > 0);
      return g.lineTo(lineX[k], tunnel);
    }
    // In steps of 6 m along the ladder and the curve
    const { cuts } = yard.paths[k];
    for (let u = cuts[0]; u < cuts[5]; u += 6) {
      const q = yardPoint(G.rail, k, u);
      g.lineTo(q.x, q.z);
    }
    const last = yardPoint(G.rail, k, cuts[5]);
    g.lineTo(last.x, last.z);
    g.lineTo(last.x, tunnel);
  };
  // Run-around route: only its crossovers, unless it has a track of its own
  const round = (k) => {
    const [near, far] = crossovers(G.rail, k);
    for (const [from, to] of G.rail.spur ? [[near[0], far[1]]] : [near, far])
      for (let q = from; q <= to; q += 2) {
        const at = roundPoint(G.rail, k, q);
        if (q === from) g.moveTo(at.x, at.z);
        else if (at.z >= tunnel) g.lineTo(at.x, at.z);
      }
  };
  for (const [width, tint, dash] of [
    [4.6, "#cfc8b8", []],
    [2.7, "#8b8577", [0.5, 1.1]], // sleepers, which are only seen from close by
    [Math.max(1.5, 1.4 * p.px), ink.rail, []],
    [Math.max(0.9, 0.5 * p.px), "#cfc8b8", []],
  ]) {
    if (dash.length && p.px > 0.8) continue;
    g.lineWidth = width;
    g.strokeStyle = tint;
    g.setLineDash(dash);
    g.beginPath();
    for (const [k, z] of trackZ.entries()) {
      main(k, z);
      if (!yard) round(k);
    }
    g.stroke();
  }
  g.setLineDash([]);
}

// The streets of the staff with their barriers, the gardens and the paths beside them, and the fence that
// keeps them apart from the yard
function staffGround(p, { streets, lawns, paths, doors, fences: rails }, fence) {
  const { g, px } = p;
  for (const box of lawns) p.flat(box, "#bfd29a");
  for (const [color, wide] of [
    ["#d6d8d3", 10],
    [ink.road, 6],
  ]) {
    [g.strokeStyle, g.lineWidth, g.lineJoin] = [color, wide, "round"];
    g.beginPath();
    for (const { points } of streets) {
      g.moveTo(...points[0]);
      for (const q of points.slice(1)) g.lineTo(...q);
    }
    g.stroke();
  }
  g.lineJoin = "miter";
  for (const path of paths) {
    for (const box of wayBoxes(path)) p.flat(box, "#d6d8d3");
    const [a, b, c, d] = path.crossing ?? [0, 0, 0, 0],
      along = path.points.at(-1)[1] === (b + d) / 2;
    for (let u = 0.5; u < (along ? c - a : d - b); u += 1)
      p.flat(along ? [a + u, b, a + u + 0.5, d] : [a, b + u, c, b + u + 0.5], white);
  }
  g.strokeStyle = ink.text;
  g.lineWidth = Math.max(0.3, 0.8 * px);
  g.beginPath();
  for (const [a, b, c, d] of rails) {
    g.moveTo(a, b);
    g.lineTo(c, d);
  }
  g.stroke();
  for (const x of doors) p.flat([x - 3, fence - 5.4, x + 3, fence - 4.6], ink.fault);
}

// The pre-gates of a terminal: the ones by a bridge and those of the plan, which have a number
const controlsOf = (G) => [
  ...G.bridges.flatMap((x) => {
    const gates = G.gates.filter((o) => o.pregate && o.bridge === x);
    return gates.length ? [{ x, z: gates[0].pregate, h: [0, 1], gates }] : [];
  }),
  ...G.pregates,
];
// All that stands on a terminal, once for each one: `on`, by the ground, and `over`, what flies over it, with
// what is `around` it
const sets = new WeakMap();
function piecesOf(G) {
  if (sets.has(G)) return sets.get(G);
  const { plan } = G,
    { x, portal, width } = G.gate,
    yard = plan.colours?.yard ?? ink.crane, // also for the cranes of the trains
    quay = plan.colours?.sts ?? ink.crane,
    idle = "#8b979c",
    around = outskirts(G),
    { staff } = around,
    // The side quay keeps its cranes without a ship.
    side = { frame: { x: G.half + 45, z: 0, angle: Math.PI / 2 } },
    cranes = [
      ...G.cranes.map((c) => sts(c, c.on ? quay : idle)),
      ...(G.side?.cranes ?? []).map((u) => sts({ x: u, ship: side }, idle)),
    ],
    all = [
      ...(G.rail ? trains(G.rail, yard) : []),
      ...G.gates.flatMap((o) => gateway(o, lanesOf(o), ink.gate)),
      ...controlsOf(G).map((o) => control(o, ink.gate, ink.road)),
      ...around.waits.map((o) => waiting(o, ink.road)),
      // The offices at both sides of the first gate
      ...(G.offices ?? []).map((d) =>
        building({
          ...{ x: x + d * (width / 2 + 38), z: portal + 3, w: 60, d: 47, h: 15 },
          ...{ style: plan.offices, back: true },
        }),
      ),
      // The front of a building looks to the street of the staff that comes to it.
      ...plan.zones.map((o, i) =>
        zone(
          {
            ...{ ...o, back: staff.streets.some((s) => s.zone === i && s.turn) },
            park: staff.parks.find((p) => p.zone === i),
          },
          ink,
        ),
      ),
      ...G.blocks.map((b) => block(b, { tint: modeInk[b.mode], color: yard, inks: ink })),
      ...G.berths.map(ship),
      ...cranes,
    ],
    made = {
      ...{ all, around },
      on: all.filter((o) => !o.over),
      over: [...all.filter((o) => o.over), ...cranes.map((o) => o.air)],
      sorted: new Map(),
    };
  sets.set(G, made);
  return made;
}
// What a block or a zone of the plan looks like on its own, in the middle of the terminal
export function sample(kind, one) {
  if (kind === "zones") return [zone({ ...one, x: 0, z: 0 }, ink)];
  const G = terminal({ ...draw(preset()), roads: [], zones: [], blocks: [{ ...one, x: 0, z: 0 }] });
  return G.blocks.map((b) => block(b, { tint: modeInk[b.mode], color: ink.crane, inks: ink }));
}
// Draws a few pieces of sample() with the context of drawPlan(), around a point in metres
export function drawSample(g, list, { x = 0, z = 0, ...look }) {
  const p = brush(g, look);
  p.within({ x, z, angle: 0 }, () => {
    for (const o of list) o.ground?.(p);
    for (const o of list) o.shade?.(p);
    p.shadows(shade);
    for (const o of p.lean ? farFirst(list, look.up) : list) o.solid(p);
  });
}
// An image of w by h pixels of CSS, as its address, of what `paint` draws in a box on the ground, seen
// from a corner. `high` is the height of the tallest thing there.
function picture(w, h, box, high, paint) {
  const canvas = document.createElement("canvas"),
    g = canvas.getContext("2d"),
    view = fitted(box, [w, h], { turn: -0.45, tilt: 0.8, high, room: 3 }),
    { matrix, up } = sight(view, [w, h]);
  [canvas.width, canvas.height] = [2 * w, 2 * h];
  g.setTransform(...matrix(2));
  paint(g, { px: 1 / view.k, ratio: 2, up });
  return canvas.toDataURL();
}
// Picture of a block or a zone on its own
export function portrait(kind, one, w, h) {
  const list = sample(kind, one),
    box = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...list.map((o) => o.box[i])));
  return picture(w, h, box, Math.max(...list.map((o) => o.high)), (g, look) =>
    drawSample(g, list, look),
  );
}
// Picture of a ship at sea from the side, with its stern on the left. The longest one takes the whole
// width and the rest go at the same scale. `line` is only for the ones of a single carrier.
export function silhouette({ length, model, line }, w, h) {
  const canvas = document.createElement("canvas"),
    g = canvas.getContext("2d"),
    plain = "#4a5d6a", // of the ships that any carrier may have
    color = hullPaint[line] ?? plain,
    d = shipDesign({
      ...{ length, model, line: line ?? 6, stern: 0, bow: length, x: length / 2, vessel: "" },
      columns: craneColumns(length, 1, model),
    }),
    k = (2 * w) / (limits.shipLength[1] + 4),
    fill = (x, y, long, high) => g.fillRect(x, y, long, high),
    part = (p) => fill(p.x - p.long / 2, p.from, p.long, p.to - p.from);
  [canvas.width, canvas.height] = [2 * w, 2 * h];
  g.setTransform(k, 0, 0, -k, 2 * k, 2 * h + keel * k);
  g.fillStyle = "#d3e6ee";
  fill(-2, keel, limits.shipLength[1] + 4, 99);
  g.fillStyle = "#f4f6f5";
  fill(d.bridge - 4.5, deckY, 9, d.eye + 2 - deckY);
  for (const p of gearParts(d)) part(p);
  const [casing, ...stacks] = funnelParts(d);
  part(casing);
  for (const p of stacks) {
    g.fillStyle = funnelPaint[line] ?? plain;
    part(p);
    g.fillStyle = color;
    part({ ...p, from: p.to - 1.6 });
  }
  // The hull with its red bottom
  for (const [bottom, tint] of [
    [keel, "#8e3b30"],
    [boot, color],
  ]) {
    g.fillStyle = tint;
    g.beginPath();
    g.lineTo(d.stern, bottom);
    for (let y = bottom; y < deckY; y += 0.5) g.lineTo(stemAt(d, y).x, y);
    for (const point of rim(d)) g.lineTo(...point);
    g.fill();
  }
  // Of its containers, the ones nearest to the eye
  const near = new Map();
  for (const c of d.load) {
    const at = `${c.x} ${c.y}`;
    if (!(near.get(at)?.z > c.z)) near.set(at, c);
  }
  for (const { x, y, line } of near.values()) {
    g.fillStyle = paint[line];
    fill(x - steel.length / 2, y - steel.height / 2, steel.length, steel.height - 0.3);
  }
  g.fillStyle = ink.water;
  fill(-2, keel, limits.shipLength[1] + 4, water - keel);
  return canvas.toDataURL();
}
// Picture of a whole terminal, from its fence to the ships
export const panorama = (G, w, h) =>
  picture(w, h, [-G.half, G.gate.fence, G.half + (G.side ? 100 : 0), 50], 20, (g, look) => {
    g.fillStyle = ink.water;
    g.fillRect(-9999, -9999, 19998, 19998);
    drawPlan(g, G, { ...look, texts: false, quick: true });
  });
// Draws a terminal. The context is already in metres. `px` is one CSS pixel in metres, for the texts and
// lines that keep their size on screen, `ratio` the pixels of the canvas in one of CSS, and `up` where a
// metre of height goes when the plan leans back. With `quick`, while the view changes, it leaves some
// details out. `album` keeps the pictures of the pieces.
export function drawPlan(
  g,
  G,
  { px = 1, ratio = 1, up = [0, 0], texts = true, quick, album } = {},
) {
  const p = brush(g, { px, ratio, up, quick }),
    { on, over, all, sorted, around } = piecesOf(G),
    { staff } = around,
    { width, height } = g.canvas ?? {},
    // Whether any of a piece, or of its shadow, is on the canvas
    seen = ({ box: [a, b, c, d], high }) => {
      const by = high / 2,
        [x0, y0, x1, y1] = p.reach([a - by, b - by, c + by, d + by], high);
      return !(x1 < 0 || y1 < 0 || x0 > width || y0 > height);
    },
    // Only the way in which it leans says what is behind what.
    way = up.map((v) => (Math.abs(v) < 0.02 ? 0 : Math.sign(v))),
    show = (list) => {
      for (const o of list) {
        if (!o.solid || !seen(o)) continue;
        if (album && o.key) album.put(p, o);
        else o.solid(p);
      }
    };
  if (p.lean && !sorted.has(way.join())) sorted.set(way.join(), farFirst(on, up));
  g.lineCap = "butt";
  surroundings(p, G);
  ground(p, G);
  streets(p, G);
  if (G.rail) tracks(p, G);
  gateGround(p, G);
  staffGround(p, staff, G.gate.fence);
  const near = all.filter(seen);
  for (const o of near) o.ground?.(p);
  for (const o of near) o.shade?.(p);
  p.shadows(shade);
  // The trees are a belt behind the terminal, seen from the quay.
  const eye = ({ box: [a, b, c, d] }) => -(a + c) * up[0] - (b + d) * up[1];
  album?.open();
  if (up[1] <= 0) trees(p, G, around);
  show(p.lean ? sorted.get(way.join()) : on);
  show(over.toSorted((a, b) => eye(a) - eye(b)));
  if (up[1] > 0) trees(p, G, around);
  album?.close();
  if (!texts) return;
  names(p, G);
  measures(p, G);
}
// The names of everything, over the plan
function names(p, G) {
  const { plan } = G,
    { px } = p,
    stsInk = plan.colours?.sts ?? ink.crane,
    plain = { size: 11.5, color: "#fff", back: "rgba(16, 32, 44, 0.8)", alone: true };
  for (const o of plan.zones)
    if (o.d > 20 * px)
      p.write(o.name.trim(), o.x, o.z, {
        ...{ ...plain, space: o.w - 2 },
        y: ["building", "empties", "reefer"].includes(o.use) ? o.h : 0,
      });
  for (const b of G.blocks) {
    // The one of a block clear of its crane, on the colour of the way it works. Both halves of one
    // with two cranes share it.
    const left = b.x - 8 - b.x0,
      right = b.x1 - b.x - 8,
      room = Math.max(left, right),
      middle = left > right ? b.x0 + left / 2 : b.x1 - right / 2;
    if ((b.twin && b.end > 0) || 3 * b.rows + 6 < 13 * px) continue;
    // The first place along it where there is no other name
    p.within({ ...b.frame, x: 0, z: 0 }, () =>
      [0, 0.32, -0.32, 0.16, -0.16].some((part) =>
        p.write(b.name.trim(), middle + part * room, b.lane + b.dir * (5 + 1.5 * b.rows), {
          ...{ ...plain, y: b.tiers * 2.64, size: px > 1.2 ? 9.5 : 11.5 },
          ...{ space: room, back: modeInk[b.mode] },
        }),
      ),
    );
  }
  const codes = new Set();
  for (const s of G.berths) {
    const code = codeOf(s.vessel, codes),
      // Writes on the hull, clear of the bow and the stern, if it fits
      say = (text) =>
        p.write(text, s.stern + s.length / 2, 37, {
          ...plain,
          y: 18,
          size: 12,
          space: s.length - 30,
        });
    codes.add(code);
    if (px < 2)
      p.within(
        s.frame,
        () =>
          say(`${code}, ${s.vessel}, ${s.length} m`) || say(`${code}, ${s.length} m`) || say(code),
      );
  }
  // The number of each crane, on the house of its machines
  for (const [i, c] of G.cranes.entries())
    p.within(c.ship.frame, () =>
      p.write(String(i + 1), c.x, -22.5, {
        ...{ y: 39, size: 11, space: 13, weight: 700 },
        color: c.on ? inkOn(stsInk) : "#fff",
      }),
    );
  // The ones besides the first have free ground on both sides, where a name may go on.
  for (const [i, { x, portal, width }] of G.gates.entries())
    p.write(G.gates.length > 1 ? t("Puerta {n}", { n: i + 1 }) : t("Puerta"), x, portal, {
      ...{ ...plain, y: 9, size: 12, space: width + (i && 2 * aside), back: ink.gate },
    });
  // Beside its road, on the side of the lanes that leave, which has nothing over it
  for (const o of controlsOf(G))
    p.write(
      o.index === undefined ? t("Pre-gate") : t("Pre-gate {n}", { n: o.index + 1 }),
      ...besides(o, -10 - (o.h[0] ? 12 : 44) * px),
      { ...plain, size: 12, back: ink.gate },
    );
  if (G.exchange)
    p.write(t("Intercambio"), G.exchange.at(spots.tip / 2, 0).x, G.exchange.at(0, -30).z, {
      ...{ size: 11, color: ink.text, space: 60 },
    });
}
// Dimensions of the site, each one with its text over its line: the length of each quay, in the water, and
// the depth, on the left of it all
function measures(p, G) {
  const { g, px } = p,
    { fence } = G.gate,
    // Whether there are ships on the left side of the terminal
    west = G.stretches?.some(
      (q) => q.berth && Math.sin(q.frame.angle) < -0.3 && q.frame.x === -G.half,
    ),
    // Metres from a quay to its line, clear of the ships and of their names
    gap = px < 2 ? Math.max(66, 37 + 20 * px) : 66,
    tick = 5 * px,
    side = -G.half - (west ? gap + 24 * px : 18 * px);
  g.strokeStyle = ink.mark;
  g.lineWidth = 1.25 * px;
  // A line with its two ends, along X or along Z
  const span = (ax, az, bx, bz) => {
    const [tx, tz] = az === bz ? [0, tick] : [tick, 0];
    g.beginPath();
    for (const [a, b, c, d] of [
      [ax, az, bx, bz],
      [ax - tx, az - tz, ax + tx, az + tz],
      [bx - tx, bz - tz, bx + tx, bz + tz],
    ]) {
      g.moveTo(a, b);
      g.lineTo(c, d);
    }
    g.stroke();
  };
  // Writes on a line of `long` metres, in the middle or where it covers no other text
  const say = (text, long, v = 0) =>
    [0.5, 0.3, 0.7, 0.14, 0.86].some((part) =>
      p.write(text, part * long, v, {
        ...{ size: 13, color: ink.mark, back: "#ffffffe6" },
        ...{ space: long, alone: true },
      }),
    );
  span(side, 0, side, fence);
  p.within({ x: side, z: 0, angle: Math.PI / 2 }, () => say(`${many(-fence)} m`, -fence));
  for (const { frame, length, berth, name } of quaysOf(G))
    p.within(frame, () => {
      const v = berth ? gap : 13 * px,
        long = `${many(length)} m`;
      if (berth) span(0, v, length, v);
      (name && berth && say(`${phrase(name)}, ${long}`, length, v)) || say(long, length, v);
    });
}
