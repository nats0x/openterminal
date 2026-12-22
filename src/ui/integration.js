import {
  berthFields,
  berthText,
  example,
  fields,
  guess,
  normalise,
  parseInput,
  required,
} from "../model/adapter.js";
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
      tos ? "Órdenes importadas" : "Órdenes de trabajo simuladas",
    );
  }
  function render(jobs, origin) {
    source = origin;
    const body = $("#importRows");
    body.replaceChildren();
    for (const j of jobs) {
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
          } else cell.textContent = j[f] || "—";
        });
      const berthCell = row.insertCell();
      berthCell.dataset.field = "Atraque";
      berthCell.textContent = berthText(j) || "—";
      row.onclick = () => locate(j);
    }
    $("#tosInfo").textContent =
      source +
      " · Pulsa una orden para localizar el destino o el origen. Los movimientos del visor siguen siendo simulados.";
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
          `${rows.length} ${rows.length === 1 ? "orden válida" : "órdenes válidas"}`,
          skipped && `${skipped} sin matrícula de contenedor, no se cargan`,
          "Vista previa de la primera",
        ]
          .filter(Boolean)
          .join(" · "),
      );
      $("#sample").textContent = [a.id, a.container, `${a.origin} → ${a.destination}`, berthText(a)]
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
  function load(str) {
    $("#fileForm").hidden = true;
    try {
      input = parseInput(str);
      const mapping = guess(input.headers);
      $("#columns").replaceChildren();
      fields.forEach((f, i) => {
        const label = document.createElement("label");
        label.textContent = (berthFields[f] || labels[i]) + (required.includes(f) ? " *" : "");
        const select = document.createElement("select");
        select.add(new Option("Sin asignar", ""));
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
    if (file.size > 2e6) {
      $("#fileForm").hidden = true;
      return msg("Máximo 2 MB.", true);
    }
    try {
      load(await file.text());
    } catch {
      msg("No se pudo leer el archivo.", true);
    }
  };
  $("#demo").onclick = () => load(example);
  $("#template").onclick = () => save("OpenTerminal-JobOrders.csv", example);
  $("#exportProfile").onclick = () => save("mapping.json", JSON.stringify(profile, null, 2));
  $("#showTos").onclick = () => show(true);
  $("#showSim").onclick = () => show(false);
  $("#apply").onclick = () => {
    viaFile = true;
    render(rows, "Archivo local");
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
    msg("Archivo retirado.");
  };
  $("#closeTos").onclick = () => ($("#tos").hidden = true);
  if (location.protocol === "http:" && ["127.0.0.1", "localhost"].includes(location.hostname)) {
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
        render(data.jobs, "Conector local");
        $("#apiStatus").textContent = `Conector local · ${data.jobs.length} órdenes recibidas`;
      } catch {
        if (revision >= 0) {
          revision = -1;
          $("#apiStatus").textContent = "Sin conexión · última copia disponible";
          $("#tosInfo").textContent = "Conexión interrumpida · última copia disponible";
        }
      }
    }
    poll();
    setInterval(poll, 2000);
  }
}
