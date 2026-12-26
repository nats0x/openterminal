// What stands on the plan with its heights: cranes, buildings, zones, trains and trees. The rest is in
// planstacks.js. A piece says the `box` of the ground that it takes, so that the far ones go first, and how
// `high` it goes. It has up to four steps, which get the brush: `ground`, what is painted under it, `shade`,
// the shadows that it leaves, `solid` and `aerial`, what flies over others. With a `key`, which says all that
// its look depends on, its picture is kept.
import { noise } from "../model/noise.js";
import { wagonPitch } from "../model/rail.ts";
import { reach } from "../model/railyard.ts";
import { onAisle } from "../model/staff.js";
import { tone } from "./planbrush.js";
import { area, footing, glass, heaps, keep, paint, spread, truck } from "./planstacks.js";

// ---- Ship-to-shore cranes: what stands on the quay, and what flies over the ship
export function sts({ x, ship }, color) {
  const own = (draw) => (p) =>
      p.within(ship.frame, () => p.within({ x, z: 0, angle: 0 }, () => draw(p))),
    high = 33,
    key = [ship.frame.angle, color].join("|");
  return {
    ...footing(ship.frame, x - 9.5, -19, x + 9.5, -0.2),
    high,
    key: `patas|${key}`,
    shade: own((p) => {
      for (const e of [-8, 8]) p.shadow([e - 0.6, -32, e + 0.6, 48], high + 1, high - 1);
      p.shadow([-6, -27, 6, -18], 40, 34);
      for (const v of [-17, -1]) p.shadow([-9, v - 0.8, 9, v + 0.8], 3);
    }),
    solid: own((p) => {
      for (const v of p.rise[1] > 0 ? [-1.2, -17] : [-17, -1.2]) {
        p.prism([-9.5, v - 0.9, 9.5, v + 0.9], 0, 2.4, tone(color, 0.92), color);
        if (p.lean)
          for (const e of p.rise[0] > 0 ? [8, -8] : [-8, 8])
            p.prism([e - 0.8, v - 0.8, e + 0.8, v + 0.8], 2.4, high, color);
      }
      for (const e of [-8, 8]) p.prism([e - 0.6, -17, e + 0.6, -1.2], 15, 17, color);
    }),
    // The girder with its boom over the ship, the mast, the house of the machines and the trolley
    air: {
      box: area(ship.frame, x - 9, -33, x + 9, 49),
      high: 53,
      key: `pluma|${key}`,
      solid: own((p) => {
        const { g } = p,
          [ru, rv] = p.rise;
        for (let v = -30; v < 48; v += 6.5)
          p.flat([-8, v - 0.25, 8, v + 0.25], tone(color, 0.86), high);
        for (const e of [-8, 8])
          p.prism([e - 0.75, -32.5, e + 0.75, 48.5], high - 1.6, high + 1, color);
        for (const v of [-32.6, 47.4]) p.prism([-8.6, v, 8.6, v + 1.2], high - 1, high + 1, color);
        if (p.lean) {
          g.strokeStyle = "#6c7a82";
          g.lineWidth = Math.max(0.35, 0.8 * p.px);
          for (const e of [-8, 8]) p.prism([e - 0.6, -3.6, e + 0.6, -2.4], high, 51, color);
          g.beginPath();
          for (const e of [-8, 8])
            for (const v of [-24, 19, 47]) {
              g.moveTo(e + ru * 51, -3 + rv * 51);
              g.lineTo(e + ru * (high + 1), v + rv * (high + 1));
            }
          g.stroke();
          p.prism([-8.6, -3.7, 8.6, -2.3], 50, 51.6, color);
        }
        p.prism([-6.1, -27, 6.1, -18], high + 1.6, high + 6, color);
        p.prism([-7, 17.6, 7, 21.4], high + 1, high + 2.2, "#dfe5e6", "#c3ccd0");
        p.prism([-1.4, 21.4, 1.4, 24.6], high - 3, high - 0.4, glass);
      }),
    },
  };
}

