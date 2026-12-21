const CACHE = 'xies-shell-v168a';
const SHELL = ['/ai/', '/ai/index.svg', '/ai/app.js', '/ai/qrcode.js', '/manifest.json', '/ai/xies-icon.png', '/ai/fonts/greatvibes.ttf', '/'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('xies-shell-') === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isAsset = url.pathname.indexOf('/ai/app.js') === 0 || url.pathname === '/ai/index.svg' || url.pathname === '/version.json';
  if (isAsset) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(req, { ignoreSearch: true })) || new Response('', { status: 504 });
      })
    );
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          const key = url.pathname.indexOf('/ai') === 0 ? '/ai/' : '/';
          caches.open(CACHE).then((c) => {
            c.put(req, copy.clone());
            c.put(key, copy.clone());
          }).catch(() => {});
        }
        return res;
      }).catch(async () => {
        const cache = await caches.open(CACHE);
        const key = url.pathname.indexOf('/ai') === 0 ? '/ai/' : '/';
        return (await cache.match(key, { ignoreSearch: true })) ||
          (await cache.match(req, { ignoreSearch: true })) ||
          new Response('<!DOCTYPE html><html><body style="background:#0b0e14;color:#e6eaf2;font-family:sans-serif;padding:24px"><h1>Xies is offline</h1><p>Reconnect Wi-Fi, then reload Xies.</p></body></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      })
    );
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || fetch(req);
    }).catch(() => new Response('', { status: 504 }))
  );
});
