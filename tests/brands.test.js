// What is painted on the sides and doors of a container, without a browser: the canvas only takes
// note of where each text and each outline goes.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const stands = {
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v), r = { capabilities: {}, shadowMap: {} },
    skyLight = { day: { value: 1 }, warmth: { value: 0 }, sunlight: { value: new T.Vector3() } },
    shadeArea = () => {}, zone = "UTC";`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
// Points along an SVG path, ten for each line or curve
function trace(d) {
  const points = [];
  let [x, y, start, bend] = [0, 0, [0, 0]];
  const go = (...stops) => {
    const [a, b, c, e] =
      stops.length > 1 ? [[x, y], ...stops] : [[x, y], [x, y], stops[0], stops[0]];
    for (let t = 0.1; t < 1.05; t += 0.1)
      points.push(
        [0, 1].map(
          (k) =>
            (1 - t) ** 3 * a[k] +
            3 * (1 - t) ** 2 * t * b[k] +
            3 * (1 - t) * t ** 2 * c[k] +
            t ** 3 * e[k],
        ),
      );
    bend = [2 * e[0] - c[0], 2 * e[1] - c[1]];
    [x, y] = e;
  };
  for (const [, letter, list] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const kind = letter.toUpperCase(),
      n = (list.match(/-?(\d*\.\d+|\d+)/g) ?? []).map(Number),
      step = { H: 1, V: 1, M: 2, L: 2, S: 4, C: 6 }[kind];
    if (kind === "Z") go(start);
    for (let i = 0; i < n.length; i += step) {
      const [x0, y0] = letter === kind ? [0, 0] : [x, y],
        at = (k) => [x0 + n[i + k], y0 + n[i + k + 1]];
      if (kind === "H") go([x0 + n[i], y]);
      else if (kind === "V") go([x, y0 + n[i]]);
      else if (kind === "C") go(at(0), at(2), at(4));
      else if (kind === "S") go(bend, at(0), at(2));
      else if (kind === "M" && !i) [x, y] = start = at(0);
      else go(at(0));
    }
  }
  return points;
}
globalThis.Path2D = class {
  constructor(d) {
    this.points = trace(d);
  }
};
// Metres of each part of the atlas by its width: sides of 40 and 20 ft, and doors
const wide = { 512: 12.19, 256: 6.06, 128: 2.44 },
  tall = 2.62;
let parts;
function notebook() {
  const kept = [];
  let at = [1, 1, 0, 0],
    part;
  // Keeps the points of something painted, in metres from the corner of its part.
  const note = (name, points) =>
    part.push({
      name,
      points: points.map(([x, y]) => [
        (at[2] + x * at[0] - part.x) * part.across,
        (at[3] + y * at[1] - part.y) * part.down,
      ]),
    });
  const pen = {
    save: () => kept.push([at, pen.textAlign, pen.textBaseline]),
    restore: () => ([at, pen.textAlign, pen.textBaseline] = kept.pop()),
    scale: (x, y) => (at = [at[0] * x, at[1] * y, at[2], at[3]]),
    translate: (x, y) => (at = [at[0], at[1], at[2] + x * at[0], at[3] + y * at[1]]),
    rect(_x, _y, w, h) {
      part = Object.assign([], { x: at[2], y: at[3], across: wide[w] / (w * at[0]) });
      part.down = tall / (h * at[1]);
      parts.push(part);
    },
    fillText(text, x, y, most = Infinity) {
      const size = +/(\d+)px/.exec(this.font)[1],
        w = Math.min(most, text.length * size * (/mono/.test(this.font) ? 0.6 : 0.75)),
        left = { center: x - w / 2, right: x - w }[this.textAlign] ?? x,
        base = this.textBaseline === "middle" ? y + size * 0.27 : y;
      note(text, trace(`M${left} ${base}h${w}v${-size * 0.73}h${-w}z`));
    },
    fill: (path) => path && note("logo", path.points),
  };
  return new Proxy(pen, { get: (o, key) => o[key] ?? (() => {}) });
}
globalThis.document = { createElement: () => ({ getContext: notebook }) };
parts = [];
const { skins } = await import("../src/scene/containers.js");

// Metres between a number, which is a rectangle, and the nearest point of something else
function apart(number, other) {
  const [x0, x1, y0, y1] = [0, 1].flatMap((k) => {
    const list = number.points.map((p) => p[k]);
    return [Math.min(...list), Math.max(...list)];
  });
  return Math.min(
    ...other.points.map(([x, y]) =>
      Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(y0 - y, y - y1, 0)),
    ),
  );
}

test("El número de un contenedor no se pega al logo de su naviera, mida lo que mida", () => {
  let seen = 0;
  for (let i = 0; i < 8; i++)
    for (const reefer of [false, true])
      for (const mate of [undefined, 8 * 975134 + i]) {
        parts = [];
        skins(i, 8 * 975133 + i, reefer, mate);
        for (const part of parts)
          for (const number of part.filter(({ name }) => /^[A-Z]{4}\d{7}$/.test(name)))
            for (const other of part) {
              if (other === number) continue;
              const gap = apart(number, other);
              assert.ok(gap > 0.15, `${number.name} a ${gap.toFixed(2)} m de «${other.name}»`);
              seen++;
            }
      }
  assert.ok(seen > 100, String(seen));
});
