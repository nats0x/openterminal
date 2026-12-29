// Berth plan: which stretch of quay each ship takes and for how long. Metres along each quay
// start at its left end as seen from the water.
import { maxCranes } from "./layout.js";

// Only letters and digits, in capitals, so that «Muelle 1» and MUELLE-1 are the same
const plain = (s) =>
  String(s ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

// Quays of a terminal, in the order that `quay` counts in a call. The connector reads the names of
// quays and bollards from here, through names.js.
export const quaysOf = (G) =>
  G.quays.map(({ name, length, start, bollards }) => ({
    name,
    length,
    start,
    bollards,
    cranes: G.cranes.flatMap((c, i) =>
      c.ship.quay === name ? [{ id: i + 1, at: c.x - start }] : [],
    ),
  })); // each crane with the number of its STS and its metres from the left end
// Calls of the simulated ships.
export const planned = (calls, quays) =>
  calls.map((c) => {
    const quay = quays.findIndex((q) => q.name === c.ship.quay),
      { start } = quays[quay];
    return { ...c, quay, from: c.ship.stern - start, to: c.ship.bow - start };
  });
// Most cranes for a call: the ones that fit on its metres, or those that the model of its ship takes
export const admitted = (c) => maxCranes(c.to - c.from, c.ship?.model);
// Cranes of a call that stand in front of it, each one with its metres from the left end of the quay.
// A list has their names, such as STS-04.
export const crew = (c, quays) =>
  (c.cranes ?? []).flatMap((name) => {
    const id = Number(String(name).match(/\d+$/)?.[0]);
    return quays[c.quay].cranes.filter((k) => k.id === id && k.at > c.from && k.at < c.to);
  });
// Calls of a list. They only have a place when their quay and both bollards are of the plan. The
// ones that name no quay go to the first one, and with a single quay all of them do.
export const listed = (calls, quays) =>
  calls.map((c) => {
    // Without its quay, its bollards or its times a call is `loose`: it has no place in the plan.
    const named = quays.findIndex((q) => plain(q.name) === plain(c.quay)),
      known = named >= 0 || !plain(c.quay) || quays.length === 1,
      quay = Math.max(0, named),
      ends = [c.bollardFrom, c.bollardTo].map(
        (id) => id && quays[quay].bollards.find((b) => plain(b.id) === plain(id)),
      );
    const place = known && ends.every(Boolean) && ends.map((b) => b.x - quays[quay].start);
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
// The call of a list that goes on from the one of `id`, which was in the list before it, or
// undefined. The ids are `ship@arrival`, and the arrival can change: it is the nearest one of the
// ship, within a day, that is new in the list and not nearer to another one that has gone from it.
export function heir(id, was, list) {
  const ship = id.slice(0, id.lastIndexOf("@") + 1),
    // Ids of that ship in one list that are not in the other
    only = (a, b) => a.filter((o) => o.startsWith(ship) && !b.includes(o)),
    // Seconds between the arrivals of two of them
    far = (a, b) => Math.abs(a.slice(ship.length) - b.slice(ship.length)),
    gone = only(was, list);
  if (list.includes(id)) return id;
  return only(list, was)
    .filter((o) => far(o, id) <= 86400 && gone.every((g) => far(o, g) >= far(o, id)))
    .sort((a, b) => far(a, id) - far(b, id))[0];
}
