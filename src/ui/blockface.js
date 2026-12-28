// The drawings of the panel of a block, as the text of an SVG. section() is the block from one end, to
// scale, with its crane, and fromAbove() the block with its two ends. What can be pressed there says in
// its data what it chooses: `cell` the rows and the tiers, `lane` the side of the trucks and `cold` the
// bays of reefers of an end.
import { blockDepth, drawLimits } from "../model/drawing.js";
import { laneInset } from "../model/layout.js";
import { noise } from "../model/noise.js";
import { hues } from "./planstacks.js";

const tier = 2.64,
  box = 2.44, // metres across a container
  steel = "#59666d",
  tyre = "#27333b",
  glass = "#4f7f97",
  chilled = "#eef2f2",
  danger = "#ff8a1f",
  outline = 'stroke="#142d40" stroke-opacity=".22" stroke-width=".12"'; // for the white ones
// The edge of a crane, which may be white as well, `w` wide
const edge = (w) => `stroke="#142d40" stroke-opacity=".5" stroke-width="${w}"`;
const num = (v) => +v.toFixed(2);
// An element with its attributes, from the corner on the left and at the top
export const rect = (x, y, w, h, fill, more = "") =>
  `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="${fill}" ${more}/>`;
export const svg = ([x, y, w, h], ...parts) =>
  `<svg viewBox="${[x, y, w, h].map(num).join(" ")}" aria-hidden="true">${parts.flat(9).filter(Boolean).join("")}</svg>`;
// A container seen from its end, with its floor y metres up: the machinery of a reefer, or the sign of
// dangerous goods. `more` goes in its element.
function crate(x, y, color, cargo, more = "") {
  const top = -y - tier + 0.1,
    mid = x + box / 2;
  return [
    rect(x, top, box, tier - 0.1, cargo === "reefer" ? chilled : color, `${more} ${outline}`),
    cargo === "reefer" && [
      rect(x + 0.4, top + 0.35, box - 0.8, 0.5, "#9fb2bd", 'class="mark"'),
      `<circle cx="${num(mid)}" cy="${num(top + 1.65)}" r="0.55" fill="#6f8794" class="mark"/>`,
    ],
    cargo === "imo" &&
      `<path d="M${num(mid)} ${num(top + 0.55)}l.75 .75-.75 .75-.75-.75z" fill="${danger}" stroke="#fff" stroke-width=".18" class="mark"/>`,
  ].map((v) => v || "");
}
// The front of a truck, around x, with the container that it brings
export const truck = (x, color) => [
  rect(x - 1.22, -4.2, 2.44, 2.6, color),
  rect(x - 1.25, -3.5, 2.5, 2.8, "#f0f2f1"),
  rect(x - 1, -3.2, 2, 1.1, "#2d3b44"),
  [-1.2, 0.6].map((u) => rect(x + u, -0.9, 0.6, 0.9, tyre)),
];
// A yard crane over the ground, with its legs around `a` and `b` and its beam `high` metres up. Its load
// hangs at x. `mode` says how it works: with a cab, with a signal from the control room or on rails.
function crane({ a, b, high, x, color, mode, load }) {
  const beam = -high - 1.5,
    under = beam + 1.5,
    foot = mode === "auto" ? -1 : -1.5;
  return [
    [a, b].map((u) =>
      mode === "auto"
        ? [
            rect(u - 0.9, -0.35, 1.8, 0.35, steel, 'class="rail"'),
            rect(u - 0.55, -1.1, 1.1, 0.75, tyre),
          ]
        : rect(u - 0.6, -1.7, 1.2, 1.7, tyre, 'rx="0.4"'),
    ),
    // Its two legs and the beam, in one piece
    `<path d="M${num(a - 1.2)} ${num(beam)}H${num(b + 1.2)}V${num(under)}H${num(b + 0.5)}V${foot}h-1V${num(under)}H${num(a + 0.5)}V${foot}h-1V${num(under)}H${num(a - 1.2)}z" fill="${color}" ${edge(0.16)}/>`,
    // Its trolley, with the ropes, the spreader and a container
    rect(x - 1.9, beam - 0.9, 3.8, 0.9, steel),
    [-0.9, 0.9].map((u) => rect(x + u - 0.07, beam + 1.5, 0.14, 0.9, steel)),
    rect(x - 1.22, beam + 2.4, 2.44, 0.35, "#e2b33c"),
    crate(x - box / 2, -beam - 2.75 - tier + 0.1, load.color, load.cargo),
    mode === "manual" && [
      rect(x + 2.1, beam + 1.5, 2, 2.1, glass, 'class="cab" rx="0.3"'),
      rect(x + 2.1, beam + 3, 2, 0.6, "#dfe5e6"),
    ],
    mode === "remote" &&
      [1.3, 2.4].map(
        (r) =>
          `<path d="M${num(b - r * 0.7)} ${num(beam - 0.6 - r * 0.7)}a${r} ${r} 0 0 1 ${num(1.4 * r)} 0" fill="none" stroke="${steel}" stroke-width=".45" class="signal"/>`,
      ),
  ].map((v) => v || "");
}
// The fence of an automatic block, at x
const fence = (x) => [
  rect(x - 0.12, -2.6, 0.24, 2.6, steel, 'class="fence"'),
  rect(x - 0.45, -2.6, 0.9, 0.2, steel),
];

