// Containers on the plan: the blocks with their crane, the zones where they are stacked and the ships. As the
// rest of the pieces, see planpieces.js.
import { coverAt, coverFrom, funnelParts, gearParts, houseBox } from "../model/hull.js";
import { transferPlaces } from "../model/layout.js";
import { boxIn, place } from "../model/motion.js";
import { noise } from "../model/noise.js";
import { cornersOf } from "../model/polygon.js";
import { coldYard, isCold } from "../model/reefer.js";
import { colors, funnels, hulls } from "../model/sim.js";
import { half as apart, long, pairsIn } from "../model/sizes.js";
import { halfBreadth, shipDesign, topOf } from "../model/stowage.js";
import { tone } from "./planbrush.js";

const tier = 2.64,
  cold = "#eef2f2",
  sun = "rgba(12, 26, 38, 0.24)";
export const glass = "#4f7f97";
// Of the containers of each shipping line, of its hulls and of its funnels
export const [paint, hullPaint, funnelPaint] = [colors, hulls, funnels].map((list) =>
  list.map((n) => `#${n.toString(16).padStart(6, "0")}`),
);
// As many as fit in some metres, evenly spaced around the middle
export const spread = (length, step) => {
  const n = Math.max(0, Math.floor(length / step));
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);
};
// Box on the ground of the terminal from two corners in a frame
export const area = (frame, u0, v0, u1, v1) => {
  const [a, , b, c, , d] = boxIn(frame, [u0, 0, v0, u1, 0, v1]);
  return [a, b, c, d];
};
// The same as a piece has it: the `box` and, when the frame is not square to the front, its `shape`
export const footing = (frame, u0, v0, u1, v1) => ({
  box: area(frame, u0, v0, u1, v1),
  ...(Math.abs(Math.sin(2 * frame.angle)) > 1e-6 && {
    shape: cornersOf([u0, v0, u1, v1]).map(([u, v]) => {
      const { x, z } = place(frame, u, v);
      return [x, z];
    }),
  }),
});
// What does not change from one drawing to the next, by a text that says all that it depends on
const kept = new Map();
export function keep(key, make) {
  if (!kept.has(key)) {
    if (kept.size > 900) kept.clear();
    kept.set(key, make());
  }
  return kept.get(key);
}