// ---- Buildings
// Boxes of each style in its plot, with the front at v = 1: from u, v to u, v in parts of it, from y to y in
// parts of its height, the colour of the roof and of the walls, and whether it has windows
const styles = {
    plain: [[0.03, 0.05, 0.97, 0.95, 0, 1, "#dfe5e4", "#cdd6d6", "doors"]],
    headquarters: [
      [0.14, 0.12, 0.74, 0.48, 0, 0.36, "#dbe3e6", "#7ea3b6", "glass"],
      [0.22, 0.08, 0.9, 0.5, 0.36, 0.7, "#e6ecee", "#6f9bb1", "glass"],
      [0.1, 0.14, 0.7, 0.46, 0.7, 1, "#f1f4f4", "#7ea3b6", "glass"],
    ],
    terraces: [
      [0.08, 0.06, 0.92, 0.66, 0, 0.27, "#a9c08a", "#e3ddd0", "glass"],
      [0.08, 0.06, 0.8, 0.53, 0.27, 0.52, "#b7cb98", "#e3ddd0", "glass"],
      [0.08, 0.06, 0.68, 0.4, 0.52, 0.76, "#c6d6a9", "#e3ddd0", "glass"],
      [0.08, 0.06, 0.52, 0.28, 0.76, 1, "#e9ebe4", "#e3ddd0", "glass"],
    ],
    tower: [
      [0.06, 0.08, 0.94, 0.5, 0, 0.26, "#dfe5e4", "#cfd8d8", "glass"],
      [0.24, 0.18, 0.36, 0.4, 0.26, 0.82, "#c9d3d4", "#dde3e2"],
      [0.18, 0.1, 0.42, 0.48, 0.82, 1, "#2f8f86", "#5fb3ad", "glass"],
    ],
    workshop: [
      [0.04, 0.08, 0.7, 0.68, 0, 1, "#d7dbd3", "#c7cdc6", "doors", "saw"],
      [0.72, 0.16, 0.95, 0.62, 0, 0.55, "#e4e7e2", "#d5a640", "glass"],
    ],
    cfs: [[0.03, 0.06, 0.97, 0.56, 0, 1, "#dfe6ea", "#4d86b5", "doors", "ridge"]],
    store: [
      [0.04, 0.06, 0.64, 0.72, 0, 1, "#d6dee2", "#40718c", "", "ridge"],
      [0.66, 0.16, 0.95, 0.66, 0, 0.46, "#e6ebec", "#c3d0d6", "doors"],
    ],
    substation: [
      [0.05, 0.1, 0.27, 0.68, 0, 0.6, "#dfe5e0", "#7fa58b"],
      [0.34, 0.2, 0.46, 0.5, 0, 0.42, "#8c9aa0", "#75838a"],
      [0.54, 0.2, 0.66, 0.5, 0, 0.42, "#8c9aa0", "#75838a"],
      [0.74, 0.2, 0.86, 0.5, 0, 0.42, "#8c9aa0", "#75838a"],
    ],
    customs: [
      [0.04, 0.08, 0.28, 0.6, 0, 0.8, "#e6e4e0", "#a55a52", "glass"],
      [0.36, 0.22, 0.95, 0.6, 0.42, 0.56, "#dcd6d2", "#a55a52"],
    ],
    battery: [
      [0.04, 0.08, 0.24, 0.64, 0, 0.8, "#dfe9e0", "#59a878", "glass"],
      [0.32, 0.16, 0.96, 0.4, 0.4, 0.52, "#cfe3d4", "#59a878"],
      [0.32, 0.56, 0.96, 0.8, 0.4, 0.52, "#cfe3d4", "#59a878"],
    ],
  },
  // About how wide each one is, as a long plot takes several
  broad = {
    headquarters: 66,
    terraces: 64,
    tower: 58,
    workshop: 84,
    cfs: 110,
    store: 110,
    substation: 90,
    customs: 96,
    battery: 96,
  };
