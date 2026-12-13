// Offline support for the phone app. Network first, so a deploy shows up on the next launch;
// the last good copy of each page, script and API answer is used when there is no signal.
const CACHE = 'ppd-app-v2';
const SHELL = ['/app/', '/app/app.css', '/app/app.js', '/common.js', '/app/manifest.webmanifest', '/app/icons/icon-192.png', '/fonts/space-grotesk-latin-400-normal.woff2', '/fonts/space-grotesk-latin-500-normal.woff2', '/img/logo.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || (e.request.mode === 'navigate' ? caches.match('/app/') : Response.error()))),
  );
});
