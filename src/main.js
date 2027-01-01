import "./styles.css";
import "./i18n/page.js"; // before any module that adds texts
import * as T from "three";
import { lang, languages, locale, setLanguage, t } from "./i18n/index.js";
import { phrase } from "./i18n/phrase.js";
import { berthText } from "./model/adapter.js";
import { callOf, currentCall, share, shipAt, shipOf, timesOf, visit } from "./model/calls.js";
import { fleet } from "./model/carriers.js";
import { laneMate, laneUnit } from "./model/history.ts";
import { classAt, classes } from "./model/imo.js";
import { refused } from "./model/layout.js";
import { makerNames } from "./model/makers.js";
import { place } from "./model/motion.js";
import { findPlace, known } from "./model/names.js";
import { pace } from "./model/pace.js";
import { isCold, plug, plugAt, plugNames } from "./model/reefer.js";
import { sharpness } from "./model/sharpness.js";
import {
  spanOf as callSpan,
  clocks,
  colors,
  craneKind,
  cycleSeconds,
  flows,
  jobAt,
  jobOrder,
  laneFeet,
  liftsOf,
  lines,
  machineOf,
  mph,
  round,
  splitAt,
  stsAt,
  unitText,
  yardCrane,
} from "./model/sim.js";
import { bayText, long, longOf, sizeOf } from "./model/sizes.js";
import { above } from "./model/stack.js";
import { headAt } from "./model/traintrip.js";
import { waitsOf } from "./model/waits.js";
import { gantries } from "./scene/blocks.js";
import { storage } from "./scene/containers.js";
import { aimShadow, updateLighting } from "./scene/daylight.js";
import { fenceZ } from "./scene/ground.js";
import { cylinder, group, hex } from "./scene/kit.js";
import { limits, mark, updateLimits } from "./scene/limits.js";
import { ownColours } from "./scene/makers/colores.js";
import { camera } from "./scene/obstacles.js";
import { updateLane } from "./scene/operations.js";
import { motion } from "./scene/orbit.js";
import { commitOutsiders, outside, typeNames, unitAt } from "./scene/outsiders.js";
import { G, layout, port, scale, traffic } from "./scene/plan.js";
import { railway } from "./scene/rail.js";
import { named, afloat as realAfloat, sight, unpin, updateReal } from "./scene/realships.js";
import { updateReefers } from "./scene/reefers.js";
import { updateIdle } from "./scene/rtg.js";
import { highlight, outline, pickables, preview, stations } from "./scene/selection.js";
import { aboard, updateShips, vessels } from "./scene/ships.js";
import { drawSignals, listen, signals } from "./scene/signal.js";
import { cam, ctrl, r, scene, skyLight, software, V, zone } from "./scene/stage.js";
import { lanes, updateBooms } from "./scene/sts.js";
import { animateHarbour } from "./scene/surroundings.js";
import { targetAt } from "./scene/targets.js";
import { updateTugs } from "./scene/tugs.js";
import { animateEntrance, fleets, trucks } from "./scene/vehicles.js";
import { walk } from "./scene/walk.js";
import { drift, updateWake, water } from "./scene/water.js";
import { berthing } from "./ui/berthing.js";
import { board } from "./ui/board.js";
import { cargo } from "./ui/cargo.js";
import { clock, serverNow, serverTime, tick } from "./ui/clock.js";
import { connected } from "./ui/connector.js";
import { $, all, icon, make, notice, text, typing } from "./ui/dom.js";
import { editor } from "./ui/editor.js";
import { dropMarkers, stateOf, units, updateFeed } from "./ui/feed.js";
import { finder } from "./ui/finder.js";
import { guide } from "./ui/guide.js";
import { history } from "./ui/history.js";
import { integrate } from "./ui/integration.js";
import { leaving } from "./ui/leaving.js";
import { again, plan as common, real, renewing } from "./ui/live.js";
import { fill, filters } from "./ui/moves.js";
import { railPanel } from "./ui/railpanel.js";
import { ride } from "./ui/ride.js";
import { setup } from "./ui/setup.js";
import { kmh, signalList } from "./ui/signals.js";
import { bollards, tag, tags } from "./ui/tags.js";
import { timeline } from "./ui/timeline.js";
import { trainBoard } from "./ui/trainboard.js";
import { checkUpdate } from "./ui/update.js";
import { waits } from "./ui/waits.js";

let inspected = null,
  flight = null,
  pendingHover = null, // movement of the pointer that animate() has not looked at yet
  hovered = null, // what is under the pointer, with `event`, `hit` and the ms at which it was found
  selected = busiest(serverNow()),
  view = "home",
  focus = null, // what the camera follows
  learnt = null, // marks a step of the card that teaches how to move around
  prevFrame = false,
  shade = false; // whether this frame asks for the shadows
// The lane at work that is nearest to the middle
function busiest(t) {
  const middle = Math.floor(lanes.length / 2),
    // Whether its crane has a job in the cycle of t, in UTC seconds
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
// Starts a flight of 0.85 s to look at `to` from `offset` metres away. `to` is not copied, so a
// flight to `spot` ends where it has got to meanwhile.
function glide(to, offset) {
  flight = {
    start: performance.now(),
    from: cam.position.clone(),
    target: ctrl.target.clone(),
    to,
    offset,
  };
}
// On every frame, with `now` in ms. It goes on with the flight or, when there is none, moves the
// camera as much as what it follows. If `spot` jumps more than 25 m, it flies to it.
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
  } else {
    const own = cam.position.clone();
    if (!camera.track(spot)) glide(spot, own.sub(ctrl.target));
  }
}
// Ends a flight where it is. What was followed is followed from there.
function land() {
  if (flight && focus) camera.set(true, spot, focus.over);
  flight = null;
}
// The list of ships, or that of trains, stays next to the scene when both fit.
const beside = () => innerWidth >= 1280,
  isList = (e) => ["fleet", "trains", "leaves"].includes(e.id),
  // Pixels that the list takes from the scene while it is open next to it, or 0
  docked = () => {
    const list = beside() && all("aside").find((e) => isList(e) && !e.hidden);
    return list ? list.offsetWidth + 16 : 0;
  };
// The scene keeps its centre in the part that the list leaves free.
// A frame that has not been shown yet measures nothing.
function dock() {
  const w = innerWidth || 1280,
    h = innerHeight || 720;
  cam.setViewOffset(w, h, docked() / 2, 0, w, h);
}
let sharp = Math.min(1.6, devicePixelRatio);
const sharpen = sharpness(sharp);
// On load and when the window changes size. dock() also leaves the projection up to date.
function resize() {
  cam.aspect = innerWidth / innerHeight;
  dock();
  r.setPixelRatio(sharp);
  r.setSize(innerWidth, innerHeight);
}
resize();
window.onresize = resize;
// How many times farther the camera goes on a narrow screen, up to `most`
const wide = (most = 1.75) => Math.max(1, Math.min(most, 1.25 / cam.aspect));
// The camera goes to a target and moves with it, until it is out of sight. `next` has its kind,
// name and detail(), its point in at(), or null when it has gone, the `offset` of the camera in
// metres and the `over` of camera.set(). animate() calls the functions on every frame.
function follow(next) {
  const at = next.at();
  if (!at) return;
  unpin();
  view = "home";
  $("#labels").classList.remove("overview");
  focus = next;
  spot.copy(at);
  camera.set(true, spot, next.over);
  // A ship is seen from its side, also between the cranes. For the rest that camera.set() does not
  // raise the camera, it starts over what is in between.
  glide(spot, next.over || next.kind === "ship" ? next.offset : camera.above(spot, next.offset));
  showFocus();
  learnt?.("follow");
}
// Stops following, and also any flight. The camera stays where it is.
function release() {
  focus = null;
  flight = null;
  camera.set(false, spot);
  showFocus();
}
// The same, folding the card and unmarking the ships
function letGo() {
  release();
  for (const button of all("#ships > button, #shipList > button"))
    button.setAttribute("aria-pressed", "false");
  $("#card").classList.add("fold");
}
// The bar of what is followed, the panel of the rail crane and the button of the card. Call it
// after a change of `focus`. animate() writes the detail.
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
// Follows the container of the card: the one that was chosen or the one of the selected crane
const followBox = () =>
  follow({
    kind: "box",
    // Its number as the card has it: the selected crane goes on to another container
    get name() {
      return $("#number").textContent;
    },
    // Its stage with a quay crane, or else its tier, which the ones on the train do not have
    detail: () => $("#stage").textContent,
    // Always the same vector, which animate() moves
    at: () => chosen,
    offset: facing(),
    over: true,
  });
