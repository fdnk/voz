// Deja la app disponible sin conexión. El modelo se guarda aparte (ver src/motor/modelo.js).
const CAJA = "app-v1";
self.addEventListener("install", () => self.skipWaiting()); self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || !/\/(assets\/.*|icono[^/]*|manifest\.webmanifest|index\.html)?$/.test(u.pathname)) return;
  const red = () => fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CAJA).then(k => k.put(e.request, c)); } return r; });
  e.respondWith(u.pathname.includes("/assets/") ? caches.match(e.request).then(r => r || red()) : red().catch(() => caches.match(e.request).then(r => r || Response.error())));
});
