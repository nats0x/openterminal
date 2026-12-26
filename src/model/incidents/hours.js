// The own hour of each thing that an incident stops. It works as always until it stops, waits for
// `delay` seconds and goes on from where it was, so a crane or a truck needs no other model: it is
// drawn at its own hour. A stop is { cut, soft }: the hour at which it stops and the seconds that it
// takes to brake, half of them before that hour, and to get under way again.

// Hour of a thing at t, in UTC seconds. Without a stop it is t.
export function ownHour(stop, delay, t) {
  if (!stop) return t;
  const { cut, soft } = stop,
    u = t - cut;
  if (u <= -soft) return t;
  if (u < soft) return cut - (soft - u) ** 2 / (4 * soft);
  if (u <= delay - soft) return cut;
  if (u < delay + soft) return cut + (u - delay + soft) ** 2 / (4 * soft);
  return t - delay;
}
// Whether it waits at t: it has stopped and has not gone on yet
export const waits = (stop, delay, t) =>
  Boolean(stop) && t >= stop.cut + stop.soft && t < stop.cut + delay - stop.soft;
// Time at which something that has to be done at an hour of a thing is done
export const timeOf = (stop, delay, hour) => (stop && hour > stop.cut ? hour + delay : hour);
