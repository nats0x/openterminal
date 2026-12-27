import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { example, normalise, parseInput } from "../src/model/adapter.js";
import { preset, terminal } from "../src/model/layout.js";
import { mismatches } from "../src/model/mismatch.js";
import { known, settled, shipNames, translator } from "../src/model/names.js";
import { waterside } from "../src/model/waterside.js";
import { blocksOf, job, pad, right, usual, ways } from "./orders.js";

const G = terminal(preset()),
  demo = terminal(waterside()),
  ship = known(G).ships[0]; // the one of job()

// The sentences of the warnings
const texts = (list, plan = G, more) => mismatches(list, plan, more).map((w) => w.text);
const base = right(G, {}, 600, 1);
// The warnings that some orders add to a list that has none
const say = (...orders) => mismatches([...base, ...orders], G);

// ---- What has to be told
test("Una orden en marcha que no dice a dónde va, o de dónde sale, avisa", () => {
  for (const nothing of ["UNKNOWN", "Sin indicar", "n/a", "-"]) {
    const to = job({ destination: nothing, status: "En curso" }),
      from = job({ type: "Carga", origin: nothing, destination: ship, status: "Asignada" });
    const list = say(to, from);
    assert.deepEqual(
      list.map((w) => [w.cause, w.text, w.jobs, w.block]),
      [
        ["place", "Hay órdenes en marcha que no dicen a dónde van.", [to.id], undefined],
        ["place", "Hay órdenes en marcha que no dicen de dónde salen.", [from.id], undefined],
      ],
      nothing,
    );
  }
  // The ship of a load is known by its column, and without it by nothing.
  const load = {
    type: "Carga",
    origin: "A02-02-01-01",
    destination: "UNKNOWN",
    status: "En curso",
  };
  assert.deepEqual(say(job(load)), []);
  assert.equal(say(job({ ...load, vessel: "" })).length, 1);
});

test("Un bloque que no está en el plano avisa una vez, con todas sus órdenes", () => {
  const orders = ["Z99-08-03-01", "Z99-10-02-02", "z99.12.01.01"].map((destination) =>
    job({ destination }),
  );
  assert.deepEqual(say(...orders), [
    {
      id: "place Z99",
      cause: "place",
      text: "«Z99» no está en el plano.",
      jobs: orders.map((j) => j.id),
      fix: "both",
      block: undefined,
    },
  ]);
  for (const [text, name] of [
    ["BLK 7-08-03-1", "BLK 7"],
    ["DEPOT 3", "DEPOT 3"],
    ["Z990803", "Z99"],
    ["Z9908C.2", "Z99"],
    ["Zona sur", "Zona sur"],
  ])
    assert.deepEqual(
      say(job({ destination: text })).map((w) => w.text),
      [`«${name}» no está en el plano.`],
    );
});

test("Un bloque desconocido se empareja con el del plano que no sale en ninguna orden", () => {
  const rest = base.filter((j) => !/A03/.test(j.origin + j.destination));
  for (const [name, twin] of [
    ["03A", "A03"],
    ["AO3", "A03"],
    ["BLOQUE A03", "A03"],
    ["A03X", undefined], // it is A03 for findPlace()
  ]) {
    const order = job({ destination: `${name}-08-03-01` }),
      list = mismatches([...rest, order], G);
    if (!twin) assert.deepEqual(list, []);
    else {
      assert.equal(
        list[0].text,
        `«${name}» no está en el plano y puede ser ${twin}, que no sale en ninguna orden.`,
      );
      assert.deepEqual([list[0].block, list[0].fix, list.length], [twin, "names", 1]);
    }
  }
  // Only one name without a block and only one block without orders, and it is not a slip
  const several = [1, 2, 3].map((n) => job({ destination: `K77-0${n}-03-01` }));
  assert.match(texts([...rest, ...several])[0], /«K77».* puede ser A03/);
  assert.equal(texts([...rest, several[0]])[0], "«K77» no está en el plano.");
  // The block has its own orders, so it is not the same one.
  assert.equal(say(job({ destination: "03A-08-03-01" }))[0].text, "«03A» no está en el plano.");
  // Nor if two could be.
  const two = base.filter((j) => !/A03|A01/.test(j.origin + j.destination));
  assert.equal(
    texts([...two, ...several.map((j) => ({ ...j, destination: "77-01" }))])[0],
    "«77» no está en el plano.",
  );
  const alike = preset();
  Object.assign(alike.blocks[0], { name: "1A2" });
  Object.assign(alike.blocks[1], { name: "12A" });
  const order = job({ destination: "A12-08-03-01" }),
    own = right(terminal(alike), {}, 400, 2).filter(
      (j) => !/1A2|12A/.test(j.origin + j.destination),
    );
  assert.deepEqual(texts([...own, order], terminal(alike)), ["«A12» no está en el plano."]);
});

