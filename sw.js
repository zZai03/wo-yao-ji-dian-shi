const CACHE_NAME = 'rsdg-shell-v23';
const SHELL = [
  './',
  './index.html',
  './css/style.css',
  './css/font-xingkai.css',
  './js/util.js',
  './js/richtext.js',
  './js/storage.js',
  './js/model.js',
  './js/backup.js',
  './js/flowgeom.js',
  './js/images.js',
  './js/ui.js',
  './js/printers.js',
  './js/components.js',
  './js/sync.js',
  './js/notepip.js',
  './js/sortable.js',
  './js/views/home.js',
  './js/views/plans.js',
  './js/views/favorites.js',
  './js/views/study.js',
  './js/views/feelings.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') return caches.match('./index.html');
        throw new Error('offline');
      });
    })
  );
});
