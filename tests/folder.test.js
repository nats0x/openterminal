import assert from "node:assert/strict";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { watch } from "../server/folder.js";
import { maxSize } from "../src/model/adapter.js";

const base = mkdtempSync(join(tmpdir(), "openterminal-carpeta-")),
  settle = 300;
test.after(() => rmSync(base, { recursive: true }));

// Watches a new folder. `received` has the texts that arrive, and "mal" makes them fail.
function start(name, before = () => {}) {
  const folder = join(base, name),
    received = [];
  mkdirSync(folder);
  before(folder);
  watch(
    folder,
    (text) => {
      if (text.startsWith("mal")) throw Error("Registro 3 incompleto.");
      received.push(text);
      return { accepted: 1, skipped: 0 };
    },
    { every: 50, settle },
  );
  return {
    received,
    path: (...parts) => join(folder, ...parts),
    put: (file, text) => writeFileSync(join(folder, file), text),
    list: (place) => (existsSync(join(folder, place)) ? readdirSync(join(folder, place)) : []),
  };
}
async function until(check, message) {
  for (let i = 0; i < 200; i++) {
    if (check()) return;
    await wait(50);
  }
  assert.fail(message);
}

test("Un archivo a medio copiar no se lee hasta que deja de crecer", async () => {
  const f = start("copia");
  f.put("lento.csv", "uno");
  for (let i = 0; i < 8; i++) {
    await wait(settle / 3);
    assert.deepEqual(f.received, []);
    appendFileSync(f.path("lento.csv"), "+");
  }
  await until(() => f.received.length, "No se ha leído al terminar la copia");
  assert.deepEqual(f.received, ["uno++++++++"]);
  assert.match(f.list("leidos")[0], /^\d{4}(-\d\d){5}-lento\.csv$/);
  assert.ok(!existsSync(f.path("lento.csv")));
});

test("Los nombres temporales y los archivos vacíos esperan a estar listos", async () => {
  const f = start("temporales");
  for (const name of ["a.csv.part", "b.filepart", ".c.csv", "~d.csv", "e.TMP"]) f.put(name, "x");
  f.put("vacio.csv", "");
  await wait(settle * 3);
  assert.deepEqual(f.received, []);
  renameSync(f.path("a.csv.part"), f.path("a.csv"));
  f.put("vacio.csv", "lleno");
  await until(() => f.received.length === 2, "No se han leído al estar listos");
  assert.deepEqual(f.received.sort(), ["lleno", "x"]);
});

test("Un archivo que falla se aparta con el motivo y los demás se leen", async () => {
  const f = start("fallos");
  f.put("roto.csv", "mal");
  f.put("libro.xlsx", "PK\u0003\u0004\0\0");
  f.put("enorme.json", "");
  truncateSync(f.path("enorme.json"), maxSize + 1);
  f.put("bueno.csv", "bien");
  await until(() => f.received.length && f.list("errores").length === 6, "Faltan archivos");
  const reason = (name) =>
    readFileSync(
      f.path(
        "errores",
        f.list("errores").find((n) => n.endsWith(`${name}.txt`)),
      ),
      "utf8",
    );
  assert.match(reason("roto.csv"), /^Registro 3 incompleto\./);
  assert.match(reason("libro.xlsx"), /guárdalo como CSV/);
  assert.match(reason("enorme.json"), /^Máximo \d+ MB/);
  assert.deepEqual(f.received, ["bien"]);
  const kept = f.list("errores").find((n) => n.endsWith("-roto.csv"));
  assert.equal(readFileSync(f.path("errores", kept), "utf8"), "mal");
});

test("El mismo nombre se puede dejar otra vez sin perder el archivo anterior", async () => {
  const f = start("repetidos");
  for (const text of ["primero", "segundo"]) {
    f.put("ordenes.csv", text);
    await until(() => f.received.includes(text), `Falta el ${text}`);
  }
  assert.deepEqual(
    f.list("leidos").map((n) => readFileSync(f.path("leidos", n), "utf8")),
    ["primero", "segundo"],
  );
});

test("Si llegan varios, se leen por orden de fecha", async () => {
  const f = start("orden", (folder) => {
    writeFileSync(join(folder, "z-coprar.edi"), "orden");
  });
  await wait(20);
  f.put("a-coarri.edi", "parte");
  await until(() => f.received.length === 2, "Faltan archivos");
  assert.deepEqual(f.received, ["orden", "parte"]);
});

test("Sigue leyendo cuando la carpeta desaparece y vuelve", async () => {
  const f = start("red");
  f.put("antes.csv", "antes");
  await until(() => f.received.length === 1, "No se ha leído el primero");
  renameSync(f.path(), `${f.path()}-fuera`);
  await wait(settle);
  assert.ok(!existsSync(f.path()), "No debe crear la carpeta que falta");
  renameSync(`${f.path()}-fuera`, f.path());
  f.put("despues.csv", "después");
  await until(() => f.received.length === 2, "No se ha recuperado");
  assert.deepEqual(f.received, ["antes", "después"]);
});

test("No sigue enlaces simbólicos, ni en los archivos ni en las carpetas de destino", async () => {
  const outside = join(base, "fuera");
  mkdirSync(outside);
  writeFileSync(join(outside, "secreto.csv"), "secreto");
  const f = start("enlaces", (folder) => {
    symlinkSync(join(outside, "secreto.csv"), join(folder, "enlace.csv"));
    symlinkSync(outside, join(folder, "leidos"));
    writeFileSync(join(folder, "normal.csv"), "normal");
  });
  await wait(settle * 3);
  assert.deepEqual(f.received, []);
  assert.deepEqual(readdirSync(outside), ["secreto.csv"]);
  assert.ok(existsSync(f.path("normal.csv")));
  rmSync(f.path("leidos"));
  await until(() => f.received.length, "No se ha leído al quitar el enlace");
  assert.deepEqual(f.received, ["normal"]);
});

test("Los CSV guardados con la codificación de Windows conservan las tildes", async () => {
  const f = start("tildes");
  writeFileSync(f.path("windows.csv"), Buffer.from("Operación", "latin1"));
  await until(() => f.received.length, "No se ha leído");
  assert.deepEqual(f.received, ["Operación"]);
});
