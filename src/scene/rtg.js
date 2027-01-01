import * as T from "three";
import { reelTurn } from "../model/cable.js";
import { classAt } from "../model/imo.js";
import { otherOf } from "../model/layout.js";
import { isCold } from "../model/reefer.js";
import { idleRtg } from "../model/sim.js";
import { idleBlocks } from "../model/traffic.js";
import { gantries } from "./blocks.js";
import { container, storage } from "./containers.js";
import { label } from "./danger.js";
import { portal, portalReel } from "./gantry.js";
import { hoist } from "./hoist.js";
import { bake, box, flush, letter, paint, tinted, white } from "./kit.js";
import { craneColour, painted } from "./makers/colores.js";
import * as reels from "./makers/reels.js";
import { craneOf } from "./makers/yard.js";
import { G, traffic } from "./plan.js";
import { lamps, scene } from "./stage.js";

// Every container block has its yard crane: as wide as its rows, on tyres or, when it is
// automatic, on rails. The ones without a driver on board have no cab, and those of a maker have
// their own shape.
const kinds = new Map();
for (const b of gantries) {
  const auto = b.mode === "auto",
    crane = craneOf(b),
    key = `${b.rows}${auto}${crane?.maker}`;
  if (!kinds.has(key)) kinds.set(key, { rows: b.rows, auto, crane, list: [] });
  kinds.get(key).list.push(b);
}
const o = new T.Object3D(),
  at = new T.Object3D(),
  meshes = new Map(),
  // Z of the second row of legs of the crane of a block
  backOf = (b) => -6.6 - 3 * b.rows,
  // The electric cranes, with their cable reels. That of a crane on tyres is so many metres inside its
  // second row of legs.
  wired = new Map(
    gantries.flatMap((b) => {
      const crane = craneOf(b),
        reel = crane ? crane.reel : b.mode === "auto" && portalReel;
      return reel ? [[b, { z: backOf(b) + reel.in, ...reel }]] : [];
    }),
  ),
  // The piece of cable that lies on the ground, an instance for each one
  lying = wired.size > 0 && new T.InstancedMesh(reels.metre(), tinted, wired.size);