const [, mostRows] = drawLimits.rows,
  [, mostTiers] = drawLimits.tiers,
  highest = mostTiers * tier + 9, // over the crane of the highest block
  widest = blockDepth(mostRows);
// A line with its two ends and what it measures: across, from x0 to x1 at y, or up from the ground at x to
// some metres, with its text on the side `out`, -1 or 1
const across = (x0, x1, y, text) => [
  `<path d="M${num(x0)} ${y - 0.6}v1.2M${num(x1)} ${y - 0.6}v1.2M${num(x0)} ${y}H${num(x1)}" class="size"/>`,
  `<text x="${num((x0 + x1) / 2)}" y="${y + 2.6}">${text}</text>`,
];
function upright(x, high, out, text) {
  const place = `${num(x + (out < 0 ? -0.8 : 2.4))} ${num(-high / 2)}`,
    [tx, ty] = place.split(" ");
  return [
    `<path d="M${num(x - 0.6)} 0h1.2M${num(x - 0.6)} ${num(-high)}h1.2M${num(x)} 0V${num(-high)}" class="size"/>`,
    `<text x="${tx}" y="${ty}" transform="rotate(-90 ${place})">${text}</text>`,
  ];
}
// A block from its right end or, if it is turned, from the one of the quay, with the places that it
// could also take. `extra` are the rows that a transfer area adds, `color` is the one of its crane and
// `sizes` the texts of its width and of the height of its stacks.
export function section({ sizes = ["", ""], ...b }) {
  const { rows, tiers, mode, cargo, extra, color, name } = b,
    deep = blockDepth(rows),
    // The lane is on the left of the drawing, or on the right.
    left = b.turn ? b.dir > 0 : b.dir < 0,
    // From metres across, from the lane, to those of the drawing
    at = (v) => (left ? laneInset + v : widest - laneInset - v),
    legs = [at(-6), at(6.6 + 3 * rows)].sort((m, n) => m - n),
    edge = left ? 0 : widest - deep,
    colours = (k) => hues(mostTiers, noise("color", name, 0, k)),
    cells = [];
  for (let k = -extra; k < mostRows; k++)
    for (let t = 0; t < mostTiers; t++) {
      const x = at(6.5 + 3 * k) - box / 2,
        used = k < rows && t < tiers;
      if (k < 0 && !used) continue;
      // The rows of the transfer area are always there, so a press on them leaves the others alone.
      const choice = `data-cell="${k < 0 ? rows : k + 1} ${t + 1}"`;
      cells.push(
        used
          ? crate(x, t * tier, colours(k)[t], cargo, choice)
          : rect(
              x,
              -(t + 1) * tier + 0.1,
              box,
              tier - 0.1,
              "none",
              `class="free" rx="0.3" ${choice}`,
            ),
      );
    }
  // The height goes beyond the lane, where there is never anything else, with a line from the stacks.
  const out = left ? -1 : 1,
    aside = left ? -1.4 : widest + 1.4,
    top = num(-tiers * tier);
  return svg(
    [left ? -4 : 0, -highest, widest + 4, highest + 4.8],
    rect(edge, 0, deep, 0.7, "#9ba7ae", 'class="ground"'),
    across(edge, edge + deep, 2, sizes[0]),
    upright(aside, tiers * tier, out, sizes[1]),
    `<path d="M${num(aside)} ${top}H${num(at(6.5 - 3 * extra) + (out * box) / 2)}" class="size" stroke-dasharray=".7 .7"/>`,
    cells,
    mode === "auto" && [edge + 0.5, edge + deep - 0.5].map(fence),
    crane({
      ...{ a: legs[0], b: legs[1], high: tiers * tier + 6.4, color, mode },
      x: at(6.5 + 3 * Math.floor(rows / 2)),
      load: { color: colours(-9)[0], cargo },
    }),
    // A press on its truck takes the lane to the other side.
    !extra && [
      truck(at(0), colours(-7)[1]),
      rect(at(0) - 2.7, -4.4, 5.4, 4.4, "transparent", `class="lane" data-lane="${-b.dir}"`),
    ],
  );
}
// The crane of a way of working over a small block, to choose it
export function cranePicture(mode, color) {
  const rows = 4,
    b = 6.6 + 3 * rows;
  return svg(
    [-9.6, -17.6, b + 13.2, 18.2],
    rect(-9.6, 0, b + 13.2, 0.6, "#9ba7ae"),
    Array.from({ length: rows * 2 }, (_, i) =>
      crate(
        6.5 + 3 * (i % rows) - box / 2,
        Math.floor(i / rows) * tier,
        hues(1, noise("manejo", i))[0],
      ),
    ),
    mode === "auto" && [-8.8, b + 2.6].map(fence),
    crane({ a: -6, b, high: 13, x: 9.5, color, mode, load: { color: hues(1, 0.3)[0] } }),
    truck(0, hues(1, 0.7)[0]),
  );
}
// Some containers of a cargo, to choose it
export const cargoPicture = (cargo) =>
  svg(
    [-0.4, -2 * tier - 0.3, 9.2, 2 * tier + 0.7],
    [0, 1, 2, 3, 4].map((i) =>
      crate(
        (i % 3) * 3 + (i > 2 ? 1.5 : 0),
        i > 2 ? tier : 0,
        hues(1, noise("carga", cargo ?? "", i))[0],
        cargo,
      ),
    ),
  );

