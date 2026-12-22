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
if (!real)
  for (const ship of berths) for (const b of [ship.from, ship.to]) tag(b.id, b.x, 3, -0.75, "rtg");

export { tag, tags, untag };
