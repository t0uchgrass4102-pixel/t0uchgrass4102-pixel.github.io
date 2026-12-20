// Xies Arcade service worker: keeps the hub and every game on this Chromebook so
// the whole arcade opens instantly and plays with no Wi-Fi once it was visited.
const CACHE_NAME = 'xies-arcade-v1';
const FILES_TO_CACHE = [
  './',
  './index.html',
  './games/space-clicker.html',
  './games/snake.html',
  './games/pong.html',
  './games/tic-tac-toe.html'
];

// Save every file to Chrome's cache on the first visit.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(FILES_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

// Drop old arcade caches so the newest games are the ones kept.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('xies-arcade-') === 0 && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Serve cached files first (works offline), then the network, then the hub itself.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match('./index.html', { ignoreSearch: true }));
    })
  );
});
