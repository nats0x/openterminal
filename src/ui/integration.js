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
import { connected } from "./connector.js";
export function integrate(locate) {
  const $ = (q) => document.querySelector(q),
    labels = Array.from(document.querySelectorAll("#jobs th"), (n) => n.textContent);
  let input,
    rows = [],
    profile = {},
    source = "",
    revision = -1,
    viaFile = false;
  const selectors = {};
  const msg = (s, bad = false) => {
    $("#validation").textContent = s;
    $("#validation").style.color = bad ? "#a93626" : "#106955";
  };
  function save(name, value) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([value], { type: "text/plain;charset=utf-8" }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function show(tos) {
    $("#orders").hidden = tos;
    $("#importRows").hidden = !tos;
    $("#simInfo").hidden = tos;
    $("#tosInfo").hidden = !tos;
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
  let listed = [];
  function draw(count) {
    const body = $("#importRows"),
      drawn = body.rows.length;
    more.disconnect();
    for (const j of listed.slice(drawn, drawn + count)) {
      const row = body.insertRow();
      fields
        .filter((f) => !Object.hasOwn(berthFields, f))
        .forEach((f, i) => {
          const cell = row.insertCell();
          cell.dataset.field = labels[i];
          if (i === 0) {
            const b = document.createElement("button");
            b.textContent = j.id;
            cell.append(b);
          } else cell.textContent = phrase(j[f]) || "—";
          if (j.tos?.[f]) cell.title = t("En el TOS: {name}", { name: j.tos[f] });
        });
      const berthCell = row.insertCell();
      berthCell.dataset.field = t("Atraque");
      berthCell.textContent = berthText(j) || "—";
      row.onclick = () => locate(j);
    }
    if (body.rows.length < listed.length) more.observe(body.rows[body.rows.length - 1]);
  }
  function render(jobs, origin) {
    source = origin;
    listed = jobs;
    const body = $("#importRows"),
      count = Math.max(batch, body.rows.length);
    body.replaceChildren();
    draw(count);
    $("#tosInfo").textContent =
      `${source} · ${t("Pulsa una orden para localizar el destino o el origen. Los movimientos del visor siguen siendo simulados.")}`;
    $("#showTos").textContent = `TOS (${jobs.length})`;
    $("#showTos").disabled = !jobs.length;
    if (!jobs.length) show(false);
  }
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
          t("Vista previa de la primera"),
        ]
          .filter(Boolean)
          .join(" · "),
      );
      $("#sample").textContent = [
        a.id,
        a.container,
        `${phrase(a.origin)} → ${phrase(a.destination)}`,
        berthText(a),
      ]
        .filter(Boolean)
        .join(" · ");
      $("#apply").disabled = false;
      $("#exportProfile").disabled = false;
      profile = map;
    } catch (e) {
      msg(e.message, true);
      $("#sample").textContent = "";
    }
  }
  function load(content) {
    $("#fileForm").hidden = true;
    try {
      input = parseInput(typeof content === "string" ? content : decode(content));
      const mapping = guess(input.headers);
      $("#columns").replaceChildren();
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
  $("#demo").onclick = () => load(example);
  $("#template").onclick = () => save("OpenTerminal-JobOrders.csv", example);
  $("#exportProfile").onclick = () => save("mapping.json", JSON.stringify(profile, null, 2));
  $("#showTos").onclick = () => show(true);
  $("#showSim").onclick = () => show(false);
  $("#apply").onclick = () => {
    viaFile = true;
    render(rows, t("Archivo local"));
    $("#tos").hidden = true;
    $("#jobs").hidden = false;
    show(true);
    $("#clearFile").hidden = false;
  };
  $("#clearFile").onclick = () => {
    viaFile = false;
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
  $("#closeTos").onclick = () => ($("#tos").hidden = true);
  if (connected) {
    async function poll() {
      if (viaFile) return;
      try {
        const res = await fetch(`/api/jobs?revision=${revision}`, {
          headers: { "X-Quay-Client": "viewer" },
        });
        if (res.status === 204) return;
        if (!res.ok) throw Error();
        const data = await res.json();
        if (viaFile) return;
        revision = data.revision;
        render(data.jobs, t("Conector"));
        $("#apiStatus").textContent = data.at
          ? t("Conector · {n} órdenes · último envío {time}", {
              n: data.jobs.length,
              time: new Date(data.at * 1000).toLocaleTimeString(locale),
            })
          : t("Conector · todavía sin órdenes");
      } catch {
        if (revision >= 0) {
          revision = -1;
          $("#apiStatus").textContent = t("Sin conexión · última copia disponible");
          $("#tosInfo").textContent = t("Conexión interrumpida · última copia disponible");
        }
      }
    }
    poll();
    setInterval(poll, 2000);
  }
  return () => listed;
}
