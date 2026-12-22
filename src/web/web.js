import { futuros } from "./futuros.js";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
futuros(document.querySelector("#futuros"), still);
// Videos load and play only while they are in sight.
const seen = new IntersectionObserver(
  (list) => {
    for (const { target, isIntersecting } of list)
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
  },
  { rootMargin: "120px" },
);
if (!still) for (const v of document.querySelectorAll("video")) seen.observe(v);
