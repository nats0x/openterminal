import * as T from "three";
import { shipsAt } from "../model/calls.js";
import { boxIn, place } from "../model/motion.js";
import { colors, lines } from "../model/sim.js";
import { bay, halfBreadth, tier, topOf } from "../model/stowage.js";
import { mark, shipMark } from "./brands.js";
import { container, storage } from "./containers.js";
import {
  beam,
  box,
  cylinder,
  dark,
  flush,
  group,
  mat,
  orange,
  paint,
  sign,
  steel,
  white,
} from "./kit.js";
import { port } from "./plan.js";
import { lamps } from "./stage.js";

const deckY = 6.3,
  ink = 0x17303f;
// Hull, funnel and wordmark of each carrier. Without a funnel colour it follows the hull.
const fleets = [
  { hull: 0x48a7ce, funnel: 0x48a7ce },
  { hull: 0x23292f, funnel: 0xe7b647, name: "MSC", house: 0xe9dfc4 },
  { hull: 0x192f41, funnel: orange },
  { hull: colors[3], funnel: colors[3], name: "ONE" },
  { hull: colors[4], funnel: colors[4], name: "EVERGREEN" },
  { hull: colors[5], funnel: colors[5], name: "CMA CGM" },
  { hull: colors[6], funnel: colors[6], name: "COSCO SHIPPING" },
  { hull: colors[7], funnel: colors[7], name: "OOCL", text: 0xc8202c },
];
const hex = (c) => `#${c.toString(16).padStart(6, "0")}`;
const globe = new T.SphereGeometry(0.5, 12, 8);

