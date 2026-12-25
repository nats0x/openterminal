// Pictures of the pieces of the plan. A block with its containers takes long to draw and hardly ever
// changes, so its picture stays, by the `key` of the piece, and goes wherever the piece is while the plan
// is neither turned nor seen at another scale.
import { brush } from "./planbrush.js";

const most = 4e6; // pixels of the biggest one: from close by there are few pieces, and they are drawn

export function album() {
  let kept = new Map(),
    used = kept;
  return {
    // Before and after drawing a plan. The pictures that it did not use go away.
    open: () => (used = new Map()),
    close: () => (kept = used),
    // Puts a piece where it is. While the view changes, the pictures only change of size.
    put(p, one) {
      const { g } = p,
        { a, b, c, d, e, f } = g.getTransform(),
        scale = Math.hypot(a, b),
        way = [a, b, c, d].map((v) => v / scale),
        // Pixel of the canvas of the corner that the picture goes by
        [x, y] = [a * one.box[0] + c * one.box[1] + e, b * one.box[0] + d * one.box[1] + f];
      let it = used.get(one.key) ?? kept.get(one.key);
      if (
        it &&
        (way.some((v, i) => Math.abs(v - it.way[i]) > 1e-6) || (it.scale !== scale && !p.quick))
      )
        it = null;
      if (!it) {
        const box = p.reach(one.box, one.high),
          [left, top] = [Math.floor(box[0]) - 2, Math.floor(box[1]) - 2],
          [w, h] = [Math.ceil(box[2]) + 2 - left, Math.ceil(box[3]) + 2 - top];
        if (p.quick || !(w * h < most)) return one.solid(p);
        const image = document.createElement("canvas"),
          pen = image.getContext("2d");
        [image.width, image.height] = [w, h];
        pen.setTransform(a, b, c, d, e - left, f - top);
        one.solid(brush(pen, p.look));
        it = { image, way, scale, left: left - x, top: top - y };
      }
      used.set(one.key, it);
      const by = scale / it.scale,
        // Whole pixels, or the picture would be blurred
        at = [x + it.left * by, y + it.top * by].map(by === 1 ? Math.round : Number);
      g.save();
      g.resetTransform();
      g.drawImage(it.image, ...at, it.image.width * by, it.image.height * by);
      g.restore();
    },
  };
}
