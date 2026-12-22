// Where the main quay is on the map. Everything is given in the metres of the plan: X along
// the quay from its centre, Z towards the water.
const degree = (Math.PI * 6371000) / 180;
export const knot = 1852 / 3600;
const rad = Math.PI / 180;

// "lat, lon; lat, lon": the left end and the right end, as seen from the water.
export function readEnds(text = "") {
  const n = (text.match(/-?\d+(\.\d+)?/g) ?? []).map(Number),
    ends = [n.slice(0, 2), n.slice(2)];
  if (n.length !== 4 || ends.some(([lat, lon]) => Math.abs(lat) > 85 || Math.abs(lon) > 180))
    throw Error(
      'QUAY_ENDS necesita los dos extremos del muelle, primero el izquierdo visto desde el agua. Por ejemplo "41.3412, 2.1534; 41.3398, 2.1601".',
    );
  const { length } = quaySite(ends);
  if (length < 100 || length > 4000)
    throw Error(
      `Entre los dos extremos de QUAY_ENDS hay ${Math.round(length)} m. Revisa las coordenadas.`,
    );
  return ends;
}
export function quaySite([left, right]) {
  const lat0 = (left[0] + right[0]) / 2,
    lon0 = (left[1] + right[1]) / 2;
  // Metres to the east and to the north of the centre of the quay.
  const flat = (lat, lon) => {
    const turn = ((((lon - lon0 + 180) % 360) + 360) % 360) - 180;
    return [turn * degree * Math.cos(((lat + lat0) / 2) * rad), (lat - lat0) * degree];
  };
  const a = flat(...left),
    b = flat(...right),
    length = Math.hypot(b[0] - a[0], b[1] - a[1]),
    [e, n] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length],
    turn = ([east, north]) => ({ x: east * e + north * n, z: east * n - north * e });
  return {
    length,
    center: [lat0, lon0],
    local: (lat, lon) => turn(flat(lat, lon)),
    // Unit vector of a compass course.
    course: (deg) => turn([Math.sin(deg * rad), Math.cos(deg * rad)]),
    bearing: (lat, lon) => {
      const [east, north] = flat(lat, lon);
      return (Math.atan2(east, north) / rad + 360) % 360;
    },
  };
}
// Hull of a ship from the position of its antenna, which may be at either end of the ship.
export function locate(ship, site) {
  const { a, b, c, d } = ship,
    at = site.local(ship.lat, ship.lon),
    speed = (ship.speed ?? 0) * knot,
    way = site.course(ship.course ?? ship.heading ?? 0),
    // Without a compass, the course is good enough once the ship has some speed.
    heading = ship.heading ?? (ship.speed > 2 ? ship.course : undefined);
  const hull = {
    mmsi: ship.mmsi,
    name: ship.name,
    imo: ship.imo,
    t: ship.t,
    ...at,
    angle: null,
    length: (a ?? 0) + (b ?? 0) || null,
    beam: (c ?? 0) + (d ?? 0) || null,
    speed,
    vx: way.x * speed,
    vz: way.z * speed,
    status: ship.status,
    bearing: site.bearing(ship.lat, ship.lon),
  };
  if (heading === undefined) return hull;
  const f = site.course(heading);
  // Three.js turns the bow, which is at +X, by this angle.
  hull.angle = Math.atan2(-f.z, f.x);
  // Both at zero mean that the place of the antenna is not known.
  if (!a && !c) return hull;
  const ahead = ((a ?? 0) - (b ?? 0)) / 2,
    aside = ((d ?? 0) - (c ?? 0)) / 2;
  hull.x += f.x * ahead - f.z * aside;
  hull.z += f.z * ahead + f.x * aside;
  return hull;
}
