import "./styles.css";
import * as T from "three";
import { berthText } from "./model/adapter.js";
import { callOf, currentCall, shipAt, shipOf, timesOf, visit } from "./model/calls.js";
import { laneUnit } from "./model/history.ts";
import { place } from "./model/motion.js";
import {
  clocks,
  code,
  colors,
  cycleSeconds,
  flows,
  jobAt,
  jobOrder,
  lines,
  mph,
  stsAt,
} from "./model/sim.js";
import { gantries } from "./scene/blocks.js";
import { storage } from "./scene/containers.js";
import { aimShadow, updateLighting } from "./scene/daylight.js";
import { fenceZ, half } from "./scene/ground.js";
import { cylinder, group, hex } from "./scene/kit.js";
import { camera } from "./scene/obstacles.js";
import { updateLane } from "./scene/operations.js";
import { G, layout, port, scale } from "./scene/plan.js";
import { railway } from "./scene/rail.js";
import { named, afloat as realAfloat, sight, unpin, updateReal } from "./scene/realships.js";
import { updateIdle } from "./scene/rtg.js";
import { highlight, outline, pickables, preview, stations } from "./scene/selection.js";
import { aboard, updateShips, vessels } from "./scene/ships.js";
import { cam, ctrl, r, scene, skyLight, software, V, zone } from "./scene/stage.js";
import { lanes } from "./scene/sts.js";
import { animateHarbour } from "./scene/surroundings.js";
import { updateTugs } from "./scene/tugs.js";
import { animateEntrance, trucks } from "./scene/vehicles.js";
import { updateWake, water } from "./scene/water.js";
import { berthing } from "./ui/berthing.js";
import { board } from "./ui/board.js";
import { clock, tick } from "./ui/clock.js";
import { $, all, notice, text } from "./ui/dom.js";
import { editor } from "./ui/editor.js";
import { dropTracks, loadTracks, serverTime, updateFeed } from "./ui/feed.js";
import { history } from "./ui/history.js";
import { integrate } from "./ui/integration.js";
import { real } from "./ui/live.js";
import { railPanel } from "./ui/railpanel.js";
import { bollards, tag, tags } from "./ui/tags.js";
import { checkUpdate } from "./ui/update.js";

let inspected = null,
  flight = null,
  pendingHover = null,
  yardIndex = 0,
  selected = busiest(Date.now() / 1000),
  view = 0,
  prevFrame = false;
// The lane at work that is nearest to the middle
function busiest(t) {
  const middle = Math.floor(lanes.length / 2),
    works = (l) => Boolean(jobAt(Math.floor(clocks(t, l).sts / cycleSeconds), l.calls));
  return lanes
    .map((l, i) => i + (works(l) ? 0 : 1000))
    .sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))
    .map((i) => i % 1000)
    .concat(0)[0];
}
// Centre of the selected container, updated on every frame.
const chosen = V(0, 0, 0);
function glide(to, offset) {
  flight = {
    start: performance.now(),
    from: cam.position.clone(),
    target: ctrl.target.clone(),
    to,
    offset,
  };
}
function moveCamera(now) {
  if (flight) {
    const f = Math.min(1, Math.max(0, (now - flight.start) / 850)),
      ease = f * f * (3 - 2 * f);
    ctrl.target.lerpVectors(flight.target, flight.to, ease);
    cam.position.lerpVectors(flight.from, flight.to.clone().add(flight.offset), ease);
    if (f === 1) {
      flight = null;
      if (camera.active) camera.set(true, ctrl.target);
    }
  } else if (!camera.track(chosen)) glide(chosen, cam.position.clone().sub(ctrl.target));
}
// The list of ships stays next to the scene, when both fit.
const beside = () => innerWidth >= 1280,
  docked = () => (beside() && !$("#fleet").hidden ? $("#fleet").offsetWidth + 16 : 0);
// The scene keeps its centre in the part that the list leaves free.
const dock = () =>
  cam.setViewOffset(innerWidth, innerHeight, docked() / 2, 0, innerWidth, innerHeight);
