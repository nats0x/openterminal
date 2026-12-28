import assert from "node:assert/strict";
import test from "node:test";
import { example, normalise, parseInput } from "../src/model/adapter.js";
import { baltic } from "../src/model/baltic.js";
import { preset, terminal } from "../src/model/layout.js";
import { mismatches } from "../src/model/mismatch.js";
import { known } from "../src/model/names.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { sample } from "../src/model/sample.js";
import { waterside } from "../src/model/waterside.js";
import { blocksOf } from "./orders.js";

const orders = (plan) => normalise(parseInput(sample(plan)));

test("El ejemplo trae un error de cada clase y lo demás existe en la terminal", () => {
  for (const plan of [preset(), waterside(), baltic(), rotterdam()].map(terminal)) {
    const jobs = orders(plan),
      found = mismatches(jobs, plan),
      wrong = new Set(found.flatMap((w) => w.jobs)),
      { blocks, ships, sts, quays } = known(plan);
    assert.deepEqual(
      found.map((w) => w.cause),
      ["place", "place", "size", "clash", "load", "gear"],
    );
    assert.equal(wrong.size, 7);
    assert.ok(jobs.length > 40);
    for (const j of jobs) {
      if (wrong.has(j.id)) continue;
      const ends = [j.origin, j.destination].filter((s) => s !== "Puerta" && !ships.includes(s));
      assert.ok(ends.length === (j.type === "Patio" ? 2 : 1), j.id);
      for (const place of ends) {
        const [name, ...numbers] = place.split("-"),
          [bay, row, tier] = numbers.map(Number),
          b = blocksOf(plan).find((o) => o.name === name);
        assert.ok(blocks.includes(name) && bay < 4 * b.bays && row <= b.rows && tier <= b.tiers);
        assert.equal(bay % 2, j.iso.startsWith("2") ? 1 : 0);
      }
      assert.ok(j.equipment.startsWith("RTG-") || sts.includes(j.equipment));
      const at = quays.find((q) => q.name === j.quay);
      assert.ok(
        !j.quay || (at.bollards.includes(j.bollardFrom) && at.bollards.includes(j.bollardTo)),
      );
    }
  }
});

test("El ejemplo sale en cualquier plano, hasta en uno de un bloque o de ninguno", () => {
  const plan = waterside(),
    [one] = plan.blocks;
  const only = terminal({ ...plan, blocks: [{ ...one, w: 52 }] });
  assert.ok(orders(only).length > 35);
  assert.ok(mismatches(orders(only), only).length > 3);
  assert.equal(sample(terminal({ ...plan, blocks: [] })), example);
});
