// «Poner en marcha»: the plan of the terminal, the connection to its TOS and the names of each
// side. It opens by itself the first time and then from the menu. Only the installed
// application has it, and only with the key that the connector writes the first time it starts.
import { locale, t } from "../i18n/index.js";
import { quaysOf } from "../model/berthing.js";
import { key as localPlan, oldKey, terminal, validate } from "../model/layout.js";
import { known } from "../model/names.js";
import { createUser, engines, newPassword, tablesOf } from "../model/sql.js";
import { zone } from "../scene/stage.js";
import { $, icon, notice } from "./dom.js";
import { panorama } from "./drawplan.js";
import { plan as common } from "./live.js";
import { columnsStep } from "./setup-columns.js";
import { button, check, choice, code, el, field, para } from "./setup-kit.js";
import { namesStep } from "./setup-names.js";

const session = { key: "ot3d.key", back: "ot3d.setup" },
  later = "ot3d.later";
// Names of the six steps, in the order of the list in go()
const stepNames = () => [
  t("Tu terminal"),
  t("Conexión"),
  t("Órdenes de trabajo"),
  t("Atraques"),
  t("Nombres"),
  t("Comprobar"),
];

// What the browser keeps, or the memory of the page when it keeps nothing for this one.
function keeper(name) {
  try {
    globalThis[name].getItem("");
    return globalThis[name];
  } catch {
    const kept = new Map();
    return {
      // null when there is none, as in the browser
      getItem: (k) => kept.get(k) ?? null,
      // It lasts as long as the page.
      setItem: (k, v) => kept.set(k, v),
      // Nothing happens if it is not there.
      removeItem: (k) => kept.delete(k),
    };
  }
}

