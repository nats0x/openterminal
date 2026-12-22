import { Spherical, Vector3 } from "three";
// Follow camera. The user keeps full control of the orbit; when a stack, ship or
// crane would block the view, the camera rises over it and comes back afterwards.
export function chase(cam, ctrl, solids) {
  const last = new Vector3(),
    wish = new Vector3(),
    offset = new Vector3(),
    ball = new Spherical();
  let on = false,
    rise = true,
    lift = 0,
    moved = false;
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
    get active() {
      return on;
    },
    // Around a crane or a ship the camera follows without rising over what is in between.
    set(v, target, over = true) {
      on = v;
      rise = over;
      ctrl.enablePan = !(v && over);
      lift = 0;
      if (v) last.copy(target);
    },
    // Move the whole rig with the load. Returns false when it jumped elsewhere.
    track(target) {
      if (!on) return true;
      offset.subVectors(target, last);
      last.copy(target);
      if (offset.length() > 25) return false;
      cam.position.add(offset);
      ctrl.target.add(offset);
      return true;
    },
    avoid(dt) {
      moved = false;
      if (!on || !rise) return;
      wish.copy(cam.position);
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
      moved = true;
    },
    // Give the orbit controls their own position back once the frame is drawn.
    restore() {
      if (!moved) return;
      cam.position.copy(wish);
      cam.lookAt(ctrl.target);
    },
    blocked,
  };
}
