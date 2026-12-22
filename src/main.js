import "./styles.css";
import "./i18n/page.js"; // before any module that adds texts
import * as T from "three";
import { lang, languages, locale, setLanguage, t } from "./i18n/index.js";
import { phrase } from "./i18n/phrase.js";
import { berthText } from "./model/adapter.js";
import { callOf, currentCall, shipAt, shipOf, timesOf, visit } from "./model/calls.js";
import { laneUnit } from "./model/history.ts";
import { place } from "./model/motion.js";
import { findPlace, gate } from "./model/names.js";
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
import { fenceZ } from "./scene/ground.js";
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
import { lanes, updateBooms } from "./scene/sts.js";
import { animateHarbour } from "./scene/surroundings.js";
import { targetAt } from "./scene/targets.js";
import { updateTugs } from "./scene/tugs.js";
import { animateEntrance, trucks } from "./scene/vehicles.js";
import { walk } from "./scene/walk.js";
import { updateWake, water } from "./scene/water.js";
import { berthing } from "./ui/berthing.js";
import { board } from "./ui/board.js";
import { clock, tick } from "./ui/clock.js";
import { connected } from "./ui/connector.js";
import { $, all, notice, text, typing } from "./ui/dom.js";
import { editor } from "./ui/editor.js";
import { dropTracks, loadTracks, serverTime, updateFeed } from "./ui/feed.js";
import { finder } from "./ui/finder.js";
import { history } from "./ui/history.js";
import { integrate } from "./ui/integration.js";
import { real } from "./ui/live.js";
import { railPanel } from "./ui/railpanel.js";
import { setup } from "./ui/setup.js";
import { bollards, tag, tags } from "./ui/tags.js";
import { checkUpdate } from "./ui/update.js";

let inspected = null,
  flight = null,
  pendingHover = null,
  selected = busiest(Date.now() / 1000),
  view = "home",
  focus = null, // what the camera follows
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
// Centre of the selected container and of what the camera follows, updated on every frame.
const chosen = V(0, 0, 0),
  spot = V(0, 0, 0);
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
      if (focus) camera.set(true, spot, focus.over);
    }
  } else if (!camera.track(spot)) glide(spot, cam.position.clone().sub(ctrl.target));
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
// The camera goes to a target and moves with it, until it is out of sight.
const wide = (most = 1.75) => Math.max(1, Math.min(most, 1.25 / cam.aspect));
function follow(next) {
  const at = next.at();
  if (!at) return;
  unpin();
  view = "home";
  $("#labels").classList.remove("overview");
  focus = next;
  spot.copy(at);
  camera.set(true, spot, next.over);
  glide(spot, next.offset);
  showFocus();
}
function release() {
  focus = null;
  flight = null;
  camera.set(false, spot);
  showFocus();
}
function showFocus() {
  $("#focus").hidden = !focus;
  $("#railPanel").hidden = focus?.kind !== "rail";
  if (focus) text($("#focusName"), focus.name);
  const box = focus?.kind === "box";
  $("#follow").classList.toggle("active", box);
  $("#follow span").textContent = box ? t("Dejar de seguir") : t("Seguir contenedor");
}
// Seen from the side of the block that has fewer rows in front
const facing = () => {
  const b = !inspected?.carrier && G.blocks.find((b) => b.name.trim() === inspected?.area);
  if (!b) return V(15, 17, 30);
  const row = Math.abs((b.turn ? chosen.x : chosen.z) - b.lane) - 6.5,
    d = row > 1.5 * (b.rows - 1) ? b.dir : -b.dir;
  return V(15, 17, 30 * d).applyAxisAngle(V(0, 1, 0), b.frame.angle);
};
const followBox = () =>
  follow({
    kind: "box",
    get name() {
      return $("#number").textContent;
    },
    detail: () => $("#stage").textContent,
    at: () => chosen,
    offset: facing(),
    over: true,
  });