test("Si casi ningún sitio está en el plano se dice una vez y no nombre por nombre", () => {
  const list = right(G, { write: (b, bay, row) => `YARD${b.i}X-${bay}-${row}` }, 200, 3),
    found = mismatches(list, G);
  assert.equal(found.length, 1);
  assert.match(found[0].text, /^Casi ningún sitio del TOS está en el plano: \d+ nombres/);
  assert.equal(found[0].fix, "names");
});

test("Una posición que su bloque no tiene avisa con lo que tiene el bloque", () => {
  for (const [destination, text] of [
    ["A03-08-09-01", "A03-08-09-01 no existe: A03 tiene 5 filas."],
    ["A03-08-03-07", "A03-08-03-07 no existe: A03 llega a la altura 4."],
    ["A03-88-03-01", "A03-88-03-01 no existe: en A03 caben 12 bahías de 40 pies."],
  ]) {
    const order = job({ destination }),
      list = say(order);
    assert.deepEqual(
      list.map((w) => [w.cause, w.text, w.jobs, w.block, w.fix]),
      [["size", text, [order.id], "A03", undefined]],
    );
  }
});

test("Muchas posiciones fuera de un bloque son un solo aviso, del bloque y del plano", () => {
  // The plan has 5 rows, 4 tiers and 12 bays.
  for (const [what, text] of [
    [(n) => `A03-0${n}-0${1 + (n % 9)}-02`, "A03 tiene 5 filas y el TOS usa hasta la 9."],
    [(n) => `A03-0${n}-02-0${1 + (n % 7)}`, "A03 llega a la altura 4 y el TOS usa hasta la 7."],
    [
      (n) => `A03-${pad(8 * n + 2)}-02-01`,
      "En A03 caben 12 bahías de 40 pies y el TOS usa hasta la 74.",
    ],
  ]) {
    const orders = Array.from({ length: 40 }, (_, n) => job({ destination: what(n % 10) })),
      list = say(...orders).filter((w) => w.cause === "size");
    assert.equal(list.length, 1);
    assert.deepEqual([list[0].text, list[0].block, list[0].fix], [text, "A03", "plan"]);
    assert.ok(list[0].jobs.length > 3 && list[0].jobs.length < 40);
  }
});

test("Una fila de más se distingue de la calle porque tiene contenedores apilados", () => {
  // Six rows of containers in the TOS and five on the plan. The sixth could be the lane.
  const six = (tier) =>
    Array.from({ length: 60 }, (_, n) =>
      job({ destination: `A03-${pad(2 + 4 * (n % 10))}-0${1 + (n % 6)}-0${tier(n)}` }),
    );
  assert.deepEqual(
    mismatches(
      six((n) => 1 + (n % 4)),
      G,
    )
      .filter((w) => w.cause === "size")
      .map((w) => w.text),
    ["A03 tiene 5 filas y el TOS usa hasta la 6."],
  );
  // In the lane there is one on the ground at most.
  const lane = six((n) => (n % 6 === 5 ? 1 : 1 + (n % 4)));
  assert.deepEqual(
    mismatches(lane, G).filter((w) => w.cause === "size"),
    [],
  );
});

test("En un bloque automático cuentan también las filas de su intercambio", () => {
  const { name, rows, extra } = demo.blocks.find((b) => b.extra),
    at = (row) => job({ destination: `${name}-06-${pad(row)}-01` }),
    list = right(demo, {}, 600, 1);
  assert.deepEqual(texts([...list, at(rows + extra)], demo), []);
  assert.deepEqual(texts([...list, at(rows + extra + 3)], demo), [
    `${name}-06-${rows + extra + 3}-01 no existe: ${name} tiene ${rows + extra} filas.`,
  ]);
});

