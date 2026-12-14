/* ТІНЬ: Останнє світло — офлайн-кеш. Змініть VERSION, щоб гравці отримали оновлення. */
const VERSION = 'shadow-v1.0.0';
const ASSETS = [
  './', './index.html', './style.css', './levels.js', './audio.js', './render.js', './game.js', './ui.js', './manifest.json',
  './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/icon-maskable-512.png', './assets/icons/apple-touch-icon.png',
  './assets/fonts/philosopher-cyrillic-700-normal.woff2', './assets/fonts/philosopher-latin-700-normal.woff2',
  './assets/fonts/nunito-cyrillic-400-normal.woff2', './assets/fonts/nunito-latin-400-normal.woff2',
  './assets/fonts/nunito-cyrillic-800-normal.woff2', './assets/fonts/nunito-latin-800-normal.woff2',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => null);
      if (hit) return hit;
      return net.then(res => res || (req.mode === 'navigate' ? caches.match('./index.html') : new Response('', { status: 504 })));
    })
  );
});