const followRtg = (block) =>
  follow({
    kind: "rtg",
    block,
    name: `RTG ${block.name.trim()}`,
    detail() {
      const s = stations.find((o) => o.block === block),
        l = lanes.find((o) => o.block === block);
      if (s) return `${phrase(s.state.stage)} · ${t("{n} en cola", { n: s.waiting })}`;
      return l ? t("Trabaja con la STS {id}", { id: l.id }) : t("Ordenando el bloque");
    },
    at: () => {
      const p = block.at(block.craneX, block.lane + block.dir * 6);
      return V(p.x, 5, p.z);
    },
    offset: V(46, 31, -block.dir * 60)
      .applyAxisAngle(V(0, 1, 0), block.frame.angle)
      .multiplyScalar(wide()),
  });
function followSts(index) {
  const { x, ship } = G.cranes[index],
    id = String(index + 1).padStart(2, "0"),
    lane = lanes.findIndex((l) => l.index === index),
    from = place(ship.frame, x + 58, 58),
    to = place(ship.frame, x, -4),
    at = V(to.x, 18, to.z);
  if (lane >= 0) selectLane(lane);
  $("#card").classList.add("fold");
  follow({
    kind: "sts",
    index,
    name: `STS ${id}`,
    detail() {
      const l = lanes[lane];
      if (!l) return t("Sin trabajo");
      if (l.waiting) return t("Esperando al buque");
      return `${l.served.vessel} · ${l.m.locked ? t("con carga") : t("en vacío")}`;
    },
    at: () => at,
    offset: V(from.x - to.x, 16, from.z - to.z).multiplyScalar(wide()),
  });
}
const followGate = () =>
  follow({
    kind: "gate",
    name: t("Puerta"),
    detail: () => t("Los camiones paran en el control y siguen hasta su bloque"),
    at: () => V(G.gate.x, 4, G.gate.portal + 4),
    offset: V(-46, 30, -108).multiplyScalar(wide()),
  });
const followRail = () =>
  follow({
    kind: "rail",
    name: t("Terminal de tren"),
    detail: () => `${G.rail.trackZ.length} ${G.rail.trackZ.length > 1 ? t("vías") : t("vía")}`,
    at: () => V((rail.state || railway.crane).x, 6, G.rail.trackZ[0] + 4),
    offset: V(-G.rail.dir * 46, 34, G.rail.legs[1] - 66 - G.rail.trackZ[0]).multiplyScalar(wide()),
  });
// Always from the water: from the bow along the front, and from the stern or the bow on the
// walls that look east or west.
const shipOffset = (ship, frame) => {
  const far = ship.length + 32;
  return (frame.angle ? V(Math.sign(frame.angle) * far, 90, 58) : V(58, 90, far)).multiplyScalar(
    Math.max(1, 1.35 / cam.aspect),
  );
};
const followShip = (vessel) => {
  const { ship } = vessel,
    berth = port.berths.find((b) => b.ships.includes(ship)),
    { call } = vessel.pose;
  follow({
    kind: "ship",
    vessel,
    name: `${visit(berth, call)} · ${ship.vessel}`,
    detail: () =>
      ({ arriving: t("Llegando"), leaving: t("Zarpando") })[vessel.pose?.state] ??
      t("Trabajando · sale a las {time}", {
        time: hour.format(timesOf(berth, call).etd * 1000),
      }),
    at() {
      if (!vessel.pose) return null;
      const { x, z } = place(vessel.pose, (ship.design.stern + ship.design.bow) / 2, 0);
      return V(x, 10, z);
    },
    offset: shipOffset(ship, berth.ship.frame),
  });
};
function followTruck({ rig, lane, station }) {
  follow({
    kind: "truck",
    name: lane === undefined ? t("Camión de calle") : t("Camión de la terminal"),
    detail: () =>
      lane === undefined
        ? t("Va a la RTG {id}", { id: stations[station].id })
        : t("Trabaja con la STS {id}", { id: lanes[lane].id }),
    at() {
      const p = trucks.poseOf(rig);
      return p && V(p.x, 2, p.z);
    },
    offset: V(24, 19, 34).multiplyScalar(wide(1.4)),
    over: true,
  });
}
const extent = Math.max(layout.quay / 620, -fenceZ / 424);
function viewpoint() {
  if (view === "above") {
    // Straight down, far enough to see the whole plot between the header and the lower bar
    const h = (-G.shore + 90) / Math.max(0.5, 1 - 150 / innerHeight),
      w = layout.quay + (G.side ? 130 : 60),
      z = (G.shore + 60) / 2,
      tan = Math.tan((cam.fov * Math.PI) / 360);
    return [G.side ? 30 : 0, Math.max(h, w / cam.aspect) / 2 / tan, z + 1, G.side ? 30 : 0, 0, z];
  }
  // Low over the water, off the bow of the ships
  if (view === "water") return [G.half * 0.45, 30, 215, -G.half * 0.12, 14, -30];
  // Room to the east for the ships that turn into Muelle 2.
  const more = G.berths.some((b) => b.frame.angle) ? 70 : 0,
    e = extent * (1 + (1.9 * more) / layout.quay);
  return [200 * e + more, 200 * e, 437 * e, more, 0, -153 * e];
}
// The whole terminal: the usual view, from above or from the water.
function setView(next) {
  view = next;
  unpin();
  release();
  for (const button of all("#ships button")) button.setAttribute("aria-pressed", "false");
  $("#labels").classList.toggle("overview", view === "above");
  $("#card").classList.add("fold");
  const [x, y, z, a, b, c] = viewpoint();
  const dest = V(a, b, c),
    offset = V(x, y, z).sub(dest);
  if (view === "home")
    offset.multiplyScalar(wide()).multiplyScalar(innerWidth / (innerWidth - docked()));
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
}
setView("home");
$("#focusExit").onclick = () => setView("home");
for (const button of all("[data-view]"))
  button.onclick = () => {
    closePanels();
    endPlan();
    setView(button.dataset.view);
  };
