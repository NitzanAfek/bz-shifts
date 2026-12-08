// Network first, cache as fallback: always fresh when online, still opens offline.
// 8.12: weak signal at a post used to hang the app until the request failed. Now, if the network has not answered
// within WAIT ms, the saved copy opens; the late answer still refreshes the cache and the page's 2-minute check reloads.
// Google Fonts: saved on first use, then served from the phone (they never change).
const CACHE = "bz-v2", WAIT = 3000;
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "manifest.webmanifest", "icon-192.png", "data.enc.json"]))); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
const save = (req, r) => { if (r && (r.ok || r.type === "opaque")) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return r; };
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => save(req, r)))); return; }
  if (u.origin !== location.origin) return;
  const net = fetch(req).then(r => save(req, r));
  e.waitUntil(net.catch(() => {}));
  const saved = () => caches.match(req).then(r => r || caches.match("./"));
  e.respondWith(new Promise(resolve => {
    let done = false; const give = r => { if (!done && r) { done = true; resolve(r); } };
    const t = setTimeout(() => saved().then(give), WAIT);   // nothing saved yet (first visit): keep waiting for the network
    net.then(r => { clearTimeout(t); give(r); }, () => { clearTimeout(t); saved().then(r => { give(r); if (!done) { done = true; resolve(Response.error()); } }); });
  }));
});

// Push (app 2.0, 2026-11-20): the bot on Nitzan's Mac sends {title, body}; tapping opens the app.
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "בונקר צנובר", { body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", dir: "rtl", lang: "he" }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => { for (const w of ws) if ("focus" in w) return w.focus(); return clients.openWindow("./"); }));
});
