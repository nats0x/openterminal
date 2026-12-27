// Ms to wait from one frame to the next: some 30 a second with the camera still, and 60 while it moves,
// which is when it shows. The function that it returns takes in each frame the ms since the last one
// and whether the camera has moved. A machine that is often late for the 60 stays with the 30.
export function pace() {
  const still = 24,
    quick = 9,
    slow = 21, // ms from which a quick frame is late
    warm = 90, // first frames, while the graphics card still gets ready
    many = 60; // quick frames of each measure
  let able = true,
    wait = still,
    count = -warm,
    late = 0;
  return (ms, moves) => {
    if (count < 0) count++;
    else if (wait === quick) {
      count++;
      if (ms > slow) late++;
      if (count === many) {
        able = late <= many / 5;
        count = late = 0;
      }
    }
    wait = moves && able ? quick : still;
    return wait;
  };
}