function resize() {
  cam.aspect = innerWidth / innerHeight;
  dock();
  r.setPixelRatio(Math.min(1.6, devicePixelRatio));
  r.setSize(innerWidth, innerHeight);
}
resize();
window.onresize = resize;
function follow(v) {
  flight = null;
  camera.set(v, chosen);
  $("#follow").classList.toggle("active", v);
  $("#follow span").textContent = v ? "Dejar de seguir" : "Seguir contenedor";
}
const extent = Math.max(layout.quay / 620, -fenceZ / 424);
function viewpoint(i) {
  const g = G.gate,
    yard = stations[yardIndex];
  if (i === 0) {
    // Room to the east for the ships that turn into Muelle 2.
    const more = G.berths.some((b) => b.frame.angle) ? 70 : 0,
      e = extent * (1 + (1.9 * more) / layout.quay);
    return [200 * e + more, 200 * e, 437 * e, more, 0, -153 * e];
  }
  if (i === 1) {
    const { x = 0, ship = G.berths[0] } = lanes[Math.max(0, selected)] ?? {},
      from = place(ship.frame, x + 58, 58),
      to = place(ship.frame, x, -4);
    return [from.x, 34, from.z, to.x, 18, to.z];
  }
  if (i === 2) {
    const x = Math.min(half * 0.7, 210);
    return [x, 120, -10, x * 0.2, 0, G.rear * 0.62];
  }
  if (i === 3) {
    // Straight down, far enough to see the whole plot between the header and the view bar
    const h = (-G.shore + 90) / Math.max(0.5, 1 - 150 / innerHeight),
      w = layout.quay + (G.side ? 130 : 60),
      z = (G.shore + 60) / 2,
      tan = Math.tan((cam.fov * Math.PI) / 360);
    return [G.side ? 30 : 0, Math.max(h, w / cam.aspect) / 2 / tan, z + 1, G.side ? 30 : 0, 0, z];
  }
  if (i === 4 && yard) {
    const { x, dir, lane } = yard.block;
    return [x + 46, 36, lane - dir * 54, x, 5, lane + dir * 6];
  }
  // Low over the water, off the bow of the ships
  if (i === 6) return [G.half * 0.45, 30, 215, -G.half * 0.12, 14, -30];
  if (i === 7) {
    const x = railway.crane.x;
    return [x - G.rail.dir * 46, 40, G.rail.legs[1] - 62, x, 6, G.rail.trackZ[0] + 4];
  }
  return [g.x - 46, 34, g.portal - 104, g.x, 4, g.portal + 4];
}
function setView(i) {
  if (i === 4 && !stations.length) i = 5;
  view = i;
  unpin();
  for (const button of all("#ships button")) button.setAttribute("aria-pressed", "false");
  $("#queuePanel").classList.toggle("access", i === 5);
  $("#mainGate").textContent = i === 5 ? "Ver una RTG" : "Ver acceso principal";
  $("#mainGate").hidden = !stations.length;
  $("#labels").classList.toggle("overview", i === 3);
  $("#queuePanel").hidden = i !== 4 && i !== 5;
  $("#railPanel").hidden = i !== 7;
  $("#card").classList.add("fold");
  follow(false);
  const [x, y, z, a, b, c] = viewpoint(i);
  const dest = V(a, b, c),
    offset = V(x, y, z)
      .sub(dest)
      .multiplyScalar(i === 3 || i === 6 ? 1 : Math.max(1, Math.min(1.75, 1.25 / cam.aspect)))
      .multiplyScalar(i ? 1 : innerWidth / (innerWidth - docked()));
  // On a tall screen the whole plan needs more height than the usual zoom limit.
  ctrl.maxDistance = Math.max(ctrl.maxDistance, offset.length() * 1.05);
  // From the farthest point the city behind the terminal is still in sight.
  cam.far = G.span + ctrl.maxDistance;
  cam.updateProjectionMatrix();
  if (!prevFrame) {
    ctrl.target.copy(dest);
    cam.position.copy(dest).add(offset);
    ctrl.update();
  } else glide(dest, offset);
  all("nav button").forEach((el) => {
    const on = Number(el.dataset.view) === i;
    el.classList.toggle("active", on);
    el.setAttribute("aria-pressed", String(on));
  });
}
setView(0);
for (const [i, s] of stations.entries()) $("#rtgSelect").add(new Option(`RTG ${s.id}`, i));
$("#mainGate").onclick = () => setView(view === 5 ? 4 : 5);
$("#rtgSelect").onchange = (e) => {
  yardIndex = Number(e.target.value);
  setView(4);
};
for (const button of all("[data-view]"))
  button.onclick = () => {
    closePanels();
    endPlan();
    setView(Number(button.dataset.view));
  };
