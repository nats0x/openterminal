import { bestColumns, columnRange, planLink, preset, repair, terminal } from "../model/layout.js";
import { drawPlan } from "../ui/drawplan.js";

const $ = (s) => document.querySelector(s),
  canvas = $("#plan"),
  g = canvas.getContext("2d"),
  fleet = preset().ships;
let plan = preset(),
  G = terminal(plan);
const number = (v, digits = 0) =>
  v.toLocaleString("es-ES", { maximumFractionDigits: digits, useGrouping: "always" });

function draw() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    dots = Math.min(2, devicePixelRatio);
  if (canvas.width !== Math.round(w * dots) || canvas.height !== Math.round(h * dots)) {
    canvas.width = Math.round(w * dots);
    canvas.height = Math.round(h * dots);
  }
  const land = 34,
    top = G.gate.fence - land;
  // One pixel per metre while it fits, so a longer quay looks longer.
  const wide = plan.quay + (G.side ? 100 : 0),
    k = Math.min(1.1, (w - 72) / wide, (h - 24) / (-top + 58)),
    px = 1 / k;
  g.setTransform(dots, 0, 0, dots, 0, 0);
  g.clearRect(0, 0, w, h);
  const x = w / 2 + 14 - (G.side ? 38 * k : 0),
    z = h - 34 - 58 * k;
  g.setTransform(dots * k, 0, 0, dots * k, dots * x, dots * z);
  drawPlan(g, G, { px, land });
}
const fields = {
  quay: (p, v) => {
    p.quay = v;
    const n = bestColumns(p);
    if (n !== p.cols.length) p.cols = Array(n).fill(1);
  },
  bands: (p, v) => (p.bands = v),
  ships: (p, v) => {
    while (p.ships.length > v) p.ships.pop();
    while (p.ships.length < v) {
      const n = p.ships.length;
      p.ships.push(
        structuredClone(fleet[n]) || {
          name: `Buque ${n + 1}`,
          length: 160,
          x: 0,
          line: (n * 3 + 1) % 8,
          cranes: [{ on: true, loading: n % 2 === 1 }],
        },
      );
    }
  },
  rail: (p, v) => (p.rail = v),
};
const wanted = { quay: plan.quay, bands: plan.bands, ships: plan.ships.length, rail: plan.rail };
function update() {
  // Built from the requested values, so a ship that did not fit returns when the quay grows.
  const next = preset();
  for (const [name, apply] of Object.entries(fields)) apply(next, wanted[name]);
  next.blocks = [];
  while (next.cols.length > columnRange(next)[1]) next.cols.pop();
  plan = repair(next);
  G = terminal(plan);
  for (const name of Object.keys(fields)) {
    const got = name === "ships" ? plan.ships.length : plan[name],
      out = $(`#${name}Value`);
    out.textContent = name === "quay" ? `${number(got)} m` : got;
    $(`#${name}`).setAttribute("aria-valuetext", name === "quay" ? `${got} metros` : `${got}`);
  }
  const missing = [
    plan.ships.length < wanted.ships && "todos los buques",
    plan.rail < wanted.rail && "tantas vías",
  ].filter(Boolean);
  $("#fit").textContent = missing.length
    ? `En ${number(plan.quay)} m de muelle no caben ${missing.join(" ni ")}.`
    : "";
  const stacks = G.blocks.filter((b) => b.use === "stack"),
    slots = stacks.reduce((n, b) => n + b.bays.length * 5 * b.tiers, 0);
  $("#area").textContent = `${number(G.area, 1)} ha`;
  $("#stacks").textContent = stacks.length;
  $("#cranes").textContent = G.cranes.length;
  $("#slots").textContent = number(slots);
  for (const a of document.querySelectorAll("a[data-plan]")) a.href = `demo/${planLink(plan)}`;
  draw();
}
for (const name of Object.keys(fields)) {
  const el = $(`#${name}`);
  el.value = wanted[name];
  el.oninput = () => {
    wanted[name] = Number(el.value);
    update();
  };
}
new ResizeObserver(draw).observe(canvas);
document.fonts.ready.then(draw);
update();

// The viewer loads only when asked: it needs WebGL and close to 1 MB.
$("#play").onclick = () => {
  const frame = document.createElement("iframe");
  frame.src = `demo/${planLink(plan)}`;
  frame.title = "Simulación de la terminal en 3D";
  frame.allow = "fullscreen";
  $("#stage").replaceChildren(frame);
  frame.focus();
};
