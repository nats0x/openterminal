import assert from "node:assert/strict";
import test from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { preset, terminal } from "../src/model/layout.js";
import {
  collect,
  findPlace,
  gate,
  guessPosition,
  itsShip,
  known,
  maxNames,
  original,
  placesOf,
  rule,
  settled,
  translator,
} from "../src/model/names.js";
import { waterside } from "../src/model/waterside.js";
import { gated } from "./outlines.js";

const plan = known(terminal(preset())),
  auto = translator({}, plan),
  chars = { mode: "chars", skip: 0, block: 3, bay: 2, row: 1, tier: 1 };

test("Una misma grúa de muelle se reconoce la llamen como la llamen", () => {
  for (const name of [
    "STS03",
    "sts-3",
    "QC-3",
    "QC 03",
    "CRANE 03",
    "GT3",
    "Portainer 3",
    "Grúa 3",
    "GRÚA_MUELLE_03",
  ])
    assert.deepEqual(
      [auto.equipment(name).to, auto.equipment(name).ok, auto.equipment(name).kind],
      ["STS-03", true, "sts"],
      name,
    );
});

test("No se empareja lo que no se sabe", () => {
  for (const name of ["QC-99", "3", "ZZ3", "RTG 07", "STS03A"]) {
    const { to, ok } = auto.equipment(name);
    assert.deepEqual([to, ok], [name, false], name);
  }
  assert.equal(auto.quay("36A").ok, false);
  assert.equal(auto.status("40WORKING").ok, false);
  // Two that read the same are nobody: neither is chosen in silence.
  const twins = translator(
    {},
    {
      ...plan,
      blocks: ["A1", "A-1"],
      quays: ["Muelle 1", "Atraque 1"].map((name) => ({ name, bollards: [] })),
    },
  );
  assert.deepEqual([twins.place("a_1").ok, twins.quay("1").ok], [false, false]);
  // A ship with a short name does not take the blocks that begin like it.
  assert.equal(auto.place("A03-08", "A03").to, "A03-08");
  assert.notEqual(auto.place("A03-08", "A0").kind, "ship");
});

test("Las grúas de patio van con su bloque y las tractoras se quedan como vienen", () => {
  for (const name of ["RTG-A03", "YC A3", "rmg_a03", "Transtainer A03"])
    assert.equal(auto.equipment(name).to, "RTG-A03", name);
  const truck = auto.equipment("ITV 045");
  assert.deepEqual([truck.to, truck.ok, truck.kind], ["ITV 045", true, "truck"]);
});

test("La grúa de un bloque automático es una ASC, la llamen como la llamen", () => {
  const { blocks } = terminal(waterside()).plan,
    yard = known(terminal(waterside())),
    own = translator({}, yard);
  for (const { name, mode } of blocks)
    for (const text of [`YC ${name}`, `RTG-${name}`, `asc_${name}`]) {
      const { to, ok, kind } = own.equipment(text);
      assert.deepEqual([to, ok, kind], [`${mode === "auto" ? "ASC" : "RTG"}-${name}`, true, "rtg"]);
    }
  assert.deepEqual([...new Set(yard.rtg.map((s) => s.slice(0, 4)))].sort(), ["ASC-", "RTG-"]);
});

test("Los nombres que una terminal guardó cuando sus ASC eran RTG siguen valiendo", () => {
  const yard = known(terminal(waterside())),
    crane = yard.rtg.find((s) => s.startsWith("ASC-")),
    block = crane.slice(4),
    names = {
      tables: { equipment: { "GRUA 7": `RTG-${block}` } },
      rules: { equipment: [{ from: "PATIO{x}", to: "RTG-{x}" }] },
    },
    own = translator(names, yard);
  for (const text of ["Grúa 7", `PATIO-${block}`]) {
    const { to, ok, kind } = own.equipment(text);
    assert.deepEqual([to, ok, kind], [crane, true, "rtg"], text);
  }
  assert.deepEqual(settled(names, yard), {});
});

test("Bloques, puerta y buque de la orden", () => {
  for (const [text, to] of [
    ["A03", "A03"],
    ["A03-008-03-04", "A03-008-03-04"],
    ["a3.08.03", "A03.08.03"],
    ["GATE 1", gate],
    ["Puerta", gate],
  ]) {
    assert.equal(auto.place(text).to, to, text);
    assert.ok(auto.place(text).ok, text);
  }
  assert.equal(auto.place("VESSEL", "Barcelona Express").to, "Barcelona Express");
  assert.equal(auto.place("MSC Uno 0120382", "MSC Uno").kind, "ship");
  assert.deepEqual([auto.place("Z9-01").ok, auto.place("Z9-01").key], [false, "Z9"]);
  assert.equal(auto.place("Sin indicar").kind, "none");
});

