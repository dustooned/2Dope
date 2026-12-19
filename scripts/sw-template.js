/* 2Dope service worker: generated into dist/sw.js by scripts/offline-plugin.mjs. */
const VERSION = '__VERSION__';
const CACHE = '2dope-' + VERSION;
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  // Cache every file up front so the whole app works with no network afterwards.
  event.waitUntil((async () => {
    const existed = await caches.has(CACHE);
    try {
      await (await caches.open(CACHE)).addAll(FILES);
      await self.skipWaiting();
    } catch (error) {
      // A failed download must not leave an empty build that displaces a working previous one.
      if (!existed) await caches.delete(CACHE);
      throw error;
    }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => {
        // An open tab still imports the hashed panel files from the build it started with.
        // Keep one previous build until the next update, without accumulating every release.
        const previous = keys.filter((k) => k.startsWith('2dope-') && k !== CACHE).at(-1);
        return Promise.all(keys.filter((k) => k.startsWith('2dope-') && k !== CACHE && k !== previous).map((k) => caches.delete(k)));
      })
      .then(() => self.clients.claim()));
});

async function cachedFile(req) {
  const options = { ignoreSearch: true, ignoreVary: true };
  const current = await (await caches.open(CACHE)).match(req, options);
  if (current) return current;
  // Only built assets can come from an older release. HTML and other stable URLs must
  // always use this worker's build, even when an older cache was created first.
  if (!new URL(req.url).pathname.startsWith(new URL('assets/', self.registration.scope).pathname)) return;
  const keys = await caches.keys();
  for (const key of keys.reverse()) {
    if (key === CACHE || !key.startsWith('2dope-')) continue;
    const hit = await (await caches.open(key)).match(req, options);
    if (hit) return hit;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    cachedFile(req).then((hit) =>
      hit || fetch(req).catch(() => (req.mode === 'navigate' ? caches.open(CACHE).then((c) => c.match('./')) : Response.error()))));
});
