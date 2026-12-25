// Rooms over the girder of a quay crane: the machinery house, with the winches, and the electric room
// apart. They stand on a deck with its walkway around them, and no bar of the crane goes through them:
// tests/cranerooms.test.js measures it in every maker.
import * as T from "three";
import { beam, box, cylinder } from "../kit.js";
import { black, floor, glass, handrail, iron, pipe, prismX, warning, zinc } from "./parts.js";

const grey = 0xb9c2c5, // joints, frames and what is galvanised
  shade = 0x8f9a9e, // louvres and machines on the walls
  skirt = 0.36,
  disc = new T.CylinderGeometry(0.5, 0.5, 1, 16);
// Height of the roof over the floor of a room, `v` metres in front of its middle
export const roofAt = ({ h, d, slope = 0, ridge = 0 }, v) =>
  ridge ? h + ridge * (1 - (2 * Math.abs(v)) / d) : h - slope * (0.5 - v / d);
// What a room takes of the crane, with its roof and the sheets that stick out of it, as
// [x0, x1, y0, y1, z0, z1]
export const bulk = (room) => [
  room.x - room.w / 2 - 0.2,
  room.x + room.w / 2 + 0.2,
  room.y,
  room.y + room.h + (room.ridge ?? 0) + 0.2,
  room.z - room.d / 2 - 0.2,
  room.z + room.d / 2 + 0.2,
];
// Box on a wall, `u` metres along it from its middle and `v` over the floor, `thick` out of it and
// half of that into it, for the backs of two of them not to be on the same plane. `side` is front,
// towards the water, back, left, on -X, or right.
function onWall({ x, y, z, w, d }, side, u, v, wide, high, thick, c, out = 0) {
  const s = side === "front" || side === "right" ? 1 : -1,
    across = side === "left" || side === "right",
    away = (across ? w : d) / 2 + out + thick / 4,
    whole = 1.5 * thick;
  return across
    ? box(x + s * away, y + v, z + u, whole, high, wide, c)
    : box(x + u, y + v, z + s * away, wide, high, whole, c);
}
// What there may be on a wall, each one with its middle at `u`
const fittings = {
  // Door with its window, its handle and the lamp over it, which roomLamps() lights
  door(room, side, u, leaf) {
    onWall(room, side, u, 1.17, 1.16, 2.26, 0.09, grey);
    onWall(room, side, u, 1.15, 0.94, 2.1, 0.13, leaf);
    onWall(room, side, u, 1.66, 0.42, 0.56, 0.18, glass);
    onWall(room, side, u + 0.36, 1.1, 0.06, 0.2, 0.2, iron);
    onWall(room, side, u, 2.52, 0.5, 0.1, 0.24, iron);
  },
  // Two leaves as high as the machines that have to go through them
  gate(room, side, u, leaf) {
    onWall(room, side, u, 1.5, 2.9, 2.96, 0.09, grey);
    for (const e of [-0.68, 0.68]) {
      onWall(room, side, u + e, 1.48, 1.3, 2.78, 0.13, leaf);
      for (const v of [0.55, 1.45, 2.35]) onWall(room, side, u + e, v, 1.12, 0.07, 0.17, grey);
      onWall(room, side, u + Math.sign(e) * 0.12, 1.3, 0.05, 0.8, 0.22, iron);
    }
  },
  // Air intake, with its blades, under the band of the eaves
  louvre(room, side, u) {
    const v = Math.min(2, room.h - (room.slope ?? 0) - 1.02);
    onWall(room, side, u, v, 1.76, 1.36, 0.08, grey);
    onWall(room, side, u, v, 1.56, 1.16, 0.11, black);
    for (let k = 0; k < 6; k++) onWall(room, side, u, v - 0.48 + k * 0.192, 1.5, 0.09, 0.17, shade);
  },
  // Air conditioner with its fan, on two brackets
  ac(room, side, u) {
    onWall(room, side, u, 1.95, 1.16, 0.96, 0.5, 0xeef1f1);
    const fan = onWall(room, side, u - 0.16, 1.95, 0.74, 0.74, 0.06, iron, 0.5);
    fan.geometry = disc;
    // The disc lies on its back until it is turned to look out of the wall.
    fan.scale.set(0.74, 0.06, 0.74);
    if (side === "left" || side === "right") fan.rotation.z = Math.PI / 2;
    else fan.rotation.x = Math.PI / 2;
    onWall(room, side, u + 0.42, 1.95, 0.2, 0.8, 0.03, shade, 0.5);
    for (const e of [-0.4, 0.4]) onWall(room, side, u + e, 1.42, 0.07, 0.1, 0.5, iron);
    onWall(room, side, u + 0.66, 1.0, 0.07, 1.5, 0.07, iron);
  },
  window(room, side, u) {
    onWall(room, side, u, 1.8, 1.5, 0.98, 0.09, grey);
    onWall(room, side, u, 1.8, 1.32, 0.8, 0.12, glass);
    onWall(room, side, u, 1.8, 0.06, 0.8, 0.14, grey);
  },
  // Electric cabinets, with the yellow plate that warns of the voltage
  cabinet(room, side, u) {
    onWall(room, side, u, 1.15, 1.5, 1.8, 0.34, 0xd3dadb);
    onWall(room, side, u, 1.15, 0.04, 1.7, 0.38, shade);
    onWall(room, side, u - 0.38, 1.5, 0.26, 0.26, 0.38, warning);
    onWall(room, side, u + 0.38, 0.6, 0.5, 0.3, 0.38, shade);
  },
};
const deep = { front: "w", back: "w", left: "d", right: "d" };
// A room with its floor centred at x, y, z, w along the quay, h high in front and d deep. `slope` is
// what the roof goes down towards the land, and `ridge` what it goes up in the middle.
// c, roof and trim: colours of the walls, the roof and the bands at the bottom and the top
// fit: what goes on the walls, as [side, metres from its middle, name in `fittings`]
// hatches: X of the lids over the machines, which come out by them. fans: [x, z] of the ones on the roof, from its middle
export function room(o) {
  const { x, y, z, w, d, c, roof, trim, slope = 0, ridge = 0, fit = [] } = o,
    [near, far] = [z + d / 2, z - d / 2],
    // Height of the roof at a place, over the ground, and its lean there
    top = (v) => y + roofAt(o, v),
    fold = new T.Color(c).multiplyScalar(0.86).getHex(),
    lean = (v) => (ridge ? Math.sign(v || 1) * Math.atan((2 * ridge) / d) : -Math.atan(slope / d));
  prismX(c, x - w / 2, x + w / 2, [
    [near, y],
    [near, top(d / 2)],
    ...(ridge ? [[z, top(0)]] : []),
    [far, top(-d / 2)],
    [far, y],
  ]);
  // Folds of the sheet, which stop where something is fitted
  for (const side of ["front", "back", "left", "right"]) {
    const long = o[deep[side]],
      across = deep[side] === "d",
      n = Math.round((long - 0.5) / 0.55),
      own = fit.filter((f) => f[0] === side);
    for (let i = 0; i <= n; i++) {
      const u = -long / 2 + 0.25 + ((long - 0.5) * i) / n,
        half = { gate: 1.55, louvre: 0.98, window: 0.85, cabinet: 0.85, ac: 0.75 };
      if (own.some(([, at, name]) => Math.abs(u - at) < (half[name] ?? 0.68))) continue;
      const tall = roofAt(o, across ? u : side === "front" ? d / 2 : -d / 2) - skirt - 0.28;
      onWall(o, side, u, skirt + tall / 2, 0.24, tall, 0.045, fold);
    }
    onWall(o, side, 0, skirt / 2, long + 0.12, skirt, 0.06, trim);
    if (!across)
      onWall(
        o,
        side,
        0,
        roofAt(o, side === "front" ? d / 2 : -d / 2) - 0.14,
        long + 0.12,
        0.26,
        0.07,
        trim,
      );
    for (const [, u, name] of own) fittings[name](o, side, u, trim);
  }
  // Roof: the sheet, its folds, and the band along both slanted edges
  const over = [
    [near + 0.18, top(d / 2) + (ridge ? 0 : 0.02)],
    ...(ridge ? [[z, top(0)]] : []),
    [far - 0.18, top(-d / 2)],
  ];
  prismX(roof, x - w / 2 - 0.18, x + w / 2 + 0.18, [
    ...over,
    ...over.toReversed().map(([u, v]) => [u, v + 0.12]),
  ]);
  const edges = over.slice(1).map((b, i) => [over[i], b]),
    seams = Math.round(w / 1.15);
  for (const [a, b] of edges) {
    for (const e of [-1, 1]) {
      const u = x + e * (w / 2 + 0.12);
      beam([u, a[1] - 0.05, a[0]], [u, b[1] - 0.05, b[0]], 0.18, trim);
    }
    for (let i = 0; i <= seams; i++) {
      const u = x + (w - 0.2) * (i / seams - 0.5);
      beam([u, a[1] + 0.13, a[0]], [u, b[1] + 0.13, b[0]], 0.06, roof);
    }
  }
  // Gutter and its pipe at the back
  box(x, top(-d / 2) - 0.02, far - 0.25, w + 0.3, 0.13, 0.13, grey);
  pipe(grey, [x + w / 2 + 0.12, top(-d / 2), far - 0.25], [x + w / 2 + 0.12, y, far - 0.25], 0.05);
  const lid = ridge ? -d / 4 : 0.35;
  for (const u of o.hatches ?? []) {
    const t = top(lid) + 0.12;
    for (const [grow, low, up, tone] of [
      [0.24, 0, 0.1, grey],
      [0, 0.04, 0.2, trim],
    ]) {
      const m = box(x + u, t + low + up / 2, z + lid, 2.0 + grow, up, 2.2 + grow, tone);
      m.rotation.x = lean(lid);
    }
    for (const a of [-0.7, 0.7])
      for (const b of [-0.8, 0.8])
        box(x + u + a, top(lid + b) + 0.42, z + lid + b, 0.08, 0.2, 0.2, iron);
  }
  for (const [u, v] of o.fans ?? []) {
    const t = top(v) + 0.1;
    box(x + u, t + 0.22, z + v, 1.0, 0.5, 1.0, grey, null, disc);
    box(x + u, t + 0.62, z + v, 1.3, 0.16, 1.3, 0xd7ddde, null, disc);
    box(x + u, t + 0.5, z + v, 0.8, 0.14, 0.8, black, null, disc);
  }
}
// The lamps over its doors, for the list of a crane: [x, y, z, w, h, d]
export const roomLamps = (rooms) =>
  rooms.flatMap(({ x, y, z, w, d, fit = [] }) =>
    fit
      .filter((f) => f[2] === "door")
      .map(([side, u]) =>
        side === "left" || side === "right"
          ? [x + (side === "right" ? 1 : -1) * (w / 2 + 0.14), y + 2.42, z + u, 0.22, 0.1, 0.42]
          : [x + u, y + 2.42, z + (side === "front" ? 1 : -1) * (d / 2 + 0.14), 0.42, 0.1, 0.22],
      ),
  );