function hull(d, z, color, parent) {
  const top = [],
    n = 16,
    length = d.bow - d.stern;
  // Closer together where the breadth changes.
  for (let i = 0; i <= n; i++) top.push(d.stern + 10 * (i / n) ** 2);
  for (let i = n; i >= 0; i--) top.push(d.bow - Math.min(length * 0.45, 58) * (i / n) ** 2);
  const shape = new T.Shape();
  for (const [i, x] of top.entries()) shape[i ? "lineTo" : "moveTo"](x, -halfBreadth(d, x));
  for (const x of top.toReversed()) shape.lineTo(x, halfBreadth(d, x));
  for (const [h, y, c] of [
    [7.5, 6, color],
    [1.6, -1.5, 0xac3c2b],
    [0.3, deckY, 0x885341],
  ]) {
    const mesh = new T.Mesh(
      new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }),
      mat(c),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, y - h, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
}
// Accommodation block with the bridge across the full breadth of the ship.
function deckhouse(x, z, breadth, eye, paintwork) {
  const floor = eye - 1.4,
    wide = Math.min(breadth * 0.62, 30),
    wing = breadth / 2 - 0.4;
  box(x, (deckY + floor) / 2, z, 9, floor - deckY, wide, paintwork);
  for (let y = 9.5; y < floor - 1.5; y += 2.9) {
    for (const d of [-1, 1]) {
      box(x + d * 4.53, y, z, 0.06, 0.8, wide - 2, dark);
      box(x, y, z + (d * wide) / 2, 7, 0.8, 0.08, dark);
    }
    box(x, y - 1.3, z, 9.3, 0.12, wide + 0.3, white);
  }
  for (const d of [-1, 1]) {
    // Bridge wings rest on struts
    beam([x, floor - 5, z + (d * wide) / 2], [x, floor, z + d * (wing - 2)], 0.5, paintwork);
    box(x, eye + 1.9, z + d * wing, 10, 0.08, 0.08, white);
    for (let u = -5; u <= 5; u += 2) box(x + u, eye + 1.5, z + d * wing, 0.08, 0.8, 0.08, white);
    box(x, eye + 1.9, z + d * 5, 1.9, 1.6, 1.9, white, null, cylinder);
    box(x, eye + 3.3, z + d * 5, 2.1, 2.1, 2.1, white, null, globe);
    box(x, eye - 1, z + d * (wing + 0.3), 0.58, 0.45, 0.5, d < 0 ? 0x00b272 : 0xc42424);
  }
  box(x, eye, z, 9.6, 2.9, 2 * wing, paintwork);
  box(x, eye + 0.3, z, 9.8, 1.2, 2 * wing + 0.15, dark);
  for (let u = 1.6 - wing; u < wing; u += 2.2)
    for (const d of [-1, 1]) box(x + d * 4.92, eye + 0.3, z + u, 0.1, 1.22, 0.16, paintwork);
  box(x, eye + 1.5, z, 10.2, 0.3, 2 * wing + 0.3, white);
  box(x, eye + 4, z, 0.45, 5, 0.45, white);
  for (const h of [3.6, 5.2]) box(x, eye + h, z, 0.3, 0.3, 4, white);
  box(x, eye + 6.7, z, 0.38, 0.53, 0.38, lamps);
}
function funnel(d, fleet, line) {
  const { funnel: x, centre: z } = d,
    aft = d.house === "aft",
    wide = aft ? 6 : Math.min(d.beam * 0.4, 18),
    long = aft ? 5.6 : 8,
    top = aft ? 24.5 : d.house === "twin" ? 32 : 27;
  // Engine casing, painted stack and exhaust pipes
  if (!aft) {
    box(x, (deckY + 18) / 2, z, 9.4, 18 - deckY, wide + 5, white);
    for (let y = 9; y < 17; y += 2.4) box(x, y, z, 9.5, 0.7, wide + 1, dark);
  }
  const foot = aft ? deckY + 3 : 18;
  box(x, (foot + top) / 2, z, long, top - foot, wide, fleet.funnel);
  box(x, top + 0.5, z, long + 0.2, 1, wide + 0.2, dark);
  for (const u of [-2, 0, 2]) box(x, top + 1.7, z + u, 1.1, 2, 1.1, steel, null, cylinder);
  const own = line === 0 || line === 2,
    brand = line === 2 ? "hl" : "maersk";
  const emblem = own
    ? paint(256, 256, (g) => shipMark(g, brand, true))
    : paint(256, 87, (g) => {
        g.scale(256 / 330, 87 / 112);
        g.translate(-67, 0);
        mark(g, line, lines);
      });
  emblem.transparent = true;
  const w = own ? 4.4 : long - 0.4,
    h = line === 2 ? 2.8 : own ? 4.4 : w * 0.34;
  for (const s of [-1, 1])
    box(x, top - 3.4, z + s * (wide / 2 + 0.03), w, h, 0.055, emblem).rotation.y =
      s < 0 ? Math.PI : 0;
}
// Carrier name along the side, on the straight part of the hull.
function lettering(d, ship, fleet) {
  const own = !fleet.name,
    brand = ship.line === 2 ? "hl" : "maersk",
    length = d.bow - d.stern;
  let ratio = 1024 / 180;
  const art = own
    ? paint(1024, 180, (g) => shipMark(g, brand, false))
    : paint(1024, 180, (g) => {
        g.font = "900 176px Arial";
        g.letterSpacing = "14px";
        const wide = Math.min(1000, g.measureText(fleet.name).width);
        ratio = wide / 140;
        g.fillStyle = hex(fleet.text ?? white);
        g.textBaseline = "middle";
        g.textAlign = "center";
        // Stretched to the canvas and drawn back at its own proportion
        g.setTransform(1024 / wide, 0, 0, 180 / 140, 512, 95);
        g.fillText(fleet.name, 7, 0, wide);
      });
  art.transparent = true;
  const nameWide = length < 160 ? 12 : length < 340 ? 18 : 25,
    from = d.stern + 12 + nameWide,
    to = d.bow - 0.9 * d.beam - nameWide - (length < 160 ? 2 : 4),
    w = Math.min(5.4 * ratio, to - from - 4, 74);
  for (const s of [-1, 1]) {
    const face = d.centre + s * (d.beam / 2 + 0.065),
      turn = s < 0 ? Math.PI : 0,
      color = fleet.hull;
    box((from + to) / 2, 2.55, face, w, Math.min(5.4, w / ratio), 0.035, art).rotation.y = turn;
    const text = fleet.text ? ink : white;
    for (const x of [from - nameWide / 2, to + nameWide / 2])
      sign(ship.vessel.toUpperCase(), x, 4, face, nameWide, nameWide * 0.12, color, text, turn);
  }
  const imo = { "Barcelona Express": 9626053, "Maersk Namsos": 1036109 }[ship.vessel];
  if (imo)
    sign(`IMO ${imo}`, from - nameWide / 2, 2, d.centre + d.beam / 2 + 0.07, 9, 1.15, fleet.hull);
}
function deckGear(d) {
  const { bow, centre: z } = d,
    side = (x) => halfBreadth(d, x);
  // Lashing bridges in the gaps between two loaded bays
  const cols = new Map();
  for (const s of d.stacks) {
    const c = cols.get(s.col) || { x: s.x, from: s.z, to: s.z };
    c.from = Math.min(c.from, s.z);
    c.to = Math.max(c.to, s.z);
    cols.set(s.col, c);
  }
  for (const [col, c] of cols) {
    const next = cols.get(col + 1);
    if (!next) continue;
    const x = c.x + bay / 2,
      a = Math.max(c.from, next.from) - 1.35,
      b = Math.min(c.to, next.to) + 1.35,
      h = 2 * tier;
    for (const y of [tier, h]) box(x, deckY + y, (a + b) / 2, 0.34, 0.16, b - a, steel);
    for (let u = a; u <= b + 0.1; u += 5.4) box(x, deckY + h / 2, u, 0.3, h, 0.24, steel);
  }
  // Breakwater, windlasses and handrail on the forecastle
  const wall = bow - 15.5;
  box(wall, 8.1, z, 0.4, 3.6, 2 * side(wall) - 3, white);
  for (const u of [-1, 1]) {
    box(bow - 10, 7.2, z + u * 3, 2.2, 1.8, 1.8, dark, null, cylinder).rotation.x = Math.PI / 2;
    for (let x = wall + 1; x < bow - 2; x += 2.5) {
      const w = side(x) - 0.5,
        v = side(x + 2.5) - 0.5;
      box(x, 6.85, z + u * w, 0.09, 1.1, 0.09, white);
      if (x + 2.5 < bow - 2) beam([x, 7.36, z + u * w], [x + 2.5, 7.36, z + u * v], 0.11, white);
    }
  }
  box(bow - 5, 11, z, 0.4, 9.4, 0.4, white);
  box(bow - 5, 15.9, z, 0.38, 0.53, 0.38, lamps);
}
// Mooring lines leave from the quay side of the hull.
function mooring(d, ship) {
  for (const [end, b] of [
    [d.stern + 3, ship.from],
    [d.bow - 12, ship.to],
  ])
    for (const u of [-1, 1]) {
      const at = d.centre - halfBreadth(d, end) + 1.4;
      beam([end + u * 1.5, 6.9, at], [b.x, 0.7, -0.75 + u * 0.2], 0.15, 0xc3aa82);
    }
}
function bitts(d) {
  for (const end of [d.stern + 3, d.bow - 12])
    for (const u of [-1, 1])
      box(
        end + u * 1.5,
        6.9,
        d.centre - halfBreadth(d, end) + 1.4,
        1.2,
        1.25,
        1.2,
        dark,
        null,
        cylinder,
      );
}
// Boxes that the follow camera must not enter, at the berth.
function volumes(d) {
  const tall = new Map();
  for (const s of d.stacks) {
    const c = tall.get(s.x) || { from: s.z, to: s.z, levels: 0 };
    c.from = Math.min(c.from, s.z);
    c.to = Math.max(c.to, s.z);
    c.levels = Math.max(c.levels, s.levels);
    tall.set(s.x, c);
  }
  const list = [...tall].map(([x, c]) => [
    x - 6.1,
    0,
    c.from - 1.3,
    x + 6.1,
    topOf(c.levels),
    c.to + 1.3,
  ]);
  for (const x of new Set([d.bridge, d.funnel]))
    list.push([x - 5, 0, d.centre - d.beam / 2, x + 5, d.eye + 2, d.centre + d.beam / 2]);
  return list;
}
// All the ships that take turns are built once. Only the ones in sight are drawn.
export const vessels = port.berths.flatMap((berth) =>
  berth.ships.map((ship, turn) => {
    const d = ship.design,
      fleet = fleets[ship.line],
      body = group(),
      cargo = group(body),
      ropes = group(body);
    hull(d, d.centre, fleet.hull, body);
    deckhouse(d.bridge, d.centre, d.beam, d.eye, fleet.house ?? white);
    funnel(d, fleet, ship.line);
    lettering(d, ship, fleet);
    deckGear(d);
    bitts(d);
    flush(body);
    mooring(d, ship);
    flush(ropes);
    for (const c of d.load) container(c.x, c.y, c.z, c.line, null, ship.vessel);
    flush(cargo);
    const base = volumes(d);
    return { berth, ship, turn, body, cargo, ropes, base, solids: base.map((b) => [...b]) };
  }),
);
// Where a point of a ship is now, such as a container on board.
export function aboard({ pose, body }, p) {
  const at = place(pose, p.x, p.z);
  return new T.Vector3(at.x, p.y + body.position.y, at.z);
}
export function updateShips(t) {
  for (const v of vessels) v.pose = null;
  for (const berth of port.berths)
    for (const pose of shipsAt(port, berth, t)) {
      const n = berth.ships.length;
      vessels[berth.index * n + (((pose.call % n) + n) % n)].pose = pose;
    }
  for (const v of vessels) {
    const { pose, body } = v;
    body.visible = !!pose;
    v.cargo.visible = storage.visible;
    const x = pose?.x ?? 1e5,
      z = pose?.z ?? 0,
      angle = pose?.angle ?? 0;
    if (pose) {
      body.rotation.y = angle;
      body.position.set(x, pose.state === "moored" ? 0 : 0.06 * Math.sin(t * 0.7 + v.turn), z);
      v.ropes.visible = pose.state === "moored";
    }
    if (v.at === x && v.side === z && v.turned === angle) continue;
    v.at = x;
    v.side = z;
    v.turned = angle;
    for (const [i, b] of v.base.entries()) v.solids[i].splice(0, 6, ...boxIn({ x, z, angle }, b));
  }
}