const zoom = (f) => {
  flight = null;
  cam.position.sub(ctrl.target).multiplyScalar(f).add(ctrl.target);
};
$("#plus").onclick = () => zoom(0.78);
$("#minus").onclick = () => zoom(1.28);
$("#reset").onclick = () => setView(0);
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement
        .requestFullscreen()
        .catch(() => notice("Pantalla completa no disponible"));
$("#expand").onclick = () => $("#card").classList.toggle("fold");
function focus() {
  glide(chosen, V(15, 17, 30));
}
$("#follow").onclick = () => {
  const on = !camera.active;
  follow(on);
  if (on) focus();
};
// Turning or zooming keeps the camera on the container. It only cancels a flight.
ctrl.addEventListener("start", () => {
  if (flight && camera.active) camera.set(true, chosen);
  flight = null;
});
$("#boxes").onchange = (e) => {
  storage.visible = e.target.checked;
  preview.visible = false;
  if (inspected && !storage.visible) selectLane(0);
  r.shadowMap.needsUpdate = true;
};
for (const button of all("[data-panel]"))
  button.onclick = () => {
    const panel = $(`#${button.dataset.panel}`),
      open = panel.hidden;
    closePanels();
    panel.hidden = !open;
    markMenu();
    if (open && panel.id === "editor") refreshEditor();
    if (open && panel.id === "history") log.open();
    if (open && panel.id === "berthing") berths.open();
  };
function closePanels(keep) {
  all("aside").forEach((e) => (e.hidden ||= !(keep && e.id === "fleet" && beside())));
  toggleMenu(false);
  markMenu();
}
// The menu shows which panel is open. On small screens it unfolds under its button.
function markMenu() {
  dock();
  for (const b of all("#menu [data-panel]"))
    b.setAttribute("aria-expanded", String(!$(`#${b.dataset.panel}`).hidden));
}
function toggleMenu(open) {
  $("#menu").classList.toggle("open", open);
  $("#menuButton").setAttribute("aria-expanded", String(open));
}
$("#menuButton").onclick = () => {
  const open = !$("#menu").classList.contains("open");
  closePanels();
  toggleMenu(open);
};
r.domElement.addEventListener("pointerdown", () => toggleMenu(false));
window.onkeydown = (e) => {
  if (e.key === "Escape") closePanels();
};
for (let i = 0; i < flows.length; i++) $(".strip").append(document.createElement("i"));
const bars = all(".strip i");
for (const b of all("#closeJobs,[data-close],#closeView")) b.onclick = () => closePanels();
const apron = G.blocks.find((b) => b.use === "apron");
for (const [id, dest, offset] of [
  ["eastView", G.side && V(G.side.x - 12, 14, -G.side.length * 0.45), V(170, 99, 245)],
  ["apronView", apron && V(apron.cx, 0, apron.cz), V(35, 90, 120)],
  ["bridgeView", V(G.gate.x, 6, G.shore + 40), V(120, 70, 190)],
]) {
  const button = $(`#${id}`);
  button.hidden = !dest;
  button.onclick = () => {
    closePanels();
    endPlan();
    setView(id === "eastView" ? 1 : 2);
    $("#card").classList.add("fold");
    glide(dest, offset.clone().multiplyScalar(Math.max(1, 1.34 / cam.aspect)));
  };
}
const fields = [
  "id",
  "type",
  "container",
  "operator",
  "origin",
  "destination",
  "equipment",
  "status",
  "stage",
];
const headers = all("#jobs th");

