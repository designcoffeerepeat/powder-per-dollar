// Offline support for the phone app. Network first, so a deploy shows up on the next launch;
// the last good copy of each page, script and API answer is used when there is no signal.
const CACHE = 'ppd-app-v4';
const SHELL = ['/pow/app/', '/pow/app/app.css', '/pow/app/app.js', '/pow/common.js', '/pow/app/manifest.webmanifest', '/pow/app/icons/icon-192.png', '/pow/fonts/space-grotesk-latin-400-normal.woff2', '/pow/fonts/space-grotesk-latin-500-normal.woff2', '/pow/img/logo.svg'];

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
      .catch(() => caches.match(e.request).then((hit) => hit || (e.request.mode === 'navigate' ? caches.match('/pow/app/') : Response.error()))),
  );
});