if (lying) {
  lying.receiveShadow = true;
  lying.frustumCulled = false;
  lying.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(lying);
}
// The cable comes out of the ground at the end of the block where the trucks come in.
const outlet = (b) => (b.dir < 0 ? b.x1 + 2.4 : b.x0 - 2.4);
for (const [b, reel] of wired) {
  const v = b.lane - b.dir * reel.z,
    // Adds a box to the ground of the block
    put = (x, y, w, ...rest) => {
      const p = b.at(x, w);
      box(p.x, y, p.z, ...rest).rotation.y = p.angle;
    };
  reels.channel(b.x0 - 3.6, b.x1 + 3.6, v, put);
  reels.pit(outlet(b), v, b.dir, put);
}
flush();
// What turns the reel of a block, the instance `index` of `drums`, and lays its cable, for the crane at u
// of the block and the matrix of its place
function winder(b, drums, index) {
  const reel = wired.get(b),
    { z } = reel,
    drop = reels.dropOf(reel),
    k = [...wired.keys()].indexOf(b);
  return (u, matrix) => {
    // Seen from the crane the pit is towards +X, unless it has gone past it to the other half of the block.
    const { d, x, y, long } = reels.laid(drop, (outlet(b) - u) * -b.dir);
    at.position.set(reel.x, reel.y, z);
    at.rotation.z = reelTurn(long, reels.wound(reel), reel.side);
    at.scale.setScalar(1);
    at.updateMatrix();
    drums.setMatrixAt(index, at.matrix.premultiply(matrix));
    at.position.set(d < 0 ? x - long : x, y, z);
    at.rotation.z = 0;
    at.scale.set(long, 1, 1);
    at.updateMatrix();
    lying.setMatrixAt(k, at.matrix.premultiply(matrix));
    drums.instanceMatrix.needsUpdate = lying.instanceMatrix.needsUpdate = true;
  };
}
for (const { rows, auto, crane, list } of kinds.values()) {
  const back = backOf({ rows }),
    body = crane
      ? painted(crane.kind, crane.maker, rows, (paint) => crane.tower([6, back], paint))
      : portal([6, back], auto, auto);
  const bodies = new T.InstancedMesh(body, tinted, list.length);
  bodies.castShadow = bodies.receiveShadow = true;
  const [far, up] = crane?.lamps ?? [7.28, 15.82];
  for (const x of [-far, far])
    for (const z of [2.5, back + 12.1, back + 4.1]) box(x, up, z, 0.6, 0.14, 0.9, lamps);
  const lights = new T.InstancedMesh(bake(), lamps, list.length);
  for (const m of [bodies, lights]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  // The part of the reels that turns
  const reel = wired.get(list[0]),
    turning = (paint) => reels.wheel(reel, paint, 12, 3),
    drums =
      reel &&
      new T.InstancedMesh(
        crane ? painted(crane.kind, crane.maker, "reel", turning) : turning({}),
        tinted,
        list.length,
      );
  if (drums) {
    drums.castShadow = true;
    drums.frustumCulled = false;
    drums.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(drums);
  }
  for (const [i, b] of list.entries()) {
    bodies.setColorAt(i, new T.Color(craneColour.rtg));
    meshes.set(b, [[bodies, lights], i, reel && winder(b, drums, i)]);
  }
  scene.add(bodies, lights);
}
// The names of the blocks, all in one picture, and the boards of their cranes, two for each one and in
// one draw call. The attribute `cell` has the place of the name of each board in the picture.
const names = [...new Set(gantries.map((b) => b.name.trim()))],
  [wide, tall] = [451, 96],
  across = Math.ceil(Math.sqrt((names.length * tall) / wide)) || 1,
  down = Math.ceil(names.length / across) || 1,
  picture = paint(across * wide, down * tall, (g) => {
    for (const [i, name] of names.entries()) {
      g.save();
      g.translate((i % across) * wide, Math.floor(i / across) * tall);
      letter(g, wide, tall, name, 0x17303f, white);
      g.restore();
    }
  }),
  light = picture.onBeforeCompile,
  face = new T.BoxGeometry(5.4, 1.15, 0.04),
  { uv } = face.attributes,
  boards = new T.InstancedMesh(face, picture, 2 * gantries.length);
picture.onBeforeCompile = (shader) => {
  light(shader);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 cell;")
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv+=cell;");
};
picture.customProgramCacheKey = () => "names";
for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / across, 1 + (uv.getY(i) - 1) / down);
face.setAttribute(
  "cell",
  new T.InstancedBufferAttribute(
    new Float32Array(
      gantries.flatMap((b) => {
        const i = names.indexOf(b.name.trim()),
          own = [(i % across) / across, -Math.floor(i / across) / down];
        return [...own, ...own];
      }),
    ),
    2,
  ),
);
// On the face of a beam, where their shadow does not show
boards.receiveShadow = true;
boards.frustumCulled = false;
boards.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(boards);
// For each block, what draws its crane in a state of the model. The body, the hoist and the boards are
// instances, and each crane adds up to two containers of its own.
const machines = new Map(
  gantries.map((b, i) => {
    const { angle } = b.frame,
      [parts, index, wind] = meshes.get(b),
      crane = craneOf(b),
      [up, out] = crane?.sign ?? [16.75, 1.35];
    // The board at each end of the crane: its instance, its place across the block and its turn
    const ends = [
      [2 * i, b.lane - b.dir * (6 + out), 0],
      [2 * i + 1, b.lane + b.dir * (6.6 + 3 * b.rows + out), Math.PI],
    ];
    // Bays where it stops, each one with the crane that has it
    const bays = b.stops.map((dx) => {
        const at = (o) => o.bays.findIndex((x) => Math.abs(x - b.x - dx) < 1);
        return at(b) < 0 && b.twin ? [otherOf(G, b), at(otherOf(G, b))] : [b, at(b)];
      }),
      // A container for each bay where the crane stops, which it shows when it moves one there
      boxes = bays.map(([own, bay], k) => {
        const line = (i * 3 + k * 5) % 8,
          cold = isCold(own, bay),
          m = container(0, 0, 0, line, scene, undefined, undefined, cold);
        // The machinery of a reefer looks to its rack.
        m.rotation.y = angle + (own.face?.[bay] > 0 ? Math.PI : 0);
        if (b.cargo === "imo") label(m, classAt(own, bay));
        return m;
      }),
      lift = hoist(15.6, b.mode === "manual", scene, crane);
    b.craneX = b.x;
    // Draws one state of the crane, as given by the model.
    const move = ({ dx, trolley, height, locked, moved, open, twin }) => {
      const x = b.x + dx,
        at = b.at(x, b.lane);
      b.craneX = x;
      o.position.set(at.x, 0, at.z);
      // The model has its stacks on -Z. Mirrored rows turn it round.
      const turned = angle + (b.dir < 0 ? 0 : Math.PI);
      o.rotation.y = turned;
      o.updateMatrix();
      for (const m of parts) {
        m.setMatrixAt(index, o.matrix);
        m.instanceMatrix.needsUpdate = true;
      }
      wind?.(x, o.matrix);
      for (const [n, v, turn] of ends) {
        const p = b.at(x, v);
        o.position.set(p.x, up, p.z);
        o.rotation.y = turned + turn;
        o.updateMatrix();
        boards.setMatrixAt(n, o.matrix);
      }
      boards.instanceMatrix.needsUpdate = true;
      const head = b.at(x, b.lane + b.dir * trolley);
      // The cab looks at the lane: on the side of the stacks it would go into the legs.
      lift(head.x, head.z, height, locked, turned, { open, twin });
      moved.forEach((m, k) => {
        const p = b.at(b.x + m.dx, b.lane + b.dir * m.row);
        boxes[k].position.set(p.x, m.y, p.z);
        boxes[k].visible = !m.hidden && (m.held || storage.visible);
      });
    };
    return [b, move];
  }),
);
flush();
const idle = [...idleBlocks(G, traffic)];
// Runs on every frame, with t in seconds since 1970. The cranes without trucks keep tidying their
// block.
function updateIdle(t) {
  for (const [b, ahead] of idle) machines.get(b)(idleRtg(t + ahead, b.stops, b.end > 0, b.keep));
}

export { machines, updateIdle };
