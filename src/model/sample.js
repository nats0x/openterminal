// Orders as a TOS could write them for a terminal, to try the viewer without one. Nearly all of them
// are right, and a few have on purpose the mistakes that the warnings tell.
import { example } from "./adapter.js";
import { gate, known, types } from "./names.js";
import { areasOf } from "./positions.js";
import { code, lines, yardCrane } from "./sim.js";

const columns =
    "id type container origin destination equipment status operator vessel quay bollardFrom bollardTo iso temperature hazard".split(
      " ",
    ),
  first = 7_900_000; // of its containers, which are none of the ones in the scene
const pad = (v, n = 2) => String(v).padStart(n, "0");
// A position as this TOS writes it
const at = (b, bay, row, tier) => [b.name, pad(bay, 3), pad(row), pad(tier)].join("-");

// The CSV for a terminal, always the same one
export function sample(G) {
  const { sts } = known(G),
    cranesOf = new Map(G.plan.blocks.map((b) => [b.name.trim(), yardCrane(b)])),
    blocks = areasOf(G).filter((a) => a.rows),
    dry = blocks.filter((b) => !b.plugs && !b.imo),
    // The last one has no orders of its own, for the mistake in its name.
    alone = dry.length > 1 ? dry.pop() : undefined,
    yard = dry.length ? dry : blocks,
    // Up to eight from all over it
    main = yard.filter((_, i) => i % Math.ceil(yard.length / 8) === 0),
    cold = blocks.find((b) => b.plugs),
    risky = blocks.find((b) => b.imo),
    used = new Map(),
    list = [];
  if (!blocks.length) return example;
  // A place of a block where there is nothing yet. The odd bays are for 20 ft and the even ones for 40.
  function place(b, short) {
    const i = used.get(b) ?? 0,
      bay = i % b.bays,
      lap = Math.floor(i / b.bays);
    used.set(b, i + 1);
    const row = (lap + bay) % b.rows,
      tier = (Math.floor(lap / b.rows) + bay) % b.tiers;
    return at(b, 4 * bay + (short ? 1 : 2), row + 1, tier + 1);
  }
  // Adds an order of a block. What `more` says goes before what any order has.
  function add(type, b, more = {}) {
    const n = list.length,
      iso = n % 4 || more.iso ? "42G1" : "22G1",
      spot = () => place(b, iso === "22G1"),
      ship = G.berths[n % G.berths.length],
      cranes = sts.filter((_, i) => G.cranes[i].ship?.vessel === ship.vessel),
      sea = { ...ship, equipment: cranes[n % cranes.length] };
    list.push({
      id: `DEMO-${pad(n + 1)}`,
      type,
      container: code(first + n),
      equipment: cranesOf.get(b.name),
      status: ["Asignada", "En curso", "Pendiente"][n % 3],
      operator: lines[n % lines.length],
      iso,
      ...{
        Descarga: () => ({ ...sea, origin: ship.vessel, destination: spot() }),
        Carga: () => ({ ...sea, origin: spot(), destination: ship.vessel }),
        Entrada: () => ({ origin: gate, destination: spot() }),
        Salida: () => ({ origin: spot(), destination: gate }),
        Patio: () => ({ origin: spot(), destination: spot() }),
      }[type](),
      ...more,
    });
  }
  const one = (n) => main[n % main.length];
  for (let n = 0; n < 35; n++) add(types[n % types.length], one(n + Math.floor(n / types.length)));
  if (cold) add("Descarga", cold, { iso: "45R1", temperature: "-18" });
  if (risky) add("Descarga", risky, { hazard: "3" });
  // A name the other way round, a row that is not there, two containers for a place, a crane that is
  // not there, a reefer without a plug and an order that does not say where it goes
  if (alone)
    add("Descarga", alone, { destination: at(alone, 2, 1, 1).replace(/^([A-Z]+)(\d+)/i, "$2$1") });
  add("Descarga", one(0), { destination: at(one(0), 6, one(0).rows + 3, 1) });
  const same = place(one(1));
  for (let i = 0; i < 2; i++) add("Descarga", one(1), { destination: same, iso: "42G1" });
  add("Descarga", one(2), { equipment: `STS-${pad(sts.length + 1)}` });
  if (cold) add("Descarga", one(3), { iso: "45R1", temperature: "4" });
  add("Patio", one(4), { destination: "", status: "En curso" });
  return [columns, ...list.map((o) => columns.map((c) => o[c] ?? ""))]
    .map((row) => row.join(";"))
    .join("\n");
}
