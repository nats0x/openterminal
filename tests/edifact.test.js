import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { guess, normalise, parseInput } from "../src/model/adapter.js";
import { feetOf } from "../src/model/sizes.js";

const file = (name) => readFileSync(new URL(`../examples/${name}.edi`, import.meta.url), "utf8");
const read = (text) => {
  const input = parseInput(text);
  return { ...input, jobs: normalise(input, guess(input.headers)) };
};
const [a, b, c, d] = ["DEMU1000014", "DEMU1000020", "DEMU1000035", "DEMU1000040"].map((s) =>
  s.slice(0, 10),
);
const ship = "BARCELONA EXPRESS";

test("COPRAR D.95B: la orden de descarga sale con buque, celda y muelle", () => {
  const { jobs, format, skipped, calls } = read(file("coprar-descarga-d95b"));
  assert.equal(format, "COPRAR D.95B");
  assert.equal(skipped, 0);
  assert.equal(jobs.length, 2);
  const [j] = jobs;
  assert.ok(j.container.startsWith(a));
  assert.equal(j.type, "Descarga");
  assert.equal(j.status, "Pendiente");
  assert.equal(j.origin, `${ship} 0330406`);
  assert.equal(j.destination, "ESBCN MUELLE1");
  assert.equal(j.vessel, ship);
  assert.equal(j.operator, "ONE");
  // Without its own operator, a container takes the carrier of the message.
  assert.equal(jobs[1].operator, "HLC");
  assert.deepEqual([calls[0].imo, calls[0].callsign], ["", "DEMO1"]);
});

test("COARRI D.95B: el parte de descarga completa la misma orden del COPRAR", () => {
  const [order] = read(file("coprar-descarga-d95b")).jobs,
    [report] = read(file("coarri-descarga-d95b")).jobs;
  assert.equal(report.id, order.id);
  assert.equal(report.status, "Completada");
});

test("COARRI D.00B: la carga va del muelle a la celda del buque", () => {
  const { jobs, format } = read(file("coarri-carga-d00b"));
  assert.equal(format, "COARRI D.00B");
  assert.equal(jobs[0].type, "Carga");
  assert.ok(jobs[0].container.startsWith(c));
  assert.equal(jobs[0].origin, "ESBCN MUELLE1");
  assert.equal(jobs[0].destination, `${ship} 0260284`);
});

test("CODECO D.95B: la entrada por puerta trae el camión y la terminal", () => {
  const [j] = read(file("codeco-entrada-d95b")).jobs;
  assert.ok(j.container.startsWith(d));
  assert.equal(j.type, "Entrada");
  assert.equal(j.origin, "Camión 0000DMO");
  assert.equal(j.destination, "ESBCN MUELLE1");
  const train = file("codeco-entrada-d95b").replace("TDT+1++3+", "TDT+1++2+");
  assert.equal(read(train).jobs[0].origin, "Tren 0000DMO");
});

test("CODECO D.00B: usa los códigos y la localización de esa versión", () => {
  const text = file("codeco-entrada-d95b")
    .replace("D:95B:UN:SMDG16", "D:00B:UN:SMDG21")
    .replace("BGM+34+", "BGM+111+")
    .replace("TDT+1++", "TDT+30++")
    .replace("LOC+165+", "LOC+175+");
  const [j] = read(text).jobs;
  assert.equal(j.type, "Salida");
  assert.equal(j.origin, "ESBCN MUELLE1");
  assert.equal(j.destination, "Camión 0000DMO");
});

test("Cada código dice si el contenedor se carga, se descarga, entra o sale", () => {
  for (const [name, codes] of Object.entries({
    "coprar-descarga-d95b": { 43: "Descarga", 45: "Carga", 118: "Descarga", 121: "Carga" },
    "coarri-descarga-d95b": { 98: "Descarga", 270: "Carga", 119: "Descarga", 122: "Carga" },
    "codeco-entrada-d95b": { 34: "Entrada", 36: "Salida", 109: "Entrada", 111: "Salida" },
  }))
    for (const [code, type] of Object.entries(codes)) {
      const [job] = read(file(name).replace(/BGM\+\d+/, `BGM+${code}`)).jobs;
      assert.equal(job.type, type, `${name}, ${code}`);
    }
});

