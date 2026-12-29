// Short camera moves for the videos of the blog. Each one shows one machine at work, lasts `segundos`
// and says in `ve` what is seen, for whoever writes the text next to it. `toma` is like the ones of
// tomas.js. They are for one plan, which the recorder of the blog brings along: another one has its
// machines elsewhere.
import { lowered, mix, mix3, soft, still, stowed, taken, tomas } from "./tomas.js";

// A shot of a moment with two ships and six quay cranes at work, `from` and `to` seconds after it. It is
// a whole number of rounds of the cranes away from the week of tomas.js, so there the machines do the same.
const busy = 205200,
  week = 604800,
  at = (from, to, hour, ...shot) => still([busy + from, busy + to], [hour, hour], ...shot),
  // A shot of tomas.js of that week, with the ship of this moment
  moved = (shot) => (e, u) => {
    const v = shot(e, u);
    return { ...v, t: v.t - week + busy };
  };
// The first time that a crane of the railway takes a container from the stack to a train. It is looked
// for once, because the hours of the trains change from one version to another.
let lift;
const lifted = (e) => {
  for (let t = 60, was = true; !lift && t < 3600; t++) {
    const c = e.railCrane(t);
    if (c.locked && !was && c.z > -648) lift = { t, x: c.x };
    was = c.locked;
  }
  return lift;
};

// The same for a train that leaves by the tracks farther from the sea, which goes past on the left
let leaving;
const left = (e) => {
  for (let t = 0; !leaving && t < 40000; t++)
    for (const { track, s, shift } of e.trains(t)) {
      const z = e.G.rail.trackZ[track];
      if (s > 0 && shift > 0 && z < -680) leaving ??= { t, z };
    }
  return leaving;
};