// The yard crane of a block, by its name: RTG A03, or ASC A03
const craneName = (block) => yardCrane(block).replace("-", " ");
// Follows the yard crane of a block, seen from the side of its truck lane
const followRtg = (block) =>
  follow({
    kind: "rtg",
    block,
    name: craneName(block),
    // What it does for the road trucks, with how many wait, or which quay crane it works with
    detail() {
      const s = stations.find((o) => o.block === block),
        l = lanes.find((o) => o.block === block);
      if (s) return `${phrase(s.state.stage)}, ${t("{n} en cola", { n: s.waiting })}`;
      return l ? t("Trabaja con la STS {id}", { id: l.id }) : t("Ordenando el bloque");
    },
    // Over the first row of its block, at the bay where the crane is now
    at: () => {
      const p = block.at(block.craneX, block.lane + block.dir * 6);
      return V(p.x, 5, p.z);
    },
    offset: V(46, 31, -block.dir * 60)
      .applyAxisAngle(V(0, 1, 0), block.frame.angle)
      .multiplyScalar(wide()),
  });
// Follows a quay crane, by its place in G.cranes, from the water and 58 m to one side. If it has
// trucks it is also the selected one, and the card folds to leave it in sight.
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
    // What it is doing now. A crane without trucks has no lane and no work.
    detail() {
      const l = lanes[lane];
      if (!l) return t("Sin trabajo");
      if (l.waiting) return phrase(l.waiting);
      // A wait takes some minutes at the most.
      const held = waitsOf(traffic.cranes[index], clock.time, clock.time + 600).find(
        (w) => w.from <= clock.time,
      );
      if (held) return `${l.served.vessel}, ${held.agv ? t("espera un AGV") : t("parada")}`;
      return `${l.served.vessel}, ${l.m.locked ? t("con carga") : t("en vacío")}`;
    },
    // It only goes 3 m along its quay, so the camera stays still and its travel is seen.
    at: () => at,
    offset: V(from.x - to.x, 16, from.z - to.z).multiplyScalar(wide()),
  });
}
// The name of a gate by its place in G.gates, in Spanish and with its number only when there are more
const gateName = (index) => (G.gates.length > 1 ? `Puerta ${index + 1}` : "Puerta");
// The camera on a gate, from outside the fence
const followGate = (index) =>
  follow({
    kind: "gate",
    index,
    name: phrase(gateName(index)),
    // It is always the same.
    detail: () => t("Los camiones paran en el control y siguen hasta su bloque"),
    // So is its place, 4 m over the ground.
    at: () => V(G.gates[index].x, 4, G.gate.portal + 4),
    offset: V(-46, 30, -108).multiplyScalar(wide()),
  });
// Follows the rail crane, from the land side. showFocus() opens its panel.
const followRail = () =>
  follow({
    kind: "rail",
    name: t("Terminal de tren"),
    // How many tracks there are
    detail: () => `${G.rail.trackZ.length} ${G.rail.trackZ.length > 1 ? t("vías") : t("vía")}`,
    // Where the crane is along the tracks, by hand or on its own
    at: () => V((rail.state || railway.crane).x, 6, G.rail.trackZ[0] + 4),
    offset: V(-G.rail.dir * 46, 34, G.rail.legs[1] - 66 - G.rail.trackZ[0]).multiplyScalar(wide()),
  });
// Follows a train of the scene, by its `turn`: the first wagons after the end that comes in first. One that
// is still on its way is seen there, and for the rest it says so.
const followTrain = (train) => {
  const { turn, state, operator, name, far } = train;
  const at = () => {
    const pose = turn === undefined ? null : headAt(G.rail, turn, clock.time);
    return pose && V(pose.x + G.rail.dir * 25, 4, pose.z);
  };
  // The list of the demo would cover the message.
  $("#shipList")?.hidePopover();
  if (!at() && turn !== undefined && far !== undefined) return travel.open(train, clock.time);
  if (!at())
    return notice(
      state === "Prevista" && turn !== undefined
        ? t("Ese tren aún no ha salido.")
        : t("Ese tren no está en la escena."),
    );
  endPlan();
  closePanels(true);
  setView("home");
  $("#card").classList.add("fold");
  follow({
    kind: "train",
    name: `${operator} ${name}`,
    detail: () => phrase(state),
    at,
    offset: V(-G.rail.dir * 46, 34, G.rail.legs[1] - 66 - G.rail.trackZ[0]).multiplyScalar(wide()),
  });
};
// Always from the water: from the bow along the front, and from the end nearer to the open sea on
// the quays that turn away from it.
const shipOffset = (ship, { angle }) => {
  const aside = Math.sin(angle) > 1e-9 ? -58 : 58,
    { x, z } = place({ x: 0, z: 0, angle }, aside, ship.length + 32);
  return V(x, 90, z).multiplyScalar(Math.max(1, 1.35 / cam.aspect));
};
// Follows a simulated ship. `vessel` is one of `vessels` and has to be in sight, with its pose.
const followShip = (vessel) => {
  const { ship } = vessel,
    berth = port.berths.find((b) => b.ships.includes(ship)),
    { call } = vessel.pose;
  follow({
    kind: "ship",
    vessel,
    name: `${visit(berth, call)}, ${ship.vessel}`,
    // On its way in or out, or the hour at which it leaves
    detail: () =>
      ({ arriving: t("Llegando"), leaving: t("Zarpando") })[vessel.pose?.state] ??
      t("Trabajando, sale a las {time}", {
        time: hour.format(timesOf(berth, call).etd * 1000),
      }),
    // The middle of its hull, or null once it has gone, and then animate() lets go of it
    at() {
      if (!vessel.pose) return null;
      const { x, z } = place(vessel.pose, (ship.design.stern + ship.design.bow) / 2, 0);
      return V(x, 10, z);
    },
    offset: shipOffset(ship, berth.ship.frame),
  });
};
// Name of the shuttles or the AGV of a lane and who made them, or undefined when they are trucks or
// come by road
const machineName = (lane) => {
  const kind = fleet[lanes[lane]?.carrier];
  return kind && `${kind.name} ${makerNames[G.plan.carrier.maker]}`;
};
// Follows a truck as ownerOf() gives it: its `rig` for poseOf() and an index, in `lanes` when it
// is of the terminal, or in `stations` when it comes by road. `name` is that of the list of signals.
function followTruck({ rig, lane, station }, name) {
  // Place of the truck now, with its load, or nothing once it is off the terminal
  const pose = () => (lane === undefined ? trucks : lanes[lane].fleet).poseOf(rig),
    // Whether one of the terminal has a container on any of its trailers
    laden = () => pose()?.load ?? pose()?.rear?.load;
  follow({
    kind: "truck",
    name:
      name ??
      (lane === undefined
        ? t("Camión de calle")
        : (machineName(lane) ?? t("Camión de la terminal"))),
    // The yard crane that it goes to, or the quay crane that it works with
    detail: () =>
      lane === undefined
        ? t("Va a la {crane}", { crane: craneName(stations[station].block) })
        : `${t("Trabaja con la STS {id}", { id: lanes[lane].id })}, ${laden() ? t("con carga") : t("en vacío")}`,
    // Without a pose it is out of sight, and animate() lets go of it.
    at() {
      const p = pose();
      // Half way up a shuttle, or at the height of the wheels of any other
      return p && V(p.x, p.type === "shuttle" ? 5 : 2, p.z);
    },
    offset: V(24, 19, 34).multiplyScalar(wide(1.4)),
    over: true,
  });
}
// Follows a unit whose position comes from outside
const followUnit = (u) =>
  follow({
    kind: "unit",
    name: u.id,
    // Its type, its speed, its load and the state of its signal
    detail: () =>
      [t(typeNames[u.type] ?? "Equipo externo"), kmh(u.speed), u.load, stateOf(u)]
        .filter(Boolean)
        .join(", "),
    // Once it has gone, animate() lets go of it.
    at: () => (units.get(u.id) === u ? V(u.pose.x, Math.min(u.top / 2, 12), u.pose.z) : null),
    offset: V(24, 19, 34).multiplyScalar(wide(1.4) * (u.size ?? 1)),
    over: true,
  });