const zoom = (f) => {
  flight = null;
  cam.position.sub(ctrl.target).multiplyScalar(f).add(ctrl.target);
};
$("#plus").onclick = () => zoom(0.78);
$("#minus").onclick = () => zoom(1.28);
$("#reset").onclick = () => setView("home");
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement
        .requestFullscreen()
        .catch(() => notice(t("Pantalla completa no disponible")));
$("#expand").onclick = () => $("#card").classList.toggle("fold");
$("#follow").onclick = () => (focus?.kind === "box" ? release() : followBox());
const steps = walk(cam, ctrl, {
  ignored: (e) => typing(e) || !$("#editor").hidden,
  leave() {
    if (focus) release();
    flight = null;
  },
});
// Turning or zooming keeps the camera on the container. It only cancels a flight.
ctrl.addEventListener("start", () => {
  if (flight && focus) camera.set(true, spot, focus.over);
  flight = null;
});
$("#boxes").onchange = (e) => {
  storage.visible = e.target.checked;
  preview.visible = false;
  if (inspected && !storage.visible) selectLane(0);
  r.shadowMap.needsUpdate = true;
};
// Panels that share a button of the menu
const family = { jobs: ["jobs", "history"], berthing: ["berthing", "fleet"] },
  isOpen = (id) => (family[id] ?? [id]).some((p) => !$(`#${p}`).hidden);