export const planos = {
  "sts-entera": {
    ve: {
      es: "Una grúa de muelle saca un contenedor del barco y lo baja hasta el suelo del muelle.",
      en: "A quay crane takes a container off a ship and lowers it to the ground of the quay.",
    },
    segundos: 5,
    toma: at(258, 326, 16, [-444, 20, -78], [-452, 22, -76], [-497, 24, 0], [-497, 24, 0], 50),
  },
  "sts-cabina": {
    ve: {
      es: "Desde debajo de la cabina de una grúa de muelle se ve al spreader coger un contenedor de 20 pies del barco y bajarlo al muelle.",
      en: "From just under the cabin of a quay crane, the spreader picks up a 20 ft container from the ship and lowers it to the quay.",
    },
    segundos: 5,
    toma: moved(tomas.cabina),
  },
  "sts-spreader": {
    ve: {
      es: "El spreader de una grúa de muelle engancha un contenedor sobre la cubierta del barco, lo levanta y se lo lleva hacia tierra.",
      en: "The spreader of a quay crane locks onto a container on the deck of the ship, lifts it and carries it towards the shore.",
    },
    segundos: 5,
    toma(e, u) {
      const t = busy + 253 + mix(8, 31, u),
        c = e.crane(6, t);
      return { t, hour: 10, eye: [-478, 28, 3], to: [-500, mix(c.y, 23, 0.4), c.z], fov: 50 };
    },
  },
  "sts-baja": {
    ve: {
      es: "Visto desde el muelle, un contenedor baja colgado del spreader entre las patas de la grúa hasta quedar en el suelo.",
      en: "Seen from the quay, a container hangs from the spreader and comes down between the legs of the crane to the ground.",
    },
    segundos: 5,
    toma: moved(lowered),
  },
  "sts-pluma": {
    ve: {
      es: "Una grúa de muelle baja la pluma, que tenía levantada, sobre un portacontenedores atracado.",
      en: "A quay crane lowers its raised boom over a container ship alongside.",
    },
    segundos: 5,
    toma: still(
      [178275, 178480],
      [9, 9],
      [-716, 8, -20],
      [-712, 8, -20],
      [-610, 34, 12],
      [-610, 28, 12],
      58,
    ),
  },
  "muelle-aereo": {
    ve: {
      es: "El muelle desde el aire, con un portacontenedores atracado y varias grúas de muelle trabajando en él.",
      en: "The quay from the air, with a container ship alongside and several quay cranes working on it.",
    },
    segundos: 5,
    toma: at(-100, -20, 10, [-770, 70, 120], [-700, 62, 112], [-560, 6, 0], [-490, 6, 0], 48),
  },
  "muelle-noche": {
    ve: {
      es: "El muelle de noche, con las farolas encendidas y una fila de grúas de muelle descargando un portacontenedores.",
      en: "The quay at night, with the street lights on and a row of quay cranes unloading a container ship.",
    },
    segundos: 5,
    toma: at(-50, 30, 21, [-706, 34, -50], [-690, 30, -44], [-550, 14, 10], [-540, 14, 10], 55),
  },
  "shuttle-coge": {
    ve: {
      es: "Un shuttle carrier se coloca sobre un contenedor que está en el suelo, bajo la grúa de muelle, lo levanta y se va con él.",
      en: "A shuttle carrier drives over a container on the ground under the quay crane, lifts it and drives off with it.",
    },
    segundos: 5,
    toma: moved(taken),
  },
  "shuttle-viaja": {
    ve: {
      es: "Un shuttle carrier lleva un contenedor entre sus patas por la calle del muelle, junto a las grúas y al barco.",
      en: "A shuttle carrier takes a container between its legs along the quay road, past the cranes and the ship.",
    },
    segundos: 4,
    // Nearer the road than in driven, where a lamp post goes past
    toma(e, u) {
      const t = busy + mix(426, 437, u),
        { x, z } = e.carriers(6, t)[1];
      return { t, hour: 11, eye: [x + mix(25, 22, u), 6, z - 8], to: [x, 3.6, z], fov: 48 };
    },
  },
  "shuttle-deja": {
    ve: {
      es: "Un shuttle carrier deja un contenedor en el suelo, delante de un bloque automático del patio, y se marcha vacío.",
      en: "A shuttle carrier leaves a container on the ground in front of an automated yard block and drives away empty.",
    },
    segundos: 5,
    toma: at(
      441,
      470,
      11,
      [-353, 12.5, -33],
      [-351, 11.5, -35],
      [-329, 3, -49],
      [-330, 3, -52],
      50,
    ),
  },
  "patio-apila": {
    ve: {
      es: "Una grúa de patio automática coge un contenedor del suelo, delante de su bloque, y se lo lleva por encima de las pilas.",
      en: "An automated yard crane picks up a container from the ground in front of its block and carries it over the stacks.",
    },
    segundos: 5,
    toma: moved(stowed),
  },
  "patio-bloque": {
    ve: {
      es: "Dos bloques automáticos del patio vistos a lo largo, con sus grúas en marcha sobre las pilas y dos shuttle carriers delante.",
      en: "Two automated yard blocks seen lengthways, with their cranes moving over the stacks and two shuttle carriers in front.",
    },
    segundos: 5,
    toma: at(
      -100,
      -20,
      10,
      [-318.4, 32, -8],
      [-318.4, 31, -30],
      [-318.4, 0, -90],
      [-318.4, 0, -108],
      52,
    ),
  },
  "patio-gruas": {
    ve: {
      es: "Dos grúas de patio automáticas trabajan a la vez en el mismo bloque, sobre los mismos carriles.",
      en: "Two automated yard cranes work at the same time in the same block, on the same rails.",
    },
    segundos: 5,
    toma: at(38, 82, 10, [100, 30, -262], [97, 28, -266], [54, 5, -298], [54, 5, -299], 56),
  },
  "patio-camion": {
    ve: {
      es: "Una grúa de patio sobre ruedas levanta el contenedor que trae un camión, lo pasa por encima de las pilas y el camión se va vacío.",
      en: "A rubber-tyred yard crane lifts the container that a truck has brought and moves it over the stacks, and the truck leaves empty.",
    },
    segundos: 5,
    toma: at(
      -72,
      -22,
      10,
      [-284, 10, -378],
      [-287, 9.6, -379],
      [-312, 6, -388],
      [-313, 6, -388],
      50,
    ),
  },
  "patio-aereo": {
    ve: {
      es: "El patio de contenedores desde el aire, con decenas de bloques y sus grúas, y el muelle al fondo.",
      en: "The container yard from the air, with dozens of blocks and their cranes, and the quay in the distance.",
    },
    segundos: 5,
    toma: at(
      -100,
      -20,
      10,
      [-450, 110, -30],
      [-400, 100, -50],
      [-260, 0, -200],
      [-230, 0, -210],
      46,
    ),
  },
  "patio-noche": {
    ve: {
      es: "Dos bloques automáticos del patio de noche, iluminados, con sus grúas trabajando sobre las pilas.",
      en: "Two automated yard blocks at night, under the lights, with their cranes working over the stacks.",
    },
    segundos: 5,
    toma: at(
      -100,
      -20,
      22,
      [-318.4, 34, -10],
      [-318.4, 32, -30],
      [-318.4, 0, -100],
      [-318.4, 0, -110],
      52,
    ),
  },
  refrigerados: {
    ve: {
      es: "Contenedores refrigerados apilados junto a la estructura metálica donde se enchufan, con una luz en cada toma que dice si tiene corriente.",
      en: "Refrigerated containers stacked next to the steel rack where they are plugged in, with a light on every socket that says whether it has power.",
    },
    segundos: 5,
    toma: at(
      -100,
      -40,
      10,
      [-169, 10, -413],
      [-173, 8, -417],
      [-205, 6, -430],
      [-205, 6, -429],
      48,
    ),
  },
  peligrosas: {
    ve: {
      es: "Un bloque de mercancías peligrosas, con el rombo rojo de los productos inflamables en todos los contenedores de delante.",
      en: "A block of dangerous goods, with the red diamond of flammable products on all the containers at the front.",
    },
    segundos: 5,
    toma: at(
      -100,
      -40,
      10,
      [-450, 10, -408],
      [-459, 7, -414],
      [-488, 3.4, -421],
      [-490, 4, -420],
      46,
    ),
  },
  "puerta-camiones": {
    ve: {
      es: "Dos camiones sin contenedor entran en la terminal uno detrás de otro, y la barrera se levanta para cada uno.",
      en: "Two trucks without a container come into the terminal one after the other, and the barrier goes up for each of them.",
    },
    segundos: 5,
    toma: still(
      [194, 220],
      [17, 17],
      [318, 5.4, -690],
      [319, 5, -691],
      [331, 2.4, -707],
      [332, 2.6, -705],
      50,
    ),
  },
  "camion-atras": {
    ve: {
      es: "Un camión vacío entra marcha atrás en su plaza de la zona de intercambio, al lado de otro que ya espera.",
      en: "An empty truck reverses into its bay in the exchange area, next to another one that is already waiting.",
    },
    segundos: 5,
    toma: still(
      [150, 169],
      [16, 16],
      [420, 8.5, -670],
      [423, 8, -673],
      [440, 1.4, -689],
      [446, 1.6, -689],
      50,
    ),
  },
  "camion-carga": {
    ve: {
      es: "Un shuttle carrier pone un contenedor sobre un camión aparcado en la zona de intercambio y se aleja.",
      en: "A shuttle carrier places a container on a truck parked in the exchange area and drives away.",
    },
    segundos: 5,
    toma: still(
      [179, 211],
      [10, 10],
      [441, 12, -657],
      [442, 11, -659],
      [460, 3.2, -683],
      [460, 3, -683],
      48,
    ),
  },
  "intercambio-aereo": {
    ve: {
      es: "La zona de intercambio desde el aire: un shuttle carrier llega con un contenedor, lo pone sobre un camión y se va, y el camión sale cargado.",
      en: "The exchange area from the air: a shuttle carrier arrives with a container, places it on a truck and leaves, and the truck drives out loaded.",
    },
    segundos: 5,
    toma: still(
      [162, 232],
      [16, 16],
      [502, 23, -648],
      [492, 21, -652],
      [456, 0, -692],
      [456, 0, -694],
      50,
    ),
  },
  "tren-sale": {
    ve: {
      es: "Un tren de contenedores sale de la terminal ferroviaria con la locomotora delante.",
      en: "A container train leaves the rail terminal with its locomotive in front.",
    },
    segundos: 5,
    toma(e, u) {
      const { t, z } = left(e);
      return {
        t: t + mix(32, 46, u),
        hour: 16,
        eye: mix3([-545, 7, z + 14], [-541, 6.4, z + 13], soft(u)),
        to: [-485, 2.4, z + 1],
        fov: 42,
      };
    },
  },
  "tren-portico": {
    ve: {
      es: "Una grúa pórtico del ferrocarril lleva un contenedor desde la pila hasta las vías y lo baja sobre un vagón.",
      en: "A rail gantry crane carries a container from the stack to the tracks and lowers it onto a wagon.",
    },
    segundos: 5,
    toma(e, u) {
      const { t, x } = lifted(e);
      return {
        t: t + mix(14, 72, u),
        hour: 17,
        eye: mix3([x + 30, 13, -692], [x + 27, 11, -690], soft(u)),
        to: mix3([x, 8, -650], [x, 5, -661], soft(u)),
        fov: 48,
      };
    },
  },
  "tren-aereo": {
    ve: {
      es: "La terminal ferroviaria desde el aire, con trenes de contenedores en varias vías y grúas pórtico que las cruzan de lado a lado.",
      en: "The rail terminal from the air, with container trains on several tracks and gantry cranes that span them all.",
    },
    segundos: 5,
    toma: still(
      [80, 180],
      [17, 17],
      [150, 44, -606],
      [130, 42, -606],
      [20, 0, -675],
      [0, 0, -675],
      48,
    ),
  },
  "barco-llega": {
    ve: {
      es: "Un portacontenedores llega a la terminal acompañado de dos remolcadores.",
      en: "A container ship arrives at the terminal with two tugs.",
    },
    segundos: 5,
    toma: tomas.llegada,
  },
  "barco-remolcador": {
    ve: {
      es: "Un remolcador acompaña de cerca a un portacontenedores que llega al muelle.",
      en: "A tug stays close to a container ship on its way to the quay.",
    },
    segundos: 5,
    toma: still(
      [19728, 19778],
      [9.5, 9.5],
      [-440, 12, 212],
      [-436, 11, 150],
      [-396, 8, 140],
      [-396, 8, 62],
      45,
    ),
  },
  "barco-zarpa": {
    ve: {
      es: "Un portacontenedores se aleja del muelle con dos remolcadores, y las grúas se quedan con la pluma levantada.",
      en: "A container ship moves away from the quay with two tugs, and the cranes are left with their booms up.",
    },
    segundos: 5,
    toma: still(
      [9005, 9090],
      [18, 18],
      [-280, 40, 260],
      [-235, 36, 270],
      [-466, 14, 40],
      [-394, 14, 100],
      45,
    ),
  },
};
