// The queries that read the TOS and the user that runs them.
import { fault } from "./fault.js";

export const engines = {
  postgres: { name: "PostgreSQL", port: 5432 },
  oracle: { name: "Oracle", port: 1521, driver: "oracledb" },
  sqlserver: { name: "SQL Server", port: 1433, driver: "mssql" },
  mysql: { name: "MySQL o MariaDB", port: 3306, driver: "mysql2" },
};
// The query without comments nor texts. With `names`, the quoted names stay.
function bare(sql, engine, names) {
  const odd = () => fault("No se entiende la consulta: revisa las comillas y los comentarios.");
  const closes = { "'": "'", '"': '"', "`": "`", ...(engine === "sqlserver" && { "[": "]" }) };
  let out = "";
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i],
      two = c + sql[i + 1];
    if (two === "--" || (c === "#" && engine === "mysql")) {
      const end = sql.indexOf("\n", i);
      i = end < 0 ? sql.length : end;
      out += " ";
    } else if (two === "/*") {
      // MySQL runs what is inside /*! */.
      const end = sql.indexOf("*/", i + 2);
      if (end < 0 || /[!M]/.test(sql[i + 2])) throw odd();
      i = end + 1;
      out += " ";
    } else if (closes[c]) {
      const end = sql.indexOf(closes[c], i + 1),
        text = sql.slice(i + 1, end);
      const escapes = text.includes("\\") && (engine === "mysql" || /e/i.test(sql[i - 1] ?? ""));
      if (end < 0 || escapes || (engine === "oracle" && c === "'" && /q/i.test(sql[i - 1] ?? "")))
        throw odd();
      i = end;
      out += names && c !== "'" ? text : " x ";
    } else if (engine === "postgres" && /^\$\w*\$/.test(sql.slice(i, i + 64))) throw odd();
    else out += c;
  }
  return out.trim().replace(/[;\s]+$/, "");
}
const forbidden =
  /\b(INSERT|UPDATE|DELETE|MERGE|INTO|DROP|ALTER|CREATE|TRUNCATE|RENAME|GRANT|REVOKE|DENY|EXEC|EXECUTE|CALL|SET|LOCK|COPY|COMMIT|ROLLBACK|WAITFOR|SHUTDOWN|KILL|BACKUP|RESTORE|DBCC|RECONFIGURE|OPENROWSET|OPENQUERY|OPENDATASOURCE|LOAD_FILE)\b/i;
