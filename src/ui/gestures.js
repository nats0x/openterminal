const keys = {
    ...{ KeyW: "move", KeyA: "move", KeyS: "move", KeyD: "move" },
    ...{ KeyQ: "turn", KeyE: "turn", KeyR: "turn", KeyF: "turn" },
  },
  // Pixels from which a finger or the mouse is dragging. Two fingers take more, as they never move
  // at the same time.
  far = 8,
  both = 30;
// Calls done() with what somebody does to the view: "move", "turn" or "zoom". `ignored` tells the keys
// that belong to something else.
export function gestures({ page, canvas, ignored, done }) {
  const down = new Map(), // pointers on the canvas: where each one began and where it is
    middle = (k) => {
      const [a, b] = [...down.values()].map((p) => p[k]);
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])];
    };
  page.addEventListener("keydown", (e) => {
    const step = keys[e.code];
    if (step && !e.ctrlKey && !e.metaKey && !e.altKey && !ignored(e)) done(step);
  });
  canvas.addEventListener("wheel", () => done("zoom"), { passive: true });
  canvas.addEventListener("pointerdown", (e) => {
    const p = [e.clientX, e.clientY];
    down.set(e.pointerId, { from: p, now: p, button: e.button });
    // With another finger all of them begin again.
    for (const o of down.values()) o.from = o.now;
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = down.get(e.pointerId);
    if (!p) return;
    p.now = [e.clientX, e.clientY];
    if (down.size === 1 && Math.hypot(p.now[0] - p.from[0], p.now[1] - p.from[1]) > far)
      done(p.button === 2 ? "move" : "turn");
    if (down.size !== 2) return;
    const [x0, y0, d0] = middle("from"),
      [x, y, d] = middle("now");
    if (Math.abs(d - d0) > both) done("zoom");
    else if (Math.hypot(x - x0, y - y0) > both) done("move");
  });
  // The camera takes the pointer, so it always ends here.
  for (const type of ["pointerup", "pointercancel"])
    canvas.addEventListener(type, (e) => down.delete(e.pointerId));
}
