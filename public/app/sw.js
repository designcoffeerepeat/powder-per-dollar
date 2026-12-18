// The phone app moved into the main site. Phones that installed it still have this worker,
// so it clears its saved copies, removes itself, and reloads open app tabs onto the site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((wins) => Promise.all(wins.map((w) => w.navigate('/').catch(() => {})))),
  );
});
