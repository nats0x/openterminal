// Works out what an incident costs apart from the page, which goes on meanwhile. It gets first the plan of
// the terminal, as { layout, zone, real, at } with the hour of the menu, and then questions, as { turn, ...what impactAt() takes }. It
// answers { turn, found }, but for a question that comes after another one.
import "./tongue.js";
import words from "../../i18n/en-incidents.js";
import { addWords } from "../../i18n/index.js";
import { impactAt, placesOf } from "../../model/incidents/impact.js";
import { still } from "../../model/queues.js";
import { worldOf } from "../../model/world.js";

addWords(words);
let world,
  last = 0;
globalThis.onmessage = async ({ data: { layout, zone, real, at, turn, ...question } }) => {
  if (layout) {
    world = still(worldOf(layout, zone, real), at);
    return;
  }
  last = turn;
  let found = null;
  for (const place of placesOf(world, question)) {
    await new Promise((next) => setTimeout(next));
    if (turn !== last) return;
    found = impactAt(world, place, question);
    if (found) break;
  }
  postMessage({ turn, found });
};