// Containers over the ground, y0 metres up. `columns` go by u, each one { u, cells } with its cells by v:
// { v, tiers }, the colour of each container from below, and `short` when the ones on top are of 20 ft. A
// column may be something else that stands between them, as { u, draw }.
function pile(p, columns, y0 = 0) {
  const { g } = p,
    L = long[40] / 2,
    W = 1.22,
    lines = columns.toSorted((a, b) => a.u - b.u);
  if (!p.lean) {
    // Only the ones on top, all those of a colour at once, and then the lower stacks darker
    const tops = new Map(),
      depths = new Map(),
      highest = Math.max(0, ...lines.flatMap((c) => (c.cells ?? []).map((o) => o.tiers.length)));
    const put = (map, key, box) => (map.has(key) ? map.get(key).push(box) : map.set(key, [box]));
    for (const { u, cells, draw } of lines) {
      draw?.(p);
      for (const { v, tiers, short } of cells ?? [])
        for (const [from, to] of short
          ? [
              [-L, -apart + long[20] / 2],
              [apart - long[20] / 2, L],
            ]
          : [[-L, L]]) {
          const box = [u + from, v - W, to - from, 2 * W];
          put(tops, tiers.at(-1), box);
          if (tiers.length < highest) put(depths, highest - tiers.length, box);
        }
    }
    const fill = (boxes, color) => {
      g.fillStyle = color;
      g.beginPath();
      for (const box of boxes) g.rect(...box);
      g.fill();
    };
    for (const [color, boxes] of tops) fill(boxes, color);
    for (const [n, boxes] of depths) fill(boxes, `rgba(12, 26, 38, ${Math.min(0.5, 0.11 * n)})`);
    return;
  }
  // Leaning, from the far corner to the near one. Of each wall only what is over its neighbour is drawn.
  const [ru, rv] = p.rise,
    [du, dv] = [ru > 0 ? -1 : 1, rv > 0 ? -1 : 1],
    n = lines.length;
  for (let i = du > 0 ? 0 : n - 1; i >= 0 && i < n; i += du) {
    const { u, cells, draw } = lines[i];
    draw?.(p);
    if (!cells) continue;
    const m = cells.length;
    for (let k = dv > 0 ? 0 : m - 1; k >= 0 && k < m; k += dv) {
      const { v, tiers, short } = cells[k],
        h = tiers.length,
        y = y0 + h * tier;
      for (const w of p.walls([u - L, v - W, u + L, v + W])) {
        const beside =
            w.axis === "x"
              ? cells[k + dv]
              : lines[i + du]?.cells?.find((o) => Math.abs(o.v - v) < 1),
          from = Math.max(0, (beside?.tiers.length ?? 0) - 1);
        // While the view turns, a wall is of one colour.
        for (let l = p.quick ? Math.max(from, h - 1) : from; l < h; l++)
          p.patch(
            w,
            w.from,
            w.to,
            y0 + (p.quick ? from : l) * tier,
            y0 + (l + 1) * tier - 0.14,
            tone(tiers[l], w.by),
          );
      }
      g.fillStyle = tiers[h - 1];
      const at = v - W + rv * y;
      if (short)
        for (const e of [-apart, apart])
          g.fillRect(u + e - long[20] / 2 + ru * y, at, long[20], 2 * W);
      else g.fillRect(u - L + ru * y, at, 2 * L, 2 * W);
    }
  }
}
// The colours of a stack of so many, from a number between 0 and 1
export const hues = (levels, v) =>
  Array.from({ length: levels }, (_, l) => paint[Math.floor(v * 4099 + l * 13) % 8]);

// ---- Trucks and yard cranes
const cabs = ["#f0f2f1", "#d8452f", "#2074bb", "#18989d"];
// A truck along u that goes to `way`, 1 or -1. `v` between 0 and 1 says what it carries, and which cab it has.
// Without a cab it is a trailer that waits.
export function truck(p, u, at, way, v, cab = true) {
  const W = 1.25,
    n = Math.floor(v * 97),
    parts = [
      () => {
        p.prism([u - 6.6, at - W, u + 6.6, at + W], 0.8, 1.5, "#59666d");
        if (n % 5) p.prism([u - 6.1, at - W, u + 6.1, at + W], 1.5, 4.1, paint[n % 8]);
      },
    ];
  if (cab) {
    const c = u + way * 8.7,
      color = cabs[n % 4];
    parts.push(() => {
      p.prism([c - 1.4, at - W, c + 1.4, at + W], 0.6, 3.6, color);
      const front = c + way * 0.75;
      p.flat([front - 0.35, at - W + 0.2, front + 0.35, at + W - 0.2], "#2d3b44", 3.65);
    });
  }
  if (way * p.rise[0] > 0) parts.reverse();
  for (const part of parts) part();
}
// Gantry over some rows, at u of its frame, with its legs at v0 and v1. With `far` it draws the leg on the
// far side, and without it the rest.
function gantry(p, { u, v0, v1, high, color, cab, load }, far) {
  const [a, b] = [Math.min(v0, v1), Math.max(v0, v1)],
    [near, other] = p.rise[1] > 0 ? [a, b] : [b, a],
    side = far ? other : near;
  p.prism([u - 7.6, side - 0.8, u + 7.6, side + 0.8], 0, 1.7, tone(color, 0.9), color);
  if (p.lean)
    for (const e of [-6.6, 6.6])
      p.prism([u + e - 0.7, side - 0.7, u + e + 0.7, side + 0.7], 1.7, high, color);
  if (far) return;
  for (const e of [-3.6, 3.6])
    p.prism([u + e - 0.8, a - 0.9, u + e + 0.8, b + 0.9], high, high + 2, color);
  // Its trolley, with the cab of a driver on one side
  const at = v0 + (v1 - v0) * load;
  p.prism([u - 4.6, at - 2.2, u + 4.6, at + 2.2], high + 2, high + 3.4, "#dfe5e6", "#c3ccd0");
  if (cab) p.prism([u + 1.6, at + 2.2, u + 4.2, at + 4.6], high - 1.6, high + 1.4, glass);
}
// Shadows of that gantry on what is `base` metres up
function gantryShade(p, { u, v0, v1, high }, base = 0) {
  const [a, b] = [Math.min(v0, v1), Math.max(v0, v1)];
  for (const e of [-3.6, 3.6])
    p.shadow([u + e - 0.8, a, u + e + 0.8, b], high + 2 - base, high - base);
}