// The deck that carries the rooms, from x0 to x1 and z0 to z1 with its top at y: a grating on beams of
// the crane, edges and handrail
export function deck([x0, x1, z0, z1], y, c) {
  const [x, z, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  floor(x, y, z, w, d);
  for (const e of [x0, x1]) box(e, y - 0.19, z, 0.12, 0.3, d + 0.12, c);
  for (const e of [z0, z1]) box(x, y - 0.19, e, w, 0.3, 0.12, c);
  const n = Math.max(1, Math.round(d / 2.6));
  for (let i = 1; i < n; i++) box(x, y - 0.23, z0 + (d * i) / n, w - 0.12, 0.24, 0.16, c);
  const [a, b, e, f] = [x0 + 0.06, x1 - 0.06, z0 + 0.06, z1 - 0.06];
  handrail(
    [
      [a, y, e],
      [b, y, e],
      [b, y, f],
      [a, y, f],
      [a, y, e],
    ],
    zinc,
    { every: 1.6 },
  );
}
// The crane that takes the machines out through the lids, on two rails over the roof of a room. It
// stands at v metres from the middle of the room.
export function serviceCrane(o, v, c) {
  const { x, y, z, w, d } = o,
    level = y + roofAt(o, d / 2) + 0.75,
    half = w / 2 - 0.35;
  for (const s of [-1, 1]) {
    box(x + s * half, level, z, 0.2, 0.24, d - 0.2, c);
    for (const e of [-1, -0.33, 0.33, 1]) {
      const at = e * (d / 2 - 0.35),
        low = y + roofAt(o, at) + 0.1;
      box(x + s * half, (low + level) / 2, z + at, 0.16, level - low, 0.16, c);
    }
    box(x + s * half, level + 0.26, z + v, 0.32, 0.3, 1.5, warning);
    beam(
      [x + s * half, level + 0.3, z + v - 0.6],
      [x + s * half, level + 1.75, z + v],
      0.16,
      warning,
    );
    beam(
      [x + s * half, level + 0.3, z + v + 0.6],
      [x + s * half, level + 1.75, z + v],
      0.16,
      warning,
    );
  }
  box(x, level + 1.86, z + v, 2 * half + 0.5, 0.36, 0.26, warning);
  // Its hoist, with the hook over a lid
  const u = x + (o.hatches?.[0] ?? 0);
  box(u, level + 1.5, z + v, 0.8, 0.42, 0.5, iron);
  pipe(iron, [u, level + 1.4, z + v], [u, level + 0.62, z + v], 0.025);
  box(u, level + 0.56, z + v, 0.24, 0.3, 0.16, warning);
}
// Beam that sticks out of a side wall over a gate, with the hoist that lowers a machine to the quay.
// `side` is -1 or 1, and v the place of the gate along the wall.
export function davit({ x, y, z, w }, side, v, high, c) {
  const wall = x + (side * w) / 2,
    end = wall + side * 2.1;
  box((wall + end) / 2, y + high, z + v, 2.1, 0.3, 0.18, c);
  beam([wall, y + high + 0.75, z + v], [end - side * 0.25, y + high + 0.15, z + v], 0.09, c);
  box(end - side * 0.55, y + high - 0.32, z + v, 0.55, 0.36, 0.36, warning);
  pipe(
    iron,
    [end - side * 0.55, y + high - 0.45, z + v],
    [end - side * 0.55, y + 1.9, z + v],
    0.02,
  );
  box(end - side * 0.55, y + 1.8, z + v, 0.16, 0.26, 0.12, warning);
}
// The ropes that leave a room by the hoods of its front wall, at the X of `xs`: `high` metres over its
// floor and over the rollers that stand on the beams at the Z of `stands`, whose top is `beamTop`
export function haul({ x, y, z, d }, xs, high, stands, beamTop) {
  const front = z + d / 2,
    level = y + high,
    end = stands.at(-1);
  for (const u of xs) {
    box(x + u, level + 0.05, front + 0.17, 0.3, 0.42, 0.34, iron);
    pipe(black, [x + u, level, front + 0.3], [x + u, level, end], 0.035);
  }
  const [a, b] = [Math.min(...xs) - 0.3, Math.max(...xs) + 0.3];
  for (const at of stands) {
    const roller = box((a + b) / 2 + x, level - 0.13, at, 0.2, b - a, 0.2, iron, null, cylinder);
    roller.rotation.z = Math.PI / 2;
    for (const e of [a, b])
      box(x + e, (beamTop + level) / 2, at, 0.1, level - beamTop + 0.2, 0.3, grey);
  }
}
// The two ropes that raise the boom, from a hood on the roof up to the head of the mast at
// [y, z], `apart` metres from the middle
export function lifting(o, u, [y, z], apart = u) {
  const v = o.d / 2 - 0.5,
    from = o.y + roofAt(o, v) + 0.12;
  for (const s of [-1, 1]) {
    box(o.x + s * u, from + 0.2, o.z + v, 0.4, 0.42, 0.7, iron);
    pipe(black, [o.x + s * u, from + 0.35, o.z + v], [s * apart, y, z], 0.045);
  }
}
