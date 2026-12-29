// A ship that comes hours late. Its berth stays empty with the cranes waiting, and the ships that come
// next to it wait until it has left.
import { t } from "../../i18n/index.js";
import { callsBetween, crewOf, postponed, retime, shipAt, shipOf, timesOf } from "../calls.js";
import { place } from "../motion.js";
import { lasting, lifts, quayOf, rate, shot } from "./common.js";

const hour = 3600,
  day = 24 * hour,
  span = 900; // seconds of work that its moves per hour count
// Calls that make fast within a day from an hour on, the first ones before
const calls = ({ port }, now) =>
  callsBetween(port, now, now + day + 2 * hour)
    .filter(({ etb }) => etb >= now && etb < now + day)
    .sort((a, b) => a.etb - b.etb);
// Hours and minutes of some seconds, as 4:30, or 0
const clock = (s) =>
  s < 60 ? 0 : `${Math.floor(s / hour)}:${String(Math.floor((s % hour) / 60)).padStart(2, "0")}`;

export const late = {
  key: "late",
  title: () => t("Un barco llega tarde"),
  asks: "ship",
  times: [lasting("long", () => t("Retraso"), [1, 2, 4, 8, 12], 0.5, 24, hour)],
  first: (world, now) => calls(world, now).map(({ id }) => id),
  places(world, now = 0) {
    const list = calls(world, now).map(({ id, ship, etb }) => ({ id, name: ship.vessel, at: etb }));
    return world.port.berths.length ? { list } : { list, why: t("Hace falta un muelle con grúas") };
  },
  make({ G, port, traffic }, id, _, { long = hour } = {}) {
    const [index, call] = id.split("/").map(Number),
      berth = port.berths[index],
      { etb } = timesOf(berth, call),
      { eta } = callsBetween(port, etb - 1, etb + 1).find((c) => c.id === id),
      { plan, list, slips } = postponed(berth, call, long),
      then = { ...berth, plan }, // the berth with its new times
      comes = etb + long,
      waits = (time) => time >= etb && time < comes, // the cranes of the ship
      window = [etb - hour / 2, comes + 0.75 * hour],
      usual = berth.cranes
        .flatMap((n) => lifts(traffic.cranes[n - 1], etb, window[1] + span))
        .sort((a, b) => a - b),
      real = usual.map((at) => at + long),
      // How many of some lifts are done at an hour
      done = (all, time) => all.filter((at) => at <= time).length,
      n = crewOf(port, berth, call).length,
      others = slips.length - 1,
      quay = quayOf(G, berth.ship),
      { x: u } = berth.ship,
      { length, vessel } = shipOf(berth, call),
      seen = comes - (etb - eta);
    return {
      at: etb,
      window,
      delay: long,
      stops: new Map(),
      lane: () => undefined,
      starts: () => retime(port, index, plan, list),
      phases: [
        ["before", window[0]],
        ["incident", etb],
        ["response", seen],
        ["clearing", comes],
        ["normal", real[0]],
      ],
      names: {
        incident: t("Muelle vacío"),
        response: t("Entra el barco"),
        clearing: t("Atracado"),
      },
      marks: [
        [etb, t("Tenía que atracar {ship}", { ship: vessel })],
        [seen, t("Aparece el barco")],
        [comes, t("Atraca")],
        [real[0], t("Primer contenedor")],
      ],
      vehicles: [],
      people: [],
      props: [],
      lamps: [],
      effect: (time) => [
        [clock(Math.min(long, Math.max(0, time - etb))), t("h de retraso")],
        [waits(time) ? n : 0, waits(time) && n === 1 ? t("grúa esperando") : t("grúas esperando")],
        [done(usual, time) - done(real, time), t("movimientos sin hacer")],
        [
          time >= etb ? others : 0,
          others === 1 ? t("barco más que sale tarde") : t("barcos más que salen tarde"),
        ],
      ],
      scope: t("Movimientos por hora del barco"),
      rate: (time) => [rate(usual, time, span), rate(real, time, span)],
      plan: { id, set: { late: long } },
      views: [
        {
          key: "wide",
          name: t("General"),
          icon: "wide",
          at: () => shot(quay, [u - 0.9 * length, 0.8 * length, 0.4 * length], [u, -10, 12]),
        },
        {
          key: "near",
          name: t("Muelle"),
          icon: "near",
          at: () => shot(quay, [u + 0.62 * length, -75, 42], [u, 8, 14]),
        },
        {
          key: "ship",
          name: t("Barco"),
          icon: "ship",
          tied: true,
          afar: true,
          // Before it is in sight, where it comes in
          at(time) {
            const p = shipAt(port, then, call, Math.max(time, seen + 5)),
              eye = place(p, -0.75 * length, 0.55 * length);
            return { eye: [eye.x, 0.32 * length, eye.z], look: [p.x, 14, p.z] };
          },
        },
      ],
    };
  },
};