test("Con varias puertas, su número dice cuál es", () => {
  const twin = known(terminal(gated["la de ejemplo"]())),
    own = translator({}, twin);
  for (const [text, to] of [
    ["GATE 2", "Puerta 2"],
    ["gate-02", "Puerta 2"],
    ["PUERTA2", "Puerta 2"],
    ["Puerta 2", "Puerta 2"],
    // The first one, one that the plan does not have and none in particular
    ["GATE 1", gate],
    ["GATE 7", gate],
    ["GATE IN", gate],
  ])
    assert.deepEqual([own.place(text).to, own.place(text).ok], [to, true], text);
  // With only one it says nothing.
  assert.equal(auto.place("GATE 2").to, gate);
  // A name of the TOS may have a line break, as in a cell of a spreadsheet.
  for (const text of ["DEPOT\nEXT", "DEPOT\r\nEXT 2", "\n"])
    for (const one of [own, auto]) assert.equal(one.place(text).ok, false, JSON.stringify(text));
  assert.equal(findPlace("Puerta 2", placesOf(twin)).name, "Puerta 2");
});

test("Un texto seguido se parte en bloque, bahía, fila y altura", () => {
  const own = translator({ position: chars }, plan);
  assert.equal(own.place("A030804").to, "A03-08-0-4");
  assert.equal(translator({}, plan).place("a-03").to, "A03");
  // As long as a position, but with no bay.
  assert.equal(own.place("REEFER-3").to, "REEFER-3");
  assert.equal(own.place("Z990804").ok, false);
  assert.equal(own.place("Z990804").key, "Z99");
  // Another length is not a position of that kind.
  assert.equal(own.place("A03-008-03-04").to, "A03-008-03-04");
  const parts = { mode: "parts", skip: 1, block: 2, bay: 0, row: 0, tier: 0 };
  assert.equal(translator({ position: parts }, plan).place("TCT/A/03/12/4").to, "A03-12-4");
  assert.deepEqual(guessPosition(["A030804", "B011203", "C020101"], {}, plan), chars);
  assert.equal(guessPosition(["A03-08", "B01-12", "C02-01"], {}, plan), null);
});

test("La tabla manda sobre las reglas, y las reglas sobre el parecido", () => {
  const own = translator(
    {
      tables: {
        equipment: { "QC-1": "STS-05", "QC-2": "" },
        place: { Z9: "A04", MUELLE: itsShip },
        quay: { "36A": "Muelle 2" },
      },
      rules: {
        equipment: [
          { from: "QC{n}", to: "STS-{n:2}" },
          { from: "ITV{n}", to: "TT-{n:3}" },
        ],
        place: [{ from: "Y{x}{n}", to: "{x}{n:2}" }],
      },
    },
    plan,
  );
  assert.equal(own.equipment("qc-1").to, "STS-05");
  assert.deepEqual([own.equipment("QC-2").to, own.equipment("QC-2").ok], ["QC-2", true]);
  assert.equal(own.equipment("QC 0004").to, "STS-04");
  assert.equal(own.equipment("QC 9").ok, false, "la regla da una grúa que el plano no tiene");
  assert.equal(own.equipment("ITV7").to, "TT-007");
  assert.equal(own.place("Z9-12").to, "A04-12");
  assert.equal(own.place("YB1").to, "B01");
  assert.equal(own.place("MUELLE", "Nele Maersk").to, "Nele Maersk");
  assert.equal(own.quay("36a").to, "Muelle 2");
});

test("Las reglas se explican cuando están mal", () => {
  const wrong = (from, to, text) => assert.throws(() => rule({ from, to }), text);
  wrong("QC{z}", "STS", /Usa \{n\}/);
  wrong("QC{n", "STS", /llave/);
  wrong("QC{n}", "STS-{m}", /no está en el nombre/);
  wrong("{n}{n}", "{n}", /hasta tres huecos/);
  wrong("{n}-{m}-{x}-{y}", "{n}", /hasta tres huecos/);
  wrong("Q".repeat(61), "STS", /demasiado larga/);
  wrong("", "STS", /dos partes/);
  // What looks like an expression is only text.
  assert.equal(rule({ from: "A.*{n}", to: "{n}" })("AXX1"), null);
  const start = performance.now();
  rule({ from: "{x}{y}{n}", to: "{x}" })("A".repeat(120));
  assert.ok(performance.now() - start < 500);
});