// ---- Blocks
// The stacks of a block, by its bays and its rows from the lane
const stock = (b) =>
  keep(
    ["bloque", b.name, b.bays.length, b.rows, b.extra, b.fore, b.tiers, b.face, b.end].join("|"),
    () =>
      b.bays.map((_, i) => {
        const chilled = isCold(b, i),
          extra = chilled ? b.fore : b.extra;
        return Array.from({ length: b.rows + extra }, (_, j) => {
          const k = j - extra,
            levels = Math.max(
              1,
              Math.round(b.tiers * (0.42 + 0.58 * noise("plano", b.name, i, k))),
            );
          return {
            k,
            tiers: chilled ? Array(levels).fill(cold) : hues(levels, noise("color", b.name, i, k)),
            short: !chilled && pairsIn(levels, b.name, i, k) === levels,
          };
        });
      }),
  );
// `tint` is the colour of its way of working, `color` that of its crane and `inks` the ones of the plan
export function block(b, { tint, color, inks }) {
  const { dir, lane, x0, x1, top, bottom, mode } = b,
    // The frame of a block turns around the middle of the terminal.
    frame = { ...b.frame, x: 0, z: 0 },
    own = (draw) => (p) => p.within(frame, () => draw(p)),
    arm = {
      ...{ u: b.x, v0: lane - dir * 6, v1: lane + dir * (6.6 + 3 * b.rows), color },
      ...{ high: b.tiers * tier + 6.4, cab: mode === "manual", load: 0.3 + 0.5 * noise(b.name) },
    },
    [s0, s1] = [lane + dir * 5, lane + dir * (5 + 3 * b.rows)].sort((m, n) => m - n),
    // Where the stacks are: all of it, or up to the transfer area
    [w0, w1] = b.end < 0 ? [b.x + 7, x1] : b.end > 0 ? [x0, b.x - 7] : [x0, x1],
    // Its lane, from street to street in an open block
    a0 = b.open && b.lo ? b.lo.u + b.lo.road.width / 2 : x0,
    a1 = b.open && b.hi ? b.hi.u - b.hi.road.width / 2 : x1,
    mean = b.tiers * tier * 0.75,
    top1 = b.tiers * tier;
  return {
    box: area(frame, x0 - 3, top, x1 + 3, bottom),
    high: top1 + 10,
    key: JSON.stringify([
      ...[
        b.name,
        b.bays.length,
        b.rows,
        b.extra,
        b.tiers,
        b.face,
        b.end,
        b.cargo,
        mode,
        dir,
        color,
      ],
      ...[b.frame.angle, b.heading, b.racks?.map((r) => Math.round(r.u - x0))],
      ...[b.x - x0, x1 - x0].map(Math.round),
    ]),
    ground: own((p) => {
      p.flat([x0, top, x1, bottom], tint);
      p.flat([x0, top, x1, bottom], "rgba(244, 244, 238, 0.78)");
      p.flat(b.end ? [w0, top + 3, w1, bottom - 3] : [w0, s0, w1, s1], "#7f8b91");
      // The ground of the crane: its rails, or the strip of its wheels
      for (const v of [arm.v0, arm.v1]) {
        p.flat([x0 - 3, v - 1.1, x1 + 3, v + 1.1], "#cfd3ce");
        if (mode === "auto") p.flat([x0 - 3, v - 0.25, x1 + 3, v + 0.25], "#5b666c");
      }
      if (b.end) {
        const [u0, u1] = b.end < 0 ? [a0, b.x + 6.5] : [b.x - 6.5, a1];
        for (const v of transferPlaces(b).places) {
          p.flat([u0, v - 1.9, u1, v + 1.9], inks.lane);
          for (const e of [-1.9, 1.9])
            p.flat([b.x - 6.5, v + e - 0.15, b.x + 6.5, v + e + 0.15], "#e2b33c");
        }
        return;
      }
      p.flat([a0, lane - 2.7, a1, lane + 2.7], inks.lane);
      for (const e of [-2.3, 2.3]) p.flat([x0, lane + e - 0.12, x1, lane + e + 0.12], "#e2b33c");
      // The way of its trucks
      const h = b.heading;
      for (let u = x0 + 14; u < x1 - 8; u += 48) {
        p.shape(
          [
            [u + 3 * h, lane],
            [u - h, lane - 1.3],
            [u - h, lane + 1.3],
          ],
          "#fff",
        );
        const [from, to] = [u - 3.4 * h, u - h].sort((m, n) => m - n);
        p.flat([from, lane - 0.3, to, lane + 0.3], "#fff");
      }
    }),
    shade: own((p) => {
      p.shadow([w0 + 1, s0, w1 - 1, s1], mean);
      gantryShade(p, arm);
    }),
    solid: own((p) => {
      const { g } = p,
        // The lane is on the far side of the stacks, or on the near one.
        behind = dir * p.rise[1] < 0,
        waits = !b.end && noise("camión", b.name) < 0.6,
        served = () => waits && truck(p, b.x, lane, b.heading, noise("carga", b.name));
      gantry(p, arm, true);
      if (behind) served();
      const rack = (r) => ({
          u: r.u,
          draw: () => {
            const [v0, v1] = [s0 - (dir > 0 ? 3 * b.fore : 0), s1 + (dir > 0 ? 0 : 3 * b.fore)];
            p.prism([r.u - 0.6, v0, r.u + 0.6, v1], 0, top1, inks.cold, "#6f9fc4");
          },
        }),
        // What it keeps on the ground of its transfer area, for the shuttles
        handed = (b.end ? transferPlaces(b).places : [])
          .map((v, i) => ({ v, tiers: hues(1, noise("suelto", b.name, i)), i }))
          .filter(({ i }) => noise("entrega", b.name, i) < 0.6)
          .sort((m, n) => m.v - n.v);
      pile(p, [
        ...stock(b).map((cells, i) => ({
          u: b.bays[i],
          cells: (dir > 0 ? cells : cells.toReversed()).map((c) => ({ ...c, v: b.rowZ(c.k) })),
        })),
        ...(b.racks ?? []).map(rack),
        ...(handed.length ? [{ u: b.x, cells: handed }] : []),
      ]);
      if (b.cargo === "imo") {
        g.strokeStyle = inks.danger;
        g.lineWidth = Math.max(1.4, 1.5 * p.px);
        g.strokeRect(x0 + 0.5, s0 - 0.6, x1 - x0 - 1, s1 - s0 + 1.2);
      }
      if (!behind) served();
      gantryShade(p, arm, mean);
      p.shadows(sun, mean);
      gantry(p, arm);
    }),
  };
}

