const CACHE = 'wettkampf-v19';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/store.js', 'js/pack.js', 'js/plan.js', 'js/bike.js', 'js/diag.js', 'js/fuel.js', 'js/total.js', 'js/pace.js', 'js/app.js', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'manifest.json', 'icon.svg',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))));
// Netzwerk zuerst, offline aus dem Cache
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});