test("Un solo error se encuentra en una lista larga, numere como numere el TOS", () => {
  // The ones that do not tell the row or the tier, or that leave in doubt which number is which
  const unsure = /antes que|sin altura|solo|seguido|juntas|norte y sur|filas seguidas|otro número/;
  const clear = Object.entries(ways).filter(([name]) => !unsure.test(name));
  assert.ok(clear.length > 20);
  for (const [name, way] of clear)
    for (const [i, plan] of [G, demo].entries()) {
      const w = { ...usual, ...way },
        list = right(plan, way, 600, 40 + i),
        b = blocksOf(plan)[7],
        // An order to a place of that block, which is of 40 ft unless something is told
        to = (o) => {
          const at = { k: 3, r: 2, h: 1, feet: 40, half: 0, ...o };
          return job({ destination: w.write(b, w.bay(at, b), w.row(at, b), w.tier(at, b)) });
        };
      for (const [cause, ...orders] of [
        ["size", to({ r: b.rows + 3 })],
        ["size", to({ h: b.tiers + 2 })],
        ["clash", to({}), to({})],
      ]) {
        const [found, ...others] = mismatches([...list, ...orders], plan);
        assert.deepEqual([found?.cause, others], [cause, []], name);
        for (const { id } of orders) assert.ok(found.jobs.includes(id), name);
      }
    }
});

test("Si pasa en muchos bloques, el aviso es de todo el plano", () => {
  const list = right(G, {}, 900, 5).map((j) => {
    // Twice the rows in all of them
    const wide = (s) => s.replace(/-(\d\d)-(\d\d)-/, (_, b, r) => `-${b}-${pad(2 * r)}-`);
    return { ...j, origin: wide(j.origin), destination: wide(j.destination) };
  });
  const rows = mismatches(
    list.map((j, i) =>
      i % 9 ? j : { ...j, destination: j.destination.replace(/-\d\d-(\d\d)$/, "-01-$1") },
    ),
    G,
  ).filter((w) => w.cause === "size");
  assert.equal(rows.length, 1);
  assert.match(
    rows[0].text,
    /^Hay 17 bloques con menos filas de las que usa el TOS, que llega a la 10\.$/,
  );
  assert.equal(rows[0].fix, "plan");
});

test("Un contenedor en dos sitios a la vez avisa", () => {
  const container = "TSTU7654321",
    twice = [
      job({ type: "Carga", container, origin: "A02-02-01-01", destination: ship }),
      job({ type: "Salida", container, origin: "B02-02-01-01", destination: "Puerta", vessel: "" }),
    ];
  assert.deepEqual(
    say(...twice).map((w) => [w.cause, w.text, w.jobs, w.block]),
    [["clash", `${container} sale de A02 y de B02 a la vez.`, twice.map((j) => j.id), "A02"]],
  );
  const lands = ["A02-02-01-01", "B02-02-01-01"].map((destination) =>
    job({ container, destination }),
  );
  assert.deepEqual(
    say(...lands).map((w) => w.text),
    [`${container} va a A02 y a B02 a la vez.`],
  );
});

test("Dos contenedores en la misma posición avisan", () => {
  const both = [1, 2].map(() => job({ destination: "A02-50-05-04" })),
    [found, ...others] = say(...both);
  assert.deepEqual(others, []);
  assert.deepEqual(
    [found.cause, found.text, found.jobs, found.block],
    [
      "clash",
      `${both[0].container} y ${both[1].container} van a la misma posición, A02-50-05-04.`,
      both.map((j) => j.id),
      "A02",
    ],
  );
  const leave = [1, 2].map(() =>
    job({ type: "Carga", origin: "A02-51-05-04", destination: ship, iso: "22G1" }),
  );
  assert.match(say(...leave)[0].text, /están en la misma posición, A02-51-05-04\.$/);
});

test("Un refrigerado con temperatura en un bloque sin enchufes avisa", () => {
  const cold = job({ destination: "A02-02-01-01", iso: "45R1", temperature: "-18" }),
    old = job({ destination: "A02-06-01-01", iso: "4532", temperature: "4.5 C" });
  assert.deepEqual(
    say(cold, old).map((w) => [w.cause, w.text, w.jobs, w.block]),
    [
      [
        "load",
        "En el plano, A02 no tiene enchufes y el TOS pone ahí contenedores con temperatura.",
        [cold.id, old.id],
        "A02",
      ],
    ],
  );
});