test("Una anulación, con 1 o con 3, anula sus órdenes y no trae la escala", () => {
  for (const how of [1, 3]) {
    const text = file("coprar-descarga-d95b").replace("+DEMO1+9", `+DEMO1+${how}`),
      { jobs, calls } = read(text);
    assert.deepEqual([jobs.map((j) => j.status), calls], [["Anulada", "Anulada"], []]);
  }
});

test("El mismo contenedor en otro viaje es otra orden", () => {
  const text = file("coprar-descarga-d95b");
  assert.equal(read(text + text).jobs.length, 2);
  assert.equal(read(text + text.replace("051E", "052E")).jobs.length, 4);
});

test("EDIFACT: se corta un archivo con demasiados segmentos o una celda sin fin", () => {
  const text = file("baplie-d95b"),
    long = text.replace("LOC+147+0330406::5'", `$&${"MEA+1'".repeat(201)}`);
  assert.throws(() => parseInput(long.replace("UNT+30", "UNT+231")), /demasiado grande/);
  assert.throws(() => parseInput(`UNB+1'${"MEA'".repeat(500001)}`), /segmentos EDIFACT/);
});

test("BAPLIE 2.2 y 3.1: lista los contenedores a bordo y cuenta la carga suelta", () => {
  const old = read(file("baplie-d95b")),
    current = read(file("baplie-d13b"));
  assert.equal(old.format, "BAPLIE D.95B");
  assert.equal(old.skipped, 1);
  assert.deepEqual(
    old.jobs.map((j) => [j.container.slice(0, 10), j.origin, j.destination, j.stage, j.operator]),
    [
      [a, "SGSIN", "ESBCN", "Celda 0330406", "ONE"],
      [b, "SGSIN", "NLRTM", "Celda 0340482", "HLC"],
    ],
  );
  // The older one has the codes of the size in figures.
  assert.deepEqual({ ...current.jobs[0], iso: "2200" }, old.jobs[0]);
  assert.deepEqual(
    [old, current].map(({ jobs }) => jobs.map((j) => feetOf(j.iso))),
    [
      [20, 40],
      [20, 40, undefined],
    ],
  );
  // The second flat rack of the bundle travels in an EQA segment.
  assert.deepEqual(
    current.jobs.map((j) => j.container.slice(0, 10)),
    [a, b, c],
  );
  assert.equal(current.jobs[2].stage, "Celda 0340482");
});

test("EDIFACT: respeta los separadores de UNA y el carácter de escape", () => {
  const text = file("coprar-descarga-d95b").replaceAll("BARCELONA EXPRESS", "O?'HIGGINS ?+ 1"),
    other = text
      .replaceAll("?'", "\u0001")
      .replaceAll("?+", "\u0002")
      .replaceAll("'", "~")
      .replaceAll("+", "|")
      .replaceAll(":", "^")
      .replaceAll("\u0001", "'")
      .replaceAll("\u0002", "+");
  assert.equal(read(text).jobs[0].vessel, "O'HIGGINS + 1");
  assert.deepEqual(read(`UNA^|.? ~${other}`).jobs, read(text).jobs);
});

test("EDIFACT: lee en una sola línea, y el último mensaje repetido manda", () => {
  const text = file("coprar-descarga-d95b"),
    order = read(text).jobs;
  assert.deepEqual(read(text.replaceAll("\n", "")).jobs, order);
  const cancel = text.replace("BGM+43+DEMO1+9", "BGM+43+DEMO1+3");
  const both = read(text + cancel).jobs;
  assert.equal(both.length, 2);
  assert.ok(both.every((j) => j.status === "Anulada"));
});

test("EDIFACT: rechaza lo que está cortado o no se ha comprobado", () => {
  const text = file("coprar-descarga-d95b");
  assert.throws(() => parseInput(text.slice(0, 420)), /incompleto/);
  assert.throws(() => parseInput(text.replace(/TMD\+3'\n/, "")), /segmentos/);
  assert.throws(() => parseInput(text.replace("D:95B", "D:16A")), /COPRAR D\.16A/);
  assert.throws(() => parseInput(text.replace("COPRAR:", "IFTMIN:")), /IFTMIN/);
  assert.throws(() => parseInput(text.replace("BGM+43", "BGM+99")), /99/);
  assert.throws(() => parseInput(text.replaceAll("EQD+CN", "EQD+BB")), /ningún contenedor/);
  // Cut right between two messages, or without its end
  assert.throws(() => parseInput(text.replace("UNZ+1", "UNZ+3")), /incompleto/);
  assert.throws(() => parseInput(text.replace(/UNZ\+.*/, "")), /incompleto/);
});
