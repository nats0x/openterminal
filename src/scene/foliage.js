// Plants of the country that a train goes through. Leaves, needles, blades of grass and whole trees seen from
// far away are painted once on a texture, and each plant is a few cards of it. A kind is one mesh with as many
// copies as needed.
import * as T from "three";

const size = 256, // pixels of a picture, eight of them in two rows
  edge = 3, // that stay clear around it
  pictures = ["leaves", "needles", "grass", "plain", "fir", "tree", "row", "sunflower"],
  bark = [0.115, 0.083, 0.06],
  dark = [0.012, 0.03, 0.014]; // of the inside of a crown
let seed = 7;
const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  },
  some = (a, b) => a + (b - a) * random();

function paint() {
  const wide = 4 * size,
    data = new Uint8Array(4 * wide * 2 * size);
  let left, low;
  const dot = (i, j, color, light) => {
      const k = 4 * ((low + j) * wide + left + i);
      for (let c = 0; c < 3; c++) data[k + c] = Math.min(255, color[c] * light);
      data[k + 3] = 255;
    },
    // A leaf of so many pixels from its middle to its ends, with a half darker than the other. In a `row` it goes on
    // at the other side of the picture.
    leaf = (x, y, turn, long, broad, color, light = 1, row = false) => {
      const [c, s, r] = [Math.cos(turn), Math.sin(turn), Math.max(long, broad)];
      for (let j = Math.max(edge, Math.ceil(y - r)); j <= Math.min(size - 1 - edge, y + r); j++)
        for (let i = Math.ceil(x - r); i <= x + r; i++) {
          if (!row && (i < edge || i >= size - edge)) continue;
          const u = ((i - x) * c + (j - y) * s) / long,
            v = ((j - y) * c - (i - x) * s) / broad;
          if (Math.abs(v) < 1 - u * u)
            dot((i + size) % size, j, color, v > 0 ? light : 0.82 * light);
        }
    },
    white = [255, 255, 255],
    stem = [92, 74, 58],
    // A crown of small leaves in balls, [x, y, radius], the ones below and behind darker
    crown = (balls, many) => {
      for (let i = 0; i < many; i++) {
        const [x, y, r] = balls[i % balls.length],
          [a, d] = [some(0, 7), r * Math.sqrt(random())],
          up = Math.sin(a) * d;
        const light = 0.42 + 0.3 * (i / many) + (0.28 * (up / r + 1)) / 2;
        leaf(x + Math.cos(a) * d, y + up, some(0, 7), some(6, 10), some(3.5, 5.5), white, light);
      }
    },
    draw = {
      leaves() {
        for (let i = 0; i < 190; i++) {
          const [a, d] = [some(0, 7), 112 * random() ** 0.62];
          leaf(
            ...[
              128 + d * Math.cos(a),
              128 + d * Math.sin(a),
              some(0, 7),
              some(15, 23),
              some(7, 11),
            ],
            ...[white, 0.55 + (0.45 * i) / 190],
          );
        }
      },
      needles() {
        for (let i = 0; i < 40; i++) {
          const [a, d] = [some(0, 7), 92 * Math.sqrt(random())];
          for (let k = 0; k < 16; k++) {
            const way = some(0, 7);
            leaf(
              ...[
                128 + d * Math.cos(a) + 15 * Math.cos(way),
                128 + d * Math.sin(a) + 15 * Math.sin(way),
              ],
              ...[way, 17, 2.6, white, 0.5 + (0.5 * i) / 40],
            );
          }
        }
      },
      grass() {
        for (let i = 0; i < 64; i++) {
          const [x, h, lean] = [some(34, 222), some(90, 240), some(-46, 46)];
          for (let k = 0; k <= 40; k++) {
            const f = k / 40;
            leaf(
              ...[
                x + lean * f * f,
                edge + h * f,
                Math.PI / 2 - (lean * f) / h,
                6,
                4.6 * (1 - f) + 1.3,
              ],
              ...[white, 0.5 + 0.5 * f],
            );
          }
        }
      },
      plain() {
        for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) dot(i, j, white, 1);
      },
      fir() {
        for (let j = 0; j < 40; j++) leaf(128, j, 0, 5, 3, stem);
        for (let i = 0; i < 2600; i++) {
          const f = i / 2600, // from the lowest branches up
            tier = 1 - ((f * 9) % 1),
            x = some(-1, 1),
            reach = 104 * (1 - f) ** 0.86 * (0.62 + 0.38 * tier) + 3;
          leaf(
            ...[128 + x * reach, 16 + 232 * f - 13 * Math.abs(x) * (1 - f)],
            ...[x > 0 ? -0.5 : Math.PI + 0.5, some(6, 11), some(2.2, 3.6), white],
            0.4 + 0.42 * (1 - tier) + 0.18 * random(),
          );
        }
      },
      tree() {
        for (let j = 0; j < 110; j++) leaf(128, j, 0, 7 - j / 28, 3, stem);
        crown(
          [
            [128, 130, 78],
            [78, 122, 52],
            [180, 118, 50],
            [104, 178, 52],
            [156, 182, 50],
            [128, 206, 42],
          ],
          3000,
        );
      },
      row() {
        for (let i = 0; i < 900; i++) {
          const y = some(48, 218) + 24 * Math.sin((i % 7) * 0.9);
          leaf(
            ...[some(0, size), y, some(0, 7), some(10, 17), some(6, 10), white],
            ...[0.42 + (0.3 * i) / 900 + (0.28 * y) / size, true],
          );
        }
        for (const x of [64, 192]) for (let j = 0; j < 60; j++) leaf(x, j, 0, 5, 3, stem);
      },
      sunflower() {
        const [green, gold] = [
            [98, 128, 52],
            [246, 190, 34],
          ],
          heads = Array.from({ length: 7 }, (_, i) => [20 + 36 * i, some(178, 222)]);
        for (const [x, y] of heads) for (let j = 0; j < y; j++) leaf(x, j, 0, 3.4, 3, green, 0.7);
        for (let i = 0; i < 150; i++)
          leaf(
            ...[some(0, size), some(20, 178), some(-0.6, 0.6), some(14, 24), some(8, 13), green],
            ...[0.5 + (0.5 * i) / 150, true],
          );
        for (const [x, y] of heads) {
          for (let k = 0; k < 18; k++) {
            const a = (k * Math.PI) / 9;
            leaf(
              ...[x + 14 * Math.cos(a), y + 14 * Math.sin(a), a, 11, 4.4, gold],
              some(0.85, 1),
              true,
            );
          }
          for (let k = 0; k < 14; k++)
            leaf(
              ...[x + some(-5, 5), y + some(-5, 5), some(0, 7), 7, 6, [96, 62, 30]],
              some(0.7, 1),
            );
        }
      },
    };
  for (const [n, name] of pictures.entries()) {
    [left, low] = [size * (n % 4), size * Math.floor(n / 4)];
    draw[name]();
    // What is clear takes the colour of the rest, which shows at the edges from far away.
    const sum = [0, 0, 0, 0],
      each = (fn) => {
        for (let j = 0; j < size; j++)
          for (let i = 0; i < size; i++) fn(4 * ((low + j) * wide + left + i));
      };
    each((k) => {
      if (data[k + 3]) for (let c = 0; c < 4; c++) sum[c] += c < 3 ? data[k + c] : 1;
    });
    each((k) => {
      if (!data[k + 3]) for (let c = 0; c < 3; c++) data[k + c] = sum[c] / sum[3];
    });
  }
  const map = new T.DataTexture(data, wide, 2 * size);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Plain material of all the plants, which takes light from both sides. `more` goes in the vertex shader, with the