test("Una mercancía peligrosa fuera de su bloque avisa", () => {
  const imo = (destination, hazard = "3") => job({ destination, hazard });
  assert.deepEqual(
    say(imo("A02-02-01-01"), imo("B01-02-01-01"), imo("B01-06-01-01")).map((w) => [
      w.cause,
      w.text,
      w.block,
      w.jobs.length,
    ]),
    [["load", "En el plano, A02 no es de mercancías peligrosas y el TOS las pone ahí.", "A02", 1]],
  );
  assert.equal(say(imo("A02-02-01-01", "IMO 8")).length, 1);
});

test("Una grúa, un muelle o un bolardo que no está en el plano avisa", () => {
  const berth = { quay: "Muelle 1", bollardFrom: "B02", bollardTo: "B16" };
  const list = say(
    job({ equipment: "STS-12", ...berth }),
    job({ equipment: "QC-14", ...berth }),
    job({ ...berth, quay: "Muelle 7" }),
    job({ ...berth, bollardTo: "B900" }),
  );
  assert.deepEqual(
    list.map((w) => [w.cause, w.text, w.jobs.length, w.fix]),
    [
      ["gear", "QC-14 y STS-12 no están en el plano, que llega a la STS-08.", 2, "both"],
      ["gear", "Muelle 7 no está entre los muelles del plano.", 1, "both"],
      ["gear", "Muelle 1 no tiene el bolardo B900 en el plano.", 1, "both"],
    ],
  );
  assert.equal(
    say(job({ equipment: "STS-12" }))[0].text,
    "STS-12 no está en el plano, que llega a la STS-08.",
  );
});

test("Un buque que ya trabaja y no tiene atraque avisa", () => {
  const [one, two, three] = known(G).ships,
    work = [one, two, three].map((vessel) => job({ vessel, origin: vessel, status: "En curso" })),
    calls = [{ name: one, quay: "Muelle 1" }, { name: two }];
  assert.deepEqual(texts(work, G, { calls }), [
    `${two} tiene órdenes en curso y su escala no dice en qué muelle está.`,
  ]);
  assert.deepEqual(
    texts(work, G, { calls, listed: true }).sort(),
    [
      `${two} tiene órdenes en curso y su escala no dice en qué muelle está.`,
      `${three} tiene órdenes en curso y no sale en la lista de escalas.`,
    ].sort(),
  );
});

test("Una orden cuyo tipo dice lo contrario que sus extremos avisa", () => {
  const load = job({ type: "Carga", origin: ship, destination: "A02-02-01-01" });
  assert.deepEqual(
    say(load).map((w) => [w.cause, w.text, w.jobs]),
    [
      [
        "clash",
        `Hay órdenes de Carga que van al revés, como la de ${ship} a A02-02-01-01.`,
        [load.id],
      ],
    ],
  );
});

test("Una causa con muchos avisos los junta a partir de una docena", () => {
  const list = say(
    ...Array.from({ length: 40 }, (_, n) => job({ destination: `Z${pad(n)}-08-01-01` })),
  );
  assert.equal(list.length, 13);
  assert.equal(list[12].text, "Otros 28 avisos como estos.");
  assert.equal(list[12].jobs.length, 28);
});

// ---- What must not be told
for (const [name, way] of Object.entries(ways))
  test(`Sin falsas alarmas: ${name}`, () => {
    for (const plan of [G, demo]) {
      // Few orders are the hardest: almost nothing tells how the TOS numbers.
      for (let seed = 1; seed <= 60; seed++) {
        const list = right(plan, way, [3, 8, 20, 60][seed % 4], seed);
        assert.deepEqual(texts(list, plan), [], `semilla ${seed}`);
      }
      for (let seed = 1; seed <= 3; seed++) {
        const list = right(plan, way, 700 * seed, 100 + seed);
        assert.deepEqual(texts(list, plan), [], `semilla ${100 + seed}`);
        // As the connector gives them, with the names of the plan
        const { job: told } = translator({}, known(plan)),
          ships = shipNames(list.map((j) => j.vessel));
        assert.deepEqual(
          texts(
            list.map((j) => told(j, ships)),
            plan,
          ),
          [],
        );
      }
    }
  });

test("La calle de camiones no avisa en los tipos que nadie conoce, que pueden ir a ella", () => {
  const codes = { Entrada: "XX1", Salida: "XX2" };
  for (const [name, way] of Object.entries(ways))
    if (way.lane)
      for (const plan of [G, demo])
        for (let seed = 1; seed <= 20; seed++) {
          const list = right(plan, way, [20, 60, 700][seed % 3], 200 + seed);
          assert.deepEqual(
            texts(
              list.map((j) => ({ ...j, type: codes[j.type] ?? j.type })),
              plan,
            ),
            [],
            `${name}, semilla ${seed}`,
          );
        }
});

