// The terminal without the viewer's panels, for the website. The page decides the instant,
// the hour of the day and the camera, and asks for one frame at a time.
import { shipAt, shipOf } from "../model/calls.js";
import { laneUnit } from "../model/history.ts";
import { railCrane, trains } from "../model/rail.ts";
import { clocks, cycleSeconds, jobAt, jobOrder, stsAt } from "../model/sim.js";

// Some scene modules write to elements of the viewer's page.
function stubs() {
  const host = document.createElement("div");
  host.hidden = true;
  host.innerHTML =
    '<div id="labels"></div><input id="lighting"><span id="clock"></span><p id="toast"></p>';
  document.body.append(host);
  return host.querySelector("#lighting");
}

export async function escena(plan) {
  globalThis.openterminalPlan = plan;
  const hourField = stubs();
  const { cam, ctrl, r, scene, skyLight, software, V } = await import("../scene/stage.js");
  const [
    { G, port, scale },
    { aimShadow, updateLighting },
    { updateLane },
    { railway },
    { updateIdle },
    { highlight, outline, preview, stations },
    { updateShips, vessels },
    { lanes },
    { animateHarbour },
    { updateTugs },
    { animateEntrance, trucks },
    { updateWake, water },
  ] = await Promise.all([
    import("../scene/plan.js"),
    import("../scene/daylight.js"),
    import("../scene/operations.js"),
    import("../scene/rail.js"),
    import("../scene/rtg.js"),
    import("../scene/selection.js"),
    import("../scene/ships.js"),
    import("../scene/sts.js"),
    import("../scene/surroundings.js"),
    import("../scene/tugs.js"),
    import("../scene/vehicles.js"),
    import("../scene/water.js"),
  ]);
  for (const o of [highlight, outline, preview]) o.visible = false;
  ctrl.enabled = false;
  r.domElement.remove();

  // A whole number of rounds of ships, so every visit shows the same calls.
  const start = port.period * 3 * 400;
  function frame({ t, hour, eye, to, fov = 39 }) {
    const at = start + t;
    hourField.value = String((((hour % 24) + 24) % 24).toFixed(3));
    updateLighting(at);
    water.material.uniforms.t.value = ((at % 600) + 600) % 600;
    animateEntrance(at);
    railway?.update(at, null);
    updateIdle(at);
    updateShips(at);
    updateWake(vessels);
    updateTugs(at);
    for (const s of stations) s.update(at);
    for (const [i, l] of lanes.entries()) updateLane(l, i, at, -1);
    trucks.commit();
    cam.position.set(...eye);
    ctrl.target.set(...to);
    cam.lookAt(ctrl.target);
    cam.fov = fov;
    cam.near = Math.max(0.3, eye[1] * 0.044);
    cam.far = G.span + 1200;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    aimShadow();
    animateHarbour(at, cam);
    scene.fog.density =
      ((0.0005 + 0.00036 * skyLight.day.value) / scale) * Math.min(1, (215 * scale) / eye[1]);
    r.render(scene, cam);
  }
  function size(width, height, ratio = Math.min(1.6, devicePixelRatio)) {
    cam.aspect = width / height;
    r.setPixelRatio(ratio);
    r.setSize(width, height);
  }
  // What a quay crane is doing: the same figures as the card of the viewer.
  function crane(i, t) {
    const l = lanes[i],
      at = start + t,
      clock = clocks(at, l, l.loading).sts,
      m = stsAt(clock, l.loading, l.calls),
      cycle = Math.floor(clock / cycleSeconds),
      job = jobAt(cycle, l.loading, l.calls),
      before = stsAt(clock - 0.05, l.loading, l.calls);
    const machine = {
      crane: l.id,
      locked: m.locked,
      hoist: Math.round((m.hook - before.hook) * 1200),
      trolley: Math.round((m.crane - before.crane) * 1200),
      x: l.x,
      y: m.hook,
      z: m.crane,
    };
    if (!job) return machine;
    const load = l.cargo.get(cycle),
      phase = load?.userData.phase ?? 0,
      call = Math.floor((cycle - l.calls.first) / l.calls.every),
      ship = shipOf(port.berths[l.berth], call),
      order = jobOrder({ n: laneUnit(cycle, l.index), phase, loading: l.loading }, l.id, {
        ...l.crane,
        ship,
      });
    return {
      ...machine,
      ...order,
      bay: l.crane.bay,
      row: ["04", "02", "00"][job.row],
      tier: 80 + job.tier * 2,
      tonnes: job.tonnes,
    };
  }
  // Pixels of a point of the scene on the last frame, or null when it is behind the camera.
  const point = V(0, 0, 0);
  function project(x, y, z) {
    point.set(x, y, z).project(cam);
    return point.z > 1 ? null : [(point.x + 1) / 2, (1 - point.y) / 2];
  }
  return {
    canvas: r.domElement,
    frame,
    size,
    crane,
    project,
    software,
    G,
    port,
    lanes,
    stations,
    railCrane: (t) => G.rail && railCrane(G.rail, start + t),
    trains: (t) => (G.rail ? trains(G.rail, start + t) : []),
    ship: (berth, call, t) => shipAt(port, port.berths[berth], call, start + t),
    start,
    info: r.info,
  };
}
export { tomas } from "./tomas.js";
