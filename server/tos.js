// Reads the database of a TOS. The bridge and the connector share it. It never writes: the
// transaction is read-only where the database has them and is undone in SQL Server.
import { Socket } from "node:net";
import { fields, filled, normalise, required } from "../src/model/adapter.js";
import { fault } from "../src/model/fault.js";
import { engines } from "../src/model/sql.js";

export const limit = 30000; // ms for a query
const packages = {
  postgres: "pg",
  oracle: "oracledb",
  sqlserver: "mssql",
  mysql: "mysql2/promise",
};
// The command that installs a driver. The one of PostgreSQL comes with the rest of the packages.
export const install = (engine) => {
  const { driver } = engines[engine];
  return `npm install --omit=dev${driver ? ` --no-save ${driver}` : ""}`;
};

// A driver, loaded when it is first needed. If it is not there, the fault says how to install it.
async function load(engine) {
  try {
    return (await import(packages[engine])).default;
  } catch (e) {
    if (e.code !== "ERR_MODULE_NOT_FOUND") throw e;
    throw fault(
      "Falta el controlador de {name}. En la carpeta de OpenTerminal, ejecuta: {command}",
      {
        name: engines[engine].name,
        command: install(engine),
      },
    );
  }
}
// Whether the driver is there, without loading it.
export function hasDriver(engine) {
  try {
    return Boolean(import.meta.resolve(packages[engine]));
  } catch {
    return false;
  }
}
// Each query has a connection of its own. `rows` is the most that it may give, but in MySQL a LIMIT
// of the query itself goes before it.
const drivers = {
  // A cursor limits the rows without touching the query. The fraction at 1 plans for all of them,
  // instead of for the first ones soon, and the extended protocol lets only one statement in.
  async postgres(db, at, sql, rows) {
    const link = new db.Client({
      user: at.user,
      password: at.password,
      host: at.host,
      port: at.port,
      database: at.database,
      connectionTimeoutMillis: at.wait,
      statement_timeout: limit,
      // The database limits its queries, and this one the silence: a line that is cut without
      // notice never ends. A slow download goes on as long as something comes.
      stream: () => {
        const line = new Socket();
        return line.setTimeout(limit + 5000, () => line.destroy(Error("Query read timeout")));
      },
      ssl: at.tls ? { rejectUnauthorized: !at.trust } : false,
    });
    // A cut while it waits is told by the query.
    link.on("error", () => {});
    try {
      await link.connect();
      await link.query("BEGIN READ ONLY");
      if (at.schema) await link.query("SELECT set_config('search_path', $1, true)", [at.schema]);
      if (!rows) return (await link.query(sql)).rows;
      await link.query("SET LOCAL cursor_tuple_fraction = 1");
      await link.query({ text: `DECLARE ot CURSOR FOR ${sql}`, queryMode: "extended" });
      return (await link.query(`FETCH ${rows} FROM ot`)).rows;
    } finally {
      await link.end().catch(() => {});
    }
  },
  // `rows` at 0 is no limit. `at.wait` does not count here: the driver has its own time to connect.
  async oracle(db, at, sql, rows = 0) {
    const link = await db.getConnection({
      user: at.user,
      password: at.password,
      connectString: `${at.tls ? "tcps://" : ""}${at.host}:${at.port}/${at.database}${at.tls && at.trust ? "?ssl_server_dn_match=off" : ""}`,
    });
    try {
      link.callTimeout = limit;
      if (at.schema) link.currentSchema = at.schema;
      await link.execute("SET TRANSACTION READ ONLY");
      return (await link.execute(sql, [], { outFormat: db.OUT_FORMAT_OBJECT, maxRows: rows })).rows;
    } finally {
      await link.close();
    }
  },
  // It has no read-only transactions, so what a query did is always undone. Without `rows`, as in
  // `canWrite`, there is no transaction. With `useUTC` off the hours are read as local time.
  async sqlserver(db, at, sql, rows) {
    const pool = await new db.ConnectionPool({
      user: at.user,
      password: at.password,
      server: at.host,
      port: at.port,
      database: at.database,
      connectionTimeout: at.wait,
      requestTimeout: limit,
      options: {
        readOnlyIntent: true,
        useUTC: false,
        trustServerCertificate: Boolean(at.trust),
        ...(at.tls !== undefined && { encrypt: at.tls }),
      },
    }).connect();
    try {
      if (!rows) return (await pool.request().query(sql)).recordset;
      const turn = new db.Transaction(pool);
      await turn.begin();
      try {
        return (await turn.request().query(`SET ROWCOUNT ${rows};\n${sql}`)).recordset;
      } finally {
        await turn.rollback().catch(() => {});
      }
    } finally {
      await pool.close();
    }
  },
  // `destroy` cuts the connection without waiting: after `limit` the query may still be running.
  async mysql(db, at, sql, rows) {
    const link = await db.createConnection({
      user: at.user,
      password: at.password,
      host: at.host,
      port: at.port,
      database: at.database,
      connectTimeout: at.wait,
      ...(at.tls && { ssl: { rejectUnauthorized: !at.trust } }),
    });
    try {
      await link.query("SET SESSION TRANSACTION READ ONLY");
      if (rows) await link.query(`SET SESSION sql_select_limit = ${rows}`);
      await link.query("START TRANSACTION READ ONLY");
      return (await link.query({ sql, timeout: limit }))[0];
    } finally {
      link.destroy();
    }
  },
};
// Hours go without a zone, as they are in the database: local time of the terminal.
const clean = (v) =>
  v instanceof Date ? v.toLocaleString("sv").slice(0, 16) : typeof v === "bigint" ? String(v) : v;
