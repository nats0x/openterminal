// The drawings of the panel of a block, as text: from one end, with its crane, and from above
import assert from "node:assert/strict";
import test from "node:test";
import { blockDepth, drawLimits } from "../src/model/drawing.js";
import { cargoPicture, cranePicture, fromAbove, section } from "../src/ui/blockface.js";

const usual = {
  ...{ name: "A01", mode: "manual", w: 164, rows: 6, tiers: 4, dir: -1, turn: 0 },
  ...{ extra: 0, color: "#f05222" },
};
// The elements of a drawing with something in them, as objects with their attributes
const having = (svg, what) =>
  [...svg.matchAll(/<(\w+)([^>]*)>/g)]
    .filter(([, , text]) => text.includes(what))
    .map(([, tag, text]) => ({
      tag,
      ...Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
    }));
const cells = (b) => having(section(b), "data-cell=");

test("La sección de un bloque tiene una casilla por fila y altura, y las que no usa quedan vacías", () => {
  const [, rows] = drawLimits.rows,
    [, tiers] = drawLimits.tiers;
  for (const b of [usual, { ...usual, rows: 5, tiers: 1 }, { ...usual, rows, tiers }]) {
    const all = cells(b);
    assert.equal(new Set(all.map((c) => c["data-cell"])).size, rows * tiers);
    const free = all
      .filter((c) => c.class === "free")
      .map((c) => c["data-cell"].split(" ").map(Number));
    assert.equal(all.length - free.length, b.rows * b.tiers);
    assert.ok(free.every(([r, t]) => r > b.rows || t > b.tiers));
  }
});
test("Los camiones están en el lado de su carril, y con zona de transferencia no pasan por dentro", () => {
  const middle = (b) => {
      const all = cells(b).filter((c) => c.class !== "free");
      return all.reduce((s, c) => s + +c.x, 0) / all.length;
    },
    lane = (b) => +having(section(b), "data-lane=").find((o) => o.class === "lane").x;
  assert.ok(lane(usual) < middle(usual), "el muelle queda a la izquierda");
  assert.ok(lane({ ...usual, dir: 1 }) > middle({ ...usual, dir: 1 }));
  // The one of a turned block with `dir` at 1 is on the left.
  assert.ok(lane({ ...usual, dir: 1, turn: 1 }) < middle({ ...usual, dir: 1, turn: 1 }));
  // A press there takes it to the other side.
  assert.equal(having(section(usual), "data-lane=")[0]["data-lane"], "1");
  const auto = { ...usual, mode: "auto", extra: 3, transfer: { lo: "shuttle", hi: "trucks" } };
  assert.equal(having(section(auto), "data-lane=").length, 0);
  // There its stacks take the place of the lane, and a press on them only chooses the tiers.
  const used = cells(auto).filter((c) => c.class !== "free");
  assert.equal(used.length, 9 * auto.tiers);
  assert.equal(used.filter((c) => c["data-cell"] === `${auto.rows} 2`).length, 1 + auto.extra);
});
test("Cada manejo tiene su grúa: con cabina, con mando a distancia o sobre raíles y con valla", () => {
  const parts = (svg) =>
    ["cab", "signal", "rail", "fence"].filter((k) => having(svg, `class="${k}"`).length);
  for (const [mode, own] of [
    ["manual", ["cab"]],
    ["remote", ["signal"]],
    ["auto", ["rail", "fence"]],
  ]) {
    assert.deepEqual(parts(section({ ...usual, mode })), own);
    assert.deepEqual(parts(cranePicture(mode, "#f05222")), own);
  }
});
test("Una grúa blanca se distingue del fondo blanco, porque lleva borde", () => {
  const white = "#ffffff",
    all = ["manual", "remote", "auto"].flatMap((mode) => [
      section({ ...usual, mode, color: white }),
      cranePicture(mode, white),
    ]);
  for (const svg of [...all, fromAbove({ ...usual, bays: 12, color: white })]) {
    const parts = having(svg, `fill="${white}"`);
    assert.ok(parts.length > 0);
    assert.ok(parts.every((o) => o.stroke && +o["stroke-opacity"] >= 0.4));
  }
});
test("Desde arriba se ven sus bahías, las de reefers de cada extremo y sus zonas de transferencia", () => {
  const strip = (b) => fromAbove({ ...usual, bays: 12, ...b }),
    cold = (svg) => having(svg, 'class="cold"').map((o) => o["data-cold"]);
  assert.equal(having(strip(), "data-cold=").length, 12);
  assert.deepEqual(cold(strip({ cold: { lo: 2, hi: 1 } })), ["lo 1", "lo 2", "hi 1"]);
  // Also when an end has more than half of them
  for (const [lo, hi] of [
    [8, 1],
    [1, 9],
    [12, 0],
  ])
    assert.equal(cold(strip({ cold: { lo, hi } })).length, lo + hi);
  // A block of a single cargo has nothing to choose there.
  assert.equal(having(strip({ cargo: "reefer" }), "data-cold=").length, 0);
  const ends = (svg) => having(svg, 'class="end"').length;
  assert.deepEqual(
    [
      strip(),
      strip({ transfer: { lo: "shuttle" } }),
      strip({ transfer: { lo: "shuttle", hi: "trucks" } }),
    ].map(ends),
    [0, 1, 2],
  );
});
test("Los dibujos salen bien y caben en su recuadro con cualquier medida", () => {
  const all = [cargoPicture(), cargoPicture("reefer"), cargoPicture("imo")];
  for (const mode of ["manual", "remote", "auto"]) {
    all.push(cranePicture(mode, "#123456"));
    for (const rows of drawLimits.rows)
      for (const tiers of drawLimits.tiers)
        for (const cargo of [undefined, "reefer", "imo"])
          for (const dir of [-1, 1]) {
            const b = { ...usual, mode, rows, tiers, cargo, dir };
            all.push(section(b), fromAbove({ ...b, bays: 32 }), fromAbove({ ...b, bays: 3 }));
          }
  }
  for (const svg of all) {
    assert.doesNotMatch(svg, /NaN|undefined|null|Infinity/);
    const [x0, y0, w, h] = svg
      .match(/viewBox="([^"]*)"/)[1]
      .split(" ")
      .map(Number);
    for (const o of having(svg, "width="))
      if (o.tag === "rect")
        assert.ok(
          +o.x >= x0 - 0.01 &&
            +o.y >= y0 - 0.01 &&
            +o.x + +o.width <= x0 + w + 0.01 &&
            +o.y + +o.height <= y0 + h + 0.01,
          `se sale ${JSON.stringify(o)}`,
        );
  }
  // At the same scale: what it measures is what it takes.
  const ground = (rows) => +having(section({ ...usual, rows }), 'class="ground"')[0].width;
  assert.ok(Math.abs(ground(8) - ground(5) - (blockDepth(8) - blockDepth(5))) < 0.01);
});
test("Los dibujos del panel no llevan más texto que el de sus rótulos", () => {
  const loose = (svg) => svg.replace(/<text[^>]*>[^<]*<\/text>|<[^>]*>/g, "").trim();
  for (const mode of ["manual", "remote", "auto"]) {
    assert.equal(loose(cranePicture(mode, "#f05222")), "", mode);
    for (const transfer of [{}, { lo: "trucks" }, { hi: "shuttle" }]) {
      const b = { ...usual, mode, transfer };
      assert.equal(loose(section(b)), "", mode);
      assert.equal(loose(fromAbove({ ...b, bays: 12 })), "", mode);
    }
  }
  for (const cargo of [undefined, "reefer", "imo"]) assert.equal(loose(cargoPicture(cargo)), "");
});
