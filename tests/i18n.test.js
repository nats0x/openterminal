// Every text of the interface has its English version. This file runs in English: the
// language is chosen when the module loads, from the address of the page.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import en from "../src/i18n/en.js";
import bar from "../src/i18n/en-bar.js";
import incidents from "../src/i18n/en-incidents.js";
import plan from "../src/i18n/en-plan.js";
import setup from "../src/i18n/en-setup.js";

globalThis.location = { search: "?lang=en" };
const { t } = await import("../src/i18n/index.js"),
  { patterns, phrase } = await import("../src/i18n/phrase.js"),
  { berthFields } = await import("../src/model/adapter.js"),
  { match } = await import("../src/model/ais.js"),
  { groups } = await import("../src/model/arrivals.js"),
  { portCalls } = await import("../src/model/calls.js"),
  { swatches } = await import("../src/model/colours.js"),
  { readEdifact } = await import("../src/model/edifact.js"),
  { kinds, movements, toCsv } = await import("../src/model/history.ts"),
  { classes } = await import("../src/model/imo.js"),
  { preset, terminal } = await import("../src/model/layout.js"),
  { railCrane, trainPeriod } = await import("../src/model/rail.ts"),
  { plugNames } = await import("../src/model/reefer.js"),
  { readCalls } = await import("../src/model/schedule.js"),
  { jobOrder, yardAt } = await import("../src/model/sim.js"),
  { models } = await import("../src/model/shipmodels.js"),
  { statuses, types } = await import("../src/model/names.js"),
  { causes, unknown } = await import("../server/tos.js"),
  { dispatch } = await import("../src/model/traffic.js"),
  { trainGroups } = await import("../src/model/trainway.js");

const words = { ...en, ...plan, ...setup, ...incidents, ...bar },
  root = new URL("../", import.meta.url),
  read = (path) => readFileSync(new URL(path, root), "utf8"),
  files = readdirSync(new URL("src/", root), { recursive: true }).filter(
    (f) => /\.[jt]s$/.test(f) && !/^(i18n|web)\//.test(f),
  ),
  quoted = '"(?:[^"\\\\\\n]|\\\\.)*"';
const found = (text, form) => [...text.matchAll(new RegExp(form, "g"))].map((m) => m[1]);
const sources = [
  ...files.map((f) => `src/${f}`),
  ...["ais", "setup", "tos", "trains"].map((name) => `server/${name}.js`),
];
// The connector answers in Spanish, and fault() keeps the text for the viewer to translate.
const calls = sources.flatMap((f) =>
  found(read(f), `\\b(?:t|phrase|fault)\\(\\s*(${quoted})`).map(JSON.parse),
);

// Names that are the same in every language.
const names = ["open", "terminal", "nats0x", "OpenStreetMap"];
const html = read("index.html").replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, "");
const statics = [
  ...found(html, ">([^<>]+)(?=<)"),
  ...found(html, '\\s(?:title|aria-label|placeholder)="([^"]+)"'),
  ...found(html, '<meta\\s+name="description"\\s+content="([^"]+)"'),
]
  .map((s) => s.replace(/\s+/g, " ").trim())
  // A single letter is a key of the keyboard.
  .filter((s) => /\p{L}/u.test(s) && s.length > 1 && !names.includes(s));

const G = terminal(preset()),
  port = portCalls(G, dispatch(G));
// Words that are data in Spanish and go through phrase() or t() when they are shown.
const data = [
  ...patterns,
  ...groups,
  ...trainGroups,
  ...kinds,
  ...["modeNames", "zoneNames", "cargoNames"].flatMap((name) =>
    found(read("src/ui/editor.js").split(`${name} = {`)[1].split("}")[0], `(${quoted})`).map(
      JSON.parse,
    ),
  ),
  ...swatches.map(([, name]) => name),
  // Most models of ship are called the same in English.
  ...Object.values(models)
    .map((m) => m.name)
    .filter((name) => /\b(con|de|en|Clase)\b/.test(name)),
  ...Object.values(berthFields),
  ...Object.values(classes),
  ...plugNames.filter(Boolean),
  ...statuses,
  ...types,
  ...causes.map(([, text]) => text),
  unknown,
  ...["arrivals", "trainway"].flatMap((name) =>
    [`(${quoted})`, `${quoted} : (${quoted})`].flatMap((form) =>
      found(read(`src/model/${name}.js`), `\\brow\\([^"\\n]*${form}`).map(JSON.parse),
    ),
  ),
  ...[undefined, "agv", "shuttle"].flatMap((carrier) =>
    ["manual", "auto"].flatMap((mode) =>
      [true, false].flatMap((loading) =>
        Array.from({ length: 15 }, (_, phase) => {
          const block = { ...G.cranes[0].block, mode },
            o = jobOrder({ n: 1, phase, loading }, "01", { ...G.cranes[0], carrier, block });
          return [o.type, o.status, o.stage];
        }).flat(),
      ),
    ),
  ),
  ...Array.from({ length: 2000 }, (_, s) => yardAt(s, 200).stage),
  ...(G.rail
    ? Array.from({ length: trainPeriod(G.rail) }, (_, s) => railCrane(G.rail, s).stage)
    : []),
  ...readdirSync(new URL("examples/", root))
    .filter((f) => f.endsWith(".edi"))
    .flatMap((f) => readEdifact(read(`examples/${f}`)).rows.flatMap((r) => [r.type, r.status])),
].filter(Boolean);

