import * as T from "three";
import { lit } from "./light.js";
import { software } from "./stage.js";

// The one material of the city, the bridge and the buildings of the port area. Every wall says with
// its vertices which facade it wears, so a whole city is a single draw call.

const px = 256, // of each tile, which has 4 x 4 windows
  cells = 4;
// A tile is drawn cell by cell. `wall` and `glass` take the place of a rectangle inside the cell,
// from 0 to 1 and from the top down. Walls take the colour of each building, glass keeps its own and
// lights up at night. `solid` keeps its own and stays dark.
const tiles = {
  // Bare wall, in the colour of the building
  plain: () => {},
  // Window with frame, sill and lintel
  flats({ wall, glass }, i, j) {
    wall("#fff", 0.24, 0.16, 0.52, 0.66);
    glass(["#36485a", "#3d5264"][(i + j) % 2], 0.28, 0.2, 0.44, 0.58);
    wall("#eee", 0.485, 0.2, 0.03, 0.58);
    wall("#a9a9a6", 0.22, 0.82, 0.56, 0.045);
    wall("#cfcfcb", 0, 0.965, 1, 0.035);
  },
  // Narrow window with shutters and a small balcony
  shutters({ wall, glass, solid }, i, j) {
    glass("#33424f", 0.33, 0.14, 0.34, 0.72);
    wall("#f6f6f2", 0.49, 0.14, 0.02, 0.72);
    for (const x of [0.17, 0.68]) {
      wall("#7d8178", x, 0.14, 0.15, 0.7);
      for (let y = 0.18; y < 0.82; y += 0.07) wall("#5f635b", x + 0.02, y, 0.11, 0.02);
    }
    if ((i + j) % 2) {
      wall("#b9b7b0", 0.12, 0.86, 0.76, 0.06);
      for (let x = 0.14; x < 0.87; x += 0.06) solid("#2a3035", x, 0.6, 0.014, 0.26);
      solid("#2a3035", 0.12, 0.59, 0.76, 0.022);
    }
    wall("#d8d6cf", 0, 0.97, 1, 0.03);
  },
  // Curtain wall: glass from floor to floor with a dark spandrel
  curtain({ glass, solid }, i, j) {
    glass(["#4c6a80", "#587890", "#456379"][(i * 3 + j) % 3], 0, 0, 1, 1);
    solid("#3b4c59", 0, 0.8, 1, 0.2);
    solid("#93a1a9", 0, 0, 0.045, 1);
    solid("#7d8b94", 0, 0.785, 1, 0.03);
  },
  // Bands of glass and wall
  ribbon({ wall, glass }, i, j) {
    glass(["#3c5263", "#45606f"][(i + j) % 2], 0, 0.16, 1, 0.52);
    wall("#d5d8d8", 0, 0.14, 0.03, 0.56);
    wall("#9ea3a3", 0, 0.68, 1, 0.035);
    wall("#f2f2f0", 0, 0.9, 1, 0.02);
  },
  // Tall piers with the windows sunk between them
  piers({ wall, glass, solid }) {
    solid("#5b6166", 0.24, 0, 0.52, 1);
    glass("#33444f", 0.27, 0.1, 0.46, 0.62);
    solid("#6d747a", 0.49, 0, 0.025, 1);
    wall("#c5c3bd", 0.2, 0, 0.045, 1);
    wall("#e9e7e1", 0.03, 0, 0.03, 1);
  },
  // Deep concrete grid
  grid({ wall, glass }, i) {
    wall("#8d9190", 0.12, 0.12, 0.76, 0.76);
    glass(["#2f4250", "#3a4f5d"][i % 2], 0.18, 0.22, 0.7, 0.66);
    wall("#6f7473", 0.12, 0.12, 0.76, 0.1);
    wall("#e0e0dc", 0.52, 0.22, 0.03, 0.66);
  },
  // Brick with wide paned windows, of an old warehouse
  brick({ wall, glass, solid }) {
    for (let y = 0, r = 0; y < 1; y += 1 / 16, r++) {
      wall("#c9c0b8", 0, y, 1, 0.012);
      for (let x = r % 2 ? 0.06 : 0; x < 1; x += 0.125) wall("#d3cbc3", x, y, 0.012, 1 / 16);
    }
    wall("#e6ded2", 0.14, 0.12, 0.72, 0.07);
    glass("#3f5058", 0.17, 0.19, 0.66, 0.6);
    for (let x = 0.17; x < 0.84; x += 0.165) solid("#22292d", x - 0.01, 0.19, 0.02, 0.6);
    for (let y = 0.19; y < 0.8; y += 0.15) solid("#22292d", 0.17, y - 0.01, 0.66, 0.02);
    wall("#e6ded2", 0.14, 0.79, 0.72, 0.05);
  },
  // Flats with a running terrace on every floor
  terrace({ wall, glass, solid }, i, j) {
    wall("#8b8f90", 0, 0.1, 1, 0.9);
    glass("#34444f", 0.04, 0.14, 0.62, 0.72);
    solid("#e6e9e8", 0.34, 0.14, 0.025, 0.72);
    if ((i + 2 * j) % 4 === 1) solid("#e8dfc8", 0.04, 0.14, 0.3, 0.45);
    solid("#8fa6ae", 0, 0.52, 1, 0.38);
    solid("#dfe5e6", 0, 0.5, 1, 0.025);
    for (const x of [0, 0.33, 0.66]) solid("#b9c6ca", x, 0.52, 0.015, 0.38);
    wall("#fff", 0, 0.9, 1, 0.1);
    wall("#fff", 0, 0, 1, 0.1);
    if (!(i % 2)) wall("#f3f3f0", 0.94, 0, 0.06, 1);
  },
  // Shop front with its sign and awning
  shops({ wall, glass, solid }, i, j) {
    const k = i + 4 * j;
    solid("#3a4146", 0, 0, 1, 1);
    glass("#6c7f86", 0.07, 0.36, 0.86, 0.56);
    solid(
      ["#2e5e6e", "#a8432f", "#33513c", "#d8b04a", "#28334a", "#7a3550", "#e4e0d4", "#3f7f7a"][
        (k * 5) % 8
      ],
      0.03,
      0.13,
      0.94,
      0.17,
    );
    if (k % 3)
      for (let x = 0; x < 6; x++)
        solid(
          x % 2 ? "#eee9dd" : ["#b3473a", "#3d6d5c", "#35557e"][k % 3],
          x / 6,
          0.3,
          1 / 6,
          0.14,
        );
    solid("#2b3135", 0.5, 0.36, 0.03, 0.56);
    wall("#e9e7e1", 0, 0, 1, 0.1);
    wall("#d9d7d1", 0, 0, 0.05, 1);
  },
  // Corrugated sheet of a port shed
  sheet({ wall }) {
    for (let x = 0; x < 1; x += 0.125) {
      wall("#cdd1d2", x, 0, 0.045, 1);
      wall("#f8fafa", x + 0.06, 0, 0.03, 1);
    }
  },
  // Dock door of a warehouse, one to each cell
  docks({ wall, solid }, i) {
    for (let x = 0; x < 1; x += 0.125) wall("#d2d5d6", x, 0, 0.04, 1);
    solid("#20292f", 0.16, 0.2, 0.68, 0.8);
    solid(["#dfe3e2", "#cfd6d6"][i % 2], 0.23, 0.29, 0.54, 0.71);
    for (let y = 0.38; y < 1; y += 0.1) solid("#a9b1b2", 0.23, y, 0.54, 0.012);
    solid("#e8b32f", 0.12, 0.86, 0.04, 0.14);
    solid("#e8b32f", 0.84, 0.86, 0.04, 0.14);
  },
  // Poured concrete, with the lines of its formwork
  concrete({ wall }, i, j) {
    wall(["#f4f4f1", "#ececE8", "#fafaf8"][(i * 2 + j) % 3], 0, 0, 1, 1);
    wall("#d2d2cd", 0, 0.98, 1, 0.02);
    wall("#dededa", 0, 0, 0.012, 1);
  },
  // Roof tiles, or slates
  roof({ wall }, _, j) {
    for (let y = 0; y < 4; y++) {
      wall("#a7a29e", 0, y / 4 + 0.2, 1, 0.05);
      for (let x = (y + j) % 2 ? 0.0625 : 0; x < 1; x += 0.125)
        wall("#c4bfba", x, y / 4, 0.02, 0.22);
    }
  },
  // Open decks of a car park
  decks({ wall, solid }, i) {
    solid("#22282c", 0, 0.08, 1, 0.52);
    if (i % 2) solid(["#8a2a26", "#3d5570"][(i >> 1) % 2], 0.15, 0.4, 0.62, 0.2);
    wall("#d8d8d4", 0, 0.08, 0.07, 0.52);
    wall("#c4c6c4", 0, 0.6, 1, 0.03);
  },
};
// Number of each facade, for the walls
export const facade = Object.fromEntries(Object.keys(tiles).map((k, i) => [k, i]));

