import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import {
  berthFields,
  berthText,
  decode,
  example,
  fields,
  guess,
  maxSize,
  normalise,
  parseInput,
  required,
} from "../model/adapter.js";
import { known, shipNames, translator } from "../model/names.js";
import { sample } from "../model/sample.js";
import { zone } from "../scene/stage.js";
import { connected } from "./connector.js";
import { fleet } from "./live.js";
import { fill, filters } from "./moves.js";
import { warnings } from "./warnings.js";
// The orders of the TOS: the import panel, their list next to the simulated one and, with a
// connector, what it brings every 2 s. `locate` shows an order in the scene, `approach` and `ways`
// are for its warnings, and `tos` makes the orders of the TOS the ones to see as soon as they come.
// Returns three functions: `orders` gives the present list, `chosen` tells whether it is the one to
// see, and `misfit` what does not fit between the order with an id and the plan.
export function integrate(G, { locate, approach, ways }, tos = false) {
  // The same as the one of dom.js
  const $ = (q) => document.querySelector(q),
    labels = [
      t("Orden"),
      t("Tipo"),
      t("Contenedor"),
      t("Naviera"),
      t("Origen"),
      t("Destino"),
      t("Equipo"),
      t("Estado"),
      t("Fase"),
      t("Tamaño ISO"),
      t("Temperatura"),
      t("Mercancía peligrosa"),
    ];
  let input,
    rows = [],
    profile = {},
    source = "",
    revision = -1,
    settled, // the names that somebody has left by hand in the assistant
    berths, // what the warnings need to know of the calls, as text
    viaFile = false,
    wanted = tos; // the orders of the TOS are the ones to see
  // The public demo has no TOS, so it brings some orders of its own when somebody wants to see them.
  const tab = __DEMO__ ? t("TOS de ejemplo") : "TOS";
  const selectors = {};
  // What there is to say of the file, in red when it is wrong
  const msg = (s, bad = false) => {
    $("#validation").textContent = s;
    $("#validation").style.color = bad ? "#a93626" : "#106955";
  };
  // Downloads a text as a file
  function save(name, value) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([value], { type: "text/plain;charset=utf-8" }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  // Shows the orders of the TOS or the simulated ones, each with its filters and its note, and
  // keeps the choice in `wanted`.
  function show(tos) {
    wanted = tos;
    $("#orders").hidden = tos;
    $("#importRows").hidden = !tos;
    $("#simKinds").hidden = tos;
    $("#tosKinds").hidden = !tos;
    $("#simInfo").hidden = tos;
    $("#tosInfo").hidden = !tos;
    $("#warnings").hidden = !tos;
    $("#showTos").classList.toggle("active", tos);
    $("#showSim").classList.toggle("active", !tos);
    $("#jobs table").setAttribute(
      "aria-label",
      tos ? t("Órdenes importadas") : t("Órdenes de trabajo simuladas"),
    );
  }
  // Thousands of rows block the page. More are added on reaching the last one.
  const batch = 200,
    more = new IntersectionObserver((seen) => {
      if (seen.some((e) => e.isIntersecting)) draw(batch);
    });
  let listed = [],
    sifted = [];
  const warned = warnings(G, { approach, sift: again, ways });
  const byKind = filters($("#tosKinds"), () => {
    $("#importRows").replaceChildren();
    draw(batch);
  });
  // Adds up to `count` orders of the chosen kind after the rows that there are, and watches the
  // last one to go on. To start again, #importRows has to be empty.
  function draw(count) {
    const body = $("#importRows"),
      drawn = body.rows.length;
    more.disconnect();
    sifted = warned.keep(listed);
    sifted = sifted.filter((j) => !byKind.picked || (j.type ?? "") === byKind.picked);
    for (const j of sifted.slice(drawn, drawn + count)) {
      const row = body.insertRow();
      fill(row, { ...j, note: j.id, odd: warned.of(j.id) });
      // Its route in the scene
      row.onclick = () => locate(j);
    }
    if (body.rows.length < sifted.length) more.observe(body.rows[body.rows.length - 1]);
  }
  // Draws the list again, with as many rows in sight as there were or `count`
  function again(count = batch) {
    $("#importRows").replaceChildren();
    byKind.count(warned.keep(listed).map((j) => j.type ?? ""));
    draw(count);
  }
  // Note of the list, with where the orders come from
  const hint = () =>
    `${source}. ${t("Pulsa una orden para localizar el destino o el origen. Los movimientos del visor siguen siendo simulados.")}`;
  // Changes the whole list, with as many rows in sight as there were. The connector calls it at
  // every change, with what the warnings need to know, and a file once.
  function render(jobs, origin, facts) {
    source = origin;
    listed = jobs;
    warned.check(jobs, facts, viaFile);
    again(Math.max(batch, $("#importRows").rows.length));
    $("#tosInfo").textContent = hint();
    $("#showTos").textContent = `${tab} (${jobs.length})`;
    $("#showTos").disabled = !jobs.length;
    // Without orders, as when the connector starts again, the simulated ones are seen meanwhile.
    const before = wanted;
    show(wanted && Boolean(jobs.length));
    wanted = before;
  }
  // After opening a file and at each change of a column. It reads all the rows: if one is wrong
  // there is nothing to apply. The columns are kept for the next file.
  function check() {
    $("#apply").disabled = true;
    $("#exportProfile").disabled = true;
    const map = Object.fromEntries(fields.map((f) => [f, selectors[f].value]));
    try {
      rows = normalise(input, map);
      const a = rows[0];
      const { format, skipped } = input;
      msg(
        [
          format,
          `${rows.length} ${rows.length === 1 ? t("orden válida") : t("órdenes válidas")}`,
          skipped && t("{n} sin matrícula de contenedor, no se cargan", { n: skipped }),
          t("vista previa de la primera"),
        ]
          .filter(Boolean)
          .join(", "),
      );
      $("#sample").textContent = [
        a.id,
        a.container,
        `${phrase(a.origin)} → ${phrase(a.destination)}`,
        berthText(a),
      ]
        .filter(Boolean)
        .join(", ");
      $("#apply").disabled = false;
      $("#exportProfile").disabled = false;
      profile = map;
    } catch (e) {
      msg(e.message, true);
      $("#sample").textContent = "";
    }
  }
  // Opens a text, or the bytes of a file, and makes the selectors of its columns
  function load(content) {
    $("#fileForm").hidden = true;
    try {
      input = parseInput(typeof content === "string" ? content : decode(content));
      const mapping = guess(input.headers);
      $("#columns").replaceChildren();
      // The column of each field: the one of the last file, if this one has it too, or the one that
      // guess() finds by its name
      fields.forEach((f, i) => {
        const label = document.createElement("label");
        label.textContent = (t(berthFields[f]) || labels[i]) + (required.includes(f) ? " *" : "");
        const select = document.createElement("select");
        select.add(new Option(t("Sin asignar"), ""));
        for (const h of input.headers) select.add(new Option(h, h));
        select.value = input.headers.includes(profile[f]) ? profile[f] : mapping[f];
        select.onchange = check;
        selectors[f] = select;
        label.append(select);
        $("#columns").append(label);
      });
      $("#fileForm").hidden = false;
      check();
    } catch (e) {
      msg(e.message, true);
    }
  }
  $("#file").accept += ",.edi,.edifact";
  // The field is emptied at once, so that the same file can be chosen again.
  $("#file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    if (file.size > maxSize) {
      $("#fileForm").hidden = true;
      return msg(t("Máximo {n} MB.", { n: maxSize / 1e6 }), true);
    }
    let bytes;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      return msg(t("No se pudo leer el archivo."), true);
    }
    load(bytes);
  };
  // The example goes the same way as a file. It is about this terminal, with some mistakes to see.
  $("#demo").onclick = () => load(sample(G));
  // The one to fill in has none.
  $("#template").onclick = () => save("OpenTerminal-JobOrders.csv", example);
  // The columns, for the QUAY_MAPPING of the connector
  $("#exportProfile").onclick = () => save("mapping.json", JSON.stringify(profile, null, 2));
  // The orders of the TOS,
  $("#showTos").onclick = () => {
    if (__DEMO__ && !listed.length)
      apply(normalise(parseInput(sample(G))), t("Órdenes de ejemplo"));
    show(true);
  };
  // and the simulated ones
  $("#showSim").onclick = () => show(false);
  // The orders of a file take the list, with the names of the plan as the connector gives them.
  function apply(rows, origin) {
    const { job } = translator({}, known(G)),
      ships = shipNames(rows.map((j) => j.vessel));
    viaFile = true;
    render(
      rows.map((j) => job(j, ships)),
      origin,
    );
  }
  // The connector is not asked until the file is taken away.
  $("#apply").onclick = () => {
    apply(rows, t("Archivo local"));
    $("#tos").hidden = true;
    $("#jobs").hidden = false;
    show(true);
    $("#clearFile").hidden = false;
  };
  // Takes the file away. With revision -1 the next poll brings the whole list of the connector.
  $("#clearFile").onclick = () => {
    viaFile = false;
    wanted = false;
    input = null;
    rows = [];
    profile = {};
    revision = -1;
    $("#sample").textContent = "";
    $("#columns").replaceChildren();
    $("#fileForm").hidden = true;
    render([], "");
    $("#clearFile").hidden = true;
    msg(t("Archivo retirado."));
  };
  // It only hides the panel: the file stays open.
  $("#closeTos").onclick = () => ($("#tos").hidden = true);
  if (connected) {
    let asking = false;
    async function poll() {
      // A slow answer is waited for: asking again would bring the same list twice.
      if (viaFile || asking) return;
      asking = true;
      try {
        const res = await fetch(`/api/jobs?revision=${revision}`, {
          headers: { "X-Quay-Client": "viewer" },
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) throw Error();
        const data = res.status === 200 && (await res.json()),
          late = res.headers.has("x-quay-overdue"),
          at = Number(res.headers.get("x-quay-at")),
          time = new Date(at * 1000).toLocaleTimeString(locale, { timeZone: zone });
        if (viaFile) return;
        // The calls come on their own, and most of the times only the hours are new.
        const { calls = [], listed: whole } = fleet ?? {},
          before = berths;
        berths = JSON.stringify([whole > 0, calls.map((c) => [c.name, c.quay, c.bollardFrom])]);
        if (data) ({ revision, settled } = data);
        if (data || (listed.length && berths !== before))
          render(data ? data.jobs : listed, t("Conector"), { calls, listed: whole > 0, settled });
        const none = late ? t("No se puede leer el TOS.") : t("Conector: todavía sin órdenes");
        $("#apiStatus").textContent = at
          ? t("Conector: {n} órdenes, último envío {time}", { n: listed.length, time })
          : none;
        $("#tosInfo").textContent = !late
          ? hint()
          : at
            ? t("No se puede leer el TOS. Estas órdenes son de las {time}.", { time })
            : none;
        // It is also told over the simulated orders, when they are there for want of others.
        $("#tosInfo").hidden = $("#importRows").hidden && !(late && !at);
      } catch {
        if (viaFile || revision < 0) return;
        $("#apiStatus").textContent = t("Sin conexión, última copia disponible");
        $("#tosInfo").textContent = t("Conexión interrumpida, última copia disponible");
        $("#tosInfo").hidden = $("#importRows").hidden; // of the simulated orders there is no copy
      } finally {
        asking = false;
      }
    }
    poll();
    setInterval(poll, 2000);
  }
  if (__DEMO__) {
    $("#showTos").disabled = false;
    $("#showTos").textContent = tab;
  }
  return {
    // The present list, of the connector or of a file
    orders: () => listed,
    // Whether it is the one to see, even while it is empty
    chosen: () => wanted,
    misfit: warned.of,
  };
}
