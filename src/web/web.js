// Videos load and play only while they are in sight.
const seen = new IntersectionObserver(
  (list) => {
    for (const { target, isIntersecting } of list)
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
  },
  { rootMargin: "120px" },
);
// The first picture goes before everything else, so the videos and the other pictures wait for the
// page to load. On a slow phone it comes out two seconds earlier.
addEventListener("load", () => {
  for (const v of document.querySelectorAll("[data-poster]")) v.poster = v.dataset.poster;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // On a phone the cover has a video of its own, upright.
  const cover = document.querySelector("[data-phone]");
  if (cover) {
    const phone = matchMedia("(max-width: 520px)"),
      swap = () => {
        [cover.src, cover.dataset.phone] = [cover.dataset.phone, cover.src];
      };
    if (phone.matches) swap();
    phone.addEventListener("change", () => {
      swap();
      cover.play().catch(() => {});
    });
  }
  for (const v of document.querySelectorAll("video")) seen.observe(v);
});
// The menu of small screens closes when it leads to a part of this same page.
const menu = document.querySelector("#menu");
menu.addEventListener("click", (e) => {
  if (e.target.closest("a") && menu.matches(":popover-open")) menu.hidePopover();
});
// Who chooses a language with its flag gets it the next time too, whatever their country.
for (const flag of document.querySelectorAll(".idioma a"))
  flag.addEventListener("click", () => {
    // biome-ignore lint/suspicious/noDocumentCookie: the server reads it, and not all browsers have cookieStore
    document.cookie = `idioma=${flag.hreflang}; path=/; max-age=31536000; secure; samesite=lax`;
  });