test("Con la calle de camiones en las posiciones, un error solo marca su orden", () => {
  const codes = { Entrada: "XX1", Salida: "XX2" };
  for (const [name, way] of Object.entries(ways))
    if (way.lane)
      for (const plan of [G, demo])
        for (let seed = 1; seed <= 4; seed++) {
          const w = { ...usual, ...way },
            blocks = blocksOf(plan),
            list = right(plan, way, [300, 700][seed % 2], 500 + seed),
            // The lane of the block of a position
            lane = (s) => {
              const b = blocks.find((o) => s.startsWith(o.name));
              return `${s.split("-").slice(0, 2).join("-")}-${w.lane(b)}-1`;
            },
            b = blocks[7],
            at = { k: 3, r: b.rows + 3, h: 1, feet: 40, half: 0 },
            wrong = job({ destination: w.write(b, w.bay(at, b), w.row(at, b), w.tier(at, b)) });
          for (const orders of [
            // In types that nobody knows
            list.map((j) => ({ ...j, type: codes[j.type] ?? j.type })),
            // From the block to the truck, and from the truck to another block
            list.flatMap((j) =>
              j.type === "Patio"
                ? [
                    { ...j, destination: lane(j.origin) },
                    { ...j, id: `${j.id} b`, origin: lane(j.destination) },
                  ]
                : [j],
            ),
          ]) {
            assert.deepEqual(texts(orders, plan), [], `${name}, semilla ${seed}`);
            assert.deepEqual(
              mismatches([...orders, wrong], plan).map((o) => [o.cause, o.jobs]),
              [["size", [wrong.id]]],
              `${name}, semilla ${seed}`,
            );
          }
        }
});

test("Una orden terminada o anulada no avisa, la llame como la llame el TOS", () => {
  for (const status of ["Completada", "Anulada", "DONE", "Cancelled"])
    assert.deepEqual(
      say(
        job({ destination: "Z99-08-03-01", status }),
        job({ destination: "A03-08-09-01", status }),
        job({ destination: "UNKNOWN", status, equipment: "STS-44" }),
        job({ destination: "A02-50-05-04", status }),
        job({ destination: "A02-50-05-04", status }),
      ),
      [],
      status,
    );
});

test("Una orden que espera y aún no tiene sitio es normal", () => {
  assert.deepEqual(say(job({ destination: "UNKNOWN" }), job({ destination: "Sin indicar" })), []);
  // In a list without states it is not: nothing tells that it waits.
  assert.equal(texts([job({ destination: "UNKNOWN", status: "" })]).length, 1);
  for (const text of [
    ..."TBA TBC UNASSIGNED UNPLANNED PENDIENTE PENDING YARD PATIO ? XXX 0 00".split(" "),
    ...["Not assigned", "Sin asignar", "No asignado", "Por asignar", "Por definir", "Sin posición"],
  ])
    assert.deepEqual(say(...[1, 2, 3].map(() => job({ destination: text }))), [], text);
});

test("Una posición con ceros está por decidir, y no es la misma para todas", () => {
  for (const place of ["A02-50-05-00", "A02-50-00-00", "A02-00-00-00"])
    assert.deepEqual(say(...[1, 2, 3].map(() => job({ destination: place }))), [], place);
  // Where the numbers begin at 0 it is a place like the rest.
  for (const [way, place] of [
    ["alturas desde 0", "A02-50-05-00"],
    ["filas desde 0", "A02-50-00-04"],
  ]) {
    const list = [...right(G, ways[way], 600, 3), ...[1, 2].map(() => job({ destination: place }))];
    assert.deepEqual(
      mismatches(list, G).map((w) => w.cause),
      ["clash"],
      way,
    );
  }
});

