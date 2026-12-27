// The hour of the server. The positions, the calls and the orders bring it, and the clock of this
// computer may be wrong by minutes.
let ahead = 0, // seconds
  // Since when the hours come earlier than expected, in ms of the page, or Infinity if the last one
  // did not. The first of all counts at once.
  late = -Infinity;
// UTC seconds. It jumps with each correction, and serverTime() smooths the small ones.
export const serverNow = () => Date.now() / 1000 + ahead;
// `time` is the hour in what has just come from the server, good to `margin` seconds. An earlier one
// than expected may only have been slow to come, and after a cut several come together, so they do
// not count until it has been like that for four seconds.
export function setServerTime(time, margin) {
  const off = time - Date.now() / 1000,
    now = performance.now();
  late = ahead - off > margin ? Math.min(late, now) : Infinity;
  if (off - ahead > margin || now - late > 4000) {
    ahead = off;
    late = Infinity;
  }
}

// The hour of the scene, from the clock of the frames. It goes to the one of the server little by
// little, or at once when it is far, as after the computer has slept.
let shown = serverNow(),
  before = performance.now();
// Once a frame, with its time in ms. Returns UTC seconds. Below a second of difference it corrects
// a fiftieth of it each time, and above that it jumps.
export function serverTime(now) {
  shown += (now - before) / 1000;
  before = now;
  const off = serverNow() - shown;
  shown += Math.abs(off) > 1 ? off : off * 0.02;
  return shown;
}

// Simulation clock: live, sped up, or replaying a past window. `incident` is true while that window is
// the one of a simulated incident, which may also run backwards, with a scale under 0.
export const clock = { time: null, scale: 1, live: true, window: null, incident: false };

// Moves the hour of the scene on, once a frame, and returns it. `now` is that of serverTime() and
// `seconds` the ones since the last frame, which animate() cuts at 0.2. It stops at both ends of a
// window.
export function tick(now, seconds) {
  if (clock.live || clock.time === null) clock.time = now;
  else clock.time += seconds * clock.scale;
  if (clock.window) clock.time = Math.min(Math.max(clock.time, clock.window[0]), clock.window[1]);
  return clock.time;
}
