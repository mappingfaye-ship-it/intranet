/* Chartreuse SW — cache shell + keep alive hint for location when possible */
const CACHE = "chartreuse-shell-v5";
const SHELL = ["./", "app.html", "style.css", "core.js", "collector.js", "icons.js", "manifest.json", "favicon.svg"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = e.request.url;
  if (e.request.method !== "GET") return;
  if (/firebase|googleapis|gstatic|tile.openstreetmap|ipwho|ipapi|ipify|freeipapi/.test(u)) return;
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copy = res.clone();
      if (res.ok && e.request.url.startsWith(self.location.origin)) {
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match("app.html")))
  );
});
// clients can postMessage {type:"ping"} — no heavy work here
self.addEventListener("message", e => {
  if (e.data && e.data.type === "ping") e.source && e.source.postMessage({ type: "pong", ts: Date.now() });
});