for (const button of all("[data-panel]"))
  button.onclick = () => {
    const { panel: id } = button.dataset,
      open = button.closest("aside") ? true : !isOpen(id);
    closePanels();
    $(`#${id}`).hidden = !open;
    markMenu();
    if (open && id === "editor") refreshEditor();
    if (open && id === "history") log.open();
    if (open && id === "berthing") berths.open();
    if (open && id === "setup") assistant.enter();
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
    b.setAttribute("aria-expanded", String(isOpen(b.dataset.panel)));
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
  if (e.key !== "Escape") return;
  if (all("aside").every((a) => a.hidden) && focus) setView("home");
  closePanels();
};
for (let i = 0; i < flows.length; i++) $(".strip").append(document.createElement("i"));
const bars = all(".strip i");
for (const b of all("#closeJobs,[data-close],#closeView")) b.onclick = () => closePanels();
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
  l.berthCell.dataset.field = t("Atraque");
  l.berthCell.textContent = "—";
  l.row.onclick = () => {
    if (i < lanes.length) {
      selectLane(i, true);
      return;
    }
    endPlan();
    closePanels();
    followRtg(l.block);
  };
}
function selectLane(i, track = false) {
  endPlan();
  inspected = null;
  selected = i;
  closePanels(true);
  if (!lanes[i]) return $("#card").classList.remove("static");
  $("#card").classList.remove("fold", "static");
  chosen.copy(lanes[i].load.position);
  if (track) followBox();
  else if (focus) release();
}
const hour = new Intl.DateTimeFormat(locale, {
  timeZone: zone,
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});
const states = {
  arriving: ` · ${t("llegando")}`,
  leaving: ` · ${t("zarpando")}`,
  moored: "",
  due: `${t("a las")} `,
};
for (const berth of port.berths) {
  const { ship } = berth,
    b = document.createElement("button");
  berth.button = b;
  b.onclick = () => {
    endPlan();
    closePanels();
    const vessel = vessels.find((v) => v.pose && berth.ships.includes(v.ship));
    if (vessel) {
      setView("home");
      followShip(vessel);
    } else {
      setView("home");
      const { x, z } = place(ship.frame, ship.x, 0);
      glide(V(x, 10, z), shipOffset(ship, ship.frame));
    }
    b.setAttribute("aria-pressed", "true");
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
      state = pose ? states[pose.state] : ` · ${innerWidth < 720 ? "" : states.due}${next}`;
    text(berth.button, visit(berth, call) + name + state);
    const title = `${vessel} · ${phrase(berth.ship.quay)}`;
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
  const hit = ray.intersectObjects(candidates, false)[0],
    target = targetAt(ray);
  // What is already in view lets the click through to the trucks and containers inside.
  const same =
    target?.kind === focus?.kind &&
    ["index", "block", "vessel"].every((k) => target?.[k] === focus?.[k]);
  if (target && !same && !(hit?.distance < target.distance)) return { target };
  if (!hit) return;
  const { object } = hit;
  if (trucks.meshes.includes(object)) {
    const truck = trucks.ownerOf(object, hit.instanceId);
    return truck && { vehicle: truck, point: hit.point };
  }
  // From afar a click on the deck is for the ship.
  const carrier = carrierOf(object);
  if (carrier && hit.distance > 160 && focus?.vessel !== carrier)
    return { target: { kind: "ship", vessel: carrier, point: hit.point } };
  return boxOf(object, hit.instanceId, carrier);
}
const carrierOf = (object) => afloat().find((v) => v.cargo === object.parent);
// The container that a mesh draws, on its own or as one of its instances
function boxOf(object, instance, carrier) {
  if (object.userData.cycle !== undefined)
    return {
      lane: object.userData.lane,
      cycle: object.userData.cycle,
      position: object.position,
      rotation: object.rotation,
    };
  if (object.userData.details) return object.userData.details;
  const item = object.userData.inventory?.[instance];
  if (item && carrier)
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
  hint.hide = true;
  preview.visible = false;
  pendingHover = null;
});
canvas.addEventListener("pointermove", (e) => {
  if (e.buttons || e.pointerType === "touch") return;
  pendingHover = e;
});
canvas.addEventListener("pointerleave", () => {
  pendingHover = null;
  hint.hide = true;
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
  if (hit.target) return go(hit.target);
  if (hit.vehicle) return followTruck(hit.vehicle);
  choose(hit);
});
function choose(hit) {
  if (hit.lane !== undefined) {
    const l = lanes[hit.lane];
    l.track = hit.cycle;
    l.load = l.cargo.get(hit.cycle);
    l.hold = true;
    selectLane(hit.lane, true);
    return;
  }
  inspected = hit;
  selected = -1;
  chosen.copy(hit.position);
  if (focus?.kind === "box") release();
  $("#card").classList.remove("fold");
  $("#card").classList.add("static");
  // On a truck it is on the move.
  if (hit.truck) followBox();
}
// Every container in sight, with where it is and how to go to it
function* containers() {
  const open = (object, i, carrier) => () => {
    endPlan();
    closePanels(true);
    choose(boxOf(object, i, carrier));
    if (inspected) followBox();
  };
  // Orders of the TOS, with the numbers it sent
  for (const job of orders()) yield [job.container, () => `TOS · ${job.id}`, () => locate(job)];
  for (const l of lanes)
    for (const [cycle, object] of l.cargo)
      if (object.visible) yield [laneUnit(cycle, l.index), () => `STS-${l.id}`, open(object)];
  for (const object of pickables)
    if (object.visible && object.userData.details) {
      const { n, area } = object.userData.details;
      yield [n, () => phrase(area), open(object)];
    }
  const stores = storage.visible
    ? [...storage.children, ...afloat().flatMap((v) => v.cargo.children)]
    : [];
  for (const object of [...stores, ...(railway?.meshes ?? [])]) {
    const items = object.userData.inventory ?? [],
      carrier = carrierOf(object);
    for (let i = 0; i < Math.min(items.length, object.count); i++) {
      const { n, area, place } = items[i],
        where = () => (carrier ? carrier.ship.vessel : phrase(area ?? place ?? ""));
      yield [n, where, open(object, i, carrier)];
    }
  }
}
finder(containers);
canvas.ondblclick = (e) => {
  if (pick(e)?.position) followBox();
};
function go({ kind, index, block, vessel }) {
  if (kind === "sts") followSts(index);
  else if (kind === "rtg") followRtg(block);
  else if (kind === "gate") followGate();
  else if (kind === "rail") followRail();
  else followShip(vessel);
  $("#card").classList.add("fold");
}
const nameOf = ({ kind, index, block, vessel }) =>
  ({
    sts: () => `STS ${String(index + 1).padStart(2, "0")}`,
    rtg: () => `RTG ${block.name.trim()}`,
    gate: () => t("Puerta"),
    rail: () => t("Terminal de tren"),
    ship: () => vessel.ship.vessel,
  })[kind]();
