// Steps of the orders and of the berths: where they come from and which column is each datum.
import { t } from "../i18n/index.js";
import { guess, required } from "../model/adapter.js";
import { callAliases, readTime } from "../model/schedule.js";
import { button, choice, code, el, field, para, table } from "./setup-kit.js";

const names = {
  orders: () => ({
    main: {
      id: t("Orden"),
      container: t("Contenedor"),
      origin: t("Origen"),
      destination: t("Destino"),
      type: t("Tipo"),
      status: t("Estado"),
      equipment: t("Equipo"),
      operator: t("Naviera"),
      vessel: t("Buque"),
    },
    more: {
      stage: t("Fase"),
      quay: t("Muelle"),
      bollardFrom: t("Bolardo inicial"),
      bollardTo: t("Bolardo final"),
      vesselLengthM: t("Eslora (m)"),
      quayLengthM: t("Longitud del muelle (m)"),
    },
  }),
  calls: () => ({
    main: {
      vessel: t("Buque"),
      imo: "IMO",
      eta: "ETA",
      etd: "ETD",
      quay: t("Muelle"),
      bollardFrom: t("Bolardo inicial"),
      bollardTo: t("Bolardo final"),
      length: t("Eslora (m)"),
      cranes: t("Grúas asignadas"),
    },
    more: {
      mmsi: "MMSI",
      callsign: t("Indicativo"),
      etb: t("Atraque previsto (ETB)"),
      ata: t("Llegada real (ATA)"),
      atd: t("Salida real (ATD)"),
      voyageIn: t("Viaje de entrada"),
      voyageOut: t("Viaje de salida"),
      service: t("Servicio"),
      status: t("Estado"),
      discharge: t("Movimientos de descarga"),
      load: t("Movimientos de carga"),
    },
  }),
};
const hours = ["eta", "etd", "etb", "ata", "atd"];
// The query for a view, with a place for each column.
const view = (kind) => {
  const { main, more } = names[kind](),
    columns = Object.entries(kind === "orders" ? main : { ...main, ...more });
  return [
    `CREATE VIEW ${kind === "orders" ? "ot_ordenes" : "ot_escalas"} AS`,
    "SELECT",
    columns
      .map(([f, name], i) => `  … AS ${f}${i < columns.length - 1 ? "," : ""}  -- ${name}`)
      .join("\n"),
    "FROM …",
  ].join("\n");
};