// `:since` in a query is half an hour ago.
export function fill(sql, engine) {
  const since = new Date(Date.now() - 1800000).toLocaleString("sv");
  return sql
    .replaceAll(":since", `${engine === "oracle" ? "TIMESTAMP " : ""}'${since}'`)
    .replace(/;\s*$/, "");
}
// Rows of a query as { column: value }. `at` is the connection, with the milliseconds to connect in
// `wait`. The faults are those of the driver: `explain` puts them into words.
export async function query(at, sql, rows) {
  const db = await load(at.engine),
    port = Number(at.port) || engines[at.engine].port,
    found = await drivers[at.engine](db, { wait: limit, ...at, port }, fill(sql, at.engine), rows);
  return found.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, clean(v)])));
}

// ---- What an error of the database means, without the password.
const denied = "El usuario o la contraseña no son correctos.",
  locked = "La base ha bloqueado la cuenta de este usuario. Pide que la desbloqueen.";
// Whether to insist would only get the account locked, or keep it so.
export const refused = ({ text }) => text === denied || text === locked;
export const causes = [
    [
      /57014|DPI-1067|NJS-123|PROTOCOL_SEQUENCE_TIMEOUT|(statement|read) timeout|failed to complete/i,
      "La consulta tarda más de {n} segundos. Pide una vista más ligera o una réplica.",
    ],
    [/ECONNREFUSED/, "Nadie responde en {host}:{port}. Revisa el puerto y el cortafuegos."],
    [/ENOTFOUND|EAI_AGAIN/, "No se encuentra el servidor {host}. Revisa el nombre."],
    [
      /ETIMEDOUT|ETIMEOUT|EHOSTUNREACH|ENETUNREACH|timeout expired|connection timeout|failed to connect/i,
      "{host}:{port} no contesta. Suele ser el cortafuegos.",
    ],
    [/ORA-28000|locked out|HAS_BEEN_LOCKED|PASSWORD_LOCK/i, locked],
    [/28P01|28000|password authentication|ORA-01017|ELOGIN|ER_ACCESS_DENIED_ERROR/i, denied],
    [
      /3D000|ORA-12514|ORA-12505|NJS-518|NJS-517|ER_BAD_DB_ERROR|ER_DBACCESS_DENIED/,
      "No hay ninguna base llamada {database}, o el usuario no puede entrar en ella.",
    ],
    [
      /does not support SSL|HANDSHAKE_NO_SSL/i,
      "La base no acepta el cifrado. Quita «Cifrar la conexión» o pide que lo activen.",
    ],
    [
      /self.signed|SELF_SIGNED|UNABLE_TO_(VERIFY|GET)|CERT_|certificate/i,
      "El certificado del servidor no se puede comprobar. Si es de vuestra entidad, marca «Aceptar su certificado sin comprobarlo».",
    ],
    [
      /42501|ORA-01031|ORA-41900|ER_TABLEACCESS_DENIED|permission was denied|permission denied/i,
      "El usuario no tiene permiso para leer una de las tablas. {detail}",
    ],
    [
      /42P01|3F000|ORA-00942|ER_NO_SUCH_TABLE|Invalid object name/i,
      "Falta una tabla o una vista, o el usuario no la ve. {detail}",
    ],
    [
      /25006|ORA-01456|ER_CANT_EXECUTE_IN_READ_ONLY/,
      "La consulta intenta escribir y aquí solo se puede leer.",
    ],
  ],
  unknown = "La base responde: {detail}";
