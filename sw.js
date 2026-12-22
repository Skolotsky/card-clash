// Keeps the app and its card book on the phone, so it opens fast and works offline.
const NAME = 'card-clash-2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const heavy = /\.(wasm|onnx|bin|woff2)$/.test(new URL(e.request.url).pathname);
  e.respondWith(caches.open(NAME).then(async c => {
    const hit = await c.match(e.request); if (hit && heavy) return hit;
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; } catch (x) { if (hit) return hit; throw x; }
  }));
});