// ---- Zones where containers are stacked. `o` is the zone, and each one gives the steps of its piece.
export const heaps = {
  // Empty ones, in blocks of up to four rows with an aisle between them
  empties({ name, x, z, w, d, h }) {
    const tiers = Math.max(1, Math.min(6, Math.floor(h / tier))),
      rows = Math.min(4, Math.floor(d / 2.7)),
      aisles = spread(Math.max(d - 4, 20), 20),
      own = (draw) => (p) => w > 13 && p.within({ x, z, angle: 0 }, () => draw(p));
    return {
      shade: own((p) => {
        for (const v of aisles)
          p.shadow([2 - w / 2, v - rows * 1.3, w / 2 - 2, v + rows * 1.3], tiers * tier * 0.7);
      }),
      solid: own((p) =>
        pile(
          p,
          keep(["vacíos", name, w, d, h].join("|"), () =>
            spread(Math.max(w - 4, 12.7), 12.7).map((u) => ({
              u,
              cells: aisles.flatMap((v) =>
                Array.from({ length: rows }, (_, k) => {
                  const color = paint[Math.floor(97 * noise("tono", name, u, k)) % 8],
                    levels = Math.max(1, tiers - Math.floor(3 * noise("vacío", name, u, v, k)));
                  return {
                    v: v + (k - (rows - 1) / 2) * 2.6,
                    tiers: Array.from({ length: levels }, (_, l) => tone(color, l % 2 ? 0.94 : 1)),
                  };
                }),
              ),
            })),
          ),
        ),
      ),
    };
  },
  // Reefers, plugged to their racks
  reefer(o, inks) {
    const name = o.name.trim(),
      b = coldYard({ ...o, name }),
      own = (draw) => (p) => p.within(b.frame, () => draw(p)),
      [v0, v1] = [b.rowZ(b.rows - 0.5), b.rowZ(-0.5)].sort((m, n) => m - n);
    return {
      shade: own((p) => {
        for (const u of b.bays) p.shadow([u - 6, v0, u + 6, v1], b.tiers * tier * 0.6);
      }),
      solid: own((p) =>
        pile(p, [
          ...b.bays.map((u, i) => ({
            u,
            cells: Array.from({ length: b.rows }, (_, k) => ({
              v: b.rowZ(k),
              tiers: Array(
                Math.max(1, Math.round(b.tiers * (0.4 + 0.6 * noise("pila", name, i, k)))),
              ).fill(cold),
            })).sort((m, n) => m.v - n.v),
          })),
          ...b.racks.map((r) => ({
            u: r.u,
            draw: () => {
              const box = [r.u - 0.7, v0, r.u + 0.7, v1];
              p.prism(box, 0, b.tiers * tier, inks.cold, "#6f9fc4");
            },
          })),
        ]),
      ),
    };
  },
  // Dangerous goods, in groups of three rows
  imo({ name, x, z, w, d }) {
    const turned = d > w,
      [W, D] = turned ? [d, w] : [w, d],
      deep = D / 2 - 6.4,
      groups = D < 13 ? [] : spread(W - 3, 17.6);
    return {
      solid: (p) =>
        p.within({ x, z, angle: turned ? Math.PI / 2 : 0 }, () =>
          pile(
            p,
            groups.map((u, i) => ({
              u,
              cells: (D < 34 ? [-1] : [-1, 1]).flatMap((s) =>
                [-1, 0, 1].map((k) => ({
                  v: s * deep + k * 2.75,
                  tiers: hues(
                    1 + Math.floor(2.5 * noise("pila", name, i, s, k)),
                    noise("tono", name, i, s, k),
                  ),
                })),
              ),
            })),
          ),
        ),
    };
  },
};

