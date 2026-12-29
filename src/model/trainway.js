// Where each train is on its way to the terminal, when it would arrive and what it is doing.
import { t } from "../i18n/index.js";
import { ago, stale } from "./arrivals.js";

const rad = Math.PI / 180,
  degree = rad * 6371000, // metres
  hour = 3600,
  span = 4 * hour, // of the past that counts for the average speed
  usual = 50 / 3.6, // m/s of a freight train with its stops, for the first hour
  still = 3, // km/h
  aside = 5000, // metres from the line at which a train goes by another one
  fastest = 45; // m/s, over what any freight train does

// Metres between two places, as { lat, lon } in degrees
export function apart(a, b) {
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return (2 * degree * Math.asin(Math.min(1, Math.sqrt(h)))) / rad;
}

// The lines that end at the way into the terminal, each one as a list of { lat, lon }: from
// "lat, lon; lat, lon", from the same in JSON or from a GeoJSON. A single place is only that way in.
export function readLines(text) {
  const wrong = () =>
    Error(
      'QUAY_RAIL necesita la entrada del tren, como "39.4512, -3.2534", o un fichero con el trazado que acabe en ella.',
    );
  // The lines of a GeoJSON, whatever is around them
  const lines = (g) =>
    g?.type === "LineString"
      ? [g.coordinates]
      : g?.type === "MultiLineString"
        ? g.coordinates
        : (g?.features ?? g?.geometries ?? (g?.geometry ? [g.geometry] : [])).flatMap(lines);
  let list;
  if (/^\s*[[{]/.test(text)) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw wrong();
    }
    list = Array.isArray(data)
      ? [data]
      : lines(data).map((line) => line?.map?.((p) => [p?.[1], p?.[0]]));
  } else {
    const places = text.split(/[;\n]/).filter((s) => s.trim());
    list = [places.map((s) => s.split(",").map((v) => (v.trim() ? Number(v) : Number.NaN)))];
  }
  const good = (p) => Array.isArray(p) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
  if (!list.length || list.some((line) => !line?.length || !line.every(good))) throw wrong();
  const found = list.map((line) => line.map(([lat, lon]) => ({ lat, lon })));
  if (found.some((line) => apart(line.at(-1), found[0].at(-1)) > 2000))
    throw Error("Cada línea de QUAY_RAIL tiene que acabar en la entrada del tren.");
  return found;
}

// How to measure on those lines. at(place) gives the metres `left` to the way in, whether they are
// `straight` because the train is on none of the lines, and whether it is `inside` the terminal, which
// goes on up to 2 km beyond the end of the line.
export function railWay(lines) {
  const end = lines[0].at(-1),
    // Metres from each point to the end of its line
    ready = lines.map((points) => {
      const left = points.map(() => 0);
      for (let i = points.length - 2; i >= 0; i--)
        left[i] = left[i + 1] + apart(points[i], points[i + 1]);
      return { points, left };
    });
  return {
    at(place) {
      const far = apart(place, end),
        wide = Math.cos(place.lat * rad),
        // Metres from the place to a point of a line, to the east and to the north
        flat = (p) => [(p.lon - place.lon) * degree * wide, (p.lat - place.lat) * degree];
      let off = aside,
        rest = null;
      for (const { points, left } of ready)
        for (let i = 1; i < points.length; i++) {
          const [ax, ay] = flat(points[i - 1]),
            [bx, by] = flat(points[i]),
            [dx, dy] = [bx - ax, by - ay],
            f = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))),
            d = Math.hypot(ax + f * dx, ay + f * dy);
          if (d >= off) continue;
          off = d;
          rest = left[i] + (1 - f) * (left[i - 1] - left[i]);
        }
      if (rest === null) return { left: far, straight: true, inside: far < 800 };
      // No line is shorter than the straight one.
      return { left: Math.max(rest, far), straight: false, inside: rest < 200 && far < 2000 };
    },
  };
}