// Paints all of them, with how much of each pixel is glass in the alpha, or 0.5 where it keeps its
// own colour without being a window
function atlas() {
  const names = Object.values(tiles),
    data = new Uint8Array(px * px * 4 * names.length),
    [paint, mask] = [0, 1].map(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = px;
      return canvas.getContext("2d", { willReadFrequently: true });
    }),
    u = px / cells;
  names.forEach((draw, layer) => {
    paint.fillStyle = "#f7f7f5";
    mask.fillStyle = "#000";
    for (const g of [paint, mask]) g.fillRect(0, 0, px, px);
    for (let i = 0; i < cells; i++)
      for (let j = 0; j < cells; j++) {
        const fill = (own) => (c, x, y, w, h) => {
          paint.fillStyle = c;
          mask.fillStyle = own;
          for (const g of [paint, mask]) g.fillRect((i + x) * u, (j + y) * u, w * u, h * u);
        };
        draw({ wall: fill("#000"), solid: fill("#808080"), glass: fill("#fff") }, i, j);
      }
    const c = paint.getImageData(0, 0, px, px).data,
      m = mask.getImageData(0, 0, px, px).data;
    // The rows of an array of textures go from the bottom up.
    for (let y = 0; y < px; y++)
      for (let x = 0; x < px; x++) {
        const from = 4 * ((px - 1 - y) * px + x),
          to = 4 * (layer * px * px + y * px + x);
        for (let k = 0; k < 3; k++) data[to + k] = c[from + k];
        data[to + 3] = m[from];
      }
  });
  const t = new T.DataArrayTexture(data, px, px, names.length);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = software ? 1 : 8;
  t.needsUpdate = true;
  return t;
}