// ---- Ships
const deck = 6.3,
  water = -2.6,
  // All that the look of a ship depends on. Its place on the quay does not count.
  looks = (s) => [
    ...["buque", s.vessel, s.line, s.model, s.beam, Math.round(10 * (s.stern - s.x))],
    ...[Math.round(10 * (s.bow - s.x)), s.columns.join()],
  ];
// The design of a ship measured from its s.x, which takes a while to work out: its hull and its load
const designOf = (s) =>
  keep(looks(s).join("|"), () => {
    const d = shipDesign({ ...s, stern: s.stern - s.x, bow: s.bow - s.x, x: 0 }),
      columns = new Map(),
      colours = new Map();
    for (const c of d.load) {
      const key = `${c.x}|${c.z}`;
      if (!colours.has(key)) colours.set(key, new Map());
      colours.get(key).set(Math.round(c.y / tier), paint[c.line]);
    }
    for (const { x, z, pairs, levels } of d.stacks) {
      if (!columns.has(x)) columns.set(x, []);
      const tiers = [...colours.get(`${x}|${z}`).values()];
      columns.get(x).push({ v: z, tiers, short: pairs === levels });
    }
    const sheer = Array.from({ length: 23 }, (_, i) => {
      const x = d.stern + ((d.bow - d.stern) * i) / 22;
      return [x, halfBreadth(d, x)];
    });
    return {
      d,
      columns: [...columns].map(([u, cells]) => ({ u, cells: cells.sort((a, b) => a.v - b.v) })),
      hull: [
        ...sheer.map(([x, w]) => [x, d.centre - w]),
        ...sheer.toReversed().map(([x, w]) => [x, d.centre + w]),
      ],
    };
  });
