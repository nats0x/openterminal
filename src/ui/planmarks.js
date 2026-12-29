// Marks over the plan: what is picked or under the pointer, its grips, measures and guides. They have a
// canvas of their own, in CSS pixels, so moving the pointer does not draw the plan again. `to(x, z, y)`
// gives the pixel of a point in metres.
import { ink } from "./drawplan.js";

export function marker(m, to) {
  // Path through some pixels
  const path = (points, close) => {
    m.beginPath();
    for (const [x, y] of points) m.lineTo(x, y);
    if (close) m.closePath();
  };
  // A line of that colour with a dark edge, to see it over anything
  const trace = (color, wide = 2) => {
    m.lineJoin = "round";
    m.strokeStyle = "rgba(16, 32, 44, 0.45)";
    m.lineWidth = wide + 2.5;
    m.stroke();
    m.strokeStyle = color;
    m.lineWidth = wide;
    m.stroke();
  };
  // Goes around a piece, given by the points of its ground, and up to y metres
  function outline(points, y, color, veil) {
    const foot = points.map(([x, z]) => to(x, z)),
      top = points.map(([x, z]) => to(x, z, y)),
      raised = Math.hypot(foot[0][0] - top[0][0], foot[0][1] - top[0][1]) > 2;
    path(foot, true);
    if (raised) {
      // Its box, with the corners if they are few
      m.moveTo(...top.at(-1));
      for (const p of top) m.lineTo(...p);
      if (points.length < 9)
        for (const [i, p] of foot.entries()) {
          m.moveTo(...p);
          m.lineTo(...top[i]);
        }
    }
    trace(color, raised ? 1.5 : 2);
    if (!veil) return;
    m.fillStyle = `${color}${veil}`;
    path(top, true);
    m.fill();
  }
  // Where there is a text already, as [left, top, right, bottom]
  const taken = [];
  // Text on a plate, centred on the first pixel of `places` where it covers no other one, and inside the
  // canvas, which is `wide` pixels wide
  function plate(text, places, { size = 13, back = ink.text, color = "#fff", wide = 1e6 } = {}) {
    m.font = `620 ${size}px Archivo, Arial, sans-serif`;
    m.textAlign = "center";
    m.textBaseline = "middle";
    const w = m.measureText(text).width / 2 + size * 0.55,
      h = size * 0.85,
      boxes = places.map(([x, y]) => {
        const [cx, cy] = [Math.max(w + 6, Math.min(wide - w - 6, x)), Math.max(h + 6, y)];
        return [cx - w, cy - h, cx + w, cy + h];
      }),
      free = ([a, b, c, d]) => !taken.some((o) => a < o[2] && c > o[0] && b < o[3] && d > o[1]),
      box = boxes.find(free) ?? boxes[0];
    taken.push(box);
    m.fillStyle = back;
    m.beginPath();
    m.roundRect(box[0], box[1], 2 * w, 2 * h, 5);
    m.fill();
    m.fillStyle = color;
    m.fillText(text, box[0] + w, box[1] + h + 1);
  }
  // Square to pull from
  function grip(x, z) {
    const [sx, sy] = to(x, z);
    m.fillStyle = "#fff";
    m.strokeStyle = ink.mark;
    m.lineWidth = 2;
    m.beginPath();
    m.rect(sx - 4.5, sy - 4.5, 9, 9);
    m.fill();
    m.stroke();
  }
  // Four arrows on a pixel, in the middle of a piece that can be dragged
  function knob([cx, cy]) {
    m.beginPath();
    m.arc(cx, cy, 13, 0, 2 * Math.PI);
    m.fillStyle = "#fff";
    m.fill();
    m.strokeStyle = ink.mark;
    m.lineWidth = 2;
    m.stroke();
    m.beginPath();
    for (const [u, v] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const [x, y] = [cx + 8 * u, cy + 8 * v];
      m.moveTo(cx, cy);
      m.lineTo(x, y);
      m.moveTo(x - 3 * u - 3 * v, y - 3 * v - 3 * u);
      m.lineTo(x, y);
      m.lineTo(x - 3 * u + 3 * v, y - 3 * v + 3 * u);
    }
    m.stroke();
  }
  // A line between two points in metres. With `text` it is a measure, with its ends marked.
  function measure([x0, z0, x1, z1], text) {
    const [a, b] = [to(x0, z0), to(x1, z1)],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      // Across the line
      [u, v] = [((a[1] - b[1]) / long) * 5, ((b[0] - a[0]) / long) * 5];
    m.strokeStyle = ink.mark;
    m.lineWidth = text ? 1.5 : 1;
    m.beginPath();
    for (const [p, q] of text
      ? [
          [a, b],
          [
            [a[0] - u, a[1] - v],
            [a[0] + u, a[1] + v],
          ],
          [
            [b[0] - u, b[1] - v],
            [b[0] + u, b[1] + v],
          ],
        ]
      : [[a, b]]) {
      m.moveTo(...p);
      m.lineTo(...q);
    }
    m.stroke();
    if (!text) return;
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      side = 9 + text.length * 3;
    // On its line, or beside it if it is too short
    const beside = [
      [x + Math.abs(u) + (Math.abs(u) > 2 ? side : 0), y - Math.abs(v) * 3],
      [x - Math.abs(u) - (Math.abs(u) > 2 ? side : 0), y + Math.abs(v) * 3],
    ];
    plate(text, long < 2 * side ? beside : [[x, y], ...beside], {
      ...{ size: 12, back: "#fffffff0", color: ink.mark },
    });
  }
  // The way of some trucks, given as lists of points in metres, with an arrow every so often and a dot on
  // each of its `stops`
  function tour({ come, leave, stops }) {
    for (const line of [leave, come]) {
      const points = line.map(([x, z]) => to(x, z));
      path(points);
      trace(ink.mark, line === come ? 3 : 1.5);
      m.fillStyle = ink.mark;
      let next = 40;
      for (const [i, [x, y]] of points.entries()) {
        if (!i) continue;
        const [a, b] = points[i - 1],
          long = Math.hypot(x - a, y - b);
        for (; next < long; next += 72) {
          const [u, v] = [(x - a) / long, (y - b) / long],
            [p, q] = [a + u * next, b + v * next];
          path([
            [p + 8 * u, q + 8 * v],
            [p - 4 * u - 6 * v, q - 4 * v + 6 * u],
            [p - 4 * u + 6 * v, q - 4 * v - 6 * u],
          ]);
          m.fill();
        }
        next -= long;
      }
    }
    m.fillStyle = "#fff";
    m.strokeStyle = ink.mark;
    m.lineWidth = 2.5;
    for (const [x, z] of stops) {
      m.beginPath();
      m.arc(...to(x, z), 5.5, 0, 2 * Math.PI);
      m.fill();
      m.stroke();
    }
  }
  // Sign of something wrong, on a corner of its piece: red if it `stop`s the plan
  function warning([x, y], stop) {
    m.beginPath();
    m.arc(x, y, 9, 0, 2 * Math.PI);
    m.fillStyle = stop ? ink.fault : ink.doubt;
    m.fill();
    m.strokeStyle = "#fff";
    m.lineWidth = 2;
    m.stroke();
    m.font = "800 13px Archivo, Arial, sans-serif";
    m.textAlign = "center";
    m.textBaseline = "middle";
    m.fillStyle = stop ? "#fff" : ink.text;
    m.fillText("!", x, y + 1);
  }
  return { outline, plate, grip, knob, measure, path, tour, trace, warning };
}