for (const [i, l] of [...lanes, ...stations].entries()) {
  l.row = $("#orders").insertRow();
  l.cells = fields.map((field, k) => {
    const cell = l.row.insertCell();
    cell.dataset.field = headers[k].textContent;
    if (field === "id") return cell.appendChild(document.createElement("button"));
    return cell;
  });
  l.berthCell = l.row.insertCell();
  l.berthCell.dataset.field = "Atraque";
  l.berthCell.textContent = "—";
  l.row.onclick = () => {
    if (i < lanes.length) {
      selectLane(i, true);
      return;
    }
    endPlan();
    closePanels();
    yardIndex = i - lanes.length;
    $("#rtgSelect").value = yardIndex;
    setView(4);
  };
}
function selectLane(i, track = false) {
  endPlan();
  inspected = null;
  selected = i;
  closePanels(true);
  if (!lanes[i]) return $("#card").classList.remove("static");
  $("#card").classList.remove("fold", "static");
  if (view === 4 || view === 5 || view === 7) {
    view = 0;
    $("#queuePanel").hidden = $("#railPanel").hidden = true;
    all("nav button").forEach((el, k) => el.classList.toggle("active", k === 0));
  }
  chosen.copy(lanes[i].load.position);
  follow(track);
  if (track) focus();
}
const hour = new Intl.DateTimeFormat("es-ES", {
  timeZone: zone,
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});
const states = { arriving: " · llegando", leaving: " · zarpando", moored: "" };
for (const berth of port.berths) {
  const { ship } = berth,
    b = document.createElement("button");
  berth.button = b;
  b.onclick = () => {
    const idx = lanes.findIndex((l) => l.ship === ship);
    if (idx >= 0) selectLane(idx);
    else {
      endPlan();
      closePanels();
    }
    setView(0);
    b.setAttribute("aria-pressed", "true");
    if (idx < 0) $("#card").classList.add("fold");
    // Always from the south-east: from the bow on Muelle 1 and from the stern on Muelle 2.
    const { x, z } = place(ship.frame, ship.x, 0),
      far = ship.length + 32;
    glide(
      V(x, 10, z),
      (ship.frame.angle ? V(far, 90, 58) : V(58, 90, far)).multiplyScalar(
        Math.max(1, 1.35 / cam.aspect),
      ),
    );
  };
  $("#ships").append(b);
}
// Each button names the ship that is at the berth, or on its way to or from it.
function updateButtons(t) {
  for (const berth of port.berths) {
    const call = currentCall(port, berth, t),
      { vessel, line } = shipOf(berth, call);
    // Where the names do not fit the code is enough: it is how planning names the ship.
    const name = innerWidth < 720 * Math.max(1, port.berths.length - 1) ? "" : ` · ${vessel}`;
    const pose = shipAt(port, berth, call, t),
      next = hour.format(timesOf(berth, call).etb * 1000),
      state = pose ? states[pose.state] : ` · ${innerWidth < 720 ? "" : "a las "}${next}`;
    text(berth.button, visit(berth, call) + name + state);
    const title = `${vessel} · ${berth.ship.quay}`;
    if (berth.button.title !== title) berth.button.title = title;
    berth.button.style.setProperty("--ship", hex(colors[line]));
  }
}
const afloat = () => vessels.filter((v) => v.pose);
const ray = new T.Raycaster(),
  pointer = new T.Vector2();