// place of a point in `transformed`.
let map;
export function leafy(more = "", uniforms = {}) {
  map ??= paint();
  const m = new T.MeshLambertMaterial({
    ...{ map, alphaTest: 0.42, alphaToCoverage: true, side: T.DoubleSide, vertexColors: true },
  });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${Object.keys(uniforms)
          .map((k) => `uniform float ${k};`)
          .join("")}`,
      )
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${more}`)
      // As in light.js, the alpha of a vertex says how much of the colour of its copy it takes.
      .replace(
        "#include <color_vertex>",
        "vColor=vec4(mix(color.rgb,instanceColor.rgb,color.a),1.);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <normal_fragment_begin>",
        T.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""),
      )
      // What comes through the leaves
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=.1*diffuseColor.rgb;",
      );
  };
  m.customProgramCacheKey = () => `leafy${more}`;
  return m;
}

// A plant from draw(card, trunk). A card is a picture of w by h around x, y, z, turned `turn` around Y and leaning
// `lean` back. It takes the light as a point of a ball around `heart`, and `light`, from 0 to 1, is as much of the
// colour of the copy as it has; a list of three is a colour of its own.
function plant(draw) {
  const at = [],
    normal = [],
    uv = [],
    color = [],
    index = [],
    o = new T.Object3D(),
    v = new T.Vector3();
  o.rotation.order = "YXZ";
  const card = (name, [x, y, z], w, h, turn, lean, heart, light) => {
    const n = pictures.indexOf(name),
      first = at.length / 3;
    o.position.set(x, y, z);
    o.rotation.set(lean, turn, 0);
    o.updateMatrix();
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      v.set((i - 0.5) * w, (j - 0.5) * h, 0).applyMatrix4(o.matrix);
      at.push(...v);
      if (heart) v.sub(o.position.fromArray(heart)).normalize();
      else v.set(0, 0, 0);
      o.position.set(x, y, z);
      v.y += heart ? 0.45 : 1;
      normal.push(...v.normalize());
      uv.push(((n % 4) + i) / 4, (Math.floor(n / 4) + j) / 2);
      color.push(...(Array.isArray(light) ? [...light, 0] : [...dark, light]));
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  // Three sides, from the ground
  const trunk = (h, r, x = 0, z = 0) => {
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3;
      card(
        "plain",
        [x + 0.5 * r * Math.sin(a), h / 2, z + 0.5 * r * Math.cos(a)],
        1.7 * r,
        h,
        a,
        0,
        [0, h / 2, 0],
        bark,
      );
    }
  };
  draw(card, trunk);
  const g = new T.BufferGeometry();
  for (const [name, list, n] of [
    ["position", at, 3],
    ["normal", normal, 3],
    ["uv", uv, 2],
    ["color", color, 4],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(list, n));
  g.setIndex(index);
  return g;
}
// Cards all around a ball, `flat` times as high as it is wide
function ball(card, name, [x, y, z], r, many, { flat = 1, heart = [x, y, z], floor = 0.42 } = {}) {
  for (let i = 0; i < many; i++) {
    const up = 1 - (2 * (i + 0.5)) / many,
      a = 2.4 * i + 9 * x,
      out = Math.sqrt(1 - up * up),
      p = [
        x + 0.62 * r * out * Math.sin(a),
        y + 0.62 * r * up * flat,
        z + 0.62 * r * out * Math.cos(a),
      ];
    card(
      name,
      p,
      1.5 * r,
      1.5 * r * Math.min(1, flat * 1.3),
      a + some(-0.7, 0.7),
      some(-0.9, 0.5),
      heart,
      floor + (1 - floor) * (0.5 + 0.5 * up),
    );
  }
}
// Two pictures of a whole plant, across each other
const crossed = (card, name, w, light, heart) => {
  for (const turn of [0.3, 0.3 + Math.PI / 2]) card(name, [0, 0.5, 0], w, 1, turn, 0, heart, light);
};
// All of them 1 m tall, but for a row, which is also 2.6 m long along X
const shapes = {
  oak: (card, trunk) => {
    trunk(0.5, 0.035);
    for (const [x, y, z, r] of [
      [0, 0.6, 0, 0.27],
      [0.23, 0.55, 0.06, 0.2],
      [-0.21, 0.57, -0.09, 0.21],
      [0.05, 0.55, -0.23, 0.19],
      [-0.07, 0.53, 0.22, 0.2],
      [0.07, 0.8, 0.02, 0.19],
      [-0.11, 0.75, 0.05, 0.17],
    ])
      ball(card, "leaves", [x, y, z], r, 7, { heart: [0.5 * x, 0.5, 0.5 * z] });
  },
  olive: (card, trunk) => {
    trunk(0.45, 0.05);
    for (const [x, y, z, r] of [
      [0.12, 0.62, 0.08, 0.31],
      [-0.17, 0.6, 0.05, 0.28],
      [0.02, 0.64, -0.2, 0.27],
    ])
      ball(card, "leaves", [x, y, z], r, 6, { heart: [0.5 * x, 0.45, 0.5 * z] });
  },
  poplar: (card, trunk) => {
    trunk(0.2, 0.022);
    for (let i = 0; i < 9; i++) {
      const f = i / 8;
      ball(card, "leaves", [0, 0.16 + 0.74 * f, 0], 0.1 * Math.sqrt(1.1 - f) + 0.035, 4, {
        heart: [0, 0.1 + 0.7 * f, 0],
        floor: 0.5,
      });
    }
  },
  pine: (card, trunk) => {
    trunk(0.74, 0.028);
    for (const [x, y, z, r] of [
      [0, 0.86, 0, 0.27],
      [0.24, 0.81, 0.08, 0.2],
      [-0.23, 0.8, -0.06, 0.21],
      [0.02, 0.8, -0.24, 0.19],
      [-0.03, 0.79, 0.24, 0.19],
    ])
      ball(card, "needles", [x, y, z], r, 7, {
        flat: 0.5,
        heart: [0.4 * x, 0.6, 0.4 * z],
        floor: 0.3,
      });
  },
  shrub: (card) => ball(card, "leaves", [0, 0.42, 0], 0.62, 8, { flat: 0.85, heart: [0, 0, 0] }),
  grass: (card) => crossed(card, "grass", 1.5, 0.92),
  fir: (card) => crossed(card, "fir", 0.62, 0.95, [0, 0.35, 0]),
  tree: (card) => crossed(card, "tree", 1, 0.95, [0, 0.4, 0]),
  row: (card) => {
    for (const s of [-1, 1])
      card("row", [0, 0.5, 0.17 * s], 2.6, 1, 0, 0.12 * s, [0, 0.1, -1.4 * s], 0.95);
    card("row", [0, 0.82, 0], 2.6, 0.5, 0, Math.PI / 2, null, 1);
  },
  sunflower: (card) => card("sunflower", [0, 0.5, 0], 2.6, 1, 0, -0.15, null, [1, 1, 1]),
};
const made = {},
  o = new T.Object3D(),
  tone = new T.Color();
// Keeps copies of the plants with put() until close(), which adds their meshes to `parent`.
export function garden(parent, material) {
  const kinds = {};
  return {
    // A copy of a kind standing at x, y, z: `h` metres tall and `wide` times as broad as usual
    put(kind, x, y, z, h, c, { wide = 1, turn = (x * 7.3 + z * 3.1) % 6.28 } = {}) {
      kinds[kind] ??= [];
      kinds[kind].push([x, y, z, h, c, wide, turn]);
    },
    close() {
      for (const [kind, list] of Object.entries(kinds)) {
        made[kind] ??= plant(shapes[kind]);
        const m = new T.InstancedMesh(made[kind].clone(), material, list.length);
        for (const [i, [x, y, z, h, c, wide, turn]] of list.entries()) {
          o.position.set(x, y, z);
          o.rotation.y = turn;
          o.scale.set(h * wide, h, h * wide);
          if (kind === "row" || kind === "sunflower") o.scale.set(1, h, 1);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
          m.setColorAt(i, tone.set(c));
        }
        m.name = kind;
        m.userData.small = !["tree", "fir", "poplar"].includes(kind); // not seen from far away
        m.receiveShadow = kind === "grass" || kind === "shrub";
        parent.add(m);
      }
    },
  };
}