export function columnsStep(kind, { draft, info, api, say }) {
  const own = draft[kind] ?? {},
    db = draft.source.kind === "db",
    { main, more } = names[kind](),
    templates = Object.fromEntries(
      ["views", "n4"].map((from) => [from, info.templates[from][kind]]),
    ),
    from = () => Object.keys(templates).find((k) => templates[k] === sql.value.trim()) ?? "own";
  let map = own.map ?? {},
    sample = null,
    skip = Boolean(own.skip);
  const sql = el("textarea", {
      rows: 4,
      spellcheck: false,
      value: own.sql || templates[draft.source.reads] || "",
      ariaLabel: t("Consulta"),
    }),
    out = el("div", { className: "stack" }),
    help = el("div", { className: "stack" });

  function origin() {
    const kindOf = choice(
      [
        ["views", t("Vista {name}", { name: kind === "orders" ? "ot_ordenes" : "ot_escalas" })],
        ["n4", t("Tablas de Navis N4")],
        ["own", t("Otra consulta")],
      ],
      from(),
      (v) => {
        if (templates[v]) sql.value = templates[v];
        else sql.focus();
        explainFrom();
      },
    );
    sql.oninput = () => {
      kindOf.value = from();
      explainFrom();
    };
    explainFrom();
    return [field(t("De dónde salen"), kindOf), help, field(t("Consulta"), sql)];
  }
  function explainFrom() {
    const now = from();
    const parts = [];
    if (now === "views")
      parts.push(
        el(
          "details",
          {},
          el("summary", { textContent: t("Cómo tiene que ser la vista") }),
          para(
            t(
              "La crea quien administra el TOS. Pon cada columna de vuestras tablas en el sitio de los puntos y quita las que no tengáis.",
            ),
          ),
          code(view(kind)),
        ),
      );
    if (now === "n4")
      parts.push(
        para(
          t(
            "Es un punto de partida, sin probar en un N4 real. Revísalo con quien administra el vuestro.",
          ),
        ),
      );
    if (kind === "orders" && now !== "views")
      parts.push(para(t(":since se cambia al leer por la hora de hace media hora.")));
    help.replaceChildren(...parts);
  }
  async function read(file) {
    say("");
    look.disabled = true;
    look.textContent = t("Leyendo…");
    try {
      sample = await api("sample", { kind, sql: sql.value, file });
      show();
    } catch (e) {
      sample = null;
      out.replaceChildren(para(e.message, "bad"));
    }
    look.disabled = false;
    look.textContent = t("Leer unas filas");
  }
  const look = button(t("Leer unas filas"), () => read(), { className: "primary" });

  function show() {
    const { headers, rows, file, files } = sample,
      parts = [];
    if (files)
      parts.push(
        files.length
          ? field(
              t("Fichero de muestra"),
              choice(
                files.map((f) => [f, f]),
                file || files[0],
                read,
              ),
            )
          : para(
              t(
                "No hay ningún CSV ni JSON en la carpeta. Deja uno y vuelve a leer. Los mensajes EDIFACT no necesitan este paso.",
              ),
            ),
      );
    if (!headers.length) {
      if (!files)
        parts.push(
          para(
            t(
              "La consulta funciona, pero ahora no da ninguna fila. Puedes seguir si las columnas llevan los nombres de la vista, o volver a leer cuando haya trabajo.",
            ),
          ),
        );
      return out.replaceChildren(...parts);
    }
    const hint = guess(headers, kind === "calls" ? callAliases : undefined);
    if (!Object.values(map).every((h) => headers.includes(h)) || !Object.keys(map).length)
      map = Object.fromEntries(Object.entries(hint).filter(([, h]) => h));
    parts.push(
      table(
        t("Filas leídas"),
        headers,
        rows
          .slice(0, 5)
          .map((r) => el("tr", {}, ...r.map((v) => el("td", { textContent: v || "—" })))),
      ),
      grid(main),
      el(
        "details",
        { open: Object.keys(more).some((f) => map[f]) },
        el("summary", { textContent: t("Más datos") }),
        grid(more),
      ),
    );
    out.replaceChildren(...parts);
  }
  const must = kind === "orders" ? required : ["vessel", "eta"];
  function grid(list) {
    return el(
      "div",
      { className: "columns" },
      ...Object.entries(list).map(([f, name]) => {
        const said = el("small"),
          tell = () => {
            const i = sample.headers.indexOf(map[f]),
              value = sample.rows.map((r) => r[i]).find(Boolean);
            const bad =
              value &&
              ((hours.includes(f) &&
                Number.isNaN(readTime(value, map[f])) &&
                t("No se entiende esta hora: {value}", { value })) ||
                (f === "container" &&
                  !/^[A-Z]{4}\d{7}$/i.test(value.replace(/[ -]/g, "")) &&
                  t("{value} no es una matrícula", { value })));
            said.className = bad ? "bad" : "";
            said.textContent = bad || value || (map[f] ? t("Vacía en estas filas") : "");
          };
        const select = choice(
          [["", t("Sin asignar")], ...sample.headers.map((h) => [h, h])],
          map[f] ?? "",
          (v) => {
            map = { ...map, [f]: v };
            if (!v) delete map[f];
            tell();
          },
        );
        tell();
        const box = field(must.includes(f) ? `${name} *` : name, select);
        box.append(said);
        return box;
      }),
    );
  }

  const body = el("div", { className: "stack" });
  function draw() {
    const off = el("input", { type: "checkbox", checked: skip });
    off.onchange = () => {
      skip = off.checked;
      draw();
    };
    body.replaceChildren(
      ...[
        kind === "calls" && el("label", { className: "check" }, off, ` ${t("No tengo escalas")}`),
        ...(skip ? [] : [...(db ? origin() : []), el("div", {}, look), out]),
      ].filter(Boolean),
    );
  }
  draw();
  if (!skip && (own.sql || !db)) read(own.file);
  return {
    title: kind === "orders" ? t("Órdenes de trabajo") : t("Atraques"),
    lead:
      kind === "orders"
        ? t("Lo que hay por mover y lo que se acaba de mover. Di qué columna es cada dato.")
        : t(
            "Los barcos que vienen, con su hora y su sitio en el muelle. Con los dos bolardos salen dibujados en el plan de atraques.",
          ),
    body,
    async next() {
      if (skip) return api(kind, { skip: true });
      if (!sample) throw Error(t("Lee antes unas filas."));
      const known = Object.keys(map).length > 0;
      if (sample.headers.length && must.some((f) => !map[f]))
        throw Error(t("Falta elegir la columna de los datos con asterisco."));
      const used = Object.values(map);
      if (new Set(used).size !== used.length)
        throw Error(t("Cada columna solo puede usarse una vez."));
      if (Boolean(map.bollardFrom) !== Boolean(map.bollardTo))
        throw Error(t("Elige los dos bolardos o ninguno."));
      return api(kind, { sql: sql.value, file: sample.file, map: known ? map : {} });
    },
  };
}