function pick(e) {
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  ray.setFromCamera(pointer, cam);
  const candidates = [
    ...trucks.meshes,
    ...lanes.flatMap((l) => [...l.cargo.values()].filter((o) => o.visible)),
    ...pickables.filter((m) => m.visible),
  ];
  if (storage.visible)
    candidates.push(...storage.children, ...afloat().flatMap((v) => v.cargo.children));
  if (railway) candidates.push(...railway.meshes);
  const hit = ray.intersectObjects(candidates, false)[0];
  if (!hit) return;
  const { object } = hit;
  if (trucks.meshes.includes(object)) {
    const owner = trucks.ownerOf(object, hit.instanceId);
    if (owner?.lane !== undefined) {
      const l = lanes[owner.lane];
      return { lane: owner.lane, cycle: l.track, position: l.load.position };
    }
    const load = owner && stations[owner.station].load;
    return load?.userData.details;
  }
  if (object.userData.cycle !== undefined)
    return {
      lane: object.userData.lane,
      cycle: object.userData.cycle,
      position: object.position,
      rotation: object.rotation,
    };
  if (object.userData.details) return object.userData.details;
  const item = object.userData.inventory?.[hit.instanceId],
    carrier = item && afloat().find((v) => v.cargo === object.parent);
  if (carrier)
    return {
      ...item,
      carrier,
      onDeck: item.position,
      position: aboard(carrier, item.position),
    };
  if (item?.place)
    return { position: V(item.x, item.y, item.z), n: item.n, area: item.place, rail: true };
  return item;
}
let start;
const canvas = r.domElement;
canvas.addEventListener("pointerdown", (e) => {
  closePanels(true);
  start = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
  preview.visible = false;
  pendingHover = null;
});
canvas.addEventListener("pointermove", (e) => {
  if (e.buttons || e.pointerType === "touch") return;
  pendingHover = e;
});
canvas.addEventListener("pointerleave", () => {
  pendingHover = null;
  preview.visible = false;
});
canvas.addEventListener("pointercancel", () => (start = null));
canvas.addEventListener("pointerup", (e) => {
  const origin = start;
  start = null;
  if (!origin || Math.hypot(origin[0] - e.clientX, origin[1] - e.clientY) > 5) return;
  const hit = pick(e);
  if (!hit) return;
  endPlan();
  if (hit.lane !== undefined) {
    const l = lanes[hit.lane];
    l.track = hit.cycle;
    l.load = l.cargo.get(hit.cycle);
    l.hold = true;
    selectLane(hit.lane);
    return;
  }
  inspected = hit;
  selected = -1;
  chosen.copy(hit.position);
  follow(false);
  $("#card").classList.remove("fold");
  $("#card").classList.add("static");
});
canvas.ondblclick = (e) => {
  if (pick(e)) {
    follow(true);
    focus();
  }
};
const turnOf = (load) => load.rotation?.y || load.carrier?.pose?.angle || 0;
function showInventory(item) {
  const { position: p, n, area, tier, vessel } = item;
  text(
    $("#job"),
    item.truck ? "Recepción · 40 pies" : vessel ? "A bordo · 40 pies" : "En patio · 40 pies",
  );
  text($("#number"), code(n));
  text($("#route"), `${lines[n % 8]} · ${area}`);
  text($("#stage"), `Nivel ${tier}`);
  text($("#unit"), `X ${p.x.toFixed(1)} · Z ${p.z.toFixed(1)}`);
}
$("#railView").hidden = !railway;
$("#rtgView").hidden = !stations.length;
const rail = railPanel((manual) => {
  if (view !== 7) return;
  const c = manual ? rail.state || railway.crane : railway.crane;
  glide(V(c.x, 6, c.z), manual ? V(G.rail.dir * -10, 17, -34) : V(G.rail.dir * -46, 36, -56));
});
$("#railCab").onclick = () => {
  const c = rail.state || railway.crane;
  glide(V(c.x, 2, c.z), V(0.1, 15, 9));
};
const updateBoard = board((ship) => {
  if (!ship.hull) return notice(`No hay posición de ${ship.name}.`);
  closePanels(true);
  endPlan();
  setView(0);
  $("#card").classList.add("fold");
  const [to, offset] = real
    ? sight(ship.hull, ship.name)
    : [V(ship.hull.at.x, 10, ship.hull.at.z), V(58, 90, ship.hull.length + 32)];
  glide(to, offset.multiplyScalar(Math.max(1, 1.35 / cam.aspect)));
});
if (real) {
  document.body.classList.add("real");
  $("#ships").textContent = "Barcos reales · patio simulado";
  text($("#lighting option"), `Automática · ${zone.split("/").at(-1).replaceAll("_", " ")}`);
  $("#clock").title = `Hora de ${zone}`;
  $("#fleetNote").append(" El patio, las grúas y los camiones son simulados.");
  $("#fleet").hidden = !beside();
  markMenu();
  setView(0);
}
const refreshEditor = editor(layout, notice, closePanels);
$("#speed").onchange = (e) => {
  clock.scale = Number(e.target.value);
  clock.live = clock.scale === 1 && !clock.window;
};
// Another shared plan pasted in the address opens at once.
addEventListener("hashchange", () => location.reload());
const log = history({
  onReplay(range, planned) {
    closePanels();
    if (planned) dropTracks();
    else loadTracks(range);
  },
  onLive: dropTracks,
});
// From the berth plan to the scene, at the arrival, the work or the departure of a ship.
const berths = berthing((call, moment) => {
  const now = Date.now() / 1000,
    { ship, etb, etd } = call,
    { frame } = ship;
  endPlan();
  setView(0);
  if (moment === "work" && etb < now && now < etd) {
    if (clock.window) log.live();
    closePanels();
  } else {
    const at = { in: etb - 150, work: (etb + etd) / 2, out: etd - 20 }[moment];
    log.replay(at, [at - 400, at + 900], `Previsto · ${call.visit}`);
  }
  $("#card").classList.add("fold");
  const p = place(frame, (ship.stern + ship.bow) / 2, 45),
    away = place(frame, (ship.stern + ship.bow) / 2 + 58, 45 + ship.length * 1.25 + 60),
    offset = V(away.x - p.x, 120, away.z - p.z);
  glide(V(p.x, 10, p.z), offset.multiplyScalar(Math.max(1, 1.35 / cam.aspect)));
});
// Part of the week that a crane has a ship
const share = ({ list, weekly }) => list.reduce((sum, [, count]) => sum + count, 0) / weekly;
for (const e of all(".totalRate"))
  text(e, Math.round(mph * lanes.reduce((sum, l) => sum + share(l.calls), 0)));
