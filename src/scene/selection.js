import * as T from "three";
import { tag } from "../ui/tags.js";
import { container, palettes, reefers, storage } from "./containers.js";
import { box } from "./kit.js";
import { G, traffic } from "./plan.js";
import { machines } from "./rtg.js";
import { scene } from "./stage.js";
import { trucks } from "./vehicles.js";
import { yardSystem } from "./yard.js";

const outline = new T.LineSegments(
  new T.EdgesGeometry(new T.BoxGeometry(12.23, 2.73, 2.55)),
  new T.LineBasicMaterial({
    color: 0x2dffce,
    depthTest: false,
    transparent: true,
  }),
);
outline.renderOrder = 10;
scene.add(outline);
const highlight = box(
  0,
  0,
  0,
  12.18,
  2.68,
  2.49,
  new T.MeshBasicMaterial({
    color: 0x26ffcc,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  }),
  scene,
);
highlight.castShadow = highlight.receiveShadow = false;
const preview = outline.clone();
preview.material = new T.LineBasicMaterial({ color: 0xffffcf });
preview.visible = false;
scene.add(preview);
const { stations, pickables } = yardSystem({
  G,
  stations: traffic.stations,
  trucks,
  machines,
  tag,
  scene,
  container,
  palettes,
  reefers,
  storage,
});
trucks.commit();

export { highlight, outline, pickables, preview, stations };
