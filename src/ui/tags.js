import { place } from "../model/motion.js";
import { berths } from "../scene/plan.js";
import { V } from "../scene/stage.js";
import { $ } from "./dom.js";
import { real } from "./live.js";

const tags = [];
function tag(text, x, y, z, cls = "") {
  const el = document.createElement("span");
  el.className = `tag ${cls}`;
  el.textContent = text;
  $("#labels").append(el);
  const item = { el, pos: V(x, y, z) };
  tags.push(item);
  return item;
}
function untag(o) {
  o.el.remove();
  tags.splice(tags.indexOf(o), 1);
}
// Bollards of each berth, named only in the quay view.
const bollards = (real ? [] : berths).flatMap((ship) =>
  [ship.from, ship.to].map((b) => {
    const { x, z } = place(ship.frame, b.x, -0.75);
    return tag(b.id, x, 3, z);
  }),
);

export { bollards, tag, tags, untag };
