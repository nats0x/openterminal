import { Quaternion, Spherical, Vector3 } from "three";
// Follow camera. The user keeps full control of the orbit; when a stack, ship or
// crane would block the view, the camera rises over it and comes back afterwards.
export function chase(cam, ctrl, solids) {
  const last = new Vector3(),
    wish = new Vector3(),
    high = new Vector3(), // where the last frame was drawn from, when `raised`
    turn = new Quaternion(),
    offset = new Vector3(),
    ball = new Spherical(),
    most = ctrl.maxTargetRadius; // metres that the user may pan away from the middle of the quay
  let on = false,
    rise = true,
    lift = 0,
    moved = false,
    raised = false;
  // Lists of solids: [x0, y0, z0, x1, y1, z1], enlarged by a margin when tested.
  function blocked(p, r, theta, phi) {
    const flat = r * Math.sin(phi),
      d = [flat * Math.sin(theta), r * Math.cos(phi), flat * Math.cos(theta)];
    const o = [p.x, p.y + 1.6, p.z];
    for (const list of solids)
      for (const b of list) {
        if (b[3] < p.x - r - 3 || b[0] > p.x + r + 3 || b[5] < p.z - r - 3 || b[2] > p.z + r + 3)
          continue;
        let a = 0.04,
          z = 1;
        for (let i = 0; i < 3 && a <= z; i++) {
          const m = i === 1 ? 0.8 : 1.4,
            u = (b[i] - m - o[i]) / d[i],
            v = (b[i + 3] + m - o[i]) / d[i];
          a = Math.max(a, Math.min(u, v));
          z = Math.min(z, Math.max(u, v));
        }
        // A box around the load itself (its own stack or crane) does not count.
        if (a <= z && a > 0.05) return true;
      }
    return false;
  }
  return {
    // Whether it is following something
    get active() {
      return on;
    },
    // Starts or stops following `target`. When `over` is true, the camera also rises over what is in
    // between and cannot be panned. Otherwise it only follows. Nothing limits the panning until the
    // next track(), or a flight to a ship that is far away, or back from it, would be cut short.
    // A camera that was raised stays where it was drawn, and the next flight leaves from there.
    set(v, target, over = false) {
      on = v;
      rise = over;
      ctrl.enablePan = !(v && over);
      ctrl.maxTargetRadius = Infinity;
      lift = 0;
      if (raised) cam.position.copy(high);
      raised = false;
      if (v) last.copy(target);
    },
    // Where to look at `target` from: `from` metres away, raised until nothing blocks it
    above(target, from) {
      ball.setFromVector3(from);
      while (ball.phi > 0.12 && blocked(target, ball.radius, ball.theta, ball.phi))
        ball.phi -= 0.07;
      return new Vector3().setFromSpherical(ball);
    },
    // Move the whole rig with the load. Returns false when it jumped elsewhere.
    track(target) {
      if (on) {
        offset.subVectors(target, last);
        if (offset.length() > 25) {
          this.set(true, target, rise);
          return false;
        }
        last.copy(target);
        cam.position.add(offset);
        ctrl.target.add(offset);
      }
      // The limit goes out with a ship. After that it comes back with the user, not before.
      const out = Math.min(ctrl.maxTargetRadius, ctrl.target.length());
      ctrl.maxTargetRadius = Math.max(most, on ? target.length() : 0, out);
      return true;
    },
    // On every frame without a flight, after the orbit controls, with dt in seconds. Raises the
    // camera until nothing blocks its target, fast, and lets it down slowly. After drawing,
    // restore() undoes it.
    avoid(dt) {
      moved = false;
      if (!on || !rise) return;
      wish.copy(cam.position);
      turn.copy(cam.quaternion);
      ball.setFromVector3(offset.subVectors(wish, ctrl.target));
      const { radius, theta, phi } = ball;
      let free = 0;
      while (phi - free > 0.12 && blocked(ctrl.target, radius, theta, phi - free)) free += 0.07;
      free = Math.min(free, phi - 0.08);
      lift += (free - lift) * (1 - Math.exp(-dt * (free > lift ? 7 : 2)));
      if (lift < 0.002) return;
      ball.phi = Math.max(0.06, phi - lift);
      cam.position.copy(ctrl.target).add(offset.setFromSpherical(ball));
      cam.lookAt(ctrl.target);
      high.copy(cam.position);
      moved = true;
    },
    // Give the orbit controls their own position back once the frame is drawn. The matrix of the
    // camera stays as it was drawn, because a click before the next frame is measured with it.
    restore() {
      raised = moved;
      moved = false;
      if (!raised) return;
      cam.position.copy(wish);
      cam.quaternion.copy(turn);
    },
    blocked,
  };
}
