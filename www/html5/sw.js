// Bump this version when the offline shell changes.
const version = '2026-12-11.1';
const prefix = 'bangbang-html5-';
const shell = prefix + 'shell-' + version;
const assets = prefix + 'assets-' + version;
const offline = new URL('./pwa-offline.html', self.registration.scope).href;
const maxEntries = 48;
const maxFileBytes = 2 * 1024 * 1024;
let writes = Promise.resolve();

self.addEventListener('install', event => {
  event.waitUntil(caches.open(shell).then(cache => cache.addAll([
    new Request(offline, {cache:'reload'}),
    new Request(new URL('./pwa-icon-180.png', offline), {cache:'reload'})
  ])));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== shell && name !== assets);
    await Promise.all(old.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting());
});

async function saveAsset(cache, request, response) {
  const keys = await cache.keys();
  if (keys.length >= maxEntries) await cache.delete(keys[0]);
  await cache.put(request, response);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate' && ['/html5/', '/html5/index.html'].includes(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => {
      return await caches.match(offline, {cacheName:shell}) ||
        new Response('<meta charset=utf-8><p>Cần kết nối mạng để vào trận</p><button onclick="location.reload()">Kết nối lại</button>', {headers:{'Content-Type':'text/html;charset=utf-8'}});
    }));
    return;
  }
  if (url.pathname === '/html5/pwa-icon-180.png') {
    event.respondWith(caches.match(request, {cacheName:shell}).then(hit => hit || fetch(request)));
    return;
  }
  // Cache only versioned public artwork or audio. Session and protocol traffic bypass this handler.
  if (!/^\/html5\/assets(?:_\w+)?\//.test(url.pathname) ||
      !/\.(?:webp|png|jpe?g|ogg|mp3|wav)$/i.test(url.pathname) ||
      !(/[a-f0-9]{12,}/i.test(url.pathname) || /^[a-f0-9]{64}$/i.test(url.searchParams.get('v') || '')) ||
      request.headers.has('range') || request.headers.has('authorization')) return;
  const operation = (async () => {
    let cache;
    try {
      cache = await caches.open(assets);
      const hit = await cache.match(request);
      if (hit) return {response:hit};
    } catch { /* Storage can be unavailable in private browsing. */ }
    const response = await fetch(request);
    const size = Number(response.headers.get('content-length'));
    if (cache && response.status === 200 && !response.redirected && size > 0 && size <= maxFileBytes &&
        !/private|no-store/i.test(response.headers.get('cache-control') || '')) {
      const copy = response.clone();
      writes = writes.then(() => saveAsset(cache, request, copy)).catch(() => {});
      return {response, saved:writes};
    }
    return {response};
  })();
  event.respondWith(operation.then(result => result.response));
  event.waitUntil(operation.then(result => result.saved).catch(() => {}));
});
