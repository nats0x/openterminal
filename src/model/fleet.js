// Real container ships of each carrier, in the order of `lines`: name, length overall in metres
// and IMO number. See docs/BUQUES.md for the sources.
const table = [
  `Maersk Arizona,155,9164249;Maersk Windhoek,172,9515591;Nele Maersk,199,9192442
Maersk Yellowstone,200,9943114;Maersk Newport,211,9356127;Maersk Lima,300,9526875
Maersk Semakau,318,9315252;Maersk Shekou,333,9466984;Sofie Maersk,347,9146479
Maersk Hamburg,353,9784312;Georg Maersk,367,9320257;Emma Maersk,398,9321483`,
  `MSC Amanda F,139,9319600;MSC Tia,194,9193680;MSC Davao III,208,9243241
MSC Nahara,210,9955789;MSC Nadia IV,247,9321897;MSC Jessenia R,258,9215672
MSC Katya R,281,9227302;MSC Clea,300,9720524;MSC Tokyo,334,9318046
MSC Pamela,337,9290531;MSC Benedetta,366,9465253;MSC New York,399,9606314`,
  `Dubai Express,260,9301782;Manila Express,260,9301859;Saigon Express,260,9301809
Liverpool Express,281,9232565;Fos Express,294,9348699;Rotterdam Express,294,9193317
Sydney Express,300,9723265;Ningbo Express,320,9229843;Seattle Express,334,9450375
Kyoto Express,335,9295256;Bremen Express,335,9343728;Essen Express,366,9501370`,
  `ONE Maestro,302,9415727;ONE Matrix,302,9424924;ONE Marvel,302,9475612
ONE Apus,364,9806079;ONE Stork,364,9784788;ONE Falcon,364,9741425
ONE Monaco,366,9757204;ONE Minato,366,9805477;ONE Triumph,400,9769271;ONE Trust,400,9769283`,
  `Ever Bliss,212,9786932;Ever Balmy,212,9786944;Ever Bonny,212,9786970;Ever Delight,294,9142162
Ever Leader,335,9595503;Ever Living,335,9629031;Ever Lotus,335,9604122
Ever Given,400,9811000;Ever Golden,400,9811012;Ever Ace,400,9893890`,
  `CMA CGM Agadir,139,9362956;CMA CGM Tanger,148,9259836;CMA CGM Manet,196,9224958
CMA CGM Seattle,260,9290098;CMA CGM Coral,282,9350393;CMA CGM Loire,300,9674531
CMA CGM Samson,335,9436379;CMA CGM Musca,347,9356311;CMA CGM Orfeo,350,9364992
CMA CGM Libra,363,9399193;CMA CGM Titan,363,9399222`,
  `COSCO Aden,261,9484003;COSCO Genoa,261,9484326;COSCO Istanbul,261,9484340
COSCO Thailand,334,9448798;COSCO Philippines,334,9448762;COSCO Korea,334,9448750
COSCO Taicang,348,9355575;COSCO Asia,349,9345403;COSCO Beijing,351,9308508`,
  `OOCL Panama,260,9355769;OOCL Texas,260,9329552;OOCL Chicago,277,9199270
OOCL Tianjin,323,9285471;OOCL Washington,323,9417256;OOCL Berlin,366,9622605
OOCL Egypt,366,9622631;OOCL France,366,9622617;OOCL Singapore,366,9628001`,
];
export const fleets = table.map((text) =>
  text.split(/[;\n]/).map((row) => {
    const [name, length, imo] = row.split(",");
    return { name, length: +length, imo: +imo };
  }),
);
// Four characters to name a ship in planning: the first ones of its own name, without the carrier.
// If they are in use, or the name is shorter, two of the carrier, or of the name if it has none,
// and two of the name. When those are in use too, it ends in a digit or is just a number.
export function codeOf(name, taken = new Set()) {
  const plain = name
      .normalize("NFD")
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, "")
      .trim(),
    carrier = plain.match(
      /^(MAERSK|MSC|ONE|EVER|CMA CGM|COSCO|OOCL)(?= )|(?<= )(MAERSK|EXPRESS)$/,
    )?.[0],
    own = plain.replace(carrier ?? "", "").replaceAll(" ", "") || "X",
    two = (carrier?.split(" ").at(-1) ?? own).padEnd(2, "X").slice(0, 2);
  const options = [
    own.slice(0, 4),
    ...[...own.slice(1)].map((c) => two + own[0] + c),
    ...[..."0123456789"].map((n) => own.slice(0, 3).padEnd(3, "X") + n),
  ];
  const code = options.find((c) => c.length === 4 && !taken.has(c));
  if (code) return code;
  for (let n = 1000; ; n++) if (!taken.has(String(n))) return String(n);
}
// Name of the ship of a carrier with the length closest to the given one, or undefined when all of
// them are in `taken`, which has the names in capitals.
export const pick = (line, length, taken) =>
  fleets[line]
    .filter((s) => !taken.has(s.name.toUpperCase()))
    .sort((a, b) => Math.abs(a.length - length) - Math.abs(b.length - length))[0]?.name;
// Voyage as planning writes it: three digits and the course, east because ships leave that way.
export const voyage = (n) => `${String((((n % 900) + 900) % 900) + 100)}E`;
