// Models of container ship to choose in the editor, from the smallest to the largest: one for each
// family that sails today. A ship without a model takes its parts from its length, in stowage.js.
//
// `name` is in Spanish and goes through t(), and with `teu` it says which one it is. `length` is the
// shortest, the usual and the greatest one, in metres. `house` says where the deckhouse stands: `aft`,
// at the very stern, `single`, one tower with load ahead and astern, `twin`, the bridge forward and the
// funnel on its own, or `bow`, all of it at the bow. `at` are the places of the bridge and the funnel
// as shares of the length from the stern, measured in photos and drawings of the real ship or, in the
// ones that docs/BUQUES.md marks, estimated from another of its size. The rest, which only some have:
// - `line`, from 0 to 7, the only carrier with ships like that.
// - `gear`, the places of its own cranes, from the stern too.
// - `depth`, metres from the stern to the front of a deckhouse that is longer than usual.
// - `block`, a deckhouse and a funnel in one piece.
// - `funnels`: `pair`, two side by side, `broad`, one very wide, `tower`, one higher than the bridge, or
//   `corner`, to one side of the stern.
// - `stem`: `straight`, upright and without a bulb.
// - `shield`, how many containers high is the wind deflector over the bow.
// - `cowl`, a deckhouse at the bow inside the plating, which rises up to its bridge.
// - `prow`, the bow in the second colour of its line.
// - `legs`, a tower that stands on slanted legs.
export const models = {
  // Sietas 168, 134.4 x 22.5 m
  feeder: {
    ...{ name: "Feeder", teu: 860, length: [125, 134, 145], beam: 22.5 },
    ...{ tiers: 4, eye: 27, house: "aft" },
  },
  // CV1100, 148 x 23.3 m
  feederGeared: {
    ...{ name: "Feeder con grúas", teu: 1118, length: [140, 148, 160], beam: 23.3 },
    ...{ tiers: 5, eye: 28, house: "aft", gear: [0.36, 0.63] },
  },
  // Containerships Nord, 170 x 26.8 m, with the tank under the deckhouse
  feederGas: {
    ...{ name: "Feeder de GNL", teu: 1400, length: [160, 170, 180], beam: 27 },
    ...{ tiers: 5, eye: 29, house: "aft", depth: 35, shield: 3 },
  },
  // SDARI 1900, 172 x 27.5 m
  bangkokmax: {
    ...{ name: "Bangkokmax", teu: 1930, length: [165, 172, 180], beam: 27.5 },
    ...{ tiers: 5, eye: 29, house: "single", at: [0.18, 0.14] },
  },
  // Laura Maersk, 172 x 32.2 m
  feederMethanol: {
    ...{ name: "Feeder de metanol", teu: 2100, length: [165, 172, 180], beam: 32.2, line: 0 },
    ...{ tiers: 5, eye: 30, house: "single", at: [0.2, 0.14], block: true, stem: "straight" },
  },
  // Raquel S, 184 x 25.3 m
  feedermaxGeared: {
    ...{ name: "Feedermax con grúas", teu: 1700, length: [176, 184, 195], beam: 25.3 },
    ...{ tiers: 5, eye: 29, house: "single", at: [0.23, 0.18], gear: [0.27, 0.46, 0.76] },
  },
  // Seatrade Orange, 185 x 30 m
  reefer: {
    ...{ name: "Reefer con grúas", teu: 2259, length: [178, 185, 192], beam: 30 },
    ...{ tiers: 5, eye: 28, house: "aft", gear: [0.35, 0.53, 0.71] },
  },
  // Tsuneishi 2806, 186 x 35.6 m
  chittagongmax: {
    ...{ name: "Chittagongmax con grúas", teu: 2806, length: [180, 186, 190], beam: 35.6 },
    ...{ tiers: 5, eye: 29, house: "single", at: [0.18, 0.14], gear: [0.3, 0.51, 0.71] },
  },
  // CMA CGM Mermaid, 204.3 x 29.6 m
  bowFeeder: {
    ...{ name: "Puente en la proa", teu: 2000, length: [196, 204, 212], beam: 29.6, line: 5 },
    ...{ tiers: 4, eye: 24, house: "bow", at: [0.86, 0.1], stem: "straight" },
    ...{ cowl: true, prow: true },
  },
  // SDARI 2800, 222 x 30 m
  handy: {
    ...{ name: "Handy", teu: 2800, length: [205, 222, 235], beam: 30 },
    ...{ tiers: 5, eye: 29, house: "single", at: [0.2, 0.16] },
  },
  // Barcelona Express, 228 x 37 m
  wideGeared: {
    ...{ name: "Manga ancha con grúas", teu: 3600, length: [220, 228, 240], beam: 37 },
    ...{ tiers: 5, eye: 30, house: "single", at: [0.29, 0.26], gear: [0.25, 0.45, 0.6, 0.78] },
  },
  // Maersk Cotonou, 249.1 x 37.4 m
  wafmax: {
    ...{ name: "WAFmax con grúas", teu: 4500, length: [241, 249, 258], beam: 37.4, line: 0 },
    ...{ tiers: 5, eye: 30, house: "single", at: [0.29, 0.26], gear: [0.25, 0.45, 0.6, 0.78] },
  },
  // Zim Kingston, 260 x 32.2 m
  panamax: {
    ...{ name: "Panamax", teu: 4250, length: [250, 260, 275], beam: 32.2 },
    ...{ tiers: 5, eye: 29, house: "single", at: [0.27, 0.24] },
  },
  // 294.1 x 32.2 m, the longest one that the old locks took
  panamaxLong: {
    ...{ name: "Panamax", teu: 5100, length: [280, 294, 300], beam: 32.2 },
    ...{ tiers: 5, eye: 30, house: "single", at: [0.27, 0.24] },
  },
  // MSC Flaminia, 300 x 40 m
  postPanamax: {
    ...{ name: "Post-Panamax", teu: 6750, length: [276, 300, 318], beam: 40 },
    ...{ tiers: 6, eye: 30, house: "single", at: [0.23, 0.2] },
  },
  // Maersk Lima, 299.9 x 45.6 m
  sammax: {
    ...{ name: "Sammax", teu: 8700, length: [290, 300, 312], beam: 45.6, line: 0 },
    ...{ tiers: 6, eye: 31, house: "single", at: [0.27, 0.23], funnels: "broad" },
  },
  // San Nicolas Maersk, once Cap San Nicolas, 333.2 x 48.2 m
  capSan: {
    ...{ name: "Cap San", teu: 9600, length: [325, 333, 340], beam: 48.2, line: 0 },
    ...{ tiers: 6, eye: 34, house: "twin", at: [0.66, 0.27] },
  },
  // Tsingtao Express, 335.5 x 42.8 m
  postPanamaxLong: {
    ...{ name: "Post-Panamax", teu: 8750, length: [320, 335, 345], beam: 42.8 },
    ...{ tiers: 6, eye: 31, house: "single", at: [0.31, 0.28] },
  },
  // MOL Bravo, 336.9 x 48.2 m
  wideSingle: {
    ...{ name: "Neo-Panamax", teu: 10100, length: [325, 337, 350], beam: 48.2 },
    ...{ tiers: 6, eye: 32, house: "single", at: [0.3, 0.27], block: true, funnels: "broad" },
  },
  // Sovereign Maersk, 347 x 42.8 m
  classS: {
    ...{ name: "Clase S", teu: 8160, length: [340, 347, 353], beam: 42.8, line: 0 },
    ...{ tiers: 6, eye: 31, house: "single", at: [0.36, 0.32] },
  },
  // Ane Maersk, 350.6 x 53.5 m
  bowLarge: {
    ...{ name: "Puente en la proa", teu: 16592, length: [343, 351, 358], beam: 53.5, line: 0 },
    ...{ tiers: 7, eye: 30, house: "bow", at: [0.94, 0.03], stem: "straight" },
    funnels: "corner",
  },
  // Maersk Honam, 353 x 53.5 m
  classH: {
    ...{ name: "Clase H", teu: 15282, length: [345, 353, 360], beam: 53.5, line: 0 },
    ...{ tiers: 7, eye: 35, house: "twin", at: [0.64, 0.25] },
  },
  // Hamburg Express of 2012, 366.5 x 48.2 m
  neoPanamax: {
    ...{ name: "Neo-Panamax", teu: 13200, length: [353, 366, 370], beam: 48.2 },
    ...{ tiers: 6, eye: 34, house: "twin", at: [0.64, 0.26] },
  },
  // 366 x 51 m, the widest one that the new locks take
  neoPanamaxWide: {
    ...{ name: "Neo-Panamax", teu: 15000, length: [355, 366, 370], beam: 51 },
    ...{ tiers: 7, eye: 35, house: "twin", at: [0.64, 0.25], funnels: "broad" },
  },
  // Emma Maersk, 397.7 x 56.4 m
  classE: {
    ...{ name: "Clase E", teu: 14770, length: [390, 398, 400], beam: 56.4, line: 0 },
    ...{ tiers: 7, eye: 36, house: "single", at: [0.41, 0.38], block: true },
  },
  // Maersk Mc-Kinney Møller, 399.2 x 58.6 m
  tripleE: {
    ...{ name: "Triple E", teu: 18270, length: [390, 399, 400], beam: 58.6, line: 0 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.6, 0.24], funnels: "pair" },
  },
  // Ever Given, 399.9 x 58.8 m
  evergreenG: {
    ...{ name: "Evergreen G", teu: 20124, length: [390, 400, 400], beam: 58.8, line: 4 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.64, 0.22] },
  },
  // COSCO Shipping Universe, 399.8 x 58.6 m
  universe: {
    ...{ name: "COSCO Universe", teu: 21237, length: [390, 400, 400], beam: 58.6, line: 6 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.65, 0.26], funnels: "broad" },
  },
  // OOCL Hong Kong, 399.9 x 58.8 m
  ooclG: {
    ...{ name: "OOCL Hong Kong", teu: 21413, length: [390, 400, 400], beam: 58.8, line: 7 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.67, 0.26], funnels: "broad" },
  },
  // CMA CGM Jacques Saadé, 399.9 x 61.3 m
  saade: {
    ...{ name: "Jacques Saadé", teu: 23112, length: [390, 400, 400], beam: 61.3, line: 5 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.73, 0.18], stem: "straight", shield: 4 },
    prow: true,
  },
  // Berlin Express of 2023, 399.9 x 61 m
  hamburg: {
    ...{ name: "Hamburg Express", teu: 23660, length: [390, 400, 400], beam: 61, line: 2 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.7, 0.22], stem: "straight", shield: 2 },
  },
  // MSC Gülsün, 399.9 x 61.5 m
  gulsun: {
    ...{ name: "MSC Gülsün", teu: 23756, length: [390, 400, 400], beam: 61.5, line: 1 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.66, 0.2], funnels: "broad" },
  },
  // HMM Algeciras, 399.9 x 61 m
  algeciras: {
    ...{ name: "HMM Algeciras", teu: 23964, length: [390, 400, 400], beam: 61 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.71, 0.22], funnels: "tower" },
  },
  // Ever Ace, 399.9 x 61.5 m
  evergreenA: {
    ...{ name: "Evergreen A", teu: 24004, length: [390, 400, 400], beam: 61.5, line: 4 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.71, 0.2], funnels: "pair" },
  },
  // ONE Innovation, 399.9 x 61.4 m
  innovation: {
    ...{ name: "ONE Innovation", teu: 24136, length: [390, 400, 400], beam: 61.4, line: 3 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.65, 0.18], stem: "straight", shield: 4 },
    ...{ funnels: "broad", legs: true },
  },
  // OOCL Spain and its sisters of COSCO, 399.9 x 61.3 m
  ooclSpain: {
    ...{ name: "OOCL Spain", teu: 24188, length: [390, 400, 400], beam: 61.3 },
    ...{ tiers: 7, eye: 37, house: "twin", at: [0.7, 0.25], funnels: "broad" },
  },
};
