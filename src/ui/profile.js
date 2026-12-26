// The ship from the side, to scale, with the plan of every bay squeezed into its length and the
// cranes behind it. It works as the index of the bays: each one is a button.
import { t } from "../i18n/index.js";
import {
  boot,
  coverAt,
  coverFrom,
  deckY,
  funnelParts,
  gearParts,
  railAt,
  stemAt,
} from "../model/hull.js";
import { draught, floorAt } from "../model/stow.js";
import { box, bay as pitch, water } from "../model/stowage.js";
import { make } from "./dom.js";

const top = 53, // of the cranes
  margin = 2,
  house = "#b9c3c8",
  antifouling = "#a13a2c";
// n + 1 values from a to b, evenly spaced
const steps = (n, a, b) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// `pick` gets the bay that is pressed, or an empty text when it was already chosen.
export function profile(host, pick) {
  const canvas = make("canvas", ""),
    g = canvas.getContext("2d");
  let d, left, long, high, outline, places;
  // Takes the design of a ship and the cells of stowPlan(), and works out its outline, in metres,
  // the place of each cell and a button for each bay. It paints nothing until draw().
  function open(design, cells) {
    d = design;
    left = d.stern - margin;
    long = d.bow + margin - left;
    high = top + draught(d) - water + margin;
    host.style.aspectRatio = long / high;
    outline = new Path2D();
    for (const x of steps(60, d.stern, d.bow - 20)) outline.lineTo(x, floorAt(d, x));
    for (const y of steps(12, floorAt(d, d.bow - 20), deckY)) outline.lineTo(stemAt(d, y).x, y);
    // What rises over the bow starts at once.
    const wall = coverFrom(d),
      rim = [...steps(60, d.bow, d.stern), ...(wall === null ? [] : [wall, wall - 0.01])];
    for (const x of rim.sort((a, b) => b - a))
      outline.lineTo(x, Math.max(railAt(d, x), coverAt(d, x)));
    // Row by row from the quay, each cell takes a slice of the length of its bay.
    places = [];
    host.replaceChildren(canvas);
    for (const x of new Set(cells.map((c) => c.x))) {
      const list = cells.filter((c) => c.x === x),
        rows = [...new Set(list.map((c) => c.z))].sort((a, b) => a - b),
        wide = box.length / rows.length;
      for (const cell of list)
        places.push({ cell, x: x - box.length / 2 + rows.indexOf(cell.z) * wide, wide });
      const b = make("button", "", list[0].bay);
      b.dataset.bay = list[0].bay;
      b.title = b.ariaLabel = t("Bahía {n}", { n: list[0].bay });
      b.ariaPressed = "false";
      b.style.left = `${(100 * (x - pitch / 2 - left)) / long}%`;
      b.style.width = `${(100 * pitch) / long}%`;
      // A second press lets go of the bay.
      b.onclick = () => pick(b.ariaPressed === "true" ? "" : b.dataset.bay);
      host.append(b);
    }
  }
  // `tint` gives the colour of a cell and whether it is empty. What is ahead of `cut`, if there
  // is one, is faint.
  function draw(tint, cranes, cut, hull, ink) {
    const k = Math.round(host.clientWidth * devicePixelRatio) / long,
      // Whole pixels, or the ship would show between its containers
      across = (x) => left + Math.round((x - left) * k) / k,
      // The same for a height
      up = (y) => top - Math.round((top - y) * k) / k,
      // Rectangle in metres from its lower left corner
      fill = (x, y, w, h) =>
        g.fillRect(across(x), up(y), across(x + w) - across(x), up(y + h) - up(y));
    canvas.width = long * k;
    canvas.height = high * k;
    g.setTransform(k, 0, 0, -k, -left * k, top * k);
    g.lineWidth = 1.4;
    g.strokeStyle = ink;
    for (const x of cranes) {
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(x + s * 10, 0);
        g.lineTo(x + s * 8, 33);
        g.lineTo(x + s * 8, 51);
        g.lineTo(x, 51);
      }
      g.moveTo(x - 8, 33);
      g.lineTo(x + 8, 33);
      g.stroke();
    }
    // The ship between two x of its hull, in metres, with its containers. `alpha` goes from 0 to 1.
    const ship = (from, to, alpha) => {
      g.save();
      g.beginPath();
      g.rect(from, top - high, to - from, high);
      g.clip();
      g.globalAlpha = alpha;
      g.fillStyle = house;
      fill(d.bridge - 4.5, deckY, 9, d.eye + 2 - deckY);
      const part = (p) => fill(p.x - p.long / 2, p.from, p.long, p.to - p.from);
      for (const p of gearParts(d)) part(p);
      for (const p of funnelParts(d)) {
        part(p);
        g.fillStyle = hull;
      }
      g.fill(outline);
      g.save();
      g.clip(outline);
      g.fillStyle = antifouling;
      g.fillRect(left, top - high, long, high - top + boot);
      g.restore();
      for (const { cell, x, wide } of places) {
        const { color, empty } = tint(cell);
        if (!color) continue;
        g.globalAlpha = empty ? alpha / 4 : alpha;
        g.fillStyle = color;
        fill(x, cell.y - box.height / 2, wide, box.height);
      }
      g.restore();
    };
    ship(left, cut || left + long, 1);
    if (cut) ship(cut, left + long, 0.25);
  }
  return { open, draw };
}