// A building of `style` on a plot in the middle of x, z, with its front to +Z or, with `back`, to the gate
export function building({ x, z, w, d, h, style = "plain", back }) {
  const turned = style !== "plain" && d > w * 1.15,
    [W, D] = turned ? [d, w] : [w, d],
    frame = { x, z, angle: (turned ? Math.PI / 2 : 0) + (back ? Math.PI : 0) },
    n = Math.max(1, Math.round(W / (broad[style] ?? 1e4))),
    own = (draw) => (p) => p.within(frame, () => draw(p));
  // Its boxes in metres, one building after another
  const parts = Array.from({ length: n }, (_, k) => k).flatMap((k) =>
    styles[style].map(([u0, v0, u1, v1, y0, y1, ...looks]) => ({
      box: [((k + u0) / n - 0.5) * W, (v0 - 0.5) * D, ((k + u1) / n - 0.5) * W, (v1 - 0.5) * D],
      ...{ y0: y0 * h, y1: y1 * h, looks },
    })),
  );
  return {
    box: [x - w / 2, z - d / 2, x + w / 2, z + d / 2],
    high: h + 2,
    key: ["edificio", w, d, h, style, back].join("|"),
    ground: own((p) => {
      p.flat([-W / 2, -D / 2, W / 2, D / 2], "#cdd2d0");
      if (style === "plain") return;
      // The forecourt, with its spaces
      p.flat([-W / 2 + 2, D * 0.27, W / 2 - 2, D / 2 - 2], "#b4bdc1");
      for (const u of spread(W - 8, 3.2))
        p.flat([u - 0.12, D / 2 - 7, u + 0.12, D / 2 - 2.4], "#fff");
    }),
    shade: own((p) => {
      for (const { box, y0, y1 } of parts) p.shadow(box, y1, y0);
    }),
    solid: own((p) => {
      // From below up, and with the same height the far ones first
      const [ru, rv] = p.rise,
        eye = ({ box: [a, b, c, e] }) => -(a + c) * ru - (b + e) * rv,
        list = [...parts].sort((a, b) => a.y0 - b.y0 || eye(a) - eye(b));
      for (const { box, y0, y1, looks } of list) {
        const [roof, side, has, top] = looks,
          [a, b, c, e] = box,
          mid = (a + c) / 2;
        // Its windows or its doors on a wall
        const front = (o) => {
          if (has === "glass")
            for (let y = y0 + 1; y < y1 - 1.6; y += 3.4)
              p.patch(
                o,
                o.from + 0.6,
                o.to - 0.6,
                y,
                Math.min(y + 1.9, y1 - 0.5),
                tone(glass, o.by + 0.12),
              );
          if (has === "doors" && o.axis === "x")
            for (const u of spread(o.to - o.from - 3, 7))
              p.patch(
                o,
                mid + u - 2,
                mid + u + 2,
                0,
                Math.min(4.6, y1 * 0.7),
                tone("#5d6b73", o.by),
              );
        };
        p.prism(box, y0, y1, roof, side, front);
        if (top === "saw")
          for (const u of spread(c - a, 7))
            p.flat([mid + u - 1.6, b + 0.6, mid + u + 1.6, e - 0.6], "#8fb0bf", y1);
        if (top === "ridge") {
          p.flat([a, (b + e) / 2, c, e], tone(roof, 0.93), y1);
          for (const u of spread(c - a - 6, 14))
            p.flat(
              [mid + u - 2, b + (e - b) * 0.2, mid + u + 2, b + (e - b) * 0.34],
              "#a9c3cf",
              y1,
            );
        }
        // Machines on the roof
        if (y1 === h && c - a > 12)
          for (const u of spread(c - a - 6, 17)) {
            const m = (b + e) / 2;
            p.prism(
              [mid + u - 1.8, m - 1.5, mid + u + 1.8, m + 1.5],
              y1,
              y1 + 1.4,
              "#b9c3c6",
              "#9fabb0",
            );
          }
      }
    }),
  };
}

