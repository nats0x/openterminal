import {
  bestColumns,
  columnRange,
  fits,
  key,
  limits,
  maxCranes,
  oldKey,
  preset,
  repair,
  terminal,
  validate,
} from "../model/layout.js";
import { lines } from "../model/sim.js";
import { dispatch, doubleNotes } from "../model/traffic.js";
import { drawPlan, ink } from "./drawplan.js";

const clamp = (v, [min, max]) => Math.min(max, Math.max(min, v));
export function editor(layout, notice, close) {
  const $ = (s) => document.querySelector(s),
    canvas = $("#plan"),
    g = canvas.getContext("2d");
  let plan = structuredClone(layout),
    kind = "blocks",
    idx = 0,
    drag = null,
    G = terminal(plan),
    map = null;
  // Every edit works on a copy. A plan that does not fit is explained and discarded.
  function change(fn, fix = true) {
    const next = structuredClone(plan),
      ships = next.ships.length,
      cranes = next.ships.flatMap((s) => s.cranes).length;
    fn(next);
    if (fix) repair(next);
    try {
      validate(next);
    } catch (e) {
      notice(e.message);
      refresh();
      return false;
    }
    if (next.ships.length < ships)
      notice("No caben todos los buques. Se han retirado los últimos.");
    else if (fix && next.ships.flatMap((s) => s.cranes).length < cranes && kind !== "ships")
      notice("Se han retirado STS para mantener la separación mínima.");
    if (next.rail < plan.rail && !(fix && $("#railTracks") === document.activeElement))
      notice("El tren no cabe junto a la puerta. Alarga el muelle o mueve la puerta.");
    plan = next;
    G = terminal(plan);
    if (idx >= plan[kind].length) {
      kind = "blocks";
      idx = 0;
    }
    refresh();
    return true;
  }
  const selection = () => plan[kind][idx];
  function draw() {
    const side = G.side ? 110 : 12,
      top = G.gate.fence - 60,
      // The canvas has 1440 dots whatever its size on screen.
      shown = canvas.clientWidth || 720,
      // Dimensions keep their size on screen, so a longer quay needs a wider margin in metres.
      left = Math.max(46, ((plan.quay + side) * 40) / (shown - 40)),
      w = plan.quay + left + side,
      bottom = Math.max(90, 56 + (34 * w) / shown),
      h = bottom - top;
    canvas.width = 1440;
    canvas.height = Math.round((1440 * h) / w);
    const k = 1440 / w;
    map = { k, x: -G.half - left, z: top };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = ink.water;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(k, 0, 0, k, (G.half + left) * k, -top * k);
    drawPlan(g, G, {
      px: w / shown,
      selected: { kind, index: idx, name: selection().name },
    });
    $("#surface").textContent =
      `Superficie · ${plan.quay} × ${Math.round(-G.gate.fence)} m (${G.area.toFixed(1).replace(".", ",")} ha) · ` +
      `${G.blocks.filter((b) => b.use === "stack").length} bloques con RTG · ${G.cranes.length} STS`;
  }
  // The routes take a moment to work out, so what fits is told a little later.
  let told = null;
  function tellTrucks() {
    if (told === plan) return;
    const asked = plan;
    told = plan;
    $("#trucksInfo").textContent = "";
    if (plan.double || plan.duo)
      setTimeout(() => {
        if (asked === plan) $("#trucksInfo").textContent = doubleNotes(G, dispatch(G)).join(" ");
      }, 50);
  }
  function refresh() {
    $("#quayLength").value = plan.quay;
    $("#depth").value = Math.round(-G.gate.fence);
    $("#bands").value = plan.bands;
    $("#cols").value = plan.cols.length;
    [$("#cols").min, $("#cols").max] = columnRange(plan);
    $("#road").value = plan.road;
    $("#roadN").textContent = `${plan.road} m`;
    $("#gateLanes").value = plan.gate.lanes;
    $("#queue").value = plan.queue;
    $("#railTracks").value = plan.rail;
    $("#sideQuay").checked = plan.side;
    $("#trailers").value = plan.double ? 2 : 1;
    $("#duo").checked = !!plan.duo;
    tellTrucks();
    const select = $("#station");
    select.replaceChildren();
    for (const [n, s] of plan.ships.entries())
      select.add(new Option(`Buque · ${s.name}`, `ships:${n}`));
    for (const [n, b] of plan.blocks.entries())
      select.add(new Option(`Bloque · ${b.name}`, `blocks:${n}`));
    select.value = `${kind}:${idx}`;
    const item = selection();
    $("#zoneName").value = item.name;
    $("#blockOps").hidden = kind !== "blocks";
    $("#shipOps").hidden = kind !== "ships";
    if (kind === "blocks") {
      $("#use").value = item.use;
      $("#tiers").value = item.tiers;
      const b = G.blocks[idx];
      $("#blockInfo").textContent =
        item.use === "stack"
          ? `${b.bays.length} bahías × 5 filas × ${item.tiers} alturas · ${b.bays.length * 5 * item.tiers} contenedores de 40 pies`
          : "Zona libre para camiones y maniobras.";
    } else {
      $("#shipLength").value = item.length;
      $("#shipLine").value = item.line;
      $("#shipCranes").value = item.cranes.length;
      $("#shipCranes").max = maxCranes(item.length);
      const box = $("#craneList");
      box.replaceChildren();
      const before = G.cranes.findIndex((c) => c.ship.name === item.name);
      item.cranes.forEach((c, k) => {
        const row = document.createElement("div"),
          name = document.createElement("b"),
          mode = document.createElement("select");
        row.className = "row";
        name.textContent = `STS-${String(before + k + 1).padStart(2, "0")}`;
        mode.setAttribute("aria-label", `Trabajo de ${name.textContent}`);
        for (const [t, v] of [
          ["Descarga", "discharge"],
          ["Carga", "load"],
          ["Parada", "off"],
        ])
          mode.add(new Option(t, v));
        mode.value = !c.on ? "off" : c.loading ? "load" : "discharge";
        mode.onchange = () =>
          change((p) => {
            const crane = p.ships[idx].cranes[k];
            crane.on = mode.value !== "off";
            if (crane.on) crane.loading = mode.value === "load";
          }, false);
        row.append(name, mode);
        box.append(row);
      });
      $("#removeShip").disabled = plan.ships.length === 1;
    }
    draw();
  }
  function choose(k, i) {
    kind = k;
    idx = i;
    refresh();
  }
  for (const [i, name] of lines.entries()) $("#shipLine").add(new Option(name, i));
  for (let i = limits.tiers[0]; i <= limits.tiers[1]; i++) $("#tiers").add(new Option(i));
  $("#station").onchange = (e) => {
    const [k, i] = e.target.value.split(":");
    choose(k, +i);
  };
  // Typed values are rounded into range instead of being rejected.
  const number = (id, range, apply) => {
    const el = $(`#${id}`);
    el.min ||= range[0];
    el.max ||= range[1];
    el.onchange = () => {
      const v = Math.round(Number(el.value));
      if (!el.value || !Number.isFinite(v)) return refresh();
      const ok = clamp(v, range);
      if (ok !== v) notice(`Valor ajustado al límite de ${ok}.`);
      change((p) => apply(p, ok));
    };
  };
  number("quayLength", limits.quay, (p, v) => {
    p.quay = v;
    const n = bestColumns(p);
    if (n !== p.cols.length) p.cols = Array(n).fill(1);
  });
  const depthOf = (bands) => -terminal(repair({ ...structuredClone(plan), bands })).gate.fence;
  number("depth", [150, 1000], (p, v) => {
    let best = limits.bands[0];
    for (let b = best; b <= limits.bands[1]; b++) if (depthOf(b) <= v + 1) best = b;
    if (Math.abs(depthOf(best) - v) > 2) notice(`Con ese fondo caben ${best} filas de bloques.`);
    p.bands = best;
  });
  number("bands", limits.bands, (p, v) => (p.bands = v));
  number("cols", limits.cols, (p, v) => {
    const n = clamp(v, columnRange(p));
    if (n !== v) notice(`En este muelle caben entre ${columnRange(p).join(" y ")} columnas.`);
    p.cols = Array(n).fill(1);
  });
  number("gateLanes", limits.lanes, (p, v) => (p.gate.lanes = v));
  number("queue", limits.queue, (p, v) => (p.queue = v));
  number("railTracks", limits.rail, (p, v) => (p.rail = v));
  number("shipLength", limits.shipLength, (p, v) => (p.ships[idx].length = v));
  number("shipCranes", [1, 13], (p, v) => {
    const s = p.ships[idx],
      n = Math.min(v, maxCranes(s.length));
    if (n < v) notice(`En ${s.length} m de eslora caben ${n} STS.`);
    while (s.cranes.length > n) s.cranes.pop();
    while (s.cranes.length < n) s.cranes.push({ on: true, loading: s.cranes.length % 2 === 1 });
  });
  $("#road").oninput = (e) => change((p) => (p.road = +e.target.value));
  $("#sideQuay").onchange = (e) => change((p) => (p.side = e.target.checked));
  $("#trailers").onchange = (e) => change((p) => (p.double = e.target.value === "2"));
  $("#duo").onchange = (e) => change((p) => (p.duo = e.target.checked));
  $("#zoneName").onchange = (e) => {
    const name = e.target.value.trim();
    change((p) => (p[kind][idx].name = name), false);
  };
  $("#use").onchange = (e) => change((p) => (p.blocks[idx].use = e.target.value), false);
  $("#tiers").onchange = (e) => change((p) => (p.blocks[idx].tiers = +e.target.value));
  $("#shipLine").onchange = (e) => change((p) => (p.ships[idx].line = +e.target.value));
  $("#addShip").onclick = () => {
    const count = plan.ships.length;
    let n = 1;
    const names = [...plan.ships, ...plan.blocks].map((v) => v.name.toUpperCase());
    while (names.includes(`BUQUE ${n}`)) n++;
    const next = structuredClone(plan);
    next.ships.push({
      name: `Buque ${n}`,
      length: 140,
      x: 0,
      line: count % 8,
      cranes: [{ on: true, loading: false }],
    });
    if (next.ships.length <= limits.ships[1]) repair(next);
    if (next.ships.length !== count + 1 || next.ships.length > limits.ships[1])
      return notice("No queda sitio para otro buque. Alarga el muelle o quita uno.");
    plan = next;
    G = terminal(plan);
    choose("ships", count);
  };
  $("#removeShip").onclick = () => change((p) => p.ships.splice(idx, 1));
  const coords = (e) => {
    const a = canvas.getBoundingClientRect();
    return [
      ((e.clientX - a.left) * canvas.width) / a.width / map.k + map.x,
      ((e.clientY - a.top) * canvas.height) / a.height / map.k + map.z,
    ];
  };
  canvas.onpointerdown = (e) => {
    const [x, z] = coords(e);
    const grab = (type, extra) => {
      canvas.setPointerCapture(e.pointerId);
      drag = { type, x, old: plan, ...extra };
    };
    if (z > 4) {
      const s = G.berths.find((s) => !s.frame.angle && x >= s.stern && x <= s.bow);
      if (!s) return;
      const i = plan.ships.findIndex((v) => v.name === s.name);
      choose("ships", i);
      return grab("ship", { i });
    }
    if (z < G.rear - G.R / 2) {
      if (Math.abs(x - G.gate.x) < G.gate.width / 2 + 6) grab("gate");
      return;
    }
    const crane = z > -18 && G.cranes.find((c) => !c.ship.frame.angle && Math.abs(c.x - x) < 11);
    if (crane)
      return choose(
        "ships",
        plan.ships.findIndex((v) => v.name === crane.ship.name),
      );
    const n = G.aisles.findIndex((a) => Math.abs(a - x) < G.R / 2 + 2);
    if (n > 0 && n < G.aisles.length - 1) return grab("aisle", { n });
    const b = G.blocks.findIndex((b) => x >= b.x0 && x <= b.x1 && z >= b.top && z <= b.bottom);
    if (b >= 0) choose("blocks", b);
  };
  canvas.onpointermove = (e) => {
    const [x, z] = coords(e);
    if (!drag) {
      const inner = G.aisles.slice(1, -1).some((a) => Math.abs(a - x) < G.R / 2);
      canvas.style.cursor =
        z > 4 || z < G.rear - G.R / 2 ? "grab" : inner && z < -34 ? "ew-resize" : "pointer";
      return;
    }
    const next = structuredClone(drag.old),
      d = x - drag.x;
    if (drag.type === "ship") next.ships[drag.i].x = Math.round(next.ships[drag.i].x + d);
    if (drag.type === "gate") {
      next.gate.x = Math.round(next.gate.x + d);
      repair(next);
      // The gate stops before it takes the place of a track.
      if (next.rail < drag.old.rail) return;
    }
    if (drag.type === "aisle") {
      // Moving an aisle takes length from one column and gives it to the next.
      const total = next.cols.reduce((a, b) => a + b, 0),
        room = next.quay - 8 - (next.cols.length + 1) * next.road,
        w = next.cols.map((c) => (c / total) * room),
        a = drag.n - 1,
        move = Math.round(
          Math.min(w[a + 1] - 70, 420 - w[a], Math.max(d, 70 - w[a], w[a + 1] - 420)),
        );
      w[a] += move;
      w[a + 1] -= move;
      next.cols = w.map((v) => Math.round((v / room) * 1e4) / 1e4);
    }
    // Stops at the last valid position instead of overlapping.
    if (!fits(next)) return;
    try {
      validate(next);
    } catch {
      return;
    }
    plan = next;
    G = terminal(plan);
    draw();
  };
  canvas.onpointerup = () => {
    if (!drag) return;
    drag = null;
    refresh();
  };
  canvas.onpointercancel = () => {
    if (drag) {
      plan = drag.old;
      G = terminal(plan);
    }
    drag = null;
    refresh();
  };
  $("#dismiss").onclick = () => {
    plan = structuredClone(layout);
    G = terminal(plan);
    choose("blocks", 0);
    close();
  };
  $("#resetPlan").onclick = () => {
    plan = preset();
    G = terminal(plan);
    choose("blocks", 0);
  };
  $("#exportPlan").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }),
    );
    a.download = "OpenTerminal-plano.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#importPlan").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 100000) throw Error("Plano demasiado grande.");
      const next = validate(JSON.parse(await file.text()));
      plan = next;
      G = terminal(plan);
      choose("blocks", 0);
    } catch (err) {
      notice(err instanceof SyntaxError ? "El archivo no es un JSON válido." : err.message);
    }
    e.target.value = "";
  };
  $("#save").onclick = () => {
    try {
      localStorage.setItem(key, JSON.stringify(validate(plan)));
      localStorage.setItem("ot3d.since", String(Date.now() / 1000));
      localStorage.removeItem(oldKey);
      history.replaceState(null, "", location.pathname + location.search);
      location.reload();
    } catch (err) {
      notice(err.message);
    }
  };
  return refresh;
}