// The points around a ship in the terminal, [x, z], to mark it
export const hullOf = (s) =>
  designOf(s).hull.map(([u, v]) => {
    const { x, z } = place(s.frame, s.x + u, v);
    return [x, z];
  });
export function ship(s) {
  const { d, columns, hull } = designOf(s),
    color = hullPaint[s.line],
    own = (draw) => (p) =>
      p.within(s.frame, () => p.within({ x: s.x, z: 0, angle: 0 }, () => draw(p))),
    c = d.centre,
    broad = d.beam / 2;
  // A part of its design, as a box with its roof and its walls
  const part = (p, { x, z, long, wide, from, to }, roof, side) =>
    p.prism([x - long / 2, z - wide / 2, x + long / 2, z + wide / 2], from, to, roof, side);
  // What rises over the rail of the bow, the far plates first: a wind deflector or, in the colour of
  // the hull, the walls and the roof of a deckhouse inside it
  const cover = (p) => {
    const [ru, rv] = p.rise,
      from = coverFrom(d),
      xs = Array.from({ length: 9 }, (_, i) => from + ((d.bow - from) * i) / 8),
      rim = [-1, 1].flatMap((side) =>
        (side < 0 ? xs : xs.toReversed()).map((x) => [x, c + side * halfBreadth(d, x)]),
      ),
      top = ([x]) => Math.max(deck, coverAt(d, x)),
      raised = ([x, z], y) => [x + ru * y, z + rv * y],
      wall = d.cowl ? color : "#e8ecec",
      far = ([a, b]) => ru * (a[0] + b[0]) + rv * (a[1] + b[1]),
      plates = rim.map((a, i) => [a, rim[(i + 1) % rim.length]]);
    if (p.lean)
      for (const [a, b] of plates.sort((a, b) => far(b) - far(a))) {
        if (!d.cowl && a[0] === from && b[0] === from) continue;
        const turn = Math.abs(b[0] - a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
        p.shape(
          [raised(a, deck), raised(b, deck), raised(b, top(b)), raised(a, top(a))],
          tone(wall, 0.66 + 0.2 * turn),
        );
      }
    if (d.cowl)
      p.shape(
        rim.map((a) => raised(a, top(a))),
        wall,
      );
  };
  // The house and the funnel, between the containers
  const house = (p) => {
    // As broad as the ship with its wings, but for a bridge at the bow, where the deck is narrower
    const w = Math.min(broad * 0.94, halfBreadth(d, d.bridge + 4.6)),
      high = d.eye + 1.5,
      low = d.cowl ? houseBox(d).to : deck,
      b = d.bridge;
    if (d.cowl) cover(p);
    p.prism([b - 4.6, c - w, b + 4.6, c + w], low, high, "#f4f6f5", "#e8ecec", (o) => {
      for (let y = low + 2; y < high - 2; y += 3)
        p.patch(o, o.from + 1, o.to - 1, y, y + 1, tone(glass, o.by));
    });
    p.flat([b + 1.6, c - w, b + 4.2, c + w], glass, high + 0.1);
    p.flat([b - 2.6, c - 2, b - 0.6, c + 2], "#d5562c", high + 0.1);
  };
  const funnel = (p) => {
    const [casing, ...stacks] = funnelParts(d);
    // As high as the house in some, and in the rest hidden by the containers
    if (casing.to > 20) part(p, casing, "#f4f6f5", "#e8ecec");
    for (const f of stacks)
      part(p, { ...f, from: casing.to > 20 ? f.from : deck }, "#2b353b", funnelPaint[s.line]);
  };
  // Its own cranes: the foot between the containers and the jib over them
  const gear = gearParts(d);
  return {
    ...footing(s.frame, s.stern, c - broad, s.bow, c + broad),
    high: d.eye + 8,
    key: [...looks(s), s.frame.angle].join("|"),
    ground: own((p) => {
      for (const { x } of [s.from, s.to])
        p.flat([x - s.x - 1.2, -2.6, x - s.x + 1.2, -0.4], "#142d40");
    }),
    shade: own((p) => {
      // In four parts, narrower to the bow
      const far = hull.length - 1;
      for (const [a, b] of [
        [0, 7],
        [7, 14],
        [14, 18],
        [18, 21],
      ]) {
        const v0 = Math.min(hull[a][1], hull[b][1]),
          v1 = Math.max(hull[far - a][1], hull[far - b][1]);
        p.shadow([hull[a][0], v0, hull[b][0], v1], 14, water);
      }
    }),
    solid: own((p) => {
      const [ru, rv] = p.rise;
      if (p.lean)
        for (const [i, a] of hull.entries()) {
          const b = hull[(i + 1) % hull.length],
            [nx, nz] = [b[1] - a[1], a[0] - b[0]],
            l = Math.hypot(nx, nz);
          // The plates that look at the eye
          if (l < 0.01 || (nx * ru + nz * rv) / l > -0.01) continue;
          for (const [y0, y1, plate] of [
            [water, -1.2, "#8e3b30"],
            [-1.2, deck + 0.9, color],
          ])
            p.shape(
              [
                [a[0] + ru * y0, a[1] + rv * y0],
                [b[0] + ru * y0, b[1] + rv * y0],
                [b[0] + ru * y1, b[1] + rv * y1],
                [a[0] + ru * y1, a[1] + rv * y1],
              ],
              tone(plate, 0.8 - (0.14 * nx) / l),
            );
        }
      p.shape(hull, color, deck + 0.9);
      const long = d.bow - d.stern,
        inner = 1 - 2.6 / d.beam;
      p.shape(
        hull.map(([x, z]) => [
          d.stern + 1.2 + ((x - d.stern) * (long - 5)) / long,
          c + (z - c) * inner,
        ]),
        "#76848b",
        deck,
      );
      for (const v of [c - 3, c + 1.6])
        p.flat([d.bow - 16, v, d.bow - 11, v + 1.4], "#c9d1d4", deck);
      const more = [
        { u: d.bridge, draw: house },
        { u: d.funnel, draw: funnel },
        ...d.gear.map(({ x }, i) => ({
          u: x,
          draw: (p) => part(p, { ...gear[3 * i], to: gear[3 * i + 1].to }, "#f4f6f5", "#e8ecec"),
        })),
      ];
      if (d.shield) more.push({ u: d.bow - 5, draw: cover });
      pile(p, [...columns, ...more], topOf(1) - tier);
      for (let i = 2; i < gear.length; i += 3) part(p, gear[i], "#f4f6f5", "#dfe4e4");
    }),
  };
}
