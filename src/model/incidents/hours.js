import { smooth } from "../motion.js";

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

// Angle at a share k of the way from one to another, by the short side
export const swing = (a, b, k) => a + k * Math.atan2(Math.sin(b - a), Math.cos(b - a));
// What something does, as [hour, seconds, pose(t)]: from that hour it goes in so many seconds from what
// it was doing to the new thing, which may move too.
export function acts(list) {
  return (t) => {
    const i = Math.max(
        0,
        list.findLastIndex(([hour]) => hour <= t),
      ),
      [hour, seconds, pose] = list[i],
      next = pose(t),
      k = i && seconds ? smooth((t - hour) / seconds) : 1;
    if (k === 1) return next;
    const last = list[i - 1][2](t);
    return {
      x: last.x + (next.x - last.x) * k,
      z: last.z + (next.z - last.z) * k,
      angle: swing(last.angle, next.angle, k),
    };
  };
}
// A value that goes softly through some others, [hour, value], and stays at the last one
export function track(keys) {
  return (t) => {
    const i = keys.findLastIndex(([hour]) => hour <= t);
    if (i < 0) return keys[0][1];
    if (i === keys.length - 1) return keys[i][1];
    const [[a, u], [b, v]] = [keys[i], keys[i + 1]];
    return u + (v - u) * smooth((t - a) / (b - a));
  };
}
