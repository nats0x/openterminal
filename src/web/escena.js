// The terminal without the viewer's panels, for the website. The page decides the instant,
// the hour of the day and the camera, and asks for one frame at a time.
import { currentCall, shipAt, timesOf } from "../model/calls.js";
import { railCrane, trains } from "../model/rail.ts";
import { clocks, stsAt } from "../model/sim.js";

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
  const { updateIdle } = await import("../scene/rtg.js");
  const { highlight, outline, preview, stations } = await import("../scene/selection.js");
  const { updateShips, vessels } = await import("../scene/ships.js");
  const { lanes, updateBooms } = await import("../scene/sts.js");
  const { animateHarbour } = await import("../scene/surroundings.js");
  const { updateTugs } = await import("../scene/tugs.js");
  const { animateEntrance, trucks } = await import("../scene/vehicles.js");
  const { updateWake, water } = await import("../scene/water.js");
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
    updateBooms(at);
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
    // Fine and wide enough for a shot at ground level
    shadeArea(Math.round(to[0]), Math.round(to[2]), 280, 0.05);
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
  // Hook of a quay crane.
  function crane(i, t) {
    const l = lanes[i],
      m = stsAt(clocks(start + t, l).sts, l.calls);
    return { x: l.x, y: m.hook, z: m.crane };
  }
  // Next time that a ship makes fast at a berth.
  function arrival(i) {
    const berth = port.berths[i];
    let call = currentCall(port, berth, start);
    while (timesOf(berth, call).etb < start) call++;
    return timesOf(berth, call).etb - start;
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
    arrival,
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
