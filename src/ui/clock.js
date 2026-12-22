// Simulation clock: live, sped up, or replaying a past window.
export const clock = { time: null, scale: 1, live: true, window: null };

export function tick(now, seconds) {
  if (clock.live || clock.time === null) clock.time = now;
  else clock.time += seconds * clock.scale;
  if (clock.window) clock.time = Math.min(clock.time, clock.window[1]);
  return clock.time;
}
