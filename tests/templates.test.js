import assert from "node:assert/strict";
import test from "node:test";
import { choose } from "../src/model/adapter.js";

const template = (name, extra = {}) => ({
  name,
  map: { id: "WI", container: "Caja", origin: "Sale", destination: "Entra", ...extra },
});
const headers = ["WI", "Caja", "Sale", "Entra", "Estado", "Nota"];

test("Se elige la plantilla que tiene todas sus columnas en el archivo", () => {
  const other = {
    name: "otra",
    map: { id: "Nr", container: "Box", origin: "A", destination: "B" },
  };
  assert.equal(choose(headers, [other, template("esta")]).id, "WI");
  assert.equal(choose(["Nr", "Box", "A", "B"], [other, template("esta")]).id, "Nr");
  assert.equal(choose(["x"], [other, template("esta")]), undefined);
  assert.equal(choose(headers, []), undefined);
});

test("Si encajan dos, gana la que aprovecha más columnas", () => {
  const map = choose(headers, [template("corta"), template("larga", { status: "Estado" })]);
  assert.equal(map.status, "Estado");
});

test("Un empate entre plantillas distintas se rechaza y dos copias iguales no molestan", () => {
  const [a, b] = [template("a", { status: "Nota" }), template("b", { status: "Estado" })];
  assert.throws(() => choose(headers, [a, b]), /Encajan varias plantillas: a, b/);
  assert.equal(choose(headers, [a, template("copia", { status: "Nota" })]).status, "Nota");
});
