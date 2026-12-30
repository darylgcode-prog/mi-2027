/* Mi 2027: keeps a copy of the app so it opens without a connection.
   What the person writes is not here: that stays in the browser's own storage. */
const CACHE = 'mi2027-20261229-214906';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/core.js', 'js/art.js', 'js/plan.js', 'js/avance.js', 'js/hoy.js', 'js/semana.js', 'js/vida.js', 'js/app.js', 'pwa.js', 'sync.js', 'respaldo.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.indexOf('mi2027-') === 0 && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Answer from the saved copy at once and refresh it in the background. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!own && !fonts) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: own });
    const fresh = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    });
    if (hit) { e.waitUntil(fresh.catch(() => { /* offline */ })); return hit; }
    return fresh;
  })());
});
