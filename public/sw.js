// Keeps a copy of the viewer to open it without a connection. With one, the server always
// answers first, so an installed copy is up to date every time it opens.
const cache = `openterminal-${new URL(location.href).searchParams.get("v")}`;

async function save() {
  const store = await caches.open(cache),
    page = await fetch("./", { cache: "no-store" }),
    html = await page.clone().text();
  await store.put("./", page);
  await store.addAll([...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]));
}
async function answer(request) {
  const store = await caches.open(cache);
  try {
    const fresh = await fetch(request);
    if (fresh.ok) await store.put(request, fresh.clone());
    return fresh;
  } catch (e) {
    const saved = await store.match(request, { ignoreSearch: true });
    if (saved) return saved;
    throw e;
  }
}
addEventListener("install", (e) => {
  skipWaiting();
  e.waitUntil(save());
});
addEventListener("activate", (e) => {
  const old = (name) => name.startsWith("openterminal-") && name !== cache;
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(old).map((name) => caches.delete(name))))
      .then(() => clients.claim()),
  );
});
addEventListener("fetch", (e) => {
  if (e.request.method === "GET" && e.request.url.startsWith(registration.scope))
    e.respondWith(answer(e.request));
});
