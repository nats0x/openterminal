// The two blocks that work with the shuttles of an exchange: their cranes and the containers that go
// from a truck to another one through them.

import { craneAt, loadsAt } from "../../model/exchange.js";
import { exchangeMate, exchangeUnit } from "../../model/history.ts";
import { unitText, yardCrane } from "../../model/sim.js";
import { exchangeFeet, sizeOf } from "../../model/sizes.js";
import { resize } from "../containers.js";

// Two stations like the ones of yardSystem(), after the `first` ones, and their containers for the
// clicks, which it adds to `pickables`. interchange() goes first, and moves the trucks.
export function reserve(
  yard,
  { trucks, machines, tag, scene, container, palettes, reefers, storage },
  pickables,
) {
  return yard.cranes.map(({ block }, crane) => {
    const id = block.name.trim(),
      point = tag(yardCrane(block), block.wx, 21, block.wz, "rtg"),
      station = { block, id, point, x: block.wx, z: block.wz };
    // Two of each way may be in sight, and each one keeps its mesh from beginning to end.
    const mine = yard.loads
      .filter((l) => l.crane === crane)
      .map((load) => ({ load, meshes: [0, 1].map(() => container(0, 0, 0, 0, scene)) }));
    for (const { meshes } of mine) pickables.push(...meshes);
    // On every frame, with t in UTC seconds
    station.update = (t) => {
      // What an open incident changes
      const { held } = yard,
        state = craneAt(yard, crane, held ? held.hour("block", crane, t) : t);
      station.state = state;
      machines.get(block)(state);
      const over = block.at(block.x + state.dx, block.lane);
      point.pos.x = over.x;
      point.pos.z = over.z;
      station.waiting = 0;
      for (const { load, meshes } of mine) {
        for (const m of meshes) m.visible = false;
        for (const { turn, lap, on, leaves, x, y, z, angle } of loadsAt(yard, load, t, held)) {
          const m = meshes[Math.abs(turn % 2)],
            n = exchangeUnit(lap, crane),
            cold = trucks.reefer(load.from.rig),
            feet = exchangeFeet(block, lap),
            mate = feet === 20 ? exchangeMate(lap, crane) : undefined;
          resize(m, feet, feet === 20);
          m.visible = storage.visible || !["ground", "stack"].includes(on);
          m.material = held
            ? held.skins[cold ? 0 : 1 + (n % 3)]
            : cold
              ? reefers(n % 8)
              : palettes[n % 8];
          m.position.set(x, y, z);
          m.rotation.y = angle;
          if (m.userData.details?.n !== n) m.userData.details = { n, cold, feet, mate };
          const { position, rotation } = m,
            way = leaves ? "desde" : "hacia";
          Object.assign(m.userData.details, {
            position,
            rotation,
            leaves,
            area:
              {
                truck: `Camión ${way} ${id}`,
                shuttle: `Shuttle ${way} ${id}`,
                crane: yardCrane(block),
              }[on] ?? id,
            tier: on === "stack" ? 3 : 1,
            truck: on !== "ground" && on !== "stack",
          });
        }
      }
      const n = exchangeUnit(state.lap, crane),
        pair = exchangeFeet(block, state.lap) === 20;
      station.number = unitText(n, pair ? exchangeMate(state.lap, crane) : undefined);
      station.size = sizeOf(pair ? 20 : 40, pair);
      station.line = n % 8;
    };
    return station;
  });
}