test("Si el TOS decide el sitio con la orden ya en marcha, no avisa de que falte", () => {
  const land = (n, status, destination) =>
      Array.from({ length: n }, () => job({ status, destination })),
    going = (blank, told) => [
      ...land(30, "Pendiente", "A02"),
      ...land(blank, "En curso", "UNKNOWN"),
      ...land(told, "En curso", "B02"),
    ];
  assert.deepEqual(texts([...base.filter((j) => j.type !== "Descarga"), ...going(12, 5)]), []);
  // A few among many are slips.
  assert.deepEqual(texts([...base, ...going(5, 40)]), [
    "Hay órdenes en marcha que no dicen a dónde van.",
  ]);
  // With only two under way, the ones that wait tell how that TOS does it.
  const rest = base.filter((j) => j.type !== "Descarga"),
    waiting = (place) => [...land(30, "Pendiente", place), ...land(2, "En curso", "UNKNOWN")];
  assert.deepEqual(texts([...rest, ...waiting("UNKNOWN")]), []);
  assert.equal(texts([...rest, ...waiting("A02")]).length, 1);
});

test("Lo que hay fuera del patio no avisa: puerta, camión, tren, barcaza ni barco", () => {
  for (const place of [
    "Puerta",
    "GATE 9",
    "Gate-in",
    "Garita 2",
    "TT-104",
    "Camión 1234",
    "Tren 4",
    "VIA 2",
    "Barcaza 7",
    // As Navis writes them, with a letter that says what each place is
    "T-TT104",
    "V-MSC12",
    "R-TREN4",
    "QUAY 1",
    "Apron",
    "LANE 4",
    "OUT-GATE",
    "Carretera",
  ])
    assert.deepEqual(
      say(
        job({ type: "Entrada", origin: place, destination: "A02-02-05-04", vessel: "" }),
        job({ type: "Salida", origin: "A02-06-05-04", destination: place, vessel: "" }),
        job({ type: "Patio", origin: "A02-10-05-04", destination: place, vessel: "" }),
      ),
      [],
      place,
    );
  // A ship that is only named in the calls, one with its cell, and an unknown one at its end
  const calls = [{ name: "Nave Inventada" }];
  assert.deepEqual(
    texts([...base, job({ origin: "Nave Inventada", vessel: "" })], G, { calls }),
    [],
  );
  for (const vessel of [ship, "Nave Inventada"])
    assert.deepEqual(say(job({ type: "Patio", vessel, origin: `${vessel} 340682` })), [], vessel);
  assert.deepEqual(say(job({ origin: "Otra Nave", vessel: "" })), []);
});

test("Un tipo que nadie conoce no avisa de un nombre que puede ser cualquier cosa", () => {
  const odd = { type: "XX9", status: "En curso", vessel: "" };
  assert.deepEqual(
    say(
      job({ ...odd, origin: "ACME Logística", destination: "A02-02-05-04" }),
      job({ ...odd, origin: "A02-06-05-04", destination: "UNKNOWN" }),
    ),
    [],
  );
  // One that is written like a block is told.
  assert.equal(say(job({ ...odd, origin: "Z99-02-05-04", destination: "A02" })).length, 1);
});

test("Lo que alguien ha dejado como viene en el asistente no avisa", () => {
  const plan = known(G),
    names = {
      tables: {
        place: { Z99: "", "DEPOSITO 3": "", BLK7: "Depósito exterior", A3: "A03" },
        equipment: { "STS-44": "", "QC-2": "STS-02" },
        quay: { "MUELLE 9": "" },
        bollard: { B900: "" },
      },
    },
    left = settled(names, plan);
  assert.deepEqual(left, {
    place: ["Z99", "DEPOSITO 3", "Depósito exterior"],
    equipment: ["STS-44"],
    quay: ["MUELLE 9"],
    bollard: ["B900"],
  });
  const { job: told } = translator(names, plan),
    berth = { quay: "Muelle 1", bollardFrom: "B02", bollardTo: "B16" },
    list = [
      job({ destination: "Z99-08-03-01", ...berth }),
      job({ destination: "Depósito 3" }),
      job({ destination: "BLK7-08-03-01" }),
      job({ equipment: "STS-44", ...berth }),
      job({ ...berth, quay: "Muelle 9" }),
      job({ ...berth, bollardTo: "B900" }),
    ].map((j) => told(j, shipNames([ship])));
  assert.deepEqual(texts([...base, ...list], G, { settled: left }), []);
  assert.equal(texts([...base, ...list]).length, 6);
  assert.deepEqual(settled({}, plan), {});
});

