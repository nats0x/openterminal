// When a vehicle goes through every sample of its path. `ds` are the metres from each one to the
// next, `v` the most that the turns let it go, `stopAt` the samples where it stops and
// pose(i, u, short) its pose u metres after sample i. In a loop the first sample comes after the
// last.
export function timetable({ ds, v, stopAt, loop, pose }) {
  const n = ds.length;
  // Acceleration and braking in both directions
  for (const j of stopAt) v[j] = 0;
  if (loop)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++)
        v[(i + 1) % n] = Math.min(v[(i + 1) % n], Math.sqrt(v[i] ** 2 + 1.8 * ds[i]));
      for (let i = n - 1; i >= 0; i--)
        v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2.2 * ds[i]));
    }
  else {
    for (let i = 0; i < n - 1; i++)
      v[i + 1] = Math.min(v[i + 1], Math.sqrt(v[i] ** 2 + 1.8 * ds[i]));
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2.2 * ds[i]));
  }
  // Seconds from a sample to the next one, at a constant acceleration
  const time = (i) => (2 * ds[i]) / (v[i] + v[(i + 1) % n]);
  // Seconds from sample a to sample b, without the waits at the stops
  const travel = (a, b) => {
    let t = 0;
    for (let i = a; i !== b; i = (i + 1) % n) t += time(i);
    return t;
  };
  // Fix the departure and arrival of every sample, starting at sample `first`.
  function schedule(first, dwell) {
    const count = loop ? n + 1 : n,
      T = new Float64Array(count),
      out = new Float64Array(count);
    for (let q = 0, t = 0; q < count; q++) {
      const i = (first + q) % n;
      T[q] = t;
      const j = stopAt.indexOf(i);
      if (j >= 0 && q > 0) t += dwell[j] || 0;
      out[q] = t;
      if (q < count - 1) t += time(i);
    }
    const total = out[count - 1];
    return {
      total,
      // Pose t seconds after the departure, at rest before it and after the end. It runs for every
      // truck on each frame, hence the binary search. `short` is for pose().
      at(t, short) {
        let a = 0,
          b = count - 1;
        while (a < b) {
          const m = (a + b + 1) >> 1;
          if (T[m] <= t) a = m;
          else b = m - 1;
        }
        const i = (first + a) % n,
          u = Math.max(0, t - out[a]);
        if (a === count - 1 || !u) return pose(i, 0, short);
        const acc = (v[(i + 1) % n] ** 2 - v[i] ** 2) / (2 * ds[i]);
        return pose(i, v[i] * u + (acc * u * u) / 2, short);
      },
    };
  }
  return { stopAt, travel, schedule };
}
