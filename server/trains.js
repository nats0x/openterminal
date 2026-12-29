// Expected trains and their positions, as the rail operator gives them. They come by HTTP, like the
// orders, or the connector asks for them every minute. The browser gets how far each one is, not where.
import { readFileSync } from "node:fs";
import { readTrains } from "../src/model/trains.js";
import { follow, pairTrains, railWay, readLines } from "../src/model/trainway.js";
import { ask } from "./ais.js";

const day = 86400,
  most = 1000; // trains with a position, far more than any terminal has
export const turn = 60; // seconds between two questions

// `rail` is the way of the trains into the terminal, as coordinates or as the file with its line,
// `address` who is asked, if anybody, and `key` what goes with the question. If one is not valid it
// throws, and the connector does not start. The tests bring their own `get` and `log`.
export function trainDesk({ rail, address, key, get = fetch, log = console.log }) {
  // The address may carry a key, and the error of the system would write it whole.
  if (address && !(/^https?:\/\//i.test(address) && URL.canParse(address)))
    throw Error("QUAY_TRAINS tiene que ser una dirección http o https.");
  if (address && (new URL(address).username || new URL(address).password))
    throw Error("QUAY_TRAINS no admite usuario ni contraseña en la dirección.");
  const way =
      rail && railWay(readLines(/^[-+\d\s.,;]+$/.test(rail) ? rail : readFileSync(rail, "utf8"))),
    headers = key ? { Authorization: `Bearer ${key}` } : {},
    tracks = new Map(),
    feed = address ? { error: "" } : null;
  let list = [],
    listed = null, // when the last list came
    placed = null, // and the last good position
    revision = Date.now(), // it goes on growing after a restart
    asked = false;

  // Takes a text of readTrains(), with `now` in seconds. A list replaces the previous one.
  function receive(text, now = Date.now() / 1000) {
    // A piece of a text keeps the whole of it in the memory.
    const { trains, places, skipped } = JSON.parse(JSON.stringify(readTrains(text, now)));
    if (places.length && !way) throw Error("Falta QUAY_RAIL, la entrada del tren en la terminal.");
    const good = places.filter((place) => follow(tracks, place, way)).length;
    if (trains) {
      list = trains;
      listed = now;
    }
    if (good) placed = now;
    if (trains || good) revision++;
    const old = [...tracks].sort(([, a], [, b]) => b.t - a.t);
    for (const [i, [number, { t }]] of old.entries())
      if (i >= most || now - t > day) tracks.delete(number);
    return {
      accepted: trains?.length ?? 0,
      positions: good,
      skipped: skipped + places.length - good,
      revision,
    };
  }
  // One question. It never throws: the reason stays in `feed.error`, without the address or the key.
  async function update() {
    let error = "";
    try {
      receive(await ask(get, address, headers, (text) => text));
    } catch (e) {
      error = e.message.slice(0, 200);
    }
    if (error !== feed.error || !asked) {
      log(`Trenes. ${error || "Se leen cada minuto."}`);
      revision++;
    }
    asked = true;
    feed.error = error;
  }
  return {
    receive,
    update,
    // For a screen to know whether it has the last ones
    revision: () => revision,
    // What the screens get. A train goes out a day after its hour.
    body: (now = Date.now() / 1000) => ({
      ...{ revision, listed, placed, feed },
      trains: pairTrains(
        list.filter((r) => !r.eta || r.eta > now - day),
        tracks,
      ),
    }),
  };
}
