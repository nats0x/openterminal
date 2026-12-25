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
    "SELECT 1 -- la de hoy\r\nFROM a /* y nada más */",
    "SELECT 1 /*Movimientos*/ FROM a /***** MSC *****/",
    "SELECT a1.b2, 1.5, .5, 1e-3, 0x1F, 1 AS x FROM t2025 a1 WHERE 1=1 AND (c >= 10)",
  ])
    for (const engine of Object.keys(engines)) assert.ok(readOnly(sql, engine), sql);
  assert.ok(readOnly("SELECT 1 -- INTO\n FROM a --", "mysql"));
  for (const engine of ["mysql", "oracle"])
    assert.ok(readOnly("SELECT 1 /* de /srv/*.csv */ FROM a", engine), engine);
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
    ["SELECT 1 /*M!100100 INTO OUTFILE '/tmp/a' */", "mysql"],
    ["SELECT 1 /* /* */ INTO OUTFILE '/tmp/a' /* */", "mysql"],
    ["SELECT '\\' , '; DELETE FROM a; -- '", "mysql"],
    ["SELECT E'\\' , '; DELETE FROM a; -- '"],
    ["SELECT $$ ' $$; DELETE FROM a; -- '"],
    ["SELECT q'[ ' ]'; DELETE FROM a; -- '", "oracle"],
    ["SELECT 'sin cerrar"],
    ["SELECT 1 /* sin cerrar"],
    ["SELECT LOAD_FILE('/etc/passwd')", "mysql"],
    ["SELECT 1--1 INTO OUTFILE '/tmp/a'", "mysql"],
    ["SELECT 1 /* /* */ ' */; DELETE FROM a --'"],
    ["SELECT 1 /* /* */ ' */ DELETE FROM a COMMIT --'", "sqlserver"],
    ["SELECT 1 /* a /*/ ' */ */ DELETE FROM a COMMIT --'", "sqlserver"],
    ["SELECT 1 AS [a]]'b] DELETE FROM a COMMIT --'", "sqlserver"],
    ["SELECT 1DELETE FROM a WHERE 1=1COMMIT", "sqlserver"],
    ["SELECT 1.e5DELETE FROM a", "sqlserver"],
    ["SELECT 1.0INTO OUTFILE '/tmp/a'", "mysql"],
    ["SELECT 1 --\u00a0 INTO OUTFILE '/tmp/a'", "mysql"],
    ["SELECT 1 --\x7f ' \n INTO OUTFILE '/tmp/a' -- '", "mysql"],
    ["SELECT 1 # ' \n INTO OUTFILE '/tmp/a' -- '", "mysql"],
    ["SELECT `a'b` INTO OUTFILE '/tmp/a' -- '", "mysql"],
    ["SELECT 1; VACUUM"],
    [`SELECT ${"1,".repeat(10000)}1`],
    ["SELECT NEXT VALUE FOR numeros", "sqlserver"],
    ["SELECT numeros.NEXTVAL FROM dual", "oracle"],
    ["SELECT 1 --\r; DELETE FROM a"],
    ["SELECT $ñ$ ' $ñ$; DELETE FROM a; -- '"],
    ["SELECT E'a'\n'\\' || '; DELETE FROM a; -- '"],
  ])
    assert.throws(() => readOnly(sql, engine), Error, sql);
  // SQL Server runs another statement without a semicolon before it.
  for (const word of [
    ..."INSERT UPDATE DELETE MERGE INTO DROP ALTER CREATE TRUNCATE RENAME GRANT REVOKE DENY".split(
      " ",
    ),
    ..."EXEC EXECUTE CALL SET LOCK COPY COMMIT ROLLBACK WAITFOR SHUTDOWN KILL BACKUP".split(" "),
    ..."RESTORE DBCC RECONFIGURE OPENROWSET OPENQUERY OPENDATASOURCE LOAD_FILE NEXTVAL".split(" "),
  ])
    assert.throws(() => readOnly(`SELECT 1 ${word} x`, "sqlserver"), { values: { word } });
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

test("El SQL del usuario lleva los nombres y la contraseña con las comillas de cada motor", () => {
  const sql = (engine, schema) =>
    createUser({
      engine,
      user: `le"e]r`,
      password: "a'b\\c",
      database: `t"o]s`,
      schema,
      tables: "ordenes, navis.escalas",
    });
  assert.equal(
    sql("postgres", ""),
    `CREATE ROLE "le""e]r" LOGIN PASSWORD 'a''b\\c' CONNECTION LIMIT 5;
ALTER ROLE "le""e]r" SET default_transaction_read_only = on;
GRANT CONNECT ON DATABASE "t""o]s" TO "le""e]r";
GRANT USAGE ON SCHEMA public, navis TO "le""e]r";
GRANT SELECT ON
  public.ordenes,
  navis.escalas
  TO "le""e]r";`,
  );
  assert.match(sql("postgres", "tos"), /SCHEMA tos, navis TO.* tos\.ordenes,/s);
  assert.equal(
    sql("sqlserver", "tos"),
    `CREATE LOGIN [le"e]]r] WITH PASSWORD = 'a''b\\c';
USE [t"o]]s];
CREATE USER [le"e]]r] FOR LOGIN [le"e]]r] WITH DEFAULT_SCHEMA = [tos];
GRANT SELECT ON tos.ordenes TO [le"e]]r];
GRANT SELECT ON navis.escalas TO [le"e]]r];`,
  );
  assert.match(sql("mysql", ""), /IDENTIFIED BY 'a''b\\\\c';/);
  // MySQL reads \b as another character, also in the name of the user.
  assert.match(
    createUser({ engine: "mysql", user: "a\\b", password: "x", database: "t", tables: "o" }),
    /^CREATE USER 'a\\\\b'@'%' /,
  );
  assert.equal(
    createUser({ engine: "postgres", user: "lector", password: "x", tables: " , " }),
    "",
  );
});

test("La contraseña que se genera es larga y vale en todos los motores", () => {
  const some = new Set(Array.from({ length: 200 }, newPassword));
  assert.equal(some.size, 200);
  for (const word of some) assert.match(word, /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[A-Za-z][\w-]{23}$/);
});