// ---- Other zones, by their use
const cars = ["#e9edee", "#a13a35", "#3c6288", "#4a5459", "#c9ced0"],
  uses = {
    // Two rows of cars with a way between them, as many times as they fit. `park` is that of staffOf().
    parking({ name, x, z, w, d, park }) {
      const places = spread(Math.max(d - 1, 17), 17).flatMap((v) =>
        (d < 18 ? [0] : [-1, 1]).flatMap((s) =>
          spread(w - 2, 3)
            .map((u) => [x + u, z + v + s * 5.4])
            .filter((at) => !onAisle(park, ...at)),
        ),
      );
      return {
        ground(p) {
          for (const [u, v] of places) p.flat([u - 1.56, v - 2.7, u - 1.44, v + 2.7], "#ffffffcc");
        },
        solid(p) {
          for (const [i, [u, v]] of places.entries()) {
            const k = noise("coche", name, i);
            if (k < 0.45) continue;
            p.prism([u - 0.9, v - 2.1, u + 0.9, v + 2.1], 0.2, 1, cars[Math.floor(k * 97) % 5]);
            p.prism([u - 0.8, v - 0.9, u + 0.8, v + 1.2], 1, 1.6, "#2d3b44");
          }
        },
      };
    },
    // Trailers side by side at both ends, some of them with their truck
    apron({ name, x, z, w, d }) {
      const deep = d / 2 - 9.5,
        rows =
          w < 12 || d < 20
            ? []
            : deep < 14
              ? [[0, 1]]
              : [
                  [-deep, 1],
                  [deep, -1],
                ],
        places = rows.flatMap(([v, way]) => spread(w - 4, 4.4).map((u) => [u, v, way]));
      return {
        ground(p) {
          for (const [u, v] of places)
            p.flat([x + u - 2.3, z + v - 8, x + u - 2.12, z + v + 8], "#ffffffaa");
        },
        solid: (p) =>
          // Along Z: a quarter of a turn, with u to the land
          p.within({ x, z, angle: Math.PI / 2 }, () => {
            const [ru, rv] = p.rise,
              eye = ([u, v]) => v * ru - u * rv;
            for (const [u, v, way] of [...places].sort((a, b) => eye(a) - eye(b))) {
              const k = noise("remolque", name, Math.round(u), way);
              if (k > 0.4) truck(p, -v, u, -way, k, k > 0.75);
            }
          }),
      };
    },
  },
  floors = {
    parking: "#a5b0b6",
    apron: "#a5b0b6",
    empties: "#aeb7b0",
    reefer: "#b7c9d2",
    imo: "#c5cac7",
  };
export function zone(o, inks) {
  const { name, x, z, w, d, h, use } = o;
  if (use === "building") return building(o);
  const box = [x - w / 2, z - d / 2, x + w / 2, z + d / 2],
    one = (uses[use] ?? heaps[use])(o, inks);
  return {
    ...one,
    box,
    high: ["empties", "reefer", "imo"].includes(use) ? Math.max(h, 9) : 5,
    key: ["zona", use, name, w, d, h, o.park && [o.park.x - x, o.park.open.map((v) => v - x)]].join(
      "|",
    ),
    ground(p) {
      p.flat(box, floors[use]);
      one.ground?.(p);
      if (use !== "imo") return;
      p.g.strokeStyle = inks.danger;
      p.g.lineWidth = Math.max(1, 1.5 * p.px);
      p.g.strokeRect(x - w / 2 + 1.2, z - d / 2 + 1.2, w - 2.4, d - 2.4);
    },
  };
}

