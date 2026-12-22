// Berth plan: which stretch of quay each ship takes and for how long. Metres along each quay
// start at its left end as seen from the water.
import { sideBollard } from "./layout.js";

const plain = (s) =>
  String(s ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

export function quaysOf(G) {
  const list = [];
  for (const { ship } of G.cranes)
    if (!list.some((q) => q.name === ship.quay))
      list.push({
        name: ship.quay,
        length: ship.quayLengthM,
        start: ship.frame.angle ? 0 : -ship.quayLengthM / 2,
        bollards: ship.frame.angle
          ? Array.from({ length: Math.floor((ship.quayLengthM - 5.6) / 20) + 1 }, (_, i) =>
              sideBollard(i),
            )
          : G.bollards,
      });
  for (const q of list)
    q.cranes = G.cranes.flatMap((c, i) =>
      c.ship.quay === q.name ? [{ id: i + 1, at: c.x - q.start }] : [],
    );
  return list.sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
}
// Calls of the simulated ships.
export const planned = (calls, quays) =>
  calls.map((c) => {
    const quay = quays.findIndex((q) => q.name === c.ship.quay),
      { start } = quays[quay];
    return { ...c, quay, from: c.ship.stern - start, to: c.ship.bow - start };
  });
// Calls of a list. They only have a place when both bollards are of the plan.
export const listed = (calls, quays) =>
  calls.map((c) => {
    const named = quays.findIndex((q) => plain(q.name) === plain(c.quay)),
      quay = Math.max(0, named),
      ends = [c.bollardFrom, c.bollardTo].map(
        (id) => id && quays[quay].bollards.find((b) => plain(b.id) === plain(id)),
      );
    const place = ends.every(Boolean) && ends.map((b) => b.x - quays[quay].start);
    // What has already happened goes before what was expected.
    const etb = c.ata ?? c.etb ?? c.eta,
      etd = c.atd ?? c.etd;
    return {
      ...c,
      etb,
      etd,
      asked: { etb: c.etb, etd: c.etd },
      quay,
      ...(place && etb && etd > etb
        ? { from: Math.min(...place), to: Math.max(...place) }
        : { loose: true }),
    };
  });
// Two ships in the same metres at the same time.
export function clashes(calls) {
  const placed = calls.filter((c) => !c.loose),
    found = new Set();
  for (const [i, a] of placed.entries())
    for (const b of placed.slice(i + 1))
      if (a.quay === b.quay && a.from < b.to && b.from < a.to && a.etb < b.etd && b.etb < a.etd)
        found.add(a.id).add(b.id);
  return found;
}
// Share of the quay in use between two instants, counting metres and hours.
export const occupancy = (calls, quays, quay, from, to) =>
  calls
    .filter((c) => c.quay === quay && !c.loose)
    .reduce(
      (s, c) => s + (c.to - c.from) * Math.max(0, Math.min(to, c.etd) - Math.max(from, c.etb)),
      0,
    ) /
  (quays[quay].length * (to - from));