// Takes a position of a train, and says whether it was good. `tracks` has what is known of each one by
// its number: its last position, `points` with the metres left in the last hours, and when it came `in`
// and went `out`. One that was already in the terminal the first time has no hour of arrival.
export function follow(tracks, place, way) {
  let old = tracks.get(place.number);
  if (old && place.t <= old.t) return false;
  const jumps = (from) => apart(from, place) > 1000 + fastest * (place.t - from.t),
    here = way.at(place);
  if (old && jumps(old)) {
    // The next one tells which of both is wrong.
    if (!old.odd || jumps(old.odd)) {
      old.odd = place;
      return false;
    }
    old = null;
  }
  // It is another trip after some hours without a signal, unless it was waiting here, and also when one that
  // had gone comes back.
  const quiet = old && place.t - old.t > span,
    back = old?.out && old.points.some((p) => p.left > here.left + 5000);
  if (old?.out ? quiet || back : quiet && !old.inside) old = null;
  const speed = place.speed ?? (old ? (3.6 * apart(old, place)) / (place.t - old.t) : 0),
    points = old?.straight === here.straight ? old.points : [],
    now = { ...place, ...here, speed, points, in: old?.in ?? null, out: old?.out ?? null };
  if (old && here.inside && !old.inside) Object.assign(now, { in: place.t, out: null });
  if (old?.inside && !here.inside) now.out = place.t;
  // One a minute is enough.
  if (!(place.t - points.at(-1)?.t < 60)) points.push({ t: place.t, left: here.left });
  while (place.t - points[0].t > span) points.shift();
  tracks.set(place.number, now);
  return true;
}
// Hour of arrival of a train from the metres left at each time, the last one now. The speed is the average
// of the last hours with their stops, which begins as that of an hour at the usual one. It is `away`, and
// without an hour, when it is farther than a quarter of an hour ago.
export function estimate(points) {
  const [first] = points,
    last = points.at(-1),
    before = points.findLast((p) => p.t <= last.t - hour / 4) ?? first,
    away = last.left > before.left + 1000,
    speed = (first.left - last.left + usual * hour) / (last.t - first.t + hour);
  return { away, arrival: away || speed < 1 ? null : last.t + last.left / speed };
}

// Each expected train with what is `seen` of it. The same number runs every day, so a track goes with
// the nearest arrival, and once it has come that has to be of the same half day. The ones that are not in
// the list go at the end, as `extra`, until they leave.
export function pairTrains(list, tracks) {
  const own = new Map(), // the train of each track
    byNumber = Map.groupBy(list, (r) => r.number);
  for (const [number, track] of tracks) {
    const at = track.in ?? track.t,
      gap = (r) => Math.abs((r.eta ?? at) - at),
      [best] = (byNumber.get(number) ?? []).toSorted((a, b) => gap(a) - gap(b));
    if (best && !((track.inside || track.out) && gap(best) > 12 * hour)) own.set(best, track);
  }
  const used = new Set(own.values()),
    seen = ({ points, t, left, straight, inside, speed, in: came, out }) => ({
      ...{ t, left, straight, inside, speed, in: came, out },
      ...estimate([...points, { t, left }]),
    });
  return [
    ...list.map((r) => ({ ...r, seen: own.has(r) ? seen(own.get(r)) : null })),
    ...[...tracks.values()]
      .filter((k) => !used.has(k) && !k.out)
      .map((k) => ({ id: k.number, name: k.number, eta: null, extra: true, seen: seen(k) })),
  ];
}

// Parts of the list, in the order of sort()
export const trainGroups = ["Atención", "Llegadas", "En la terminal", "Pasados"];
// One row for the list. `live` tells whether positions come at all.
export function trainStatus(train, { now, live }) {
  const { seen, eta, extra } = train,
    warn = [],
    // As in arrivals.js, the state is also data, and goes on the same line as the call.
    row = (state, more) => ({ ...train, state, warn, ...more });
  if (!seen) {
    if (!live || !eta || now < eta - hour) return row("Prevista");
    if (now > eta + 12 * hour) return row("Sin posición", { over: true });
    warn.push(t("No se recibe su posición."));
    return row("Sin señal", { late: now > eta ? now - eta : null });
  }
  const old = now - seen.t;
  // Nobody expects it any more.
  if (extra && old > hour) return row("Sin posición", { over: true });
  if (seen.out) return row("Salió", { over: true, gone: seen.out });
  // Its engine may be switched off, so there it may be silent.
  if (seen.inside)
    return row("En la terminal", { came: seen.in, late: seen.in && eta ? seen.in - eta : null });
  const lost = old > stale,
    // Farther than that nobody knows the stops that it still has to make, and half of the delays would
    // be false.
    sure = seen.arrival !== null && !lost && (seen.arrival - now < 2 * hour || now > eta),
    arrival = sure ? Math.max(now, seen.arrival) : null,
    late = eta && (arrival || now > eta) ? (arrival ?? now) - eta : null,
    more = { arrival, far: seen.left, old, late };
  if (lost) {
    warn.push(t("Sin señal desde {ago}.", { ago: ago(old) }));
    return row("Sin señal", more);
  }
  if (seen.speed < still) return row("Parado", more);
  return row(!seen.away && seen.left <= 3000 ? "Entrando" : "En camino", more);
}
