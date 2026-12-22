// «Poner en marcha»: the plan of the terminal, the connection to its TOS and the names of each
// side. It opens by itself the first time and then from the menu. Only the installed
// application has it, and only with the key that the connector writes when it starts.
import { locale, t } from "../i18n/index.js";
import { quaysOf } from "../model/berthing.js";
import { key as localPlan, oldKey, terminal, validate } from "../model/layout.js";
import { known } from "../model/names.js";
import { createUser, engines, newPassword, tablesOf } from "../model/sql.js";
import { $, notice } from "./dom.js";
import { drawPlan } from "./drawplan.js";
import { columnsStep } from "./setup-columns.js";
import { button, check, choice, code, el, field, para } from "./setup-kit.js";
import { namesStep } from "./setup-names.js";

const session = { key: "ot3d.key", back: "ot3d.setup" },
  later = "ot3d.later";
const stepNames = () => [
  t("Tu terminal"),
  t("Conexión"),
  t("Órdenes de trabajo"),
  t("Atraques"),
  t("Nombres"),
  t("Comprobar"),
];

export function setup(layout, open) {
  const box = $("#setup");
  let info = null,
    step = 0,
    plan = layout,
    imported = false,
    password = "", // only until the page closes
    now = null; // the step on the screen

  async function api(action, body) {
    const res = await fetch(`/api/setup${action ? `/${action}` : ""}`, {
        method: action ? "POST" : "GET",
        headers: {
          "X-Quay-Client": "viewer",
          "X-Quay-Setup": sessionStorage.getItem(session.key) ?? "",
          ...(action && { "Content-Type": "application/json" }),
        },
        ...(action && { body: JSON.stringify(body) }),
      }).catch(() => {
        throw Error(t("Sin conexión con el conector."));
      }),
      data = await res.json().catch(() => null);
    if (!res.ok || !data)
      throw Object.assign(
        Error(
          data
            ? t(data.text ?? data.error, data.values)
            : t("El servidor responde {n}.", { n: res.status }),
        ),
        { status: res.status },
      );
    return data;
  }

  // ---- The frame: steps on one side, the present one and its two buttons
  const nav = el("ol", { ariaLabel: t("Pasos") }),
    main = el("form", { noValidate: true }),
    fault = el("p", { className: "bad", role: "alert" }),
    back = button(t("Atrás"), () => go(before(step))),
    next = button(t("Siguiente"), () => main.requestSubmit(), { className: "primary" }),
    foot = el("div", { className: "foot" }, fault, back, next);
  const close = button(t("Cerrar ×"), () => {
    localStorage.setItem(later, "1");
    sessionStorage.removeItem(session.back);
    open(null);
  });
  box.append(
    el(
      "div",
      { className: "bar" },
      el("h2", { textContent: t("Poner en marcha") }),
      el("span", { className: "fill" }),
      close,
    ),
    el("div", { className: "steps" }, nav, el("div", { className: "sheet" }, main, foot)),
  );
  const say = (text) => (fault.textContent = text);
  const none = () => info.draft.source?.kind === "none",
    // Without a TOS there is nothing to read.
    skips = (i) => none() && i > 1 && i < 5,
    before = (i) => (skips(i - 1) ? 1 : i - 1),
    after = (i) => (skips(i + 1) ? 5 : i + 1);
  // The first step that is still to be done
  function pending() {
    const { terminal: own, source, orders, calls, names } = info.draft,
      done = [own && info.plan, source, orders, calls, names, false];
    return done.findIndex((d, i) => !d && !skips(i));
  }
  function drawNav() {
    const reach = pending();
    nav.replaceChildren(
      ...stepNames().map((name, i) =>
        el(
          "li",
          {},
          button(name, () => go(i), {
            disabled: i > reach || skips(i),
            ariaCurrent: i === step ? "step" : null,
          }),
        ),
      ),
    );
    // On a narrow screen the steps are in a row that does not fit.
    const here = nav.children[step];
    nav.scrollLeft = here.offsetLeft - nav.offsetLeft - (nav.clientWidth - here.offsetWidth) / 2;
  }
  function go(i) {
    step = i;
    say("");
    now = [terminalStep, sourceStep, orders, calls, names, checkStep][i]();
    draw();
  }
  function draw() {
    nav.hidden = !info;
    if (info) drawNav();
    const title = el("h3", { textContent: now.title, tabIndex: -1 });
    main.replaceChildren(...[title, now.lead && para(now.lead), now.body].filter(Boolean));
    back.hidden = !info || step === 0;
    next.textContent = now.button ?? t("Siguiente");
    next.disabled = false;
    main.parentNode.scrollTop = 0;
    if (!now.focus) title.focus();
    else now.focus.focus();
  }
  main.onsubmit = async (e) => {
    e.preventDefault();
    if (next.disabled) return;
    say("");
    next.disabled = true;
    const at = now;
    try {
      await at.next();
      if (at.last || now !== at) return;
      if (info) info = await api();
      go(info && at.key ? Math.max(0, pending()) : after(step));
    } catch (e) {
      if (e.status === 401 && info) return ask(e.message);
      say(e.message);
    } finally {
      next.disabled = false;
    }
  };

  // ---- Key
  function ask(wrong = "") {
    info = null;
    const input = el("input", {
      autocomplete: "off",
      spellcheck: false,
      maxLength: 40,
      required: true,
    });
    now = {
      key: true,
      title: t("Clave de instalación"),
      lead: t(
        "La escribe el conector al arrancar, y se queda en un fichero del servidor. Pídesela a quien lo haya instalado.",
      ),
      body: el(
        "div",
        { className: "stack" },
        field(t("Clave"), input),
        code("sudo cat /var/lib/openterminal/clave-instalacion"),
      ),
      focus: input,
      button: t("Entrar"),
      async next() {
        sessionStorage.setItem(session.key, input.value.trim());
        info = await api().catch((e) => {
          sessionStorage.removeItem(session.key);
          throw e;
        });
      },
    };
    draw();
    say(wrong);
  }

  // ---- 1. Terminal
  function terminalStep() {
    const { terminal: own } = info.draft,
      name = el("input", { maxLength: 60, value: own?.name ?? "", autocomplete: "organization" }),
      zones = Intl.supportedValuesOf("timeZone"),
      zone = own?.zone ?? info.zone,
      canvas = el("canvas", { role: "img", ariaLabel: t("Plano de la terminal") }),
      facts = para(""),
      hint = para(""),
      file = el("input", { type: "file", accept: ".json", hidden: true });
    const place = choice(
      [...new Set([zone, ...zones])].map((z) => [z, z.replaceAll("_", " ")]),
      zone,
      () => {},
    );
    function show() {
      const G = terminal(plan);
      facts.textContent = t("{quay} m de muelle, {blocks} bloques y {cranes} grúas de muelle.", {
        quay: Math.round(quaysOf(G).reduce((sum, q) => sum + q.length, 0)),
        blocks: G.blocks.length,
        cranes: G.cranes.length,
      });
      const drawn = info.plan || imported || localStorage.getItem(localPlan);
      hint.textContent = drawn
        ? ""
        : t("Este es el plano de ejemplo. Dibuja el tuyo, o abre el fichero si ya lo tienes.");
      preview(canvas, G);
    }
    file.onchange = async () => {
      const [picked] = file.files;
      file.value = "";
      if (!picked) return;
      say("");
      try {
        if (picked.size > 200000) throw Error(t("Plano demasiado grande."));
        plan = validate(JSON.parse(await picked.text()));
        imported = true;
        show();
      } catch (e) {
        say(e instanceof SyntaxError ? t("El archivo no es un JSON válido.") : e.message);
      }
    };
    requestAnimationFrame(show);
    return {
      title: t("Tu terminal"),
      lead: t("El plano y la hora que verán todos los puestos."),
      body: el(
        "div",
        { className: "stack" },
        el(
          "div",
          { className: "pair" },
          field(t("Nombre de la terminal"), name),
          field(t("Zona horaria"), place),
        ),
        canvas,
        facts,
        hint,
        el(
          "div",
          { className: "tabs" },
          button(t("Dibujar el plano"), async () => {
            // The drawing board reloads the page, so what is written here is kept first.
            await api("terminal", { name: name.value, zone: place.value }).catch(() => {});
            sessionStorage.setItem(session.back, "1");
            open("editor");
          }),
          button(t("Abrir un fichero"), () => file.click()),
          file,
        ),
      ),
      async next() {
        if (!name.value.trim()) throw Error(t("Escribe el nombre de la terminal."));
        await api("terminal", { name: name.value, zone: place.value });
        await api("plan", plan);
        // This computer uses the common plan from now on, as the others do.
        for (const k of [localPlan, oldKey]) localStorage.removeItem(k);
      },
    };
  }
  function preview(canvas, G) {
    const wide = canvas.clientWidth || 600,
      ratio = devicePixelRatio,
      left = -G.half - 20,
      right = G.half + (G.side ? 80 : 20),
      top = G.gate.fence - 20,
      high = Math.min(wide * 0.5, 320),
      k = Math.min(wide / (right - left), high / (60 - top)),
      g = canvas.getContext("2d");
    canvas.width = wide * ratio;
    canvas.height = high * ratio;
    canvas.style.height = `${high}px`;
    g.fillStyle = "#b5d9e8";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.scale(ratio * k, ratio * k);
    g.translate((wide / k - right - left) / 2, (high / k - 60 - top) / 2);
    drawPlan(g, G, { px: 1 / k, dimensions: false });
  }

  // ---- 2. Connection
  function sourceStep() {
    const own = info.draft.source ?? {},
      body = el("div", { className: "stack" });
    let kind = own.kind ?? "db",
      saved = info.password; // the server keeps the password of these data
    const at = {
      engine: "postgres",
      host: "",
      port: "",
      database: "",
      schema: "",
      user: "openterminal_lectura",
      tls: true,
      trust: false,
      reads: "views",
      every: 60,
      ...own,
      folder: own.folder ?? info.folder,
    };
    const tablesFor = (reads) =>
      ["orders", "calls"]
        .flatMap((k) => tablesOf(info.templates[reads]?.[k] ?? "", at.engine))
        .filter((name, i, all) => all.indexOf(name) === i)
        .join(", ");
    at.tables ??= tablesFor(at.reads);
    const input = (k, props = {}) => {
      const e = el("input", {
        value: at[k] ?? "",
        spellcheck: false,
        autocomplete: "off",
        ...props,
      });
      e.oninput = () => {
        at[k] = e.value;
        changed();
      };
      return e;
    };
    const tick = (k, text) => {
      const e = el("input", { type: "checkbox", checked: at[k] });
      e.onchange = () => {
        at[k] = e.checked;
        changed();
        draw();
      };
      return check(text, e);
    };
    const kinds = () =>
      el(
        "fieldset",
        { className: "kinds" },
        el("legend", { textContent: t("De dónde salen los datos") }),
        ...[
          ["db", t("Base de datos del TOS")],
          ["folder", t("Carpeta con ficheros")],
          ["none", t("Lo conecto más adelante")],
        ].map(([v, name]) => {
          const e = el("input", { type: "radio", name: "kind", value: v, checked: v === kind });
          e.onchange = () => {
            kind = v;
            draw();
          };
          return check(name, e);
        }),
      );
    const result = el("div", { className: "stack", role: "status" }),
      script = el("div", { className: "stack" });
    let seen = false;
    // With other data the password that the server keeps is no longer good.
    function changed() {
      saved = false;
      result.replaceChildren();
      tell();
    }
    function tell() {
      let sql = "";
      try {
        sql = createUser({
          ...at,
          database: at.database || t("BASE"),
          password: password || t("CONTRASEÑA"),
        });
      } catch (e) {
        return script.replaceChildren(para(e.message, "bad"));
      }
      if (!sql) return script.replaceChildren();
      const hidden = password && !seen ? sql.replaceAll(password, "•".repeat(12)) : sql;
      script.replaceChildren(
        ...[
          code(sql, hidden),
          password && para(t("Al copiarlo va también la contraseña.")),
          at.engine === "mysql" &&
            para(t("Mejor si cambias el % por la dirección de este servidor.")),
          at.engine === "oracle" &&
            !at.schema &&
            para(t("Rellena el esquema: en Oracle, las tablas llevan delante el de su dueño.")),
        ].filter(Boolean),
      );
    }
    function database() {
      const secret = el("input", {
        type: seen ? "text" : "password",
        value: password,
        autocomplete: "new-password",
        spellcheck: false,
        maxLength: 200,
        placeholder: saved ? t("Guardada") : "",
      });
      secret.oninput = () => {
        password = secret.value;
        result.replaceChildren();
        tell();
      };
      const show = button(seen ? t("Ocultar") : t("Mostrar"), () => {
        seen = !seen;
        secret.type = seen ? "text" : "password";
        show.textContent = seen ? t("Ocultar") : t("Mostrar");
        tell();
      });
      const make = button(t("Generar"), () => {
        password = newPassword();
        seen = false;
        show.click();
        secret.value = password;
      });
      const engine = choice(
        Object.entries(engines).map(([k, e]) => [k, e.name]),
        at.engine,
        (v) => {
          at.engine = v;
          changed();
          draw();
        },
      );
      const reads = choice(
        [
          ["views", t("Dos vistas: ot_ordenes y ot_escalas")],
          ["n4", t("Tablas de Navis N4")],
          ["own", t("Otras tablas")],
        ],
        at.reads,
        (v) => {
          at.reads = v;
          if (v !== "own") at.tables = tablesFor(v);
          draw();
        },
      );
      const missing = info.drivers[at.engine],
        trial = button(t("Probar conexión"), test);
      async function test() {
        result.replaceChildren(para(t("Probando…")));
        trial.disabled = true;
        try {
          const { writes } = await api("test", { ...at, kind, password });
          result.replaceChildren(
            ...[
              para(t("La conexión funciona."), "good"),
              writes &&
                para(
                  t(
                    "Este usuario puede escribir en el TOS. OpenTerminal no lo hace, pero pide uno que solo pueda leer.",
                  ),
                  "bad",
                ),
            ].filter(Boolean),
          );
        } catch (e) {
          result.replaceChildren(para(e.message, "bad"));
        }
        trial.disabled = false;
      }
      tell();
      return [
        el(
          "div",
          { className: "pair" },
          field(t("Motor"), engine),
          field(t("Servidor"), input("host", { placeholder: "replica-tos.ejemplo.local" })),
          field(
            t("Puerto"),
            input("port", { inputMode: "numeric", placeholder: String(engines[at.engine].port) }),
          ),
          field(at.engine === "oracle" ? t("Nombre del servicio") : t("Base"), input("database")),
          at.engine !== "mysql" &&
            field(
              t("Esquema"),
              input("schema", {
                placeholder: { postgres: "public", sqlserver: "dbo", oracle: "" }[at.engine],
              }),
            ),
          field(t("Leer cada (segundos)"), input("every", { type: "number", min: 15, max: 3600 })),
        ),
        missing &&
          el(
            "div",
            { className: "stack" },
            para(
              t(
                "Falta el controlador de {name}. Instálalo en el servidor, en la carpeta de OpenTerminal, y vuelve a entrar.",
                {
                  name: engines[at.engine].name,
                },
              ),
              "bad",
            ),
            code(missing),
          ),
        el(
          "div",
          {},
          tick("tls", t("Cifrar la conexión")),
          at.tls && tick("trust", t("Aceptar su certificado sin comprobarlo")),
        ),
        el("h4", { textContent: t("Usuario de solo lectura") }),
        para(
          t(
            "Quien administra el TOS tiene que crear un usuario que solo pueda leer. El nombre y la contraseña los pones tú, y aquí abajo sale lo que hay que ejecutar.",
          ),
        ),
        el(
          "div",
          { className: "pair" },
          field(t("Usuario"), input("user", { maxLength: 128 })),
          el(
            "div",
            { className: "secret" },
            field(t("Contraseña"), secret),
            el("div", { className: "tabs" }, make, show),
          ),
          field(t("Qué va a leer"), reads),
          field(t("Tablas o vistas"), input("tables")),
        ),
        script,
        el("div", {}, trial),
        result,
      ].filter(Boolean);
    }
    const folder = () => [
      field(
        t("Carpeta del servidor"),
        input("folder"),
        t(
          "El TOS deja ahí sus ficheros CSV, JSON o EDIFACT. Los leídos pasan a la subcarpeta leidos.",
        ),
      ),
    ];
    function draw() {
      body.replaceChildren(kinds(), ...{ db: database, folder, none: () => [] }[kind]());
      if (kind === "none")
        body.append(
          para(
            t(
              "Se guarda el plano y los barcos siguen siendo simulados. Puedes volver aquí desde el menú.",
            ),
          ),
        );
    }
    draw();
    return {
      title: t("Conexión"),
      lead: t(
        "OpenTerminal lee del TOS y nunca escribe en él. Mejor una réplica que la base de producción.",
      ),
      body,
      next: () => api("source", { ...at, kind, ...(kind === "db" && { password }) }),
    };
  }

  const tools = () => ({ draft: info.draft, info, api, say, plan: known(terminal(plan)) }),
    orders = () => columnsStep("orders", tools()),
    calls = () => columnsStep("calls", tools()),
    names = () => namesStep(tools());

  // ---- 6. Check
  function checkStep() {
    const body = el("div", { className: "stack" });
    const why = () => ({
      incomplete: t("sin orden, contenedor, origen o destino"),
      container: t("con una matrícula mal escrita"),
      repeated: t("con el número de orden repetido"),
      other: t("con otro dato que no se entiende"),
    });
    const line = (name, value, note) =>
      el(
        "div",
        {},
        el("dt", { textContent: name }),
        el("dd", {}, el("b", { textContent: value }), note && el("small", { textContent: note })),
      );
    const share = (n, all) => (all ? `${n} (${Math.floor((100 * n) / all)} %)` : "0");
    function told({ none, orders, calls, lost }) {
      if (none)
        return [
          para(
            t("El plano está listo. El TOS queda sin conectar, y puedes volver cuando quieras."),
          ),
        ];
      const skipped = Object.entries(orders.skipped)
        .filter(([, n]) => n)
        .map(([k, n]) => `${n} ${why()[k]}`)
        .join(", ");
      return [
        el(
          "dl",
          { className: "counts" },
          line(
            t("Órdenes leídas"),
            orders.total,
            skipped && t("Fuera: {list}.", { list: skipped }),
          ),
          line(t("Se sitúan en el plano"), share(orders.placed, orders.good)),
          line(
            t("Escalas leídas"),
            calls.total,
            calls.skipped > 0 && t("{n} con un dato que no se entiende.", { n: calls.skipped }),
          ),
          line(
            t("Con sitio en el muelle"),
            share(calls.placed, calls.good),
            calls.placed < calls.good &&
              t("Las demás no traen las horas o los bolardos, y salen aparte en el plan."),
          ),
        ),
        lost.length &&
          el(
            "div",
            {},
            el("h4", { textContent: t("Sitios que no están en el plano") }),
            el("ul", {}, ...lost.map(([name, n]) => el("li", { textContent: `${name} ×${n}` }))),
            button(t("Volver a los nombres"), () => go(4)),
          ),
      ].filter(Boolean);
    }
    async function look() {
      body.replaceChildren(para(t("Leyendo…")));
      const parts = [];
      try {
        parts.push(...told(await api("check", {})));
      } catch (e) {
        parts.push(para(e.message, "bad"));
      }
      const { feed, live } = info;
      if (live && feed.at)
        parts.push(
          para(
            t("En marcha. Última lectura a las {time}: {orders} órdenes y {calls} escalas.", {
              time: new Date(feed.at * 1000).toLocaleTimeString(locale),
              orders: feed.orders,
              calls: feed.calls,
            }),
          ),
        );
      if (live && feed.error) parts.push(para(t(feed.error.text, feed.error.values), "bad"));
      parts.push(el("div", {}, button(t("Leer otra vez"), look)));
      body.replaceChildren(...parts);
    }
    if (none()) body.append(...told({ none: true }));
    else look();
    return {
      title: t("Comprobar"),
      lead: none() ? "" : t("Lo que se vería ahora mismo con estos ajustes."),
      body,
      button: info.live ? t("Guardar los cambios") : t("Empezar"),
      last: true,
      async next() {
        await api("start", {});
        sessionStorage.removeItem(session.back);
        localStorage.setItem(later, "1");
        // Before anything is drawn again, so the plan and the hours are the new ones.
        location.reload();
      },
    };
  }

  async function enter() {
    if (box.hidden) open("setup");
    if (info) return draw();
    if (!sessionStorage.getItem(session.key)) return ask();
    try {
      info = await api();
      go(Math.max(0, info.live ? 0 : pending()));
    } catch (e) {
      ask(e.status === 401 ? "" : e.message);
    }
  }
  const returning = () => Boolean(sessionStorage.getItem(session.back));
  // The first time, or on the way back from the drawing board.
  (async () => {
    if (returning()) return enter();
    if (localStorage.getItem(later)) return;
    const res = await fetch("/api/setup", { headers: { "X-Quay-Client": "viewer" } }).catch(
      () => null,
    );
    if (res?.ok && (await res.json()).ready === false) enter();
  })().catch((e) => notice(e.message));
  return {
    enter,
    // Leaving the drawing board without changes also comes back here.
    back: () => returning() && enter(),
  };
}