test("Los mensajes EDIFACT traen puertos y celdas, y no avisan", () => {
  const files = readdirSync("examples").filter((f) => /\.edi/.test(f));
  assert.ok(files.length > 3);
  for (const file of files) {
    const input = parseInput(readFileSync(`examples/${file}`, "utf8")),
      jobs = input.rows.length ? normalise(input) : [];
    assert.deepEqual(texts([...base, ...jobs]), [], file);
  }
});

test("La plantilla que se descarga y el CSV de ejemplo no avisan", () => {
  for (const text of [example, readFileSync("examples/example.csv", "utf8")]) {
    const jobs = normalise(parseInput(text));
    for (const plan of [G, demo]) assert.deepEqual(texts(jobs, plan), []);
  }
});

test("Un refrigerado vacío, o una columna que está llena en todas, no avisa", () => {
  // Without its temperature nobody knows whether it is plugged.
  assert.deepEqual(say(job({ iso: "45R1" }), job({ iso: "45R1", temperature: "" })), []);
  assert.deepEqual(say(job({ iso: "45R1", hazard: "3", destination: "B01-02-01-01" })), []);
  // Dry cargo with a temperature of the weather, or with zeros
  assert.deepEqual(say(job({ iso: "42G1", temperature: "21" })), []);
  for (const temperature of ["0", "-999"])
    for (const iso of [{ iso: "" }, {}])
      assert.deepEqual(texts(base.map((j) => ({ ...j, ...iso, temperature }))), []);
  // A block with plugs at its ends, and a plan without plugs
  const cold = { iso: "45R1", temperature: "-20" };
  const ends = demo.plan.blocks.find((b) => b.cold).name;
  assert.deepEqual(texts([job({ ...cold, destination: ends })], demo), []);
  const plain = preset();
  for (const b of plain.blocks) {
    if (b.cargo === "reefer") b.cargo = undefined;
    if (b.use === "reefer") b.use = "stack";
  }
  assert.deepEqual(texts([job({ ...cold, destination: "A02" })], terminal(plain)), []);
});

test("Si la terminal reparte las peligrosas por cualquier bloque, no avisa", () => {
  const at = (block, n, hazard) =>
    Array.from({ length: n }, () => job({ destination: block, hazard }));
  assert.deepEqual(say(...at("A02", 5, "3"), ...at("B01", 1, "3")), []);
  // Only one class goes anywhere.
  assert.deepEqual(say(...at("A02", 2, "9"), ...at("B01", 6, "3")), []);
  for (const none of ["N", "No", "0", "LQ", "3 LQ", "-"])
    assert.deepEqual(
      say(...at("A02", 1, none), ...["3", none].flatMap((c) => at("B01", 6, c))),
      [],
      none,
    );
});

test("Un contenedor que cambia de sitio varias veces no está en dos a la vez", () => {
  const container = "TSTU7654321",
    [a, b, c] = ["A02-02-05-04", "B02-02-05-04", "C02-02-05-04"];
  assert.deepEqual(
    say(
      job({ container, destination: a }),
      job({ container, type: "Patio", origin: a, destination: b }),
      job({ container, type: "Patio", origin: b, destination: c }),
      job({ container, type: "Carga", origin: c, destination: ship }),
    ),
    [],
  );
  // From its block to the truck lane, and from the one of the other block to its place
  const patio = { container, type: "Patio", vessel: "" };
  assert.deepEqual(
    say(
      job({ ...patio, origin: a, destination: "A02-02-T-1", status: "En curso" }),
      job({ ...patio, origin: "B02-02-T-1", destination: b, status: "Asignada" }),
    ),
    [],
  );
  // Until the real number is known some write another one, always the same.
  const filler = (number, blocks) =>
    blocks.map((block, i) =>
      job({
        container: number,
        type: "Salida",
        origin: `${block}-0${2 * i + 2}-05-04`,
        destination: "Puerta",
        vessel: "",
      }),
    );
  assert.deepEqual(say(...filler("MSCU0000000", ["A02", "B02"])), []);
  assert.deepEqual(say(...filler("MSCU1234567", ["A02", "B02", "C02", "A04"])), []);
  // The place that one leaves is for the next one.
  assert.deepEqual(
    say(
      job({ type: "Salida", origin: a, destination: "Puerta", vessel: "" }),
      job({ destination: a }),
      job({ container, destination: b }),
      job({ container, type: "Carga", origin: b, destination: ship }),
      job({ destination: b }),
    ),
    [],
  );
});

