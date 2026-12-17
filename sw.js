const CACHE_NAME = 'rsdg-shell-v45';
const SHELL = [
  './',
  './index.html',
  './css/style.css',
  './css/font-xingkai.css',
  './js/config.js',
  './js/util.js',
  './js/richtext.js',
  './js/storage.js',
  './js/model.js',
  './js/backup.js',
  './js/flowgeom.js',
  './js/images.js',
  './js/ui.js',
  './js/update.js',
  './js/download.js',
  './js/skin.js',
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
  './icons/apple-touch-icon.png',
  './img/skins/monet.jpg',
  './img/skins/monet-full.jpg',
  './img/skins/vangogh-full.jpg',
  './img/skins/vangogh.jpg',
  './img/skins/nianhu.jpg',
  './img/skins/salary-cat.jpg',
  './img/skins/shinchan.jpg',
  './img/skins/nianhu-cut.png',
  './img/skins/shinchan-cut.png',
  './img/skins/kit-heart.png',
  './img/skins/kit-nose.png',
  './img/skins/kit-blow.png',
  './img/skins/kit-blow-puff.png',
  './img/skins/kit-loaf.png'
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

// Safari 拒绝把「经过重定向（redirected=true）」的响应交给导航请求
// （报错 "Response served by service worker has redirections"）：
// 宿主站点对 /index.html 做 308 → /，预缓存与运行时缓存的 index.html 都带重定向标记，
// 必须重包成全新的 Response 去掉标记再返回。
function serveable(res) {
  if (res && res.redirected) {
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers });
  }
  return res;
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // API 响应绝不缓存：缓存 GET /api/snapshot 会把「云端暂无存档」永久固化，
  // 缓存 /api/me 会在换账号后返回旧身份。
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;
  // 版本检查文件必须每次都走网络，缓存（含 ignoreSearch）会把旧版本号固化，永远不提示更新。
  if (url.pathname.endsWith('/version.json')) return;
  // 下载中心是独立静态页：不缓存、不回落应用首页，避免离线时误进应用。
  if (url.pathname.startsWith('/download/')) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return serveable(hit);
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return serveable(res);
      }).catch(function () {
        if (req.mode === 'navigate') return caches.match('./index.html').then(serveable);
        throw new Error('offline');
      });
    })
  );
});