// ---- Gate: what stands on its lanes, each at laneX
export function gateway({ x, portal, width, type, pregate }, laneX, color) {
  const [a, b] = [x - width / 2, x + width / 2],
    list = [],
    piece = (box, y0, y1, roof, side) =>
      list.push({
        ...{ box, high: y1 },
        shade: (p) => p.shadow(box, y1, y0),
        solid: (p) => p.prism(box, y0, y1, roof, side),
      });
  // Trucks in some lanes, along Z: in by the left of the plan and out by the right
  for (const [i, u] of laneX.entries()) {
    const k = noise("puerta", i),
      v = portal - 30 + 8 * k,
      way = u < x ? -1 : 1;
    if (k > 0.25)
      list.push({
        ...{ box: [u - 1.3, v - 10.2, u + 1.3, v + 10.2], high: 5 },
        solid: (p) =>
          p.within({ x: u, z: v, angle: Math.PI / 2 }, () => truck(p, 0, 0, way, noise("cola", i))),
      });
  }
  // The portal has its reader before the lanes, and the canopy flies over all of them.
  if (type === "portal" || type === "exchange") {
    piece([a, portal - 49, b, portal - 41], 5.6, 7, color);
    piece([a, portal - 3, b, portal + 3], 6, 8, color);
    for (const u of [a + 1, x, b - 1])
      piece([u - 0.8, portal - 1, u + 0.8, portal + 1], 0, 6, color);
  } else if (type === "canopy")
    piece([a - 5, portal - 19, b + 5, portal + 19], 7, 9, color, tone(color, 0.9));
  else {
    // Booths on their islands, under one roof
    for (const u of laneX) piece([u + 3.8, portal - 9, u + 6.2, portal + 9], 0, 0.5, "#dcdcd4");
    for (const u of laneX)
      piece([u + 4, portal - 2.4, u + 6, portal + 2.4], 0.5, 3.4, "#f1f4f3", "#cfdadd");
    piece([a, portal - 11, b, portal + 11], 6, 7.4, color, tone(color, 0.9));
  }
  if (pregate) {
    // On the avenue: the island and the kiosk of each lane that comes, a truck in one, and the arch
    // that reads them
    for (const u of [x, x - 4.8]) {
      piece([u - 0.5, pregate - 19, u + 0.5, pregate + 17.6], 0, 0.4, "#dcdcd4");
      piece([u - 0.8, pregate + 6.2, u + 0.8, pregate + 9.8], 0.4, 4, "#f1f4f3", "#cfdadd");
    }
    list.push({
      ...{ box: [x - 8.4, pregate - 10.2, x - 5.8, pregate + 10.2], high: 5 },
      solid: (p) =>
        p.within({ x: x - 7.1, z: pregate, angle: Math.PI / 2 }, () => truck(p, 0, 0, -1, 0.6)),
    });
    piece([x - 10.4, pregate - 17, x + 0.4, pregate - 13], 5.4, 6.6, color);
  }
  return list;
}

// ---- Tracks: the trains at rest, their cranes and the mouth of the tunnel
export function trains(rail, color) {
  const { end, curve, trackZ, lineX, legs, dir, yard, tunnel, wagons } = rail,
    // As far as the straight goes
    straight = yard ? yard.first + yard.part * yard.cranes : Math.abs(curve.x - end),
    n = Math.min(wagons, Math.floor((straight - 26) / wagonPitch)),
    list = [];
  // A train on one track of each two, with the engine at the end away from the buffers
  for (const [k, z] of trackZ.entries()) {
    if (k % 2 || n < 1) continue;
    const at = (i) => end + dir * (9 + (i + 0.5) * wagonPitch),
      [a, b] = [at(0) - dir * 7, at(n) + dir * 7].sort((p, q) => p - q);
    list.push({
      ...{ box: [a, z - 1.3, b, z + 1.3], high: 5, key: ["tren", k, n, dir].join("|") },
      shade: (p) => p.shadow([a, z - 1.3, b, z + 1.3], 3),
      solid(p) {
        const order = Array.from({ length: n + 1 }, (_, i) => i);
        if (dir * p.rise[0] > 0) order.reverse();
        for (const i of order) {
          const x = at(i),
            v = noise("vagón", k, i),
            box = [x - 6.6, z - 1.3, x + 6.6, z + 1.3];
          if (i === n) {
            p.prism(box, 0.9, 4.3, "#8f2f63", "#7a2453");
            p.flat([x - 5, z - 0.8, x + 5, z + 0.8], "#c9cfd2", 4.3);
            continue;
          }
          p.prism(box, 0.4, 1.2, "#6d777c");
          if (v > 0.2)
            p.prism([x - 6, z - 1.2, x + 6, z + 1.2], 1.2, 3.9, paint[Math.floor(v * 499) % 8]);
        }
      },
    });
  }
  // Its cranes, over the tracks and the stack
  const spans = yard
    ? Array.from({ length: yard.cranes }, (_, j) => [
        end + dir * (yard.first + (j + 0.5) * yard.part),
        9,
        trackZ[0] + reach,
      ])
    : [[(end + curve.x) / 2, 7, legs[0]]];
  for (const [x, wide, to] of spans) {
    const beams = [-1, 1].map((e) => [
        x + e * (wide - 1) - 0.8,
        legs[1],
        x + e * (wide - 1) + 0.8,
        to,
      ]),
      at = legs[1] + (legs[0] - legs[1]) * 0.4;
    list.push({
      ...{ box: [x - wide - 1, Math.min(...legs) - 1, x + wide + 1, to + 1], high: 16, over: true },
      shade(p) {
        for (const beam of beams) p.shadow(beam, 14, 12.4);
      },
      solid(p) {
        for (const z of legs.toSorted((a, b) => (p.rise[1] > 0 ? b - a : a - b))) {
          p.prism([x - wide - 1, z - 0.8, x + wide + 1, z + 0.8], 0, 1.6, color);
          if (p.lean)
            for (const [a, , b] of beams) p.prism([a, z - 0.7, b, z + 0.7], 1.6, 12.4, color);
        }
        for (const beam of beams) p.prism(beam, 12.4, 14, color);
        p.prism([x - wide + 0.6, at - 2, x + wide - 0.6, at + 2], 14, 15.4, "#dfe5e6", "#c3ccd0");
      },
    });
  }
  const [a, b] = [Math.min(...lineX) - 6, Math.max(...lineX) + 6],
    mouth = [a, tunnel - 6, b, tunnel];
  list.push({
    ...{ box: mouth, high: 9 },
    shade: (p) => p.shadow(mouth, 9),
    solid(p) {
      const hole = (w) => w.axis === "x" && w.n > 0 && p.patch(w, a + 3, b - 3, 0, 6.5, "#26323a");
      p.prism(mouth, 0, 9, "#b9beb8", "#a3a9a5", hole);
    },
  });
  return list;
}

