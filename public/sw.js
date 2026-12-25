// Keeps a copy of the viewer to open it without a connection. With one, the server always
// answers first, so an installed copy is up to date every time it opens.
const cache = `openterminal-${new URL(location.href).searchParams.get("v")}`;

// Keeps the page and every file that it names. If the server does not answer, or one of those files
// comes with an error, it throws, and the browser does not install this version.
async function save() {
  const store = await caches.open(cache),
    page = await fetch("./", { cache: "no-store" }),
    html = await page.clone().text();
  if (!page.ok) throw Error(`The page answers ${page.status}`);
  await store.put("./", page);
  await store.addAll([...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]));
}
// What the server says, keeping a copy if it is not an error. Without a connection, the copy,
// whatever comes after the ? of its address. If there is none, the page gets the fault.
async function answer(e) {
  const { request } = e,
    store = await caches.open(cache);
  try {
    const fresh = await fetch(request);
    // Without room for the copy, what the server says is as good.
    if (fresh.ok) e.waitUntil(store.put(request, fresh.clone()).catch(() => {}));
    return fresh;
  } catch (error) {
    const saved = await store.match(request, { ignoreSearch: true });
    if (saved) return saved;
    throw error;
  }
}
addEventListener("install", (e) => {
  skipWaiting();
  e.waitUntil(save());
});
// With a new version the copies of the others go, and this one takes over the pages already open.
addEventListener("activate", (e) => {
  // Other caches of the same origin are left alone.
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
    e.respondWith(answer(e));
});
