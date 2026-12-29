import { $, all } from "./dom.js";
import { gestures } from "./gestures.js";

const store = "ot3d.guide";
// How to move around, one thing at a time over the bar. It opens by itself the first time, if `first`, and
// each thing gives way to the next one once it is done, in any order. After the last one it closes. Returns
// what marks one from outside.
export function guide({ canvas, ignored, first }) {
  const card = $("#guide"),
    steps = all("#guide li"),
    close = () => {
      card.hidden = true;
      try {
        localStorage.setItem(store, "1");
      } catch {} // it will open again the next time
    },
    // The first one to do is the one on the screen.
    show = () => {
      const next = steps.find((e) => !e.classList.contains("done"));
      for (const e of steps) e.classList.toggle("now", e === next);
      if (!next) close();
    },
    done = (name) => {
      if (card.hidden) return;
      const step = steps.find((e) => e.dataset.step === name);
      if (step.classList.contains("done")) return;
      step.classList.add("done");
      if (step.classList.contains("now")) setTimeout(show, 900);
    },
    open = () => {
      for (const e of steps) e.classList.remove("done");
      card.hidden = false;
      show();
    };
  $("#guideClose").onclick = close;
  // Its keys go down with those of the keyboard.
  for (const type of ["keydown", "keyup"])
    addEventListener(type, (e) => {
      for (const cap of all("#guide kbd"))
        if (e.code === `Key${cap.textContent}`) cap.classList.toggle("on", type === "keydown");
    });
  $("#guideOpen").onclick = open;
  gestures({ page: window, canvas, ignored, done });
  let seen = false;
  try {
    seen = Boolean(localStorage.getItem(store));
  } catch {}
  if (first && !seen) open();
  return done;
}