// page.js translates index.html before the dictionary of the bar comes, which only loads in the demo.
test("Los textos de index.html están en el diccionario que se lee primero", () => {
  const first = { ...en, ...plan, ...setup, ...incidents };
  assert.deepEqual(
    statics.filter((s) => s in bar && !(s in first)),
    [],
  );
});
test("Cada texto de la interfaz tiene su versión en inglés", () => {
  const missing = [...new Set([...calls, ...statics, ...data])].filter(
    (s) => !Object.hasOwn(words, s),
  );
  assert.deepEqual(missing, []);
});
test("Las palabras de las órdenes salen con su propia traducción", () => {
  for (const s of data.filter((s) => Object.hasOwn(words, s) && !patterns.includes(s)))
    assert.equal(phrase(s), words[s]);
});
test("No sobran traducciones", () => {
  const used = new Set([
    ...statics,
    ...sources.flatMap((f) => found(read(f), `(${quoted})`).map((s) => s.slice(1, -1))),
    ...patterns,
  ]);
  assert.deepEqual(
    Object.keys(words).filter((s) => !used.has(s)),
    [],
  );
});
test("Los huecos de cada texto son los mismos en los dos idiomas", () => {
  const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [es, english] of Object.entries(words)) assert.deepEqual(holes(english), holes(es));
});
test("El histórico sale en inglés y conserva sus claves", () => {
  const from = 1_790_000_000,
    log = movements(G, port.traffic, from, from + 6 * 3600, port);
  assert.ok(log.length > 100);
  assert.ok(log.every((e) => kinds.includes(e.kind)));
  const spanish = /[áéíóúñ]|\b(Muelle|Bolardos|Carril|Mar|Ciudad|bloque|nivel|tren)\b/i;
  for (const e of log) assert.doesNotMatch(`${e.text} ${e.from} ${e.to} ${e.equipment}`, spanish);
  assert.match(toCsv(log), /^\ufeffDate;Type;/);
  assert.doesNotMatch(toCsv(log), spanish);
});
test("Las frases del conector se traducen al mostrarlas", () => {
  const ship = { mmsi: 1, imo: 9811000, name: "EVER GIVEN" };
  const twins = match({ name: "Ever Given" }, [ship, { ...ship, mmsi: 2 }]).doubt;
  assert.equal(phrase(twins), "2 vessels have the name of this call.");
  const other = match({ imo: 9811012, name: "Ever Given" }, [ship]).doubt;
  assert.equal(phrase(other), "EVER GIVEN matches by name, but not by IMO number.");
  const row = { vessel: "Uno", imo: "9811001", eta: "", etd: "" };
  const [{ note }] = readCalls({ rows: [row] }, { vessel: "vessel", imo: "imo" });
  assert.equal(phrase(note), "IMO number 9811001 in the list is not valid.");
  assert.equal(phrase("Muelle 1"), "Quay 1");
  assert.equal(phrase("A03-008-03-04"), "A03-008-03-04");
  assert.equal(phrase(""), "");
  assert.equal(t("Muelle 1"), "Muelle 1");
  assert.equal(phrase("constructor"), "constructor"); // a quay may be called like that
});

test("El idioma sale de la dirección, de lo elegido, del país y del navegador, en ese orden", async () => {
  const before = ["location", "document", "localStorage", "navigator"].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ]);
  let n = 0;
  const chosen = async ({ search = "", kept = null, cookie = "", language }) => {
    for (const [name, value] of Object.entries({
      location: { search },
      document: { cookie },
      localStorage: { getItem: () => kept },
      navigator: { language },
    }))
      Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    return (await import(`../src/i18n/index.js?caso=${n++}`)).lang;
  };
  assert.equal(await chosen({ language: "es-MX" }), "es");
  assert.equal(await chosen({ language: "de-DE" }), "en");
  assert.equal(await chosen({ language: "en-US", cookie: "otra=1; idioma=es" }), "es");
  assert.equal(await chosen({ language: "es-ES", cookie: "idioma=en" }), "en");
  assert.equal(await chosen({ language: "es-ES", cookie: "idioma=fr" }), "es");
  assert.equal(await chosen({ language: "en-US", cookie: "idioma=en", kept: "es" }), "es");
  assert.equal(
    await chosen({ language: "en", cookie: "idioma=en", kept: "en", search: "?lang=es" }),
    "es",
  );
  for (const [name, own] of before)
    if (own) Object.defineProperty(globalThis, name, own);
    else delete globalThis[name];
});