// One SELECT and nothing else. The user of the TOS and the transaction are read-only as well.
export function readOnly(sql, engine) {
  if (typeof sql !== "string" || !sql.trim()) throw fault("Falta la consulta.");
  if (sql.length > 20000) throw fault("La consulta es demasiado larga.");
  const text = bare(sql, engine);
  if (text.includes(";")) throw fault("Escribe una sola consulta, sin punto y coma en medio.");
  if (!/^[(\s]*(SELECT|WITH)\b/i.test(text))
    throw fault("La consulta tiene que empezar por SELECT o por WITH.");
  const [word] = forbidden.exec(text) ?? [];
  if (word)
    throw fault("La consulta lleva {word}, y aquí solo se puede leer.", {
      word: word.toUpperCase(),
    });
  return sql.trim().replace(/[;\s]+$/, "");
}
// Tables that a query reads, to ask for permission on them only.
export function tablesOf(sql, engine) {
  let text;
  try {
    text = bare(sql, engine, true);
  } catch {
    return [];
  }
  const own = new Set(
      [...text.matchAll(/(\w+)\s*(?:\([^()]*\)\s*)?AS\s*\(/gi)].map((m) => m[1].toUpperCase()),
    ),
    end =
      /\b(?:WHERE|JOIN|LEFT|RIGHT|INNER|FULL|CROSS|NATURAL|GROUP|ORDER|UNION|HAVING|LIMIT|FETCH|OFFSET|ON|USING|WITH)\b|[()]/i,
    found = [];
  for (const m of text.matchAll(/\b(FROM|JOIN)\s+/gi)) {
    const rest = text.slice(m.index + m[0].length),
      list = rest.slice(0, rest.search(end) < 0 ? undefined : rest.search(end));
    for (const one of list.split(",")) {
      const [name] = /^[\w$#]+(\.[\w$#]+)*/.exec(one.trim()) ?? [];
      if (name && !own.has(name.toUpperCase()) && !found.includes(name)) found.push(name);
    }
  }
  return found;
}

const table = /^[\w$#]+(\.[\w$#]+){0,2}$/;
export const readTables = (text = "") => {
  const list = text.split(/[\s,;]+/).filter(Boolean);
  if (!list.every((name) => table.test(name)))
    throw fault("Escribe los nombres de las tablas separados por comas.");
  return list;
};
// What the administrator of the TOS runs to create the user.
export function createUser({ engine, user, password, database, schema, tables }) {
  const list = readTables(tables);
  if (!user || !list.length) return "";
  const quote = (s) => `'${s.replaceAll("'", "''")}'`,
    q = (s) => `"${s.replaceAll('"', '""')}"`,
    b = (s) => `[${s.replaceAll("]", "]]")}]`,
    full = (name, fallback) => (name.includes(".") || !fallback ? name : `${fallback}.${name}`);
  if (engine === "postgres") {
    const all = list.map((name) => full(name, schema || "public")),
      schemas = [...new Set(all.map((name) => name.split(".").at(-2)))];
    return [
      `CREATE ROLE ${q(user)} LOGIN PASSWORD ${quote(password)} CONNECTION LIMIT 5;`,
      `ALTER ROLE ${q(user)} SET default_transaction_read_only = on;`,
      `GRANT CONNECT ON DATABASE ${q(database)} TO ${q(user)};`,
      `GRANT USAGE ON SCHEMA ${schemas.join(", ")} TO ${q(user)};`,
      `GRANT SELECT ON\n  ${all.join(",\n  ")}\n  TO ${q(user)};`,
    ].join("\n");
  }
  // The names of Oracle go without quotes, so they are kept in capitals as usual.
  if (engine === "oracle") {
    const name = /^[A-Z][\w$#]*$/i.test(user) ? user : q(user);
    return [
      `CREATE USER ${name} IDENTIFIED BY "${password}";`,
      `GRANT CREATE SESSION TO ${name};`,
      ...list.map((o) => `GRANT SELECT ON ${full(o, schema)} TO ${name};`),
    ].join("\n");
  }
  if (engine === "sqlserver")
    return [
      `CREATE LOGIN ${b(user)} WITH PASSWORD = ${quote(password)};`,
      `USE ${b(database)};`,
      `CREATE USER ${b(user)} FOR LOGIN ${b(user)} WITH DEFAULT_SCHEMA = ${b(schema || "dbo")};`,
      ...list.map((o) => `GRANT SELECT ON ${full(o, schema || "dbo")} TO ${b(user)};`),
    ].join("\n");
  const who = `${quote(user)}@'%'`;
  return [
    `CREATE USER ${who} IDENTIFIED BY ${quote(password.replaceAll("\\", "\\\\"))};`,
    ...list.map((o) => `GRANT SELECT ON ${full(o, `\`${database}\``)} TO ${who};`),
  ].join("\n");
}
// Strong, without signs that some database would need to escape.
export function newPassword() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789",
    pick = (n) => {
      const max = 256 - (256 % letters.length);
      let out = "";
      while (out.length < n)
        for (const v of crypto.getRandomValues(new Uint8Array(n)))
          if (v < max && out.length < n) out += letters[v % letters.length];
      return out;
    };
  for (;;) {
    const word = `${pick(8)}-${pick(8)}_${pick(6)}`;
    if (/^[A-Za-z]/.test(word) && /[A-Z]/.test(word) && /[a-z]/.test(word) && /\d/.test(word))
      return word;
  }
}