text(
  $("#rate"),
  `${(real ? G.cranes : lanes).length} STS · ${gantries.length} RTG${railway ? " · 1 grúa de tren" : ""}`,
);
{
  const t = Date.now() / 1000;
  lanes.forEach((l, i) => updateLane(l, i, t, selected));
}
// The rail view travels with the crane, whoever drives it.
let craneX = null;
function followCrane() {
  if (view !== 7) {
    craneX = null;
    return;
  }
  const { x } = railway.crane;
  if (craneX !== null && Math.abs(x - craneX) < 5) {
    cam.position.x += x - craneX;
    ctrl.target.x += x - craneX;
    if (flight) for (const v of [flight.from, flight.target, flight.to]) v.x += x - craneX;
  }
  craneX = x;
}
let prev = 0;
function animate(now) {
  if (now - prev < (software ? 125 : 24)) return;
  const dt = Math.min(0.2, (now - prev) / 1000);
  prev = now;
  prevFrame = true;
  const time = serverTime(now),
    t = tick(time, dt);
  updateLighting(t);
  updateFeed(time, t);
  log.frame();
  berths.frame();
  water.material.uniforms.t.value = t % 600;
  animateEntrance(t);
  rail.frame(t, dt);
  updateIdle(t);
  updateShips(t);
  updateReal(Date.now() / 1000, dt, Boolean(clock.window));
  updateWake(real ? realAfloat : vessels);
  updateTugs(t);
  updateButtons(t);
  updateBoard(t);
  for (const s of stations) {
    s.update(t);
    const o = s.state;
    if (s.lastStage !== o.stage || s.lastNumber !== s.number) {
      s.lastStage = o.stage;
      s.lastNumber = s.number;
      const data = [
        `RT-${s.id}-${((o.cycle % 10000) + 10000) % 10000}`,
        "Recepción",
        s.number || "—",
        s.number ? lines[s.line] : "—",
        "Puerta",
        s.id,
        `RTG-${s.id}`,
        o.s >= 61 ? "Completada" : "En curso",
        o.stage,
      ];
      s.cells.forEach((c, j) => text(c, data[j]));
    }
    s.row.classList.toggle("active", view === 4 && s === stations[yardIndex]);
    s.point.hide = view !== 4 || s !== stations[yardIndex];
  }
  const activeYard = stations[yardIndex];
  if (activeYard) {
    text($("#queueState"), activeYard.state.stage);
    text($("#queueCount"), `${activeYard.waiting} en cola`);
    text($("#queueLoad"), activeYard.number);
    text(
      $("#queueNext"),
      `Siguiente turno en ${Math.ceil(activeYard.period - activeYard.state.s)} s`,
    );
  }
  if (
    inspected?.rotation &&
    !pickables.some((m) => m.visible && m.userData.details === inspected)
  ) {
    inspected = null;
    selected = 0;
    $("#card").classList.remove("static");
    follow(false);
  }
  // A container on board travels with its ship, until it is out of sight.
  if (inspected?.carrier) {
    if (inspected.carrier.pose)
      inspected.position.copy(aboard(inspected.carrier, inspected.onDeck));
    else {
      inspected = null;
      selected = 0;
      $("#card").classList.remove("static");
      follow(false);
    }
  }
  for (const [i, l] of lanes.entries()) {
    updateLane(l, i, t, selected);
    const phase = l.load.userData.phase,
      n = laneUnit(l.track, l.index);
    const berth = port.berths[l.berth],
      call = callOf(l.track, l.calls),
      waiting = phase === 0 && shipAt(port, berth, call, t)?.state !== "moored";
    if (l.orderNumber !== n || l.phase !== phase || l.waiting !== waiting) {
      l.orderNumber = n;
      l.phase = phase;
      l.waiting = waiting;
      l.served = shipOf(berth, call);
      l.order = jobOrder({ n, phase, loading: jobAt(l.track, l.calls).load }, l.id, {
        ...l.crane,
        ship: l.served,
      });
      if (waiting) Object.assign(l.order, { status: "Pendiente", stage: "Esperando al buque" });
      text(l.berthCell, berthText(l.served));
      fields.forEach((field, k) => text(l.cells[k], l.order[field]));
    }
    l.row.classList.toggle("active", view !== 4 && view !== 5 && selected === i);
    l.tag.hide = view === 4 || view === 5 || (view === 3 && innerWidth < 1000 && i !== selected);
    l.tag.el.classList.toggle("selected", selected === i);
    if (i !== selected) continue;
    const back = stsAt(clocks(t - 0.05, l).sts, l.calls);
    const speed = (v, w) => Math.round((v - w) * 1200);
    const hoisting = speed(l.m.hook, back.hook);
    text(
      $("#vHoist"),
      `${(hoisting > 0 ? "↑ " : hoisting < 0 ? "↓ " : "") + Math.abs(hoisting)} m/min`,
    );
    text($("#vTrolley"), `${Math.abs(speed(l.m.crane, back.crane))} m/min`);
    text($("#grip"), l.m.locked ? "Con carga" : "En vacío");
    text($("#stsName"), `STS-${l.id}`);
    const order = l.order,
      job = jobAt(l.track, l.calls);
    text($("#berth"), berthText(l.served));
    text($("#job"), `${order.type} / ${order.id}`);
    text($("#number"), order.container);
    text($("#route"), `${order.operator} · ${order.origin} → ${order.destination}`);
    text(
      $("#stow"),
      "Bahía " +
        String(l.crane.bay).padStart(2, "0") +
        " · Fila " +
        ["04", "02", "00"][job.row] +
        " · Nivel " +
        (80 + job.tier * 2) +
        " · " +
        (job.load ? "VGM " : "") +
        job.tonnes +
        " t",
    );
    text($("#stage"), order.stage);
    text($("#unit"), order.equipment);
    bars.forEach((b, k) => b.classList.toggle("done", k <= phase));
  }
  trucks.commit();
  for (const b of bollards) b.hide = view !== 1;
  for (const b of G.blocks)
    b.tag.hide = (view !== 2 && view !== 3) || (view === 3 && innerWidth < 800);
  if (inspected) showInventory(inspected);
  const load = inspected || lanes[selected]?.load || { position: chosen };
  chosen.copy(load.position);
  outline.visible = highlight.visible =
    $("#planned").hidden && Boolean(inspected || lanes[selected]);
  outline.rotation.y = highlight.rotation.y = turnOf(load);
  outline.position.copy(chosen);
  highlight.position.copy(chosen);
  followCrane();
  moveCamera(now);
  ctrl.update();
  if (!flight) camera.avoid(dt);
  aimShadow();
  const near = Math.max(0.45, cam.position.y * 0.044);
  if (Math.abs(cam.near - near) > 0.04) {
    cam.near = near;
    cam.updateProjectionMatrix();
  }
  cam.updateMatrixWorld();
  $("#ships").hidden = (!real && view !== 0) || !$("#planned").hidden;
  animateHarbour(t, cam);
  if (pendingHover && $("#planned").hidden) {
    const hit = pick(pendingHover);
    pendingHover = null;
    preview.visible = !!hit;
    if (hit) {
      preview.position.copy(hit.position);
      preview.rotation.y = turnOf(hit);
    }
    canvas.style.cursor = hit ? "pointer" : "grab";
  }

  for (const item of tags) {
    const p = projected.copy(item.pos).project(cam);
    const hide =
      item.hide ||
      p.z > 1 ||
      p.z < 0 ||
      Math.abs(p.x) > 1 ||
      Math.abs(p.y) > 1 ||
      (!pins.includes(item) &&
        !item.el.matches(".sensor,.ship") &&
        (!$("#names").checked || !$("#planned").hidden));
    item.el.hidden = !!hide;
    if (!hide) {
      item.el.style.left = `${((p.x + 1) * innerWidth) / 2}px`;
      item.el.style.top = `${((1 - p.y) * innerHeight) / 2}px`;
    }
  }
  scene.fog.density =
    ((0.0005 + 0.00036 * skyLight.day.value) / scale) * Math.min(1, (215 * scale) / cam.position.y);
  r.render(scene, cam);
  camera.restore();
}
const projected = V(0, 0, 0);
r.setAnimationLoop(animate);

