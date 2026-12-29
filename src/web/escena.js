// The terminal without the viewer's panels, for the website. The page decides the instant,
// the hour of the day and the camera, and asks for one frame at a time.
import { currentCall, shipAt, timesOf } from "../model/calls.js";
import { railCrane, trains } from "../model/rail.ts";
import { yardCrane, yardTrains } from "../model/railyard.ts";
import { clocks, stsAt } from "../model/sim.js";
import { craneTrucks } from "../model/traffic.js";
import { waterside } from "../model/waterside.js";

// Some scene modules write to elements of the viewer's page, and daylight.js reads the hour from
// the one that this gives.
function stubs() {
  const host = document.createElement("div");
  host.hidden = true;
  host.innerHTML =
    '<div id="labels"></div><input id="lighting"><span id="clock"></span><p id="toast"></p>';
  document.body.append(host);
  return host.querySelector("#lighting");
}

// Loads the scene for a plan, without one that of the camera moves of tomas.js, and gives what moves and
// draws it. Once per page: the modules of the scene keep their state.
export async function escena(plan = waterside()) {
  globalThis.openterminalPlan = plan;
  const hourField = stubs();
  const { cam, ctrl, r, scene, skyLight, software, sun, V } = await import("../scene/stage.js");
  // One after another and in the viewer's order: the contents of the yard and the lights depend
  // on it, and a clip recorded by several processes would flicker.
  await import("../scene/blocks.js");
  await import("../scene/containers.js");
  const { shadeArea, updateLighting } = await import("../scene/daylight.js");
  await import("../scene/ground.js");
  const { updateLane } = await import("../scene/operations.js");
  const { G, port, scale } = await import("../scene/plan.js");
  const { railway } = await import("../scene/rail.js");
  const { updateReefers } = await import("../scene/reefers.js");
  const { updateIdle } = await import("../scene/rtg.js");
  const { highlight, outline, preview, stations } = await import("../scene/selection.js");
  const { updateShips, vessels } = await import("../scene/ships.js");
  const { lanes, updateBooms } = await import("../scene/sts.js");
  const { animateHarbour } = await import("../scene/surroundings.js");
  const { updateTugs } = await import("../scene/tugs.js");
  const { animateEntrance, fleets } = await import("../scene/vehicles.js");
  const { drift, updateWake, water } = await import("../scene/water.js");
  for (const o of [highlight, outline, preview]) o.visible = false;
  ctrl.enabled = false;
  // It only records clips, so quality goes before speed, also without a graphics card.
  r.shadowMap.autoUpdate = true;
  sun.shadow.mapSize.setScalar(8192);
  scene.traverse(({ material }) => {
    for (const m of [material].flat()) if (m?.map) m.map.anisotropy = 8;
  });
  r.domElement.remove();

  // A moment of the week with the three ships of the initial plan at work.
  const start = 1766379600;
  // Draws one picture. `t` goes in seconds from `start`, `hour` is the one of the day, `eye` and
  // `to` are points in metres and `fov` is in degrees. Nothing moves between two calls.
  function frame({ t, hour, eye, to, fov = 39 }) {
    const at = start + t;
    hourField.value = String((((hour % 24) + 24) % 24).toFixed(3));
    updateLighting(at);
    drift(water, at);
    railway?.update(at, null);
    animateEntrance(at);
    updateIdle(at);
    updateShips(at);
    updateWake(vessels);
    updateTugs(at);
    updateBooms(at);
    for (const s of stations) s.update(at);
    for (const [i, l] of lanes.entries()) updateLane(l, i, at, -1);
    for (const f of fleets) f.commit();
    updateReefers(at);
    cam.position.set(...eye);
    ctrl.target.set(...to);
    cam.lookAt(ctrl.target);
    cam.fov = fov;
    cam.near = Math.max(0.3, eye[1] * 0.044);
    cam.far = G.span + 1200;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // Fine and wide enough for a shot at ground level
    shadeArea(Math.round(to[0]), Math.round(to[2]), 280, 0.05);
    animateHarbour(at, cam);
    scene.fog.density =
      ((0.0005 + 0.00036 * skyLight.day.value) / scale) * Math.min(1, (215 * scale) / eye[1]);
    r.render(scene, cam);
  }
  // In pixels of the page. The next frame() gives the new shape to the camera.
  function size(width, height, ratio = Math.min(1.6, devicePixelRatio)) {
    cam.aspect = width / height;
    r.setPixelRatio(ratio);
    r.setSize(width, height);
  }
  // Hook of the quay crane `i` of `lanes`, in the frame of its quay.
  function crane(i, t) {
    const l = lanes[i],
      m = stsAt(clocks(start + t, l).sts, l.calls, l);
    return { x: l.x + m.dx, y: m.hook, z: m.crane };
  }
  // Next time that a ship makes fast at a berth.
  function arrival(i) {
    const berth = port.berths[i];
    let call = currentCall(port, berth, start);
    while (timesOf(berth, call).etb < start) call++;
    return timesOf(berth, call).etb - start;
  }
  const point = V(0, 0, 0);
  // Place of a point of the scene on the last frame, from 0 to 1 to the right and down, or null
  // when it is behind the camera or beyond `cam.far`.
  function project(x, y, z) {
    point.set(x, y, z).project(cam);
    return point.z > 1 ? null : [(point.x + 1) / 2, (1 - point.y) / 2];
  }
  return {
    canvas: r.domElement,
    frame,
    size,
    crane,
    arrival,
    project,
    software,
    G,
    port,
    lanes,
    stations,
    // Shuttles, AGV or trucks of a quay crane, in the frame of its quay
    carriers: (i, t) => craneTrucks(lanes[i], start + t),
    // Crane j of the railway, or nothing in a plan without one
    railCrane: (t, j = 0) =>
      G.rail && (G.rail.yard ? yardCrane(G.rail, j, start + t) : railCrane(G.rail, start + t)),
    // Those on their way in, at work and on their way out
    trains: (t) => (G.rail ? (G.rail.yard ? yardTrains : trains)(G.rail, start + t) : []),
    // Ship of a call by the index of its berth, or null while it is out of sight
    ship: (berth, call, t) => shipAt(port, port.berths[berth], call, start + t),
    start,
    info: r.info,
  };
}
export { planos } from "./planos.js";
export { tomas } from "./tomas.js";
