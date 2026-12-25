// The cable that feeds the electric cranes: where it comes out of the ground and how the reel turns.
import assert from "node:assert/strict";
import test from "node:test";
import { cablePits, reelTurn } from "../src/model/cable.js";
import { preset, terminal } from "../src/model/layout.js";

// The stretch of quay that each cable takes, from where it falls to its pit
const taken = (xs, drop, pits) => xs.map((x, i) => [x + drop, pits[i]].sort((a, b) => a - b));

test("Ningún cable pisa el de la grúa de al lado", () => {
  for (const drop of [-11.8, 11.8, -13.4])
    for (const xs of [
      [30, 81.2, 132.4],
      [14, 66, 300, 352],
      [250, 180, 40],
    ]) {
      const list = taken(xs, drop, cablePits(xs, drop, 0, 400)).sort((a, b) => a[0] - b[0]);
      for (const [i, [a, b]] of list.entries()) {
        assert.ok(a > 0 && b < 400, `${a} ${b}`);
        if (i) assert.ok(a > list[i - 1][1] + 2, `${list[i - 1]} con ${[a, b]}`);
      }
    }
});
test("La arqueta queda más allá de las ruedas y con un buen tramo de cable a la vista", () => {
  for (const drop of [-11.8, 11.8]) {
    const xs = [15, 70, 385];
    for (const [i, pit] of cablePits(xs, drop, 0, 400).entries()) {
      assert.ok(Math.abs(pit - xs[i]) > 15.5, `${pit - xs[i]}`);
      assert.ok(Math.abs(pit - xs[i] - drop) > 6, `${pit - xs[i] - drop}`);
    }
  }
});
test("Las grúas de la terminal de ejemplo tienen su arqueta en su muelle", () => {
  const { cranes, quays } = terminal(preset());
  assert.ok(cranes.length > 3);
  for (const { name, start, length } of quays) {
    const xs = cranes.filter((c) => c.ship.quay === name).map((c) => c.x);
    for (const drop of [-12, 12])
      for (const pit of cablePits(xs, drop, start, start + length))
        assert.ok(pit > start && pit < start + length, `${name}: ${pit}`);
  }
});
test("El carrete suelta cable al alejarse de la arqueta y lo recoge al volver", () => {
  assert.ok(reelTurn(0, 2, 1) === 0);
  // The cable falls on the side of +X, so it goes down there as the crane moves away.
  assert.equal(reelTurn(20, 2, 1), -10);
  assert.equal(reelTurn(-20, 2, 1), -10);
  assert.equal(reelTurn(20, 2, -1), 10);
  assert.ok(Math.abs(reelTurn(6, 2, 1)) < Math.abs(reelTurn(9, 2, 1)));
});