const pins = [tag("", 0, 0, 0, "sensor"), tag("", 0, 0, 0, "selected")];
const routeLine = group();
const track = new T.Mesh(
  new T.BufferGeometry(),
  new T.MeshBasicMaterial({
    color: 0x102e49,
    depthTest: false,
    transparent: true,
    opacity: 0.88,
  }),
);
track.renderOrder = 12;
routeLine.add(track);
const segments = new T.InstancedMesh(
  cylinder,
  new T.MeshBasicMaterial({
    color: 0x69ffdf,
    depthTest: false,
    transparent: true,
  }),
  70,
);
segments.renderOrder = 13;
segments.frustumCulled = false;
routeLine.add(segments);
function endPlan() {
  for (const pin of pins) pin.hide = true;
  routeLine.visible = false;
  $("#planned").hidden = true;
  $("#queuePanel").hidden = view !== 4 && view !== 5;
  $("#card").hidden = false;
}
endPlan();
$("#exitPlan").onclick = endPlan;
for (const button of all("#reset,[data-panel]")) button.addEventListener("click", endPlan);

function locations() {
  return [
    ...G.blocks.map((b) => ({
      name: b.name.trim(),
      point: V(b.x, 5, b.rowZ(2)),
    })),
    { name: "GATE", point: V(G.gate.x, 4, G.gate.portal) },
    ...port.berths.flatMap((b) =>
      [...new Set(b.ships)].map((s) => {
        const { x, z } = place(s.frame, s.x, 25);
        return { name: s.vessel, point: V(x, 13, z) };
      }),
    ),
    ...named(),
  ].sort((a, b) => b.name.length - a.name.length);
}
integrate((job) => {
  const places = locations();
  const ends = [job.origin, job.destination].map((value) =>
    places.find((l) => {
      const code = value.toUpperCase(),
        area = l.name.toUpperCase();
      return code === area || (code.startsWith(area) && /[-. /_:]/.test(code[area.length] || ""));
    }),
  );
  if (!ends.some(Boolean))
    return notice(
      "No se reconoce el origen ni el destino. Ponle a un bloque de Diseñar el nombre que usa tu TOS.",
    );
  closePanels();
  endPlan();
  follow(false);
  preview.visible = false;
  $("#card").hidden = true;
  $("#planned").hidden = false;
  $("#queuePanel").hidden = true;
  text($("#plannedId"), `${job.id} · ${job.container}`);
  text($("#plannedBerth"), berthText(job));
  text($("#plannedRoute"), `${job.origin} → ${job.destination}`);
  text(
    $("#plannedState"),
    (job.status || "Sin estado") +
      " · " +
      (ends[0] && ends[1]
        ? "Ubicación por zona"
        : ends[0]
          ? "Destino sin ubicar"
          : "Origen sin ubicar"),
  );
  ends.forEach((place, i) => {
    if (!place) return;
    const pin = pins[i];
    pin.el.textContent = `${i ? "Destino" : "Origen"} · ${place.name}`;
    pin.pos.copy(place.point);
    pin.pos.y += 13;
    pin.hide = false;
  });
  const a = ends.find(Boolean).point.clone(),
    b = (ends[1]?.point || a).clone();
  const center = a.clone().lerp(b, 0.5),
    distance = a.distanceTo(b);
  if (distance > 0) {
    const curve = new T.QuadraticBezierCurve3(
      a.add(V(0, 10, 0)),
      center.clone().add(V(0, 42, 0)),
      b.add(V(0, 10, 0)),
    );
    track.geometry.dispose();
    track.geometry = new T.TubeGeometry(curve, 64, 0.55, 6, false);
    const dash = new T.Object3D();
    segments.count = Math.min(70, Math.ceil(curve.getLength() / 4.6));
    for (let i = 0; i < segments.count; i++) {
      const p = curve.getPointAt(i / segments.count),
        q = curve.getPointAt((i + 0.63) / segments.count);
      dash.position.lerpVectors(p, q, 0.5);
      dash.scale.set(0.55, p.distanceTo(q), 0.55);
      dash.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize());
      dash.updateMatrix();
      segments.setMatrixAt(i, dash.matrix);
    }
    segments.instanceMatrix.needsUpdate = true;
    routeLine.visible = true;
  }
  const factor = Math.max(1, (distance + 20) / 72) * Math.max(1, 0.85 / cam.aspect);
  glide(center, V(28, 85, 62).multiplyScalar(factor));
});
checkUpdate();