test("Las filas I y J son dos, aunque otros TOS se salten esas letras", () => {
  const list = right(G, ways["filas con todas las letras"], 600, 7),
    both = ["I", "J"].map((row) => job({ destination: `A02-50-${row}-04` }));
  assert.deepEqual(
    mismatches([...list, ...both], G).filter((w) => w.cause === "clash"),
    [],
  );
});

test("Si muchas posiciones se repiten es que la última cifra dice otra cosa", () => {
  const list = Array.from({ length: 80 }, (_, n) =>
    job({ destination: `A02-${pad(2 + 4 * (n % 8))}-01-0${1 + (n % 2)}` }),
  );
  assert.deepEqual(texts(list), []);
  // Without the tier, or with the same one in all, nothing is said either.
  assert.deepEqual(say(job({ destination: "A02-50-05" }), job({ destination: "A02-50-05" })), []);
  const same = Array.from({ length: 40 }, (_, n) =>
    job({ destination: `A02-${pad(2 + 4 * (n % 10))}-0${1 + (n % 4)}-01` }),
  );
  assert.deepEqual(texts([...same.slice(0, 20), job({ destination: "A02-02-01-01" })]), []);
  // A heap of empties whose TOS keeps no positions
  const heap = Array.from({ length: 30 }, () => job({ destination: "A02-50-05-04" }));
  assert.deepEqual(say(...heap), []);
});

test("Los atraques con otro nombre, y los bolardos en metros, no avisan", () => {
  assert.deepEqual(say(job({ quay: "36A" }), job({ quay: "36B" })), []);
  assert.deepEqual(
    say(
      ...[12, 240, 300, 480].map((m) =>
        job({ quay: "Muelle 1", bollardFrom: `${m}`, bollardTo: `${m + 200}` }),
      ),
    ),
    [],
  );
  // With a single quay any name is that one.
  const one = terminal({ ...preset(), side: false });
  assert.equal(known(one).quays.length, 1);
  assert.deepEqual(texts([job({ quay: "Muelle 7" })], one), []);
});

test("Las máquinas de patio y los camiones no avisan, se llamen como se llamen", () => {
  assert.deepEqual(
    say(
      ...["RTG 77", "ERTG99", "GRUA 44", "CRANE 21", "TT-9999", "Reach 3", "GT-31"].map(
        (equipment) => job({ equipment }),
      ),
    ),
    [],
  );
  // They may also be where a container is taken from.
  for (const origin of [
    ...["SC-04", "SHC-2", "STRADDLE 12", "RS03", "REACH STACKER 3", "ECH-2", "FLT-1", "TOPLIFT 3"],
    ...["ALV-3", "Carretilla 2", "Apiladora 3", "MULAFI 2", "BOMBCART 7"],
  ])
    assert.deepEqual(
      say(job({ type: "Patio", origin, destination: "A02-50-05-04", status: "En curso" })),
      [],
      origin,
    );
});

test("Un buque por llegar, o sin lista de escalas, no avisa", () => {
  const [one, two] = known(G).ships,
    work = job({ vessel: one, origin: one, status: "En curso" }),
    wait = job({ vessel: two, origin: two });
  // It has orders, and none is in progress.
  assert.deepEqual(
    texts([work, wait], G, { calls: [{ name: one, quay: "Muelle 1" }, { name: two }] }),
    [],
  );
  // No calls, a list that says no berths, and one that writes the ships in another way
  assert.deepEqual(texts([work]), []);
  assert.deepEqual(texts([work], G, { calls: [{ name: one }] }), []);
  assert.deepEqual(
    texts([work], G, { calls: [{ name: "MV 1", quay: "Muelle 1" }], listed: true }),
    [],
  );
  // The order brings its own quay.
  assert.deepEqual(
    texts([work, { ...work, id: "x", quay: "Muelle 2" }], G, {
      calls: [{ name: one }, { name: two, quay: "Muelle 1" }],
    }),
    [],
  );
});

test("Un texto con el nombre de algo de JavaScript no rompe nada", () => {
  for (const word of ["constructor", "__proto__", "toString"])
    assert.doesNotThrow(() =>
      say(
        job({
          type: word,
          status: word,
          origin: word,
          destination: word,
          equipment: word,
          iso: word,
        }),
        job({ quay: word, bollardFrom: word, bollardTo: word, vessel: word, hazard: word }),
      ),
    );
  assert.deepEqual(mismatches([], G), []);
});
