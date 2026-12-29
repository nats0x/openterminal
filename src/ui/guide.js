import { $, all } from "./dom.js";
import { gestures } from "./gestures.js";

const store = "ot3d.guide";
// Card that teaches how to move around. It opens by itself the first time, if `first`, and marks each
// thing once it is done. With all of them it closes. Returns what marks one from outside.
export function guide({ canvas, ignored, first }) {
  const card = $("#guide"),
    steps = all("#guide li"),
    close = () => {
      card.hidden = true;
      try {
        localStorage.setItem(store, "1");
      } catch {} // it will open again the next time
    },
    done = (name) => {
      if (card.hidden) return;
      const step = steps.find((e) => e.dataset.step === name);
      if (step.classList.contains("done")) return;
      step.classList.add("done");
      if (steps.every((e) => e.classList.contains("done"))) setTimeout(close, 1200);
    };
  $("#guideClose").onclick = close;
  // Its keys go down with those of the keyboard.
  for (const type of ["keydown", "keyup"])
    addEventListener(type, (e) => {
      for (const cap of all("#guide kbd"))
        if (e.code === `Key${cap.textContent}`) cap.classList.toggle("on", type === "keydown");
    });
  $("#guideOpen").onclick = () => {
    for (const e of steps) e.classList.remove("done");
    card.hidden = false;
  };
  gestures({ page: window, canvas, ignored, done });
  let seen = false;
  try {
    seen = Boolean(localStorage.getItem(store));
  } catch {}
  card.hidden = !first || seen;
  return done;
}