const strip = [300, 46]; // the size of the block from above
// A block from above, with its first end on the left: its bays, of which `bays` is how many there are,
// and the areas where shuttles or trucks come for its containers.
export function fromAbove({ bays, rows, cargo, cold = {}, transfer = {}, color, name }) {
  const [w, h] = strip,
    zone = 34,
    x0 = transfer.lo ? zone : 0,
    x1 = w - (transfer.hi ? zone : 0),
    step = (x1 - x0) / bays,
    row = h / rows,
    half = Math.ceil(bays / 2);
  const list = Array.from({ length: bays }, (_, i) => {
    const near = i < half,
      n = near ? i + 1 : bays - i,
      end = near ? "lo" : "hi",
      own = i < (cold.lo ?? 0) || i >= bays - (cold.hi ?? 0),
      all = cargo === "reefer" || own;
    return [
      rect(
        x0 + i * step + 0.7,
        0,
        step - 1.4,
        h,
        all ? "#8fd0ff" : hues(1, noise("bahía", name, i))[0],
        cargo ? "" : `class="${own ? "cold" : "bay"}" data-cold="${end} ${n}"`,
      ),
    ];
  });
  const crane = x0 + step * (Math.floor(bays * 0.6) + 0.5);
  return svg(
    [0, -3, w, h + 6],
    list,
    // The rows, and what is around the dangerous goods
    Array.from({ length: rows - 1 }, (_, k) =>
      rect(x0, (k + 1) * row - 0.5, x1 - x0, 1, "var(--bg)", 'class="mark"'),
    ),
    cargo === "imo" &&
      `<path d="M${num(x0 + 1)} 1H${num(x1 - 1)}V${h - 1}H${num(x0 + 1)}z" fill="none" stroke="${danger}" stroke-width="2.4" class="mark"/>`,
    [-3, 3].map((u) => rect(crane + u - 1.2, -3, 2.4, h + 6, color, `class="mark" ${edge(0.6)}`)),
    [
      ["lo", 0],
      ["hi", x1],
    ].map(([end, x]) =>
      transfer[end]
        ? [
            rect(x, 0, zone, h, "#b3bdc2", 'class="end"'),
            [0.22, 0.5, 0.78].map((k) =>
              rect(x + 6, h * k - 4, zone - 12, 8, k === 0.5 ? "none" : hues(1, k)[0]),
            ),
          ]
        : "",
    ),
  );
}