const turnOf = (load) => load.rotation?.y || load.angle || load.carrier?.pose?.angle || 0;
function showInventory(item) {
  const { position: p, n, area, tier, vessel } = item;
  text(
    $("#job"),
    item.truck
      ? t("Recepción · 40 pies")
      : vessel
        ? t("A bordo · 40 pies")
        : t("En patio · 40 pies"),
  );
  text($("#number"), code(n));
  text($("#route"), `${lines[n % 8]} · ${phrase(area)}`);
  text($("#stage"), t("Nivel {tier}", { tier }));
  text($("#unit"), `X ${p.x.toFixed(1)} · Z ${p.z.toFixed(1)}`);
}
const rail = railPanel((manual) => {
  if (focus?.kind !== "rail") return;
  glide(spot, manual ? V(G.rail.dir * -10, 17, -34) : focus.offset);
});
$("#railCab").onclick = () => {
  const c = rail.state || railway.crane;
  glide(V(c.x, 2, c.z), V(0.1, 15, 9));
};
const updateBoard = board((ship) => {
  if (!ship.hull) return notice(t("No hay posición de {name}.", { name: ship.name }));
  closePanels(true);
  endPlan();
  setView("home");
  $("#card").classList.add("fold");
  const [to, offset] = real
    ? sight(ship.hull, ship.name)
    : [V(ship.hull.at.x, 10, ship.hull.at.z), V(58, 90, ship.hull.length + 32)];
  glide(to, offset.multiplyScalar(Math.max(1, 1.35 / cam.aspect)));
});
if (real) {
  document.body.classList.add("real");
  $("#ships").textContent = t("Barcos reales · patio simulado");
  $("#clock").title = t("Hora de {zone}", { zone });
  $("#fleetNote").append(` ${t("El patio, las grúas y los camiones son simulados.")}`);
  $("#fleet").hidden = !beside();
  markMenu();
  setView("home");
}
const refreshEditor = editor(layout, notice, () => {
  closePanels();
  assistant?.back();
});
const assistant =
  !__DEMO__ && connected
    ? setup(layout, (panel) => {
        closePanels();
        if (panel) $(`#${panel}`).hidden = false;
        if (panel === "editor") refreshEditor();
        markMenu();
      })
    : null;
