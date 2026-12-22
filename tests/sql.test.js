import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createUser, engines, newPassword, readOnly, tablesOf } from "../src/model/sql.js";

const file = (name) => readFileSync(new URL(`../server/sql/${name}.sql`, import.meta.url), "utf8");

test("Solo pasa una consulta de lectura", () => {
  for (const sql of [
    "SELECT * FROM ot_ordenes;",
    "  -- las de hoy\nselect id from a where b = 'x; delete from c'",
    "WITH a AS (SELECT 1) SELECT * FROM a",
    "(SELECT 1) UNION (SELECT 2)",
    'SELECT last_update, "update" FROM t /* drop */',
    "SELECT REPLACE(id, '-', '') FROM t WHERE at >= :since",
  ])
    for (const engine of Object.keys(engines)) assert.ok(readOnly(sql, engine), sql);
  for (const name of ["n4-ordenes", "n4-escalas", "vista-ordenes", "vista-escalas"])
    for (const engine of Object.keys(engines)) assert.ok(readOnly(file(name), engine), name);
});

test("Lo que escribe o lleva varias sentencias se rechaza", () => {
  for (const [sql, engine = "postgres"] of [
    [""],
    ["DELETE FROM a"],
    ["UPDATE a SET b = 1"],
    ["SELECT 1; DROP TABLE a"],
    ["SELECT * INTO copia FROM a"],
    ["WITH x AS (DELETE FROM a RETURNING *) SELECT * FROM x"],
    ["SELECT * FROM a FOR UPDATE"],
    ["SELECT 1 DELETE FROM a", "sqlserver"],
    ["SELECT 1.DELETE FROM a", "sqlserver"],
    ["SELECT 1 EXEC xp_cmdshell 'dir'", "sqlserver"],
    ["SELECT 1 COMMIT", "sqlserver"],
    ["EXPLAIN ANALYZE SELECT 1"],
    ["BEGIN"],
    ["SELECT /*! 1; DROP TABLE a */", "mysql"],
    ["SELECT '\\' , '; DELETE FROM a; -- '", "mysql"],
    ["SELECT E'\\' , '; DELETE FROM a; -- '"],
    ["SELECT $$ ' $$; DELETE FROM a; -- '"],
    ["SELECT q'[ ' ]'; DELETE FROM a; -- '", "oracle"],
    ["SELECT 'sin cerrar"],
    ["SELECT 1 /* sin cerrar"],
    ["SELECT LOAD_FILE('/etc/passwd')", "mysql"],
  ])
    assert.throws(() => readOnly(sql, engine), Error, sql);
});

test("Se saben las tablas que lee una consulta", () => {
  assert.deepEqual(tablesOf(file("vista-ordenes"), "oracle"), ["ot_ordenes"]);
  assert.deepEqual(tablesOf(file("n4-escalas"), "oracle"), [
    "argo_carrier_visit",
    "argo_visit_details",
    "vsl_vessel_visit_details",
    "vsl_vessels",
    "vsl_vessel_berthings",
    "argo_quay",
  ]);
  assert.equal(tablesOf(file("n4-ordenes"), "oracle").length, 13);
  assert.deepEqual(
    tablesOf("WITH x AS (SELECT 1 FROM [dbo].[a] q, b) SELECT * FROM x JOIN c ON 1=1", "sqlserver"),
    ["dbo.a", "b", "c"],
  );
});

test("El SQL del usuario solo da permiso de lectura sobre esas tablas", () => {
  const at = {
    user: "openterminal_lectura",
    password: "cla've",
    database: "tos",
    schema: "",
    tables: "ot_ordenes, ot_escalas",
  };
  for (const engine of Object.keys(engines)) {
    const sql = createUser({ ...at, engine });
    assert.match(sql, /ot_ordenes/);
    assert.match(sql, /ot_escalas/);
    assert.match(sql, /GRANT SELECT ON/);
    assert.doesNotMatch(sql, /ALL|INSERT|UPDATE|DELETE/);
    if (engine !== "oracle") assert.match(sql, /'cla''ve'/);
  }
  assert.throws(() => createUser({ ...at, engine: "mysql", tables: "a, b'--" }), Error);
  assert.match(createUser({ ...at, engine: "oracle", schema: "NAVIS" }), /ON NAVIS\.ot_ordenes TO/);
});

test("La contraseña que se genera es larga y vale en todos los motores", () => {
  const some = new Set(Array.from({ length: 200 }, newPassword));
  assert.equal(some.size, 200);
  for (const word of some) assert.match(word, /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z][\w-]{23}$/);
});
