// Pixels of the canvas for each one of the page, for machines that cannot draw them all in time. The
// function that it returns takes the ms since the last frame and gives the ratio to draw with, `most`
// at first. It goes down while the frames come slowly, and back for good when that does not help.
export function sharpness(most) {
  const slow = 50, // ms from which a frame is late
    least = 0.8,
    warm = 90, // first frames, while the graphics card still gets ready
    many = 60; // frames of each measure
  let ratio = most,
    before = null, // ratio and ms before the last step
    done = false,
    count = -warm,
    total = 0;
  return (ms) => {
    // After a second the page was hidden.
    if (done || ms > 1000 || count++ < 0) return ratio;
    total += ms;
    if (count < many) return ratio;
    const mean = total / count;
    count = total = 0;
    if (before && mean > 0.9 * before.mean) {
      ratio = before.ratio;
      done = true;
    } else if (mean > slow && ratio > least) {
      before = { ratio, mean };
      ratio = Math.max(least, ratio * 0.79);
    } else before = null;
    return ratio;
  };
}