const updateSignals = signalList((u) => {
  endPlan();
  closePanels();
  if (u.lane) followTruck({ rig: u.rig, lane: lanes.indexOf(u.lane) }, u.name);
  else followUnit(u);
});
const extent = Math.max(layout.quay / 620, -fenceZ / 560);
// Place of the camera and point where it looks for the present `view`, as six numbers in metres.
// From above it needs the aspect of the camera, which resize() sets.
function viewpoint() {
  if (view === "above") {
    // Straight down, far enough to see the whole plot between the header and the lower bar
    const h = (-G.shore + 90) / Math.max(0.5, 1 - 218 / innerHeight),
      w = layout.quay + (G.side ? 130 : 60),
      z = (G.shore + 60) / 2,
      tan = Math.tan((cam.fov * Math.PI) / 360);
    return [G.side ? 30 : 0, Math.max(h, w / cam.aspect) / 2 / tan, z + 1, G.side ? 30 : 0, 0, z];
  }
  // Low over the water, off the bow of the ships
  if (view === "water") return [G.half * 0.45, 30, 215, -G.half * 0.12, 14, -30];
  // Room to the east for the ships that turn into a quay at an angle.
  const more = G.berths.some((b) => b.frame.angle) ? 70 : 0,
    e = extent * (1 + (1.9 * more) / layout.quay);
  return [200 * e + more, 250 * e, 437 * e, more, 0, -153 * e];
}
// The whole terminal: the usual view, from above or from the water. It stops following, folds the
// card and unmarks the ships. The first time, before any frame, it does not fly.
function setView(next) {
  view = next;
  unpin();
  letGo();
  $("#labels").classList.toggle("overview", view === "above");
  const [x, y, z, a, b, c] = viewpoint();
  const dest = V(a, b, c),
    offset = V(x, y, z).sub(dest);
  if (view === "home")
    offset.multiplyScalar(wide()).multiplyScalar(innerWidth / (innerWidth - docked()) || 1);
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
// The camera stays by what it was following.
$("#focusExit").onclick = letGo;
for (const button of all("[data-view]"))
  button.onclick = () => {
    // The usual view, from above or from the water. The settings close to leave the scene in sight.
    closePanels();
    endPlan();
    setView(button.dataset.view);
  };
// Takes the camera to f times its distance, at once. It ends a flight where it is, but does not
// leave what it follows. The next ctrl.update() keeps it within the limits.
const zoom = (f) => {
  land();
  cam.position.sub(ctrl.target).multiplyScalar(f).add(ctrl.target);
};
// One step closer
$("#plus").onclick = () => zoom(0.78);
// and the same step back
$("#minus").onclick = () => zoom(1.28);
// The usual view. Another listener, near the end of this file, ends the route of an order.
$("#reset").onclick = () => setView("home");
// In and out of full screen, which the browser may refuse
$("#full").onclick = async () => {
  try {
    // Some phones do not even have the function.
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    notice(t("Pantalla completa no disponible"));
  }
};
// Whether the card is open. Folded, it has a container that perhaps nobody has chosen.
const opened = () => !$("#card").classList.contains("fold");
// Folds the card, or opens it again
$("#expand").onclick = () => $("#card").classList.toggle("fold");
// Follows the container of the card, or stops following it
$("#follow").onclick = () => (focus?.kind === "box" ? release() : followBox());
// What is typed in a field, and the keys of the drawing board and of the rail crane driven by hand
const apart = (e) => typing(e) || !$("#editor").hidden || rail.takes(e);
const steps = walk(cam, ctrl, {
  ignored: apart,
  // The first key lets go of what is followed and ends any flight.
  leave() {
    if (focus) release();
    flight = null;
    sim?.loose();
  },
  free: () => !focus,
});
// Turning or zooming keeps the camera on what it follows. It only cancels a flight.
ctrl.addEventListener("start", land);
// The yard, the ships and the cranes read storage.visible on every frame. If a container was
// chosen, the first lane takes its place on the card.
$("#boxes").onchange = (e) => {
  storage.visible = e.target.checked;
  preview.visible = false;
  if (inspected && !storage.visible) drop();
  r.shadowMap.needsUpdate = true;
};
// Shows the limits of the blocks and the zones, or hides them.
$("#limits").onchange = (e) => (limits.visible = e.target.checked);
// Shows the ring, the arrow and the trail of each machine with a signal, or hides them.
$("#signal").onchange = (e) => (signals.visible = e.target.checked);
// Only a terminal with machines of some maker has their colours to choose.
$("#paint").onchange = (e) => ownColours(e.target.checked);
$("#paint").closest("label").hidden = !(
  G.blocks.some((b) => b.maker) ||
  G.plan.sts?.maker ||
  G.plan.carrier
);
// Panels that share a button of the menu
const family = {
    jobs: ["jobs", "history", "cranes"],
    berthing: ["berthing", "fleet", "trains", "leaves"],
    layers: ["layers", "signals"],
  },
  // Whether a panel, or another one that shares its button, is open
  isOpen = (id) => (family[id] ?? [id]).some((p) => !$(`#${p}`).hidden);
for (const button of all("[data-panel]"))
  button.onclick = () => {
    // Opens its panel alone. From the menu a second press closes it, and from inside a panel it
    // always opens. The panels that fill themselves when they open are called here.
    const { panel: id } = button.dataset,
      open = button.closest("aside") ? true : !isOpen(id);
    closePanels();
    $(`#${id}`).hidden = !open;
    markMenu();
    if (open && id === "editor") refreshEditor();
    if (open && id === "history") log.open();
    if (open && id === "cranes") pauses.open();
    if (open && id === "berthing") berths.open();
    if (open && id === "setup") assistant?.enter();
  };
// Closes every panel and the menu, the drawing board and the assistant included. With `keep`, the
// list of ships or of trains stays if it fits next to the scene.
function closePanels(keep) {
  all("aside").forEach((e) => (e.hidden ||= !(keep && isList(e) && beside())));
  toggleMenu(false);
  markMenu();
}
// The menu shows which panel is open, and the scene takes what the list of ships leaves free. Call
// it after opening or closing any panel.
function markMenu() {
  dock();
  for (const b of all("#menu [data-panel]"))
    b.setAttribute("aria-expanded", String(isOpen(b.dataset.panel)));
}
// Unfolds or folds the menu, which small screens keep behind its button
function toggleMenu(open) {
  $("#menu").classList.toggle("open", open);
  $("#menuButton").setAttribute("aria-expanded", String(open));
}
// The menu takes the place of the panel that was open.
$("#menuButton").onclick = () => {
  const open = !$("#menu").classList.contains("open");
  closePanels();
  toggleMenu(open);
};
r.domElement.addEventListener("pointerdown", () => toggleMenu(false));
window.onkeydown = (e) => {
  // The assistant is only left with its button, which forgets the key.
  if (e.key !== "Escape" || !$("#setup").hidden || (many && $("#ships :popover-open"))) return;
  if (all("aside").every((a) => a.hidden) && focus) letGo();
  if ($("#editor").hidden) closePanels();
  else leaveEditor();
};
// Closes the drawing board, which keeps what is drawn, and goes back to the assistant if it opened it
function leaveEditor() {
  closePanels();
  assistant?.back();
}
$("#closeEditor").onclick = leaveEditor;
// The three machines that a container goes by, with how much of its part each one has done
const legs = [6, 8, flows.length].map((end, i, ends) => {
  const e = document.createElement("li"),
    from = ends[i - 1] ?? 0;
  $(".strip").append(e);
  return { e, from, part: (phase) => Math.min(1, Math.max(0, (phase + 1 - from) / (end - from))) };
});
for (const b of all("#closeJobs,[data-close],#closeView")) // the event must not count as `keep`
  b.onclick = () => closePanels();
const rows = [...lanes, ...stations],
  // Hides the rows that are not of the chosen kind, if there is one
  sift = () => {
    for (const { row } of rows)
      row.hidden = Boolean(byKind.picked) && row.dataset.type !== byKind.picked;
  },
  byKind = filters($("#simKinds"), sift);
// What each row says, with the filters up to date
function tell({ row }, order) {
  if (!fill(row, order)) return;
  byKind.count(rows.map((l) => l.row.dataset.type ?? ""));
  sift();
}
for (const [i, l] of rows.entries()) {
  l.row = $("#orders").insertRow();
  // The camera goes to the container of a quay crane, or to a yard crane with road trucks.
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
// Closes the panels and puts a lane on the card, with the container that it has at work. With
// `track` the camera follows that container, and without it stops following anything. When there
// are no lanes, as with real ships, the selection is dropped and what is followed goes on.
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
// Takes the container that was chosen off the card, which goes back to the first lane. The camera
// lets go of it, and goes on with anything else.
function drop() {
  inspected = null;
  selected = 0;
  $("#card").classList.remove("static");
  if (focus?.kind === "box") release();
}
const hour = new Intl.DateTimeFormat(locale, {
  timeZone: zone,
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});
const states = {
  arriving: `, ${t("llegando")}`,
  leaving: `, ${t("zarpando")}`,
  moored: "",
  due: `${t("a las")} `,
};
const tally = (n, m) => t("{n} en muelle, {m} por llegar", { n, m });
const inList = { arriving: t("Llegando"), leaving: t("Zarpando"), moored: t("En muelle") };
// With more ships than fit side by side, one button counts them and opens their list, first those that
// are here and then the next ones by their hour. A browser that cannot open it keeps the row.
const many = port.berths.length > 3 && "popover" in HTMLElement.prototype,
  summary = make("button", ""),
  shipList = make("div", "");
if (many) {
  summary.id = "shipCount";
  summary.append(icon("ship"), make("span", ""), icon("down"));
  shipList.id = "shipList";
  shipList.popover = "auto";
  summary.popoverTargetElement = shipList;
  shipList.addEventListener("beforetoggle", (e) => {
    const order = ({ button }) => Number(button.dataset.order);
    if (e.newState === "open")
      shipList.append(...port.berths.toSorted((a, b) => order(a) - order(b)).map((b) => b.button));
  });
  $("#ships").classList.add("many");
  $("#ships").append(summary, shipList);
}
for (const berth of port.berths) {
  const { ship } = berth,
    b = document.createElement("button");
  berth.button = b;
  if (many) b.append(make("b", ""), make("small", ""), make("span", ""));
  // Follows the ship of the berth, or looks at its place while there is none. setView() unmarks all
  // these buttons, so this one is marked at the end.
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
    if (many) shipList.hidePopover();
  };
  (many ? shipList : $("#ships")).append(b);
}
// On every frame. Each button names the ship of its berth that is in sight or, if there is none,
// the next one with the hour when it berths.
function updateButtons(t) {
  for (const berth of port.berths) {
    const call = currentCall(port, berth, t),
      { vessel, line } = shipOf(berth, call);
    // Where the names do not fit the code is enough: it is how planning names the ship.
    const name = innerWidth < 720 * Math.max(1, port.berths.length - 1) ? "" : `, ${vessel}`;
    const pose = shipAt(port, berth, call, t),
      next = hour.format(timesOf(berth, call).etb * 1000),
      state = pose ? states[pose.state] : `, ${innerWidth < 720 ? "" : states.due}${next}`,
      title = `${vessel}, ${phrase(berth.ship.quay)}`;
    if (many) {
      const [code, where, doing] = berth.button.children;
      text(code, visit(berth, call));
      text(where, title);
      text(doing, pose ? inList[pose.state] : next);
      berth.button.dataset.order = pose ? 0 : timesOf(berth, call).etb;
      berth.button.dataset.state = pose?.state ?? "due";
    } else text(berth.button, visit(berth, call) + name + state);
    if (berth.button.title !== title) berth.button.title = title;
    berth.button.style.setProperty("--ship", hex(colors[line]));
  }
  if (!many) return;
  const count = (...states) =>
      port.berths.filter(({ button }) => states.includes(button.dataset.state)).length,
    followed = port.berths.find(({ button }) => button.ariaPressed === "true");
  text(
    summary.children[1],
    followed
      ? followed.button.firstChild.textContent
      : tally(count("moored"), count("arriving", "due")),
  );
}
// Simulated ships in sight, the only ones with containers that can be chosen
const afloat = () => vessels.filter((v) => v.pose);
const ray = new T.Raycaster(),
  pointer = new T.Vector2();
ray.layers.enableAll(); // the containers that move are in one that the camera does not see
// What is under the pointer: a `target` of targetAt(), a `vehicle` of ownerOf(), a `unit` from
// outside or a container of boxOf(). Nothing on the ground, a parked truck or a real ship. It tests every container, so while
// the pointer moves animate() calls it once a frame at most.
function pick(e) {
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  ray.setFromCamera(pointer, cam);
  const candidates = [
    ...fleets.flatMap((f) => f.meshes),
    ...outside(),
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
  const { object } = hit,
    unit = unitAt(object, hit.instanceId);
  if (unit) return { unit, point: hit.point };
  if (object.userData.owners) {
    const truck = trucks.ownerOf(object, hit.instanceId);
    return truck && { vehicle: truck, point: hit.point };
  }
  // From afar a click on the deck is for the ship.
  const carrier = carrierOf(object);
  if (carrier && hit.distance > 160 && focus?.vessel !== carrier)
    return { target: { kind: "ship", vessel: carrier, point: hit.point } };
  return boxOf(object, hit.instanceId, carrier);
}
// The ship that carries a mesh of containers, or undefined when it is ashore
const carrierOf = (object) => afloat().find((v) => v.cargo === object.parent);
// The container that a mesh draws, on its own or as one of its instances
function boxOf(object, instance, carrier) {
  if (object.userData.cycle !== undefined)
    return {
      lane: object.userData.lane,
      cycle: object.userData.cycle,
      position: object.position,
      rotation: object.rotation,
      feet: object.userData.feet,
      mate: object.userData.mate,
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
    return {
      position: V(item.x, item.y, item.z),
      angle: item.angle,
      n: item.n,
      feet: item.feet,
      area: item.place,
      rail: true,
    };
  return item;
}
// Takes a container of boxOf() to where it is now: with its ship, or with the train or the crane of
// the rail terminal. The rest have the place of their mesh. Returns false once it is out of sight.
function trail(item) {
  if (item.lane !== undefined) return Boolean(lanes[item.lane].cargo.get(item.cycle)?.visible);
  if (item.rotation) return pickables.some((m) => m.visible && m.userData.details === item);
  if (item.carrier) {
    if (!item.carrier.pose) return false;
    item.position.copy(aboard(item.carrier, item.onDeck));
  } else if (item.rail) {
    const now = railway.cargo.find((u) => u.n === item.n);
    if (!now) return false;
    item.position.set(now.x, now.y, now.z);
    item.angle = now.angle;
    item.area = now.place;
  }
  return true;
}
// Forgets what was under the pointer
function unhover() {
  pendingHover = hovered = null;
  hint.hide = true;
  preview.visible = false;
}
let start;
const canvas = r.domElement;
canvas.addEventListener("pointerdown", (e) => {
  // It would take the scene off the middle of what an incident leaves in sight.
  if (!sim) closePanels(true);
  start = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
  unhover();
});
canvas.addEventListener("pointermove", (e) => {
  if (sim || e.buttons || e.pointerType === "touch") return;
  pendingHover = e;
});
canvas.addEventListener("pointerleave", unhover);
canvas.addEventListener("pointercancel", () => (start = null));
// A press that moves 5 pixels at most is a click: the camera follows what it finds, and a
// container goes to the card.
canvas.addEventListener("pointerup", (e) => {
  const origin = start;
  start = null;
  if (sim || !origin || Math.hypot(origin[0] - e.clientX, origin[1] - e.clientY) > 5) return;
  const hit = pick(e);
  if (!hit) return;
  endPlan();
  if (hit.target) return go(hit.target);
  if (hit.vehicle) return followTruck(hit.vehicle);
  if (hit.unit) return followUnit(hit.unit);
  choose(hit);
});
// Selects a container of boxOf(). One that a quay crane handles selects its lane and is followed,
// and `hold` keeps it there even if its work is over. Any other only goes to the card, and is
// followed too when a road truck, or the crane that unloads it, has it.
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
// For finder(), as [number, where, open]: the orders of the TOS and every container in sight
function* containers() {
  // Returns how to go to a container. boxOf() only runs for the one that is chosen.
  const open = (object, i, carrier) => () => {
    endPlan();
    closePanels(true);
    choose(boxOf(object, i, carrier));
    if (inspected) followBox();
  };
  // Orders of the TOS, with the numbers it sent
  for (const job of orders()) yield [job.container, () => `TOS ${job.id}`, () => locate(job)];
  for (const l of lanes)
    for (const [cycle, object] of l.cargo)
      if (object.visible) {
        yield [laneUnit(cycle, l.index), () => `STS-${l.id}`, open(object)];
        if (laneFeet(l, cycle) === 20 && !splitAt(l, cycle))
          yield [laneMate(cycle, l.index), () => `STS-${l.id}`, open(object)];
      }
  for (const object of pickables)
    if (object.visible && object.userData.details) {
      const { n, mate, area } = object.userData.details;
      yield [n, () => phrase(area), open(object)];
      if (mate !== undefined) yield [mate, () => phrase(area), open(object)];
    }
  const stores = storage.visible
    ? [...storage.children, ...afloat().flatMap((v) => v.cargo.children)]
    : [];
  for (const object of [...stores, ...(railway?.meshes ?? [])]) {
    const items = object.userData.inventory ?? [],
      carrier = carrierOf(object);
    for (let i = 0; i < Math.min(items.length, object.count); i++) {
      const { n, area, place } = items[i],
        // Its ship, its block with the ones on top of it, or its place in the rail terminal
        where = () =>
          carrier
            ? carrier.ship.vessel
            : [phrase(area ?? place ?? ""), over(items[i])].filter(Boolean).join(", ");
      yield [n, where, open(object, i, carrier)];
    }
  }
}
finder(containers);
// Follows a container, which the first click has already selected
canvas.ondblclick = (e) => {
  if (!sim && pick(e)?.position) followBox();
};
// Follows a target of targetAt(), with the card folded
function go({ kind, index, block, vessel }) {
  if (kind === "sts") followSts(index);
  else if (kind === "rtg") followRtg(block);
  else if (kind === "gate") followGate(index);
  else if (kind === "rail") followRail();
  else followShip(vessel);
  $("#card").classList.add("fold");
}
// Name of a target of targetAt(), for the label next to the pointer
const nameOf = ({ kind, index, block, vessel }) =>
  ({
    // The number that the crane has painted on it
    sts: () => `STS ${String(index + 1).padStart(2, "0")}`,
    // The name of its block
    rtg: () => craneName(block),
    gate: () => phrase(gateName(index)),
    // There is only one rail terminal.
    rail: () => t("Terminal de tren"),
    // Without the code of its visit
    ship: () => vessel.ship.vessel,
  })[kind]();
// Turn of a container around Y, in radians: its own, that of its block or that of its ship
const turnOf = (load) => load.rotation?.y || load.angle || load.carrier?.pose?.angle || 0;
// How long its outline is, against that of a container of 40 ft
const spanOf = ({ feet, mate }) => (mate === undefined ? longOf(feet) / long[40] : 1);
// Line of the card about what needs care: the plug of a reefer, with its state at second `now`, or
// the class of dangerous goods. `cold` is a reefer that no rack feeds yet.
function showCare({ plug: at, cold, imo }, now) {
  const line = $("#care"),
    state = at ? plugAt(now, ...at) : cold ? plug.out : undefined;
  text(line, imo ? `IMO ${imo}, ${t(classes[imo])}` : state ? t(plugNames[state]) : "");
  if (line.dataset.plug !== String(state)) line.dataset.plug = state;
}
// The card of a container at rest, on a ship, on the train or on a road truck. On every frame while
// it is selected, because it may be moving.
function showInventory(item) {
  const { n, area, tier, vessel, mate, feet = 40 } = item,
    size = { n: sizeOf(feet, mate !== undefined) };
  const what = item.truck
    ? item.leaves
      ? t("Entrega, {n} pies", size)
      : t("Recepción, {n} pies", size)
    : vessel
      ? t("A bordo, {n} pies", size)
      : item.rail
        ? t("Tren, {n} pies", size)
        : t("En patio, {n} pies", size);
  text($("#job"), `${what}, ${lines[n % 8]}`);
  text($("#number"), unitText(n, mate));
  text(
    $("#stage"),
    [phrase(area), tier && t("Nivel {tier}", { tier }), over(item)].filter(Boolean).join(", "),
  );
}
let counted = {}; // the container on the card, with the ones on top of it and when that was worked out
// How many have to be moved to get to a container of the yard, as text, or "" when none
function over(item) {
  if (item.vessel || item.carrier || item.truck || item.rail || !item.position) return "";
  // It goes through all the yard, so the one on the card is counted once a second.
  const now = performance.now();
  if (counted.item !== item || now - counted.at > 1000)
    counted = { item, at: now, n: above(boxed(item), stacked()) };
  return counted.n ? t("{n} encima", { n: counted.n }) : "";
}
// A container for above(). Two of 20 ft that go together take the place of one of 40.
const boxed = ({ position: { x, y, z }, angle, rotation, feet, mate }) => ({
  ...{ x, y, z, angle: rotation?.y ?? angle ?? 0 },
  feet: mate === undefined ? feet : 40,
});
// The ones of the yard, at rest or held by its cranes
const stacked = () => [
  ...storage.children.flatMap((m) => m.userData.inventory ?? []).map(boxed),
  ...pickables.filter((m) => m.visible && m.userData.details).map((m) => boxed(m.userData.details)),
  ...lanes
    .flatMap((l) => [...l.cargo.values()])
    .filter((m) => m.visible)
    .map((m) => boxed({ ...m.userData, position: m.position, rotation: m.rotation })),
];
const rail = railPanel((manual) => {
  if (focus?.kind !== "rail") return;
  glide(spot, manual ? V(G.rail.dir * -10, 17, -34) : focus.offset);
});
// Looks down at what is under the spreader. From then on the camera goes along the tracks with the
// crane, but not across them with its trolley.
$("#railCab").onclick = () => {
  const c = rail.state || railway.crane;
  glide(V(c.x, 2, c.z), V(0.1, 15, 9));
};
// A press on a row of the list takes the camera to its ship. Without a position it says so.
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
const updateTrains = trainBoard(G.rail, followTrain),
  travel = ride({ G, port }, followTrain),
  // A press takes the camera to the ship, or to its place at the quay, or to the train
  updateLeaving = leaving({ G, port }, (row) => {
    if (row.kind === "train") return followTrain(row.train);
    port.berths[row.berth].button.click();
  });
// The ships of the list are the simulated ones.
if (real) $('[data-panel="leaves"]').hidden = true;
if (real) {
  document.body.classList.add("real");
  $("#ships").textContent = t("Barcos reales, patio simulado");
  $("#clock").title = t("Hora de {zone}", { zone });
  $("#fleetNote").append(` ${t("El patio, las grúas y los camiones son simulados.")}`);
  $("#fleet").hidden = !beside();
  markMenu();
  setView("home");
}
const refreshEditor = editor(
  layout,
  notice,
  () => {
    closePanels();
    assistant?.back();
  },
  common,
);
const assistant =
  !__DEMO__ && connected
    ? setup(layout, (panel, plan) => {
        closePanels();
        if (panel) $(`#${panel}`).hidden = false;
        if (panel === "editor") refreshEditor(plan);
        markMenu();
      })
    : null;
if (!assistant) $('[data-panel="setup"]').hidden = true;
for (const [id, name] of Object.entries(languages))
  $("#language").add(new Option(name, id, id === lang, id === lang));
// It loads the page again.
$("#language").onchange = (e) => setLanguage(e.target.value);
// Another shared plan pasted in the address opens at once.
addEventListener("hashchange", () => location.reload());
const past = timeline({
    // As the scene leaves the present, to leave it in sight
    onPast() {
      closePanels();
      dropMarkers(); // their past is not recorded
    },
  }),
  log = history(past.replay),
  // Some seconds before a crane begins to wait, with the camera on it
  toWait = ({ index, from }, range) => {
    past.replay(from - 10, range);
    followSts(index);
  },
  pauses = waits(toWait);
if (real || !lanes.length) for (const b of all('[data-panel="cranes"]')) b.hidden = true;
// The simulated incidents. Their code comes when somebody opens them, and while they are open `sim`
// takes part in every frame and nothing of the scene can be chosen.
let sim = null;
$("#simulate").onclick = async () => {
  toggleMenu(false);
  try {
    const { simulation } = await import("./ui/simulation.js");
    if (sim) return;
    const at = clock.live ? serverNow() : clock.time; // the hour that was in sight goes first
    past.live();
    endPlan();
    closePanels();
    dropMarkers();
    release();
    unhover();
    signals.visible = limits.visible = false;
    sim = simulation({
      at,
      berths,
      leave() {
        sim = null;
        signals.visible = $("#signal").checked;
        limits.visible = $("#limits").checked;
        resize();
      },
    });
  } catch (e) {
    console.error(e);
    notice(t("No se ha podido abrir la simulación. Prueba otra vez."));
  }
};
const stow = cargo();
const berths = berthing(stow.open, toWait);
// The two of 20 ft that go one by one are two lifts of the same job.
for (const e of all(".totalRate"))
  text(
    e,
    Math.round(
      (mph / round) * lanes.reduce((sum, l) => sum + share(l.calls, serverNow()) * liftsOf(l), 0),
    ),
  );
// How many cranes there are of each kind, without the kinds that the terminal does not have
text(
  $("#rate"),
  [
    `${(real ? G.cranes : lanes).length} STS`,
    ...["RTG", "ASC"]
      .map((kind) => [gantries.filter((b) => craneKind(b) === kind).length, kind])
      .filter(([n]) => n)
      .map(([n, kind]) => `${n} ${kind}`),
    railway &&
      (railway.cranes?.length > 1
        ? t("{n} grúas de tren", { n: railway.cranes.length })
        : t("1 grúa de tren")),
  ]
    .filter(Boolean)
    .join(", "),
);
{
  const t = serverNow();
  lanes.forEach((l, i) => updateLane(l, i, t, selected));
}
// What a lane is doing, with the size of its container
const jobText = ({ type, size }) => `${type}, ${t("{n} pies", { n: size })}`;
// The same in plain words: which machine has the container and what it does with it
function doing(l, { equipment, origin, destination }, load, phase) {
  if (l.waiting)
    return l.waiting === "Esperando su turno"
      ? t("Espera a que le toque")
      : t("Espera a que llegue el barco");
  if (phase === flows.length - 1)
    return load ? t("Ya está a bordo") : t("Ya está en {place}", { place: destination });
  const names = { machine: equipment, place: load ? origin : destination };
  if (phase < 6)
    return load
      ? t("{machine} lo saca de {place}", names)
      : t("{machine} lo baja del barco", names);
  if (phase < 8)
    return load
      ? t("{machine} lo lleva al muelle", names)
      : t("{machine} lo lleva al patio", names);
  return load ? t("{machine} lo sube al barco", names) : t("{machine} lo coloca en {place}", names);
}
// Place on board and tonnes of a job of jobAt(), with the bay of its crane. Tier 4 is 88. The rows
// are always 04, 02 and 00, as on a ship centred at z = 25, so on most ships the view of the load
// gives other ones. Only what is loaded has a VGM. `end` is that of bayText().
const stowText = ({ bay }, { row, tier, load, tonnes }, feet, end) =>
  t("Bahía {bay}, fila {row}, nivel {tier}, {mass} t", {
    bay: bayText(bay, feet, end),
    row: ["04", "02", "00"][row],
    tier: 80 + tier * 2,
    mass: (load ? "VGM " : "") + tonnes,
  });
const gap = pace();
let prev = 0,
  wait = 24; // ms from `prev` to the next frame
// Whether a panel fills the screen. Any other one that does has to be added here.
const covered = () => ["#editor", "#setup"].some((id) => !$(id).hidden);
// One frame, with `now` in ms. Returns false when it draws nothing: before the time that pace() gives,
// or 125 ms without a graphics card, and while a panel covers the screen. `t` is the hour of the
// scene, which the line of time changes, and `time` the one of the server, in UTC seconds.
function animate(now) {
  // Nothing moves behind the drawing board or the assistant, which cover the screen.
  if (now - prev < wait || (prev && covered())) return false;
  const dt = Math.min(0.2, (now - prev) / 1000),
    ratio = software ? sharp : sharpen(now - prev);
  if (ratio !== sharp) {
    sharp = ratio;
    r.setPixelRatio(sharp);
  }
  wait = software ? 125 : gap(now - prev, motion.any);
  motion.any = false;
  prev = now;
  // The shadows cost as much as the rest of the scene, and in every other frame nobody misses them.
  shade = !shade;
  if (shade && !software) r.shadowMap.needsUpdate = true;
  if (stow.frame(now)) return;
  prevFrame = true;
  const time = serverTime(now),
    t = tick(time, dt),
    own = sim?.hour(t) ?? t; // of what a simulated incident stops with all the rest
  if (travel.frame(now, t)) return;
  updateLighting(t);
  updateFeed(time);
  past.frame();
  berths.frame();
  pauses.frame();
  drift(water, t);
  rail.frame(t, dt);
  animateEntrance(own);
  updateIdle(own);
  updateShips(t);
  updateReal(serverNow(), dt, Boolean(clock.window));
  updateWake(real ? realAfloat : vessels);
  updateTugs(t);
  updateBooms(t, sim?.boom);
  updateButtons(t);
  updateBoard(t, updateTrains(t));
  updateLeaving(t);
  for (const [j, s] of stations.entries()) {
    s.update(own, sim?.station(j, t));
    const o = s.state;
    if (s.lastStage !== o.stage || s.lastNumber !== s.number) {
      s.lastStage = o.stage;
      s.lastNumber = s.number;
      tell(s, {
        type: o.take ? "Entrega" : "Recepción",
        container: s.number,
        size: s.size,
        operator: s.number && lines[s.line],
        origin: o.take ? s.id : gateName(s.gate),
        destination: o.take ? gateName(s.exit) : s.id,
        equipment: yardCrane(s.block),
        status: o.part === 1 ? "Completada" : "En curso",
        stage: o.stage,
        part: o.part,
      });
    }
    s.row.classList.toggle("active", focus?.block === s.block);
    s.point.hide = focus?.block !== s.block;
  }
  if (inspected && !trail(inspected)) drop();
  // The lane that somebody has chosen, on the card or with the camera
  const picked = opened() || ["box", "sts"].includes(focus?.kind) ? selected : -1;
  for (const [i, l] of lanes.entries()) {
    updateLane(sim?.lane(i, t, l) ?? l, i, t, selected);
    const phase = l.load.userData.phase,
      n = laneUnit(l.track, l.index);
    const berth = port.berths[l.berth],
      call = callOf(l.track, l.calls),
      moored = shipAt(port, berth, call, t)?.state === "moored",
      // Before its first container of a call, for the ship or, with it at the quay, for its turn
      soon = (callSpan(call, l.calls)[0] - 6) * cycleSeconds,
      waiting =
        phase === 0 &&
        ((!moored && "Esperando al buque") || (clocks(t, l).sts < soon && "Esperando su turno"));
    if (l.orderNumber !== n || l.step !== phase || l.waiting !== waiting) {
      l.orderNumber = n;
      l.step = phase;
      l.waiting = waiting;
      l.served = shipOf(berth, call);
      const feet = laneFeet(l, l.track),
        twin = feet === 20 && !splitAt(l, l.track),
        mate = twin ? laneMate(l.track, l.index) : undefined;
      l.order = jobOrder({ n, phase, loading: jobAt(l.track, l.calls).load, feet, mate }, l.id, {
        ...l.crane,
        ship: l.served,
        carrier: l.carrier,
      });
      if (waiting) Object.assign(l.order, { status: "Pendiente", stage: waiting });
      tell(l, { ...l.order, part: phase / 14 });
      for (const f of ["type", "status", "stage"]) l.order[f] = phrase(l.order[f]);
    }
    l.row.classList.toggle("active", !focus?.block && picked === i);
    l.tag.hide = view === "above" && innerWidth < 1000 && i !== picked;
    l.tag.el.classList.toggle("selected", picked === i);
    if (i !== selected) continue;
    const back = stsAt(clocks(t - 0.05, l).sts, l.calls, l);
    // Metres per minute, from two places 0.05 s apart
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
    text($("#job"), `${jobText(order)}, ${order.operator}`);
    text($("#number"), order.container);
    text($("#from"), order.origin);
    text($("#to"), order.destination);
    // The front one of two that go one by one is on the side of the bow.
    const end = splitAt(l, l.track) ? Number(l.track % 1 > 0) : undefined;
    text($("#stow"), stowText(l.crane, job, laneFeet(l, l.track), end));
    text($("#stage"), doing(l, order, job.load, phase));
    text($("#step"), order.stage);
    text($("#order"), order.id);
    const names = [`STS-${l.id}`, machineOf(l.carrier, l.id), yardCrane(l.block)];
    if (job.load) names.reverse();
    for (const [k, { e, part }] of legs.entries()) {
      text(e, names[k]);
      const done = `${100 * part(phase)}%`;
      if (e.style.getPropertyValue("--done") !== done) e.style.setProperty("--done", done);
      e.classList.toggle("now", part(phase) > 0 && !(legs[k + 1]?.part(phase) > 0));
    }
  }
  for (const f of fleets) f.commit();
  commitOutsiders();
  updateReefers(t);
  updateLimits(t);
  const listed = !$("#signals").hidden;
  if (signals.visible || listed) listen(t);
  if (listed) updateSignals(t);
  if (signals.visible) {
    drawSignals(t, $("#sensors").checked ? units.values() : [], clock.scale <= 1);
  }
  for (const b of bollards) b.hide = focus?.kind !== "sts" && focus?.kind !== "ship";
  for (const b of [...G.blocks, ...G.zones]) b.tag.hide = view !== "above" || innerWidth < 800;
  if (inspected) showInventory(inspected);
  const at = lanes[selected]?.block;
  showCare(
    inspected ?? {
      cold: at && isCold(at, at.rtgBay),
      imo: at?.cargo === "imo" ? classAt(at, at.rtgBay) : undefined,
    },
    t,
  );
  const load = inspected || lanes[selected]?.load || { position: chosen };
  chosen.copy(load.position);
  outline.visible = highlight.visible =
    !sim &&
    $("#planned").hidden &&
    (opened() || focus?.kind === "box") &&
    Boolean(inspected || lanes[selected]);
  outline.rotation.y = highlight.rotation.y = turnOf(load);
  // As long as the container, or as both of a pair
  outline.scale.x = spanOf(load.userData ?? load);
  highlight.scale.x = 12.18 * outline.scale.x;
  outline.position.copy(chosen);
  highlight.position.copy(chosen);
  if (focus) {
    const at = focus.at();
    if (at) {
      spot.copy(at);
      text($("#focusName"), focus.name);
      text($("#focusDetail"), focus.detail());
    } else if (focus.kind === "ship") setView("home");
    else release();
  }
  steps(dt);
  moveCamera(now);
  sim?.frame(t);
  ctrl.update();
  if (!flight && !sim?.tied) camera.avoid(dt);
  aimShadow();
  const near = Math.max(0.45, cam.position.y * 0.044);
  if (Math.abs(cam.near - near) > 0.04) {
    cam.near = near;
    cam.updateProjectionMatrix();
  }
  cam.updateMatrixWorld();
  // The buttons of the ships give way to the route of an order, to the other views and to what the
  // camera follows, unless it is a ship and both fit. The note of real ships, only to the route.
  $("#ships").hidden =
    (!real && (view !== "home" || (focus && (focus.kind !== "ship" || innerWidth <= 1000)))) ||
    !$("#planned").hidden;
  animateHarbour(t, cam);
  // With the pointer still, what was under it may go away: it looks again five times a second.
  if (hovered && now - hovered.at > 200) pendingHover ??= hovered.event;
  if (pendingHover && $("#planned").hidden) {
    const hit = pick(pendingHover);
    hovered = hit ? { event: pendingHover, hit, at: now } : null;
    pendingHover = null;
    preview.visible = Boolean(hit?.position);
    hint.hide = !hit?.target && !hit?.vehicle && !hit?.unit;
    if (!hint.hide) {
      hint.pos.copy((hit.target ?? hit).point);
      hint.el.textContent = hit.target
        ? nameOf(hit.target)
        : (hit.unit?.id ?? machineName(hit.vehicle.lane) ?? phrase("Camión"));
    }
    canvas.style.cursor = hit ? "pointer" : "grab";
  }
  // The outline goes with its container.
  if (preview.visible) {
    const { hit } = hovered;
    preview.visible = trail(hit);
    preview.position.copy(hit.position);
    preview.rotation.y = turnOf(hit);
    preview.scale.x = spanOf(hit);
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
// A frame that fails does not stop the ones after it. With half a minute of bad ones, or without
// the graphics card, the page loads again.
let bad = 0,
  last = 0,
  told = "";
// Adds up the ms of the bad frames in a row. The ones that animate() skips do not count, and one
// after a pause, as in a hidden tab, counts as a second at most.
function draw(now) {
  let ok = false;
  try {
    if (animate(now) === false) return;
    document.body.classList.remove("loading");
    ok = !r.getContext().isContextLost();
  } catch (e) {
    camera.restore();
    if (told !== String(e)) console.error(e);
    told = String(e);
  }
  bad = ok ? 0 : bad + Math.min(1000, now - last);
  last = now;
  if (bad > 30000) again();
}
// The graphics card gets all its programs ready at once, and not one after another in the first frame,
// which does not wait for them more than a few seconds.
const roll = () => r.setAnimationLoop(draw);
r.compileAsync(scene, cam).finally(roll);
setTimeout(roll, 6000);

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
// Hides the route that locate() has drawn and shows the card again. Without one it does no harm.
function endPlan() {
  for (const pin of pins) pin.hide = true;
  routeLine.visible = false;
  $("#planned").hidden = true;
  $("#card").hidden = false;
}
endPlan();
$("#exitPlan").onclick = endPlan;
for (const button of all("#reset,[data-panel]")) button.addEventListener("click", endPlan);

// Places that an order may name, each with its point: blocks, zones, the gate and the ships. The
// longest names go first, because findPlace() takes the first one that fits.
function locations() {
  return [
    ...G.blocks.map((b) => {
      const { x, z } = b.at(b.bays[b.rtgBay], b.rowZ(2));
      return { name: b.name.trim(), point: V(x, 5, z) };
    }),
    ...G.zones.map((o) => ({ name: o.name.trim(), point: V(o.x, 5, o.z) })),
    ...[...known(G).gates, "GATE"].map((name, i) => {
      const { x, portal } = G.gates[i] ?? G.gate;
      return { name, point: V(x, 4, portal) };
    }),
    ...port.berths.flatMap((b) =>
      [...new Set(b.ships)].map((s) => {
        const { x, z } = place(s.frame, s.x, 25);
        return { name: s.vessel, point: V(x, 13, z) };
      }),
    ),
    ...named(),
  ].sort((a, b) => b.name.length - a.name.length);
}
// Takes the camera to a block or a zone, with a line around it, in the part of the scene that the
// list of orders leaves free. Without a name the line goes away and the camera stays. It says whether
// the list covers what there is to see.
function approach(name) {
  const box = mark(name);
  if (!box) return false;
  endPlan();
  release();
  const { offsetLeft: free, offsetWidth } = $("#jobs"),
    // In the bar of the demo it is in the middle.
    covered = free < 320 || innerWidth - free - offsetWidth > 40,
    taken = covered ? 0 : innerWidth - free,
    // Metres of the scene in a pixel, for each metre of distance
    pixel = (2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2))) / innerHeight,
    far = Math.max(110, (1.25 * box.long) / (pixel * (innerWidth - taken))),
    // To the right of the camera, as far as the middle of the free part is from that of the screen
    aside = V(62, 0, -28).setLength((far * pixel * taken) / 2);
  glide(V(box.x, 4, box.z).add(aside), V(28, 85, 62).setLength(far));
  return covered;
}
// Opens the drawing board with a block picked. The public demo does not lead there from a warning.
function redraw(block) {
  closePanels();
  $("#editor").hidden = false;
  markMenu();
  refreshEditor(undefined, block);
}
// Draws the route of an order of the TOS, with a pin at each end that is on the plan, and shows its
// data in place of the card. If neither is on the plan, it only says so.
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
  text($("#plannedId"), `${job.id}, ${job.container}`);
  text($("#plannedBerth"), berthText(job));
  text($("#plannedRoute"), `${phrase(job.origin)} → ${phrase(job.destination)}`);
  text(
    $("#plannedState"),
    (phrase(job.status) || t("Sin estado")) +
      ", " +
      (ends[0] && ends[1]
        ? t("Ubicación por zona")
        : ends[0]
          ? t("Destino sin ubicar")
          : t("Origen sin ubicar")),
  );
  text($("#plannedOdd"), misfit(job.id) ?? "");
  // A pin 13 m over each place that was found
  ends.forEach((place, i) => {
    if (!place) return;
    const pin = pins[i];
    pin.el.textContent = `${i ? t("Destino") : t("Origen")}: ${place.name}`;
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
// After an update, a part that loads later may have gone from the server: the page takes the new one.
addEventListener("vite:preloadError", again);
// A page that loads again on its own comes back as it was: its panels, its orders, its settings
// and, if the terminal has the same size and the scene was well, its camera. One that went after a
// container or a truck may have been left behind a stack, so it goes back to the whole terminal.
const memory = "ot3d.view",
  size = `${layout.quay} ${fenceZ}`;
let kept = null;
try {
  kept = JSON.parse(sessionStorage.getItem(memory));
  sessionStorage.removeItem(memory);
} catch {}
const {
  orders,
  chosen: byTos,
  misfit,
} = integrate(
  G,
  {
    locate,
    approach,
    ways: __DEMO__ ? {} : { names: assistant && (() => assistant.enter(4)), plan: redraw },
  },
  Boolean(kept?.tos),
);
try {
  if (kept) comeBack(kept);
} catch {} // another version wrote it
// Leaves the page as it was when the listener below kept it
function comeBack({ panels, ticked, light, real: was, view, size: before, eye, target }) {
  // The list of ships, which opens by itself with positions, stays the first time that they come.
  for (const a of all("aside")) a.hidden = !panels.includes(a.id) && (a.hidden || was === real);
  if (!$("#history").hidden) log.open();
  if (!$("#berthing").hidden) berths.open();
  for (const e of all("#layers input")) {
    e.checked = ticked.includes(e.id);
    e.dispatchEvent(new Event("change"));
  }
  $("#lighting").value = light;
  markMenu();
  setView(view);
  if (before !== size) return;
  ctrl.target.copy(target);
  cam.position.copy(eye);
  ctrl.update();
}
addEventListener("pagehide", () => {
  // When somebody loads the page again, or leaves it, nothing is kept.
  if (!renewing) return;
  const panels = all("aside").filter((a) => !a.hidden && !["editor", "setup"].includes(a.id)),
    ticked = all("#layers input").filter((e) => e.checked),
    sailing = ["arriving", "leaving"].includes(focus?.vessel?.pose?.state);
  try {
    sessionStorage.setItem(
      memory,
      JSON.stringify({
        tos: byTos(),
        panels: panels.map((a) => a.id),
        ticked: ticked.map((e) => e.id),
        light: $("#lighting").value,
        real,
        view,
        size: bad || focus?.over || sailing ? "" : size,
        eye: cam.position,
        target: ctrl.target,
      }),
    );
  } catch {} // it keeps nothing for this page
});
checkUpdate();
if (refused) notice(t("El plano guardado no se puede abrir y se ve otro. {why}", { why: refused }));
learnt = guide({ canvas, ignored: apart, first: !real && !refused });
// The demo has a main view of its own. If its code does not come, the usual one shows.
if (__DEMO__)
  import("./ui/bar.js")
    .then(({ bar }) => bar(past, closePanels, Boolean(G.rail)))
    .catch(console.error)
    .finally(() => document.body.classList.remove("bare"));
