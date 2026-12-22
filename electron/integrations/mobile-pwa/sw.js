/* global self, caches */
// Keeps the shell available offline; API responses are never cached.
const CACHE = 'graal-rc-shell-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.pathname.indexOf('/api/') === 0) return; // never cache API responses
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copy = r.clone();
        caches
          .open(CACHE)
          .then((c) => c.put(e.request, copy))
          .catch(() => {}); // A failed cache write must not break the response.
        return r;
      })
      .catch(() => caches.match(e.request)),
  );
});
