import assert from "node:assert/strict";
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  truncateSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import disk from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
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
function start(name, before = () => {}, signal = undefined) {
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
    { every: 50, settle, signal },
  );
  return {
    received,
    path: (...parts) => join(folder, ...parts),
    put: (file, text) => writeFileSync(join(folder, file), text),
    list: (place) =>
      existsSync(join(folder, place)) ? readdirSync(join(folder, place)).sort() : [],
  };
}
// Every call of the watcher to one of the functions of the disk goes through `instead`, which gets
// the real one, how many calls there have been and what it was called with.
function spy(t, name, instead) {
  const real = disk[name];
  let calls = 0;
  t.mock.method(disk, name, (...given) => instead(real, ++calls, ...given));
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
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

test("Un archivo que no se puede apartar se dice una vez, aunque el motivo lleve la hora", async (t) => {
  const said = t.mock.method(console, "log", () => {}),
    f = start("sin-sitio");
  // With the date in front, the name is too long for the system.
  f.put(`${"x".repeat(240)}.csv`, "largo");
  f.put("bueno.csv", "bien");
  await wait(settle + 2500);
  const lines = said.mock.calls.map((c) => String(c.arguments[0]));
  assert.equal(lines.filter((l) => l.startsWith("xxx")).length, 1);
  assert.deepEqual(f.received, ["bien"]);
});

test("Un corte de la red al leer no da el archivo por malo", async (t) => {
  const f = start("corte");
  spy(t, "readFile", (real, calls, ...given) => {
    if (calls > 2) return real(...given);
    return Promise.reject(Object.assign(Error("EIO: i/o error"), { code: "EIO", syscall: "read" }));
  });
  f.put("ordenes.csv", "bien");
  await until(() => f.received.length, "No se ha vuelto a leer");
  assert.deepEqual([f.received, f.list("errores"), f.list("leidos").length], [["bien"], [], 1]);
});

test("Un archivo que no se puede apartar no se lee", async (t) => {
  const f = start("sin-permiso"),
    read = [];
  spy(t, "readFile", (real, _, file, ...given) => {
    read.push(file);
    return real(file, ...given);
  });
  f.put("antes.csv", "antes");
  await until(() => f.received.length, "No se ha leído el primero");
  f.put("ordenes.csv", "bien");
  f.put(`${"x".repeat(240)}.csv`, "largo");
  chmodSync(f.path(), 0o500);
  await wait(settle + 500);
  chmodSync(f.path(), 0o700);
  // Nothing stops the administrator.
  if (process.getuid()) assert.ok(!read.some((file) => file.endsWith("ordenes.csv")));
  await until(() => f.received.length === 2, "No se ha leído al tener permiso");
  assert.ok(!read.some((file) => file.includes("xxx")));
});

test("Un archivo que se lee pero no se deja apartar no se lee otra vez en cada vuelta", async (t) => {
  const said = t.mock.method(console, "log", () => {}),
    f = start("pegado");
  let reads = 0,
    stuck = true;
  spy(t, "readFile", (real, calls, ...given) => {
    reads = calls;
    return real(...given);
  });
  spy(t, "rename", (real, _, ...given) =>
    stuck ? Promise.reject(Object.assign(Error("EPERM"), { code: "EPERM" })) : real(...given),
  );
  f.put("ordenes.csv", "bien");
  await wait(settle * 4);
  const lines = said.mock.calls.filter((c) => String(c.arguments[0]).startsWith("ordenes.csv"));
  assert.ok(reads < 4, `${reads} lecturas`);
  assert.deepEqual([lines.length, f.received], [1, []]);
  stuck = false;
  await until(() => f.received.length, "No se ha leído al dejarse apartar");
  assert.deepEqual(f.received, ["bien"]);
});

test("Al dejar de vigilar una carpeta, lo que no se ha cargado sigue en ella", async (t) => {
  for (const step of ["readFile", "rename"]) {
    const stop = new AbortController(),
      f = start(`parada-${step}`, () => {}, stop.signal);
    spy(t, step, (real, calls, ...given) => {
      // With the second file: each one is read twice and moved once.
      if (calls === (step === "readFile" ? 3 : 2)) stop.abort();
      return real(...given);
    });
    for (let i = 0; i < 9; i++) f.put(`${i}.csv`, String(i));
    await until(() => stop.signal.aborted, "No ha llegado al segundo");
    await wait(300);
    assert.deepEqual([f.received.length, f.list("leidos").length, f.list("").length], [1, 1, 9]);
    t.mock.restoreAll();
  }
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

test("Si el TOS cambia un archivo justo al leerlo o al apartarlo, se carga el nuevo", async (t) => {
  for (const step of ["readFile", "rename"]) {
    const f = start(`cambio-${step}`);
    spy(t, step, async (real, calls, ...given) => {
      const read = step === "readFile" && (await real(...given));
      if (calls === 1) {
        f.put(".nuevo", "segundo");
        renameSync(f.path(".nuevo"), f.path("ordenes.csv"));
      }
      return read || real(...given);
    });
    f.put("ordenes.csv", "primero");
    await until(() => f.received.includes("segundo"), `Al ${step}, el segundo no se ha cargado`);
    assert.equal(readFileSync(f.path("leidos", f.list("leidos").at(-1)), "utf8"), "segundo");
    t.mock.restoreAll();
  }
});

test("Si llegan varios, se leen por orden de fecha", async () => {
  // All of them are ready on the same turn.
  const f = start("orden", (folder) => {
    for (const [name, text, minute] of [
      ["a-coarri.edi", "parte", 2],
      ["m-codeco.edi", "puerta", 3],
      ["z-coprar.edi", "orden", 1],
    ]) {
      writeFileSync(join(folder, name), text);
      utimesSync(join(folder, name), minute * 60, minute * 60);
    }
  });
  await until(() => f.received.length === 3, "Faltan archivos");
  assert.deepEqual(f.received, ["orden", "parte", "puerta"]);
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