for (const [id, name] of Object.entries(languages))
  $("#language").add(new Option(name, id, id === lang, id === lang));
$("#language").onchange = (e) => setLanguage(e.target.value);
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
  setView("home");
  if (moment === "work" && etb < now && now < etd) {
    if (clock.window) log.live();
    closePanels();
  } else {
    const at = { in: etb - 110, work: (etb + etd) / 2, out: etd - 20 }[moment];
    log.replay(at, [at - 400, at + 900], t("Previsto · {visit}", { visit: call.visit }));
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
  `${(real ? G.cranes : lanes).length} STS · ${gantries.length} RTG${railway ? ` · ${t("1 grúa de tren")}` : ""}`,
);
{
  const t = Date.now() / 1000;
  lanes.forEach((l, i) => updateLane(l, i, t, selected));
}
const stowText = ({ bay }, { row, tier, load, tonnes }) =>
  t("Bahía {bay} · Fila {row} · Nivel {tier} · {mass} t", {
    bay: String(bay).padStart(2, "0"),
    row: ["04", "02", "00"][row],
    tier: 80 + tier * 2,
    mass: (load ? "VGM " : "") + tonnes,
  });
let prev = 0;
const covered = () => ["#editor", "#setup"].some((id) => !$(id).hidden);
function animate(now) {
  // Nothing moves behind the drawing board or the assistant, which cover the screen.
  if (now - prev < (software ? 125 : 24) || (prev && covered())) return;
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
  updateBooms(t);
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
        phrase("Recepción"),
        s.number || "—",
        s.number ? lines[s.line] : "—",
        phrase("Puerta"),
        s.id,
        `RTG-${s.id}`,
        phrase(o.s >= 61 ? "Completada" : "En curso"),
        phrase(o.stage),
      ];
      s.cells.forEach((c, j) => text(c, data[j]));
    }
    s.row.classList.toggle("active", focus?.block === s.block);
    s.point.hide = focus?.block !== s.block;
  }
  if (
    inspected?.rotation &&
    !pickables.some((m) => m.visible && m.userData.details === inspected)
  ) {
    inspected = null;
    selected = 0;
    $("#card").classList.remove("static");
    if (focus?.kind === "box") release();
  }
  // A container on board travels with its ship, until it is out of sight.
  if (inspected?.carrier) {
    if (inspected.carrier.pose)
      inspected.position.copy(aboard(inspected.carrier, inspected.onDeck));
    else {
      inspected = null;
      selected = 0;
      $("#card").classList.remove("static");
      if (focus?.kind === "box") release();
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
      for (const f of ["type", "status", "stage"]) l.order[f] = phrase(l.order[f]);
      text(l.berthCell, berthText(l.served));
      fields.forEach((field, k) => text(l.cells[k], l.order[field]));
    }
    l.row.classList.toggle("active", !focus?.block && selected === i);
    l.tag.hide = view === "above" && innerWidth < 1000 && i !== selected;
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
    text($("#grip"), phrase(l.m.locked ? "Con carga" : "En vacío"));
    text($("#stsName"), `STS-${l.id}`);
    const order = l.order,
      job = jobAt(l.track, l.calls);
    text($("#berth"), berthText(l.served));
    text($("#job"), `${order.type} / ${order.id}`);
    text($("#number"), order.container);
    text($("#route"), `${order.operator} · ${order.origin} → ${order.destination}`);
    text($("#stow"), stowText(l.crane, job));
    text($("#stage"), order.stage);
    text($("#unit"), order.equipment);
    bars.forEach((b, k) => b.classList.toggle("done", k <= phase));
  }
  trucks.commit();
  for (const b of bollards) b.hide = focus?.kind !== "sts" && focus?.kind !== "ship";
  for (const b of [...G.blocks, ...G.zones]) b.tag.hide = view !== "above" || innerWidth < 800;
  if (inspected) showInventory(inspected);
  const load = inspected || lanes[selected]?.load || { position: chosen };
  chosen.copy(load.position);
  outline.visible = highlight.visible =
    $("#planned").hidden && Boolean(inspected || lanes[selected]);
  outline.rotation.y = highlight.rotation.y = turnOf(load);
  outline.position.copy(chosen);
  highlight.position.copy(chosen);
  if (focus) {
    const at = focus.at();
    if (at) {
      spot.copy(at);
      text($("#focusName"), focus.name);
      text($("#focusDetail"), focus.detail());
    } else release();
  }
  steps(dt);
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
  // The list of ships gives way to what the camera follows, unless both fit.
  $("#ships").hidden =
    (!real && (view !== "home" || (focus && (focus.kind !== "ship" || innerWidth <= 1000)))) ||
    !$("#planned").hidden;
  animateHarbour(t, cam);
  if (pendingHover && $("#planned").hidden) {
    const hit = pick(pendingHover);
    pendingHover = null;
    preview.visible = Boolean(hit?.position);
    hint.hide = !hit?.target && !hit?.vehicle;
    if (!hint.hide) {
      hint.pos.copy((hit.target ?? hit).point);
      hint.el.textContent = hit.target ? nameOf(hit.target) : phrase("Camión");
    }
    if (hit?.position) {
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
        item !== hint &&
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
  // Without a graphics card not every frame draws the shadows. After one that does, three.js
  // takes the instances as uploaded, and the trucks would stay a frame behind their loads.
  r.info.render.frame++;
  camera.restore();
}
const projected = V(0, 0, 0);
r.setAnimationLoop(animate);

const pins = [tag("", 0, 0, 0, "sensor"), tag("", 0, 0, 0, "selected")];
// Name of the machine under the pointer
const hint = tag("", 0, 0, 0);
hint.hide = true;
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
  $("#card").hidden = false;
}
endPlan();
$("#exitPlan").onclick = endPlan;
for (const button of all("#reset,[data-panel]")) button.addEventListener("click", endPlan);

