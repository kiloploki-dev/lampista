// Funciona sense connexió. VERSION la posa «node tools/versio.js» a cada canvi.
const VERSION = 'lampista-83970afe0527';
const FILES = ['./', 'index.html', 'style.css', 'core.js', 'pdf.js', 'i18n.js', 'store.js', 'sync.js', 'config.js', 'app.js', 'pwa.js', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('lampista-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
