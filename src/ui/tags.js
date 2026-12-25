import { place } from "../model/motion.js";
import { berths } from "../scene/plan.js";
import { V } from "../scene/stage.js";
import { $ } from "./dom.js";
import { real } from "./live.js";

const tags = [];
// Adds a label at a point of the scene, in metres. On every frame main.js places it on the screen
// by its `pos`, or leaves it out if its `hide` is true. With the class sensor or ship it is seen
// even when the names are off. untag() takes it away.
function tag(text, x, y, z, cls = "") {
  const el = document.createElement("span");
  el.className = `tag ${cls}`;
  el.textContent = text;
  $("#labels").append(el);
  const item = { el, pos: V(x, y, z) };
  tags.push(item);
  return item;
}
// Once for each label: one that is no longer in the list would take the last of the others with it.
function untag(o) {
  o.el.remove();
  tags.splice(tags.indexOf(o), 1);
}
// Bollards of each berth, or none with real ships. main.js only shows them with the names on and
// while it follows a quay crane or a ship.
const bollards = (real ? [] : berths).flatMap((ship) =>
  [ship.from, ship.to].map((b) => {
    const { x, z } = place(ship.frame, b.x, -0.75);
    return tag(b.id, x, 3, z);
  }),
);

export { bollards, tag, tags, untag };