test("En el texto de una regla los espacios y los guiones dan igual", () => {
  for (const [from, text] of [
    ["GRUA MUELLE {n}", "GRUA MUELLE 3"],
    ["GRUA MUELLE {n}", "grúa-muelle-03"],
    ["GRUAMUELLE{n}", "GRUA MUELLE 3"],
    ["BLOQUE A-{n}", "BLOQUE A-3"],
    ["BLOQUE A-{n}", "BLOQUEA3"],
  ])
    assert.equal(rule({ from, to: "X{n}" })(text), "X3", `${from} con ${text}`);
});

test("Muelles y bolardos", () => {
  for (const name of ["Muelle 1", "BERTH 01", "QUAY-1", "M1", "1"])
    assert.equal(auto.quay(name).to, "Muelle 1", name);
  for (const name of ["B12", "12", "BOL 12", "bolardo-012", "N12", "12+5"])
    assert.equal(auto.bollard(name, "Muelle 1").to, "B12", name);
  assert.equal(auto.bollard("B99", "Muelle 1").ok, false);
  // Each quay has its own: the short one does not reach B25.
  assert.deepEqual(
    ["Muelle 1", "Muelle 2"].map((quay) => auto.bollard("B25", quay).ok),
    [true, false],
  );
});

test("Una orden y una escala guardan lo que escribió el TOS, y se puede volver atrás", () => {
  const job = {
    id: "1",
    container: "MSCU1234566",
    type: "DSCH",
    origin: "VESSEL",
    destination: "A3",
    equipment: "QC-3",
    status: "COMPLETE",
    vessel: "Nele Maersk",
    quay: "BERTH 2",
    bollardFrom: "3",
    bollardTo: "9",
  };
  const told = auto.job(job);
  assert.deepEqual(
    [told.type, told.origin, told.destination, told.equipment, told.status, told.quay],
    ["Descarga", "Nele Maersk", "A03", "STS-03", "Completada", "Muelle 2"],
  );
  assert.deepEqual([told.bollardFrom, told.bollardTo, told.tos.equipment], ["B03", "B09", "QC-3"]);
  assert.deepEqual(original(told), job);
  const same = { ...job, ...told, tos: undefined };
  assert.equal(auto.job(same), same, "lo que ya va con los nombres del plano no cambia");
  const call = { name: "Nele Maersk", quay: "1", bollardFrom: "", bollardTo: "", cranes: ["QC1"] };
  assert.deepEqual(auto.call(call).cranes, ["STS-01"]);
});

test("Los nombres distintos se cuentan una vez y sin los barcos", () => {
  const job = {
    origin: "Uno",
    destination: "A03",
    equipment: "QC1",
    status: "",
    type: "",
    quay: "",
  };
  const found = collect(
    [
      { ...job, vessel: "Uno" },
      { ...job, vessel: "Uno", equipment: "QC2" },
    ],
    [{ name: "Dos", quay: "1", bollardFrom: "2", bollardTo: "9", cranes: ["QC1"] }],
  );
  assert.deepEqual(found.place, [["A03", 2]]);
  assert.deepEqual(found.equipment, [
    ["QC1", 2],
    ["QC2", 1],
  ]);
  assert.deepEqual(found.bollard, [
    ["2", 1, "1"],
    ["9", 1, "1"],
  ]);
  const many = Array.from({ length: maxNames + 9 }, (_, i) => ({ ...job, equipment: `E${i}` }));
  assert.equal(collect(many, []).equipment.length, maxNames);
});

test("Un sitio se busca por el principio de la posición", () => {
  const places = placesOf({ blocks: ["A03", "1A", "BL1"], zones: [], ships: [] }),
    at = (text) => findPlace(text, places)?.name;
  assert.equal(at("A03.08.03"), "A03");
  assert.equal(at("1A0304"), "1A");
  assert.equal(at("A030803"), undefined);
  assert.equal(at("BL12"), undefined);
  assert.equal(at("Puerta"), gate);
  // The longest name goes first.
  const twice = placesOf({ blocks: ["Reefer"], zones: ["Reefer 2"], ships: [] });
  assert.equal(findPlace("Reefer 2-01", twice).name, "Reefer 2");
});

test("Traducir la misma lista una y otra vez no ocupa cada vez más memoria", () => {
  setFlagsFromString("--expose-gc");
  const clean = runInNewContext("gc"),
    read = () => {
      for (let i = 0; i < 20000; i++) auto.call({ quay: "Muelle 1", bollardFrom: "B02" });
      clean();
      return process.memoryUsage().heapUsed / 1e6;
    },
    before = read();
  read();
  const after = read();
  assert.ok(after - before < 3, `${(after - before).toFixed(1)} MB más en dos lecturas`);
});
