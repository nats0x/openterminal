import * as T from "three";
import { tinted } from "./kit.js";
import { carrierRopes, carrierSpreader, roller, slack } from "./makers/carrier-parts.js";
import { painted } from "./makers/colores.js";
import { scene } from "./stage.js";
import { stretch, telescopes } from "./telescope.js";

const pose = new T.Matrix4(),
  wheel = new T.Matrix4(),
  spin = new T.Matrix4(),
  hidden = new T.Matrix4().makeScale(0, 0, 0);
// Up to `count` machines of carrierOf() that move over the ground, in one draw call for each kind of
// piece. It has the functions of fleet() in yard.js that both kinds of vehicle need.
export function machinery(machine, count) {
  const { kind, maker, axles, track, rope } = machine,
    // A piece in the colours that the settings ask for, `each` of them for a machine
    layer = (name, build, each = 1) => {
      const geometry = painted(kind, maker, name, build),
        m =
          name === "spreader"
            ? telescopes(geometry, count)
            : new T.InstancedMesh(geometry, tinted, count * each);
      m.count = 0;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.userData.owners = [];
      scene.add(m);
      return m;
    };
  const ends = axles.flatMap((x, i) => {
    // The front goes to -X. An axle in the middle does not steer.
    const side = i === 0 ? 1 : i === axles.length - 1 ? -1 : 0;
    return [-track, track].map((z) => [x, z, side]);
  });
  const body = layer("body", machine.body),
    wheels =
      ends.length > 0 &&
      layer("wheel", () => roller(machine.wheel, machine.tyre ?? 0.46, machine.hub), ends.length),
    spreader = rope && layer("spreader", ({ hook }) => carrierSpreader(hook, machine)),
    ropes = rope && layer("ropes", () => carrierRopes(machine, rope - 1.88 - slack)),
    all = [body, wheels, spreader, ropes].filter(Boolean),
    poses = [];
  return {
    // The ones that a click looks at
    meshes: [body, spreader].filter(Boolean),
    wheels,
    // Where a machine is now, or null out of sight
    poseOf: (i) => poses[i],
    // Adds one that belongs to `who` and returns its number for set(). It stays hidden until then.
    add(who) {
      const i = poses.push(null) - 1;
      for (const m of all) {
        m.count += m === wheels ? ends.length : 1;
        m.userData.owners.push({ ...who, rig: i });
      }
      this.set(i, null);
      return i;
    },
    // Puts machine i at a pose of the model, or hides it without one. It runs on every frame.
    set(i, p) {
      poses[i] = p;
      if (!p) {
        for (const m of all) if (m !== wheels) m.setMatrixAt(i, hidden);
        for (let k = 0; k < ends.length; k++) wheels.setMatrixAt(i * ends.length + k, hidden);
        return;
      }
      pose.makeRotationY(p.angle).setPosition(p.x, 0, p.z);
      body.setMatrixAt(i, pose);
      // Less than a turn, as `run` grows with the hour
      spin.makeRotationZ((p.run / machine.wheel) % (2 * Math.PI));
      for (let k = 0; k < ends.length; k++) {
        const [x, z, side] = ends[k];
        wheel.makeRotationY(side * p.steer).setPosition(x, machine.wheel, z);
        wheels.setMatrixAt(i * ends.length + k, wheel.multiply(spin).premultiply(pose));
      }
      if (!rope) return;
      stretch(spreader, i, p);
      spreader.setMatrixAt(i, wheel.copy(pose).setPosition(p.x, p.y, p.z));
      wheel.makeScale(1, rope - p.y - slack, 1).setPosition(0, rope, 0);
      ropes.setMatrixAt(i, wheel.premultiply(pose));
    },
    // Uploads what set() wrote, once a frame. The sphere goes too, for the reason of fleet().
    commit() {
      for (const m of all) {
        m.instanceMatrix.needsUpdate = true;
        m.boundingSphere = null;
      }
    },
  };
}
