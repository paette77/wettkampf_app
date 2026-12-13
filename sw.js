const CACHE = 'wettkampf-v25';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/store.js', 'js/pack.js', 'js/plan.js', 'js/bike.js', 'js/diag.js', 'js/fuel.js', 'js/total.js', 'js/pace.js', 'js/app.js', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'manifest.json', 'icon.svg',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Sofort aus dem Cache (auch bei schlechtem Netz am Renntag), im Hintergrund aktualisieren
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