// Fills #setup once, as the page loads, and opens it by itself if nothing is set up and it has not
// been closed before. `layout` is the plan of this page, and `open` shows a panel, or none with
// null. main.js only calls it on a page that comes from a connector.
export function setup(layout, open) {
  const localStorage = keeper("localStorage"),
    sessionStorage = keeper("sessionStorage");
  const box = $("#setup"),
    // When the plan of this computer was applied on the drawing board, which is who writes it
    applied = () => localStorage.getItem("ot3d.since") ?? "1",
    // Whether somebody went from here to draw the plan. It outlasts the reload of the page.
    returning = () => Boolean(sessionStorage.getItem(session.back)),
    // Notes that, with the plan that there is now: only one applied later has been drawn from here.
    mark = () => sessionStorage.setItem(session.back, applied());
  let info = null,
    step = 0,
    plan = layout,
    // The plan comes from this computer and the connector does not have it yet.
    chosen =
      returning() &&
      Boolean(localStorage.getItem(localPlan)) &&
      sessionStorage.getItem(session.back) !== applied(),
    sent = false, // a plan has gone from here to the draft
    password = "", // only until the assistant closes
    now = null; // the step on the screen
  // Once every screen has the plan that was drawn here, this computer follows the changes of theirs.
  // One that was just applied from here waits for «Siguiente», as the connector may have another.
  if (!chosen && localStorage.getItem(localPlan) === JSON.stringify(common))
    localStorage.removeItem(localPlan);

  // Without an action, all that the connector keeps. With one, a POST that saves or tries
  // something. The key goes in both. It throws a text for the screen, with the `status` of the
  // answer if one came.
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
  // What the connector keeps. The steps are about its plan, unless one was `chosen` here.
  async function sync() {
    const kept = await api();
    if (!sessionStorage.getItem(session.key)) return; // closed meanwhile
    info = kept;
    if (info.plan && !chosen) plan = info.plan;
  }

  // ---- The frame: steps on one side, the present one and its two buttons
  const nav = el("ol", { ariaLabel: t("Pasos") }),
    main = el("form", { noValidate: true }),
    fault = el("p", { className: "bad", role: "alert" }),
    back = button(t("Atrás"), () => leave(before(step))),
    next = button(t("Siguiente"), () => main.requestSubmit(), { className: "primary" }),
    foot = el("div", { className: "foot" }, fault, back, next);
  // Whoever comes next to this computer has to write the key again.
  function forget() {
    sessionStorage.removeItem(session.key);
    password = "";
    info = now = null;
    chosen = false;
    plan = layout;
    main.replaceChildren();
  }
  const close = button(
    "",
    () => {
      localStorage.setItem(later, "1");
      sessionStorage.removeItem(session.back);
      forget();
      open(null);
    },
    { className: "close", ariaLabel: t("Cerrar") },
  );
  close.append(icon("cross"));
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
  // Shows what is wrong next to the buttons. An empty text takes it away.
  const say = (text) => (fault.textContent = text);
  // Whether the terminal has chosen to go without a TOS
  const none = () => info.draft.source?.kind === "none",
    // Without a TOS there is nothing to read.
    skips = (i) => none() && i > 1 && i < 5,
    // The step before i that has something to show
    before = (i) => (skips(i - 1) ? 1 : i - 1),
    // The step after i that has something to show
    after = (i) => (skips(i + 1) ? 5 : i + 1);
  // The first step that is still to be done
  function pending() {
    const { terminal: own, source, orders, calls, names } = info.draft,
      done = [own && info.plan, source, orders, calls, names, false];
    return done.findIndex((d, i) => !d && !skips(i));
  }
  let wanted; // the step that enter() was asked for, until one is shown
  // Step to begin with: the plan, if this computer has one to hand over, the one that is `wanted` or
  // the first to be done
  const first = () =>
    chosen ? 0 : skips(wanted) ? 5 : Math.max(0, Math.min(pending(), wanted ?? 5));
  // The list of steps. Only the ones up to the first that is still to be done can be pressed.
  function drawNav() {
    const reach = pending();
    // Each one saves the present step before going to its own.
    nav.replaceChildren(
      ...stepNames().map((name, i) =>
        el(
          "li",
          {},
          button(name, () => leave(i), {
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
  let touched = false, // this step has something that the connector does not
    warned = false; // and the last click, to go back or on «Empezar», only gave a warning
  for (const k of ["input", "change"])
    main.addEventListener(k, () => {
      touched = true;
      warned = false;
    });
  // Leaving a step keeps what is written, as «Siguiente» does. Going back without it takes a second
  // click, and what would drop the steps already done is only kept going on.
  async function leave(i) {
    const at = now,
      on = i > step;
    if (touched && !at.last)
      try {
        if (!on && at.drops?.())
          throw Error(
            t("Este cambio solo se guarda con «Siguiente», y al volver atrás se pierde."),
          );
        await at.next();
        await sync();
      } catch (e) {
        if (on || !warned) {
          warned = !on;
          return say(e.message);
        }
      }
    // What has just been kept may have closed the step.
    if (now === at) go(skips(i) ? 5 : Math.min(i, pending()));
  }
  // Makes a step from what `info` has now and shows it. What was written in the last one is lost
  // unless leave() or «Siguiente» have saved it.
  function go(i) {
    touched = chosen && i === 0;
    warned = false;
    wanted = undefined;
    step = i;
    say("");
    now = [terminalStep, sourceStep, orders, calls, names, checkStep][i]();
    draw();
  }
  // Shows `now`, with its title, its lead and its body. Its next() saves the step or throws what is
  // wrong. `last` marks the step that makes it live, and `key` the one that asks for the key.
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
  // «Siguiente» or Enter: saves the step, reads again what the connector has and goes on. If
  // somebody goes to another step while it is saved, it stays there. A bad key is asked for again.
  main.onsubmit = async (e) => {
    e.preventDefault();
    if (next.disabled) return;
    say("");
    next.disabled = true;
    const at = now;
    try {
      await at.next();
      if (at.last || now !== at) return;
      if (!at.key) await sync();
      if (now === at) go(at.key ? first() : after(step));
    } catch (e) {
      if (e.status === 401 && info) return ask(e.message);
      say(e.message);
    } finally {
      next.disabled = false;
    }
  };

  // ---- Key
  // Asks for the key of the connector, and shows what was `wrong` with the last one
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
        "Está en un fichero del servidor, y el conector dice en cuál al arrancar. Pídesela a quien lo haya instalado.",
      ),
      body: el(
        "div",
        { className: "stack" },
        field(t("Clave"), input),
        code("sudo cat /var/lib/openterminal/clave-instalacion"),
      ),
      focus: input,
      button: t("Entrar"),
      // The key stays in this tab only if the connector takes it. Dashes and spaces do not count.
      async next() {
        sessionStorage.setItem(session.key, input.value.replace(/[^a-z\d]/gi, ""));
        await sync().catch((e) => {
          sessionStorage.removeItem(session.key);
          throw e;
        });
      },
    };
    draw();
    say(wrong);
  }

  // ---- 1. Terminal
  // `plan` is the one of the connector, the one that was `chosen` on this computer or, without
  // them, the one of the page.
  function terminalStep() {
    const { terminal: own } = info.draft,
      name = el("input", { maxLength: 60, value: own?.name ?? "", autocomplete: "organization" }),
      zones = Intl.supportedValuesOf("timeZone"),
      zone = own?.zone ?? info.zone,
      image = el("img", { alt: t("Plano de la terminal") }),
      facts = para(""),
      hint = para(""),
      unseen = para(t("Las pantallas tendrán este plano cuando se guarden los cambios.")),
      undo = button(t("Volver al plano de las pantallas"), async () => {
        // The plan that is waiting goes away from the connector too.
        try {
          await api("plan", { discard: true });
          if (returning()) mark();
          chosen = sent = false;
          plan = layout;
          await sync();
          show();
        } catch (e) {
          say(e.message);
        }
      }),
      file = el("input", { type: "file", accept: ".json", hidden: true });
    const place = choice(
      [...new Set([zone, ...zones])].map((z) => [z, z.replaceAll("_", " ")]),
      zone,
      () => {},
    );
    // Draws the plan and says what it has. The picture has to be on the page to be measured.
    function show() {
      const G = terminal(plan),
        wide = image.clientWidth || 600;
      facts.textContent = t("{quay} m de muelle, {blocks} bloques y {cranes} grúas de muelle.", {
        quay: Math.round(quaysOf(G).reduce((sum, q) => sum + q.length, 0)),
        blocks: G.blocks.length,
        cranes: G.cranes.length,
      });
      const drawn = info.plan || chosen || localStorage.getItem(localPlan);
      hint.textContent = drawn
        ? ""
        : t("Este es el plano de ejemplo. Dibuja el tuyo, o abre el fichero si ya lo tienes.");
      unseen.hidden = undo.hidden = !info.live || !(chosen || info.waiting);
      image.src = panorama(G, wide, Math.min(wide * 0.5, 320));
    }
    // The plan of a file has to be finished, unlike in the editor. It is saved on going on.
    file.onchange = async () => {
      const [picked] = file.files;
      file.value = "";
      if (!picked) return;
      say("");
      try {
        if (picked.size > 200000) throw Error(t("Plano demasiado grande."));
        plan = validate(JSON.parse(await picked.text()));
        chosen = true;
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
        image,
        facts,
        hint,
        unseen,
        el(
          "div",
          { className: "tabs" },
          button(t("Dibujar el plano"), async () => {
            // To the drawing board, with the plan of this step
            const at = now;
            // The drawing board reloads the page, so what is written here is kept first.
            await api("terminal", { name: name.value, zone: place.value }).catch(() => {});
            if (now !== at) return; // closed meanwhile
            if (!returning()) mark();
            open("editor", plan);
          }),
          button(t("Abrir un fichero"), () => file.click()),
          undo,
          file,
        ),
      ),
      // The plan only goes if it is new to the connector, and stays a draft until «Empezar».
      async next() {
        if (!name.value.trim()) throw Error(t("Escribe el nombre de la terminal."));
        await api("terminal", { name: name.value, zone: place.value });
        if (info.plan && !chosen) return;
        await api("plan", plan);
        if (returning()) mark();
        chosen = false;
        sent = true;
      },
    };
  }

  // ---- 2. Connection
  // `at` has what is written for every kind of source, so going from one to another loses nothing.
  function sourceStep() {
    const own = info.draft.source ?? {},
      body = el("div", { className: "stack" });
    let kind = own.kind ?? "db",
      secret = null; // the field of the password, once there is one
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
    // Tables that the queries of "views" or "n4" read, separated by commas. None with "own".
    const tablesFor = (reads) =>
      ["orders", "calls"]
        .flatMap((k) => tablesOf(info.templates[reads]?.[k] ?? "", at.engine))
        .filter((name, i, all) => all.indexOf(name) === i)
        .join(", ");
    at.tables ??= tablesFor(at.reads);
    // Text field that writes in `at[k]`
    const input = (k, props = {}) => {
      const e = el("input", {
        value: at[k] ?? "",
        spellcheck: false,
        autocomplete: "off",
        ...props,
      });
      // The form is not drawn again, or the field would lose the focus.
      e.oninput = () => {
        at[k] = e.value;
        changed();
      };
      return e;
    };
    // Box to tick that writes in `at[k]`
    const tick = (k, text) => {
      const e = el("input", { type: "checkbox", checked: at[k] });
      // The box of the certificate is only there with the encryption, so the form is drawn again.
      e.onchange = () => {
        at[k] = e.checked;
        changed();
        draw();
      };
      return check(text, e);
    };
    // Where the data come from. Each answer has its own form.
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
          // All of them share a name, so that only one can be chosen.
          const e = el("input", { type: "radio", name: "kind", value: v, checked: v === kind });
          // What was written for the other ones stays in `at`.
          e.onchange = () => {
            kind = v;
            draw();
          };
          return check(name, e);
        }),
      );
    const result = el("div", { className: "stack", role: "status" }),
      script = el("div", { className: "stack" });
    let seen = false,
      turn = 0; // goes up as the fields are written, to know whether an answer is still about them
    // What the field of the password says while it is empty. The server keeps one only for the
    // connection that is saved: with any of these changed it has to be written again.
    const kept = () =>
      info.password &&
      ["engine", "host", "port", "database", "user", "tls", "trust"].every(
        (k) => String(at[k]) === String(own[k]),
      )
        ? t("Guardada")
        : "";
    // To call when a field changes: what was tried no longer counts.
    function changed() {
      if (secret) secret.placeholder = kept();
      turn++;
      result.replaceChildren();
      tell();
    }
    // Writes the SQL that creates the user with what there is so far. The password is covered until
    // somebody asks to see it, but what is copied always has it.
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
      const hidden =
        password && !seen
          ? createUser({
              ...at,
              database: at.database || t("BASE"),
              password: "•".repeat(12),
            })
          : sql;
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
    // Fields of the connection and of its user. They are made again at every draw().
    function database() {
      secret = el("input", {
        type: seen ? "text" : "password",
        value: password,
        autocomplete: "new-password",
        spellcheck: false,
        maxLength: 200,
        placeholder: kept(),
      });
      // The password stays out of `at`, as the connector never gives it back.
      secret.oninput = () => {
        password = secret.value;
        turn++;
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
        touched = true;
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
      // Tries the connection that is on the screen, without saving it. If somebody has written in a
      // field when the answer comes, it is dropped.
      async function test() {
        const asked = turn;
        result.replaceChildren(para(t("Probando…")));
        trial.disabled = true;
        try {
          const { writes } = await api("test", { ...at, kind, password });
          if (asked !== turn) return;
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
          if (asked === turn) result.replaceChildren(para(e.message, "bad"));
        } finally {
          trial.disabled = false;
        }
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
    // A folder only needs its path, which is one of the server.
    const folder = () => [
      field(
        t("Carpeta del servidor"),
        input("folder"),
        t(
          "El TOS deja ahí sus ficheros CSV, JSON o EDIFACT. Los leídos pasan a la subcarpeta leidos.",
        ),
      ),
    ];
    // Makes the form of `kind` again. Typing does not call it, or it would lose the place in the
    // text. The control in use keeps the focus, as those before it do not change.
    function draw() {
      // Fields, boxes and lists of the form, in order. The buttons do not count.
      const controls = () => [...body.querySelectorAll("input, select")],
        used = controls().indexOf(document.activeElement);
      body.replaceChildren(
        kinds(),
        ...{
          db: database,
          folder,
          // It has no fields, only the text below.
          none: () => [],
        }[kind](),
      );
      if (kind === "none")
        body.append(
          para(
            t(
              "Se guarda el plano y los barcos siguen siendo simulados. Puedes volver aquí desde el menú.",
            ),
          ),
        );
      controls()[used]?.focus();
    }
    draw();
    return {
      title: t("Conexión"),
      lead: t(
        "OpenTerminal lee del TOS y nunca escribe en él. Mejor una réplica que la base de producción.",
      ),
      body,
      // Whether saving it would drop the orders and the calls, which are about another source. The
      // names stay.
      drops: () =>
        info.draft.source && (kind !== own.kind || (kind === "db" && at.engine !== own.engine)),
      // With no password, the connector uses the one that it has for this same connection.
      next: () => api("source", { ...at, kind, ...(kind === "db" && { password }) }),
    };
  }

  // What the next three steps need. They are made on each visit, so what they get is always the
  // last. `plan` is only the names of its pieces.
  const tools = () => ({ draft: info.draft, info, api, say, plan: known(terminal(plan)) }),
    // Step 3, which column is each datum of an order
    orders = () => columnsStep("orders", tools()),
    // Step 4, the same for the calls of the ships
    calls = () => columnsStep("calls", tools()),
    // Step 5, the names of each thing
    names = () => namesStep(tools());

  // ---- 6. Check
  // Reads the TOS with the draft, to see what would be on the screen before it is live
  function checkStep() {
    const body = el("div", { className: "stack" });
    // Why the connector leaves an order out. They are the reasons of usable(), in server/tos.js.
    const why = () => ({
      incomplete: t("sin orden, contenedor, origen o destino"),
      container: t("con una matrícula mal escrita"),
      repeated: t("con el número de orden repetido"),
      other: t("con otro dato que no se entiende"),
    });
    // A figure with its name and, if there is one, a note
    const line = (name, value, note) =>
      el(
        "div",
        {},
        el("dt", { textContent: name }),
        el("dd", {}, el("b", { textContent: value }), note && el("small", { textContent: note })),
      );
    // How many of all, with the percentage rounded down: 100 % is all of them.
    const share = (n, all) => (all ? `${n} (${Math.floor((100 * n) / all)} %)` : "0");
    // What the connector has found, as elements. `lost` are the places that the plan does not have.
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
    // Runs on coming to the step and with «Leer otra vez». The connector reads all the orders and
    // the calls for it, so it may take a minute.
    async function look() {
      body.replaceChildren(para(t("Leyendo…")));
      const parts = [];
      try {
        parts.push(...told(await api("check", {})));
      } catch (e) {
        parts.push(para(e.message, "bad"));
      }
      await sync().catch(() => {});
      if (!info) return; // closed meanwhile
      const { feed, live } = info;
      if (live && feed.at)
        parts.push(
          para(
            t("En marcha. Última lectura a las {time}: {orders} órdenes y {calls} escalas.", {
              time: new Date(feed.at * 1000).toLocaleTimeString(locale, { timeZone: zone }),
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
      // Makes it live for every computer. The key is forgotten, as on closing.
      async next() {
        // This computer uses the common plan from now on, as the others do. If it had one and none
        // has gone from here, it stays.
        const drawn = [localPlan, oldKey].filter((k) => sent && localStorage.getItem(k));
        if (drawn.length && !warned) {
          // The draft may have the one of a file or, by now, the one of another computer. Then a
          // second click takes away the one of this computer.
          await sync();
          warned = JSON.stringify(layout) !== JSON.stringify(info.plan);
          if (warned)
            throw Error(
              t(
                "El plano que se va a guardar no es el que hay dibujado en este equipo, y ese se quita. Si lo quieres, sácalo antes a un archivo desde Diseñar.",
              ),
            );
        }
        await api("start", {});
        for (const k of drawn) localStorage.removeItem(k);
        sessionStorage.removeItem(session.back);
        localStorage.setItem(later, "1");
        sessionStorage.removeItem(session.key);
        // Before anything is drawn again, so the plan and the hours are the new ones.
        location.reload();
      },
    };
  }

  // From the menu, the first time and on the way back from the drawing board. It goes on where it
  // was or, after closing it, asks for the key again. With `i` it goes to that step, or to the first
  // that is still to be done.
  async function enter(i) {
    wanted = i;
    if (box.hidden) open("setup");
    if (info && now) return i === undefined ? draw() : leave(i);
    if (!sessionStorage.getItem(session.key)) return ask();
    try {
      await sync();
      if (info) go(info.live && i === undefined ? 0 : first());
    } catch (e) {
      ask(e.status === 401 ? "" : e.message);
    }
  }
  // The first time, or on the way back from the drawing board.
  (async () => {
    // Once it has been closed it does not open by itself again. Without the key, the connector only
    // says whether it is set up and the name of the terminal.
    if (returning()) return enter();
    if (localStorage.getItem(later)) return;
    const res = await fetch("/api/setup", { headers: { "X-Quay-Client": "viewer" } }).catch(
      () => null,
    );
    if (res?.ok && (await res.json()).ready === false) enter();
  })().catch((e) => notice(e.message));
  return {
    enter,
    // Leaving the drawing board without applying the plan also comes back here.
    back: () => returning() && enter(),
  };
}
