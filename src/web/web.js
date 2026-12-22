// Videos load and play only while they are in sight.
const seen = new IntersectionObserver(
  (list) => {
    for (const { target, isIntersecting } of list)
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
  },
  { rootMargin: "120px" },
);
if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
  for (const v of document.querySelectorAll("video")) seen.observe(v);
// The menu of small screens closes when it leads to a part of this same page.
const menu = document.querySelector("#menu");
menu.addEventListener("click", (e) => {
  if (e.target.closest("a") && menu.matches(":popover-open")) menu.hidePopover();
});
