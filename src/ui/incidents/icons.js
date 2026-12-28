// Icons of the simulation, in the 24 by 24 grid of those of dom.js
const paths = {
  back: "M15 5l-7 7 7 7",
  cross: "M6 6l12 12M18 6L6 18",
  previous: "M6 5v14M19 5.500v13L9 12z",
  following: "M18 5v14M5 5.500v13L15 12z",
  rewind: "M17 5v14L6 12z",
  play: "M7 5v14l11-7z",
  pause: "M8.500 5v14M15.500 5v14",
  sun: "M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800",
  wide: "M3 18l5.500-9 4 6 2.500-3.500L21 18zM16 6.500a1.500 1.500 0 1 0 3 0a1.500 1.500 0 1 0-3 0",
  near: "M4 10.500a6.500 6.500 0 1 0 13 0a6.500 6.500 0 1 0-13 0M15.500 15.500L21 21M10.500 7.500v6M7.500 10.500h6",
  cab: "M5 4h14l-2 9H7zM12 13v7M8 20h8M5 4l7 4 7-4",
  sea: "M2 9q2.500-3 5 0t5 0 5 0 5 0M2 14q2.500-3 5 0t5 0 5 0 5 0M2 19q2.500-3 5 0t5 0 5 0 5 0",
  ship: "M6 17l-3-6 9-3 9 3-3 6M6 10V5h12v5M12 5V2M3 20q3-3 6 0 3 3 6 0 3-3 6 0",
  plan: "M3 4h18M6 8h6v5H6zM14 11h5v8h-5zM4 21h16",
  person:
    "M12 3.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5M7 21v-6l-1.500-1V11a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v3L17 15v6",
};
const solid = new Set(["previous", "following", "rewind", "play"]);
// A new SVG with one of them. A name that is not there draws nothing.
export function icon(name) {
  const box = document.createElement("template");
  box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"${solid.has(name) ? ' class="solid"' : ""}><path d="${paths[name] ?? ""}"/></svg>`;
  return box.content.firstChild;
}