function locations() {
  return [
    ...G.blocks.map((b) => {
      const { x, z } = b.at(b.x, b.rowZ(2));
      return { name: b.name.trim(), point: V(x, 5, z) };
    }),
    ...G.zones.map((o) => ({ name: o.name.trim(), point: V(o.x, 5, o.z) })),
    ...[gate, "GATE"].map((name) => ({ name, point: V(G.gate.x, 4, G.gate.portal) })),
    ...port.berths.flatMap((b) =>
      [...new Set(b.ships)].map((s) => {
        const { x, z } = place(s.frame, s.x, 25);
        return { name: s.vessel, point: V(x, 13, z) };
      }),
    ),
    ...named(),
  ].sort((a, b) => b.name.length - a.name.length);
}
function locate(job) {
  const places = locations();
  const ends = [job.origin, job.destination].map((value) => findPlace(value, places));
  if (!ends.some(Boolean))
    return notice(
      t(
        "No se reconoce el origen ni el destino. Ponle a un bloque de Diseñar el nombre que usa tu TOS.",
      ),
    );
  closePanels();
  endPlan();
  release();
  preview.visible = false;
  $("#card").hidden = true;
  $("#planned").hidden = false;
  text($("#plannedId"), `${job.id} · ${job.container}`);
  text($("#plannedBerth"), berthText(job));
  text($("#plannedRoute"), `${phrase(job.origin)} → ${phrase(job.destination)}`);
  text(
    $("#plannedState"),
    (phrase(job.status) || t("Sin estado")) +
      " · " +
      (ends[0] && ends[1]
        ? t("Ubicación por zona")
        : ends[0]
          ? t("Destino sin ubicar")
          : t("Origen sin ubicar")),
  );
  ends.forEach((place, i) => {
    if (!place) return;
    const pin = pins[i];
    pin.el.textContent = `${i ? t("Destino") : t("Origen")} · ${place.name}`;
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
}
const orders = integrate(locate);
checkUpdate();
if (!real) notice(t("Pulsa una grúa, un barco, un camión o la puerta para seguirlo."));