// ---- Trees
const greens = ["#7fa368", "#6d9460", "#8fae6f", "#5f8757"];
// The trees around the terminal, in rows, away from the ways that leave it and off the boxes `taken`. They
// are round from wherever they are seen.
export function trees(p, G, taken) {
  const { half, shore } = G,
    { fence } = G.gate,
    front = fence - 86,
    right = half + (G.side ? 45 : 0),
    line = G.rail?.lineX ?? [],
    ways = G.gates.map((o) => [o.x, o.width]),
    all = keep(["árboles", half, right, shore, ways, fence, line, taken].join("|"), () => {
      const list = [],
        plant = (x, z, key) => list.push([x, z, noise("árbol", key)]);
      for (const [j, z] of [fence - 10, front + 40, front + 18, front - 18, shore + 14].entries())
        for (let x = -half - 4; x < right + 8; x += 11) {
          const i = Math.round(x),
            at = x + 6 * noise("fila", j, i);
          if (
            ways.every(([x, width]) => Math.abs(at - x) > (j ? 24 : width / 2 + 10)) &&
            !line.some((l) => Math.abs(at - l) < 9)
          )
            plant(at, z + 5 * noise(j, "fila", i), `${j} ${i}`);
        }
      for (let z = shore + 16; z < fence - 70; z += 11)
        if (Math.abs(z - front) > 12)
          for (const [x] of ways)
            for (const d of [-16, 16]) plant(x + d, z, `${d} ${Math.round(z)}`);
      return list.filter(
        ([x, z]) => !taken.some(([a, b, c, d]) => x > a && x < c && z > b && z < d),
      );
    }),
    { g, px } = p,
    seen = all.map(([x, z, v]) => [
      p.pixel(x, z, 3 + 1.8 * v),
      (2.3 + 1.7 * v) / px,
      Math.floor(v * 53) % 4,
    ]);
  // All of a green at once: the crown, and two lighter rounds towards the sun
  p.upright([0, 0], () => {
    for (const [by, off, part] of [
      [0.86, 0, 1],
      [1, -0.22, 0.72],
      [1.12, -0.36, 0.4],
    ])
      for (const [i, green] of greens.entries()) {
        g.fillStyle = tone(green, by);
        g.beginPath();
        for (const [[x, y], r, k] of seen) {
          if (k !== i) continue;
          g.moveTo(x + r * (off + part), y + r * off);
          g.arc(x + r * off, y + r * off, r * part, 0, 7);
        }
        g.fill();
      }
  });
}