const tilesMap = { value: atlas() };
// `emissiveIntensity` is how dark it is outside, and daylight.js sets it. `wear` has, for each
// vertex, the place in windows, the facade and a number that is different for each building. `glow`
// is the strength of its floodlight or, in a negative one, how many of its windows are lit.
export const walls = lit(
  new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    emissive: 0xffffff,
    emissiveIntensity: 0,
  }),
);
const lamps = walls.onBeforeCompile;
walls.onBeforeCompile = (shader) => {
  lamps(shader);
  shader.uniforms.tiles = tilesMap;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nattribute vec4 wear;attribute float glow;varying vec4 vWear;varying float vGlow;",
    )
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvWear=wear;vGlow=glow;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
uniform sampler2DArray tiles;varying vec4 vWear;varying float vGlow;
float chance(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`,
    )
    // Glass over .75 of alpha, painted parts around .5 and wall at 0
    .replace(
      "#include <color_fragment>",
      `vec4 tile=texture(tiles,vec3(vWear.xy/${cells}.,floor(vWear.z+.5)));
vec3 own=pow(tile.rgb,vec3(2.2));
float glassy=smoothstep(.55,.95,tile.a);
// Rounded: the number of a building changes a hair from pixel to pixel.
float house=floor(vWear.w*997.+.5);
vec2 pane=floor(vWear.xy)+vec2(house,mod(house*7.,89.));
float crisp=1.-smoothstep(.35,1.1,max(fwidth(vWear.x),fwidth(vWear.y)));
float luck=chance(pane);
// A curtain wall takes something of the colour of its building.
vec3 stained=own*mix(vec3(1.),1.35*vColor,.8*glassy*(1.-step(.5,abs(vWear.z-${facade.curtain}.))));
diffuseColor.rgb*=mix(own*vColor,stained,smoothstep(0.,.5,tile.a));
diffuseColor.rgb*=1.+glassy*(luck-.4)*.7*crisp;`,
    )
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,.24,glassy);")
    // The sky mirrored on the glass, and the light inside by night. Half of the storeys of an
    // office are lit or dark as a whole.
    .replace(
      "#include <emissivemap_fragment>",
      `vec3 eye=normalize(vViewPosition);
float grazing=pow(1.-abs(dot(eye,normal)),3.),
 high=dot(reflect(-eye,normal),vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]));
vec3 mirrored=mix(vec3(.50,.68,.82),vec3(.10,.28,.54),smoothstep(-.05,.6,high));
diffuseColor.rgb=mix(diffuseColor.rgb,mirrored,glassy*(.3+.55*grazing));
float share=vGlow<0.?-vGlow:.34,storey=chance(vec2(floor(vWear.y)*3.,house));
float on=step(luck,share*(vGlow<0.&&vGlow>-.97?.35+1.3*step(.5,storey):1.));
on=mix(share,on,crisp);
vec3 warm=mix(vec3(1.,.62,.27),vec3(1.,.86,.66),fract(luck*13.7));
totalEmissiveRadiance*=glassy*on*warm*(.45+.75*fract(luck*7.3))+max(vGlow,0.)*vColor*vec3(1.,.8,.58);
#include <emissivemap_fragment>`,
    );
};
walls.customProgramCacheKey = () => "facades";