// What to show for a fault of a driver, without the password. The first cause that fits is taken,
// so their order counts. A fault that already has its text is returned as it is.
export function explain(error, at = {}) {
  if (error.text) return error;
  const secret = at.password,
    said = [error.code, error.message, error.cause?.code, error.errors?.[0]?.code]
      .filter(Boolean)
      .join(" "),
    detail = (secret ? said.replaceAll(secret, "***") : said).slice(0, 300),
    text = causes.find(([form]) => form.test(said))?.[1] ?? unknown;
  return fault(text, {
    host: at.host,
    port: at.port || engines[at.engine]?.port,
    database: at.database,
    n: limit / 1000,
    detail,
  });
}

// ---- Whether the user could write.
const writes = {
  postgres: `SELECT CASE WHEN current_setting('is_superuser') = 'on' OR EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r', 'p', 'v') AND n.nspname <> 'information_schema'
      AND n.nspname NOT LIKE 'pg~_%' ESCAPE '~'
      AND has_schema_privilege(n.oid, 'USAGE')
      AND has_table_privilege(c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE')
  ) THEN 1 ELSE 0 END AS n`,
  oracle: `SELECT (SELECT COUNT(*) FROM session_privs WHERE privilege IN
      ('INSERT ANY TABLE', 'UPDATE ANY TABLE', 'DELETE ANY TABLE', 'DROP ANY TABLE', 'CREATE TABLE'))
    + (SELECT COUNT(*) FROM user_tables)
    + (SELECT COUNT(*) FROM user_tab_privs_recd WHERE privilege IN ('INSERT', 'UPDATE', 'DELETE'))
    + (SELECT COUNT(*) FROM role_tab_privs WHERE privilege IN ('INSERT', 'UPDATE', 'DELETE')) AS n
    FROM dual`,
  sqlserver: `SELECT CASE WHEN HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'INSERT') = 1
      OR HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'UPDATE') = 1
      OR HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'DELETE') = 1
      OR EXISTS (SELECT 1 FROM sys.objects o CROSS JOIN (VALUES ('INSERT'), ('UPDATE'), ('DELETE')) p (name)
        WHERE o.type IN ('U', 'V') AND HAS_PERMS_BY_NAME(
          QUOTENAME(SCHEMA_NAME(o.schema_id)) + '.' + QUOTENAME(o.name), 'OBJECT', p.name) = 1)
    THEN 1 ELSE 0 END AS n`,
  mysql: "SHOW GRANTS",
};
// Whether the user has permission to write, for the assistant to warn. It only reads permissions.
export async function canWrite(at) {
  const rows = await query(at, writes[at.engine]);
  if (at.engine !== "mysql") return Number(Object.values(rows[0])[0]) > 0;
  return rows.some((r) => {
    const [, given] = /^GRANT (.*?) ON /i.exec(String(Object.values(r)[0])) ?? [];
    return given && !/^(USAGE|SELECT|SHOW VIEW)(, (SELECT|SHOW VIEW))*$/i.test(given);
  });
}

// ---- Rows that can be used as orders, as they come and as orders. One that cannot does not
// stop the others.
export function usable(rows, map, headers = Object.keys(rows[0] ?? {})) {
  const skipped = { incomplete: 0, container: 0, repeated: 0, other: 0 },
    // A field of a row as text, or "" if it has no column or no value.
    text = (r, f) => String((map[f] && r[map[f]]) ?? "").trim(),
    ids = new Set(),
    jobs = [],
    good = filled(rows, map).filter((r) => {
      // A row counts for its first fault. A new kind of fault needs its text in src/ui/setup.js.
      const wrong = required.some((f) => !text(r, f))
        ? "incomplete"
        : !/^[A-Z]{4}\d{7}$/i.test(text(r, "container").replace(/[ -]/g, ""))
          ? "container"
          : fields.some((f) => text(r, f).length > 120)
            ? "other"
            : ids.has(text(r, "id"))
              ? "repeated"
              : "";
      if (wrong) {
        skipped[wrong]++;
        return false;
      }
      try {
        jobs.push(...normalise({ rows: [r], headers }, map));
      } catch {
        skipped.other++;
        return false;
      }
      ids.add(text(r, "id"));
      return true;
    });
  return { rows: good, jobs, skipped };
}
