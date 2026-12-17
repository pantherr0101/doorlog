// Door Log offline cache. Bump VERSION whenever the app changes so phones pick up the update.
const VERSION = 'doorlog-v3';
const TILES = 'doorlog-tiles';
const MAX_TILES = 3000;
// Street scores are not here: signed in, the app keeps them in its own 'doorlog-scores' cache.
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'vendor/leaflet.min.js', 'vendor/leaflet.min.css',
  'vendor/supabase.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== TILES && k !== 'doorlog-scores').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function trimTiles() {
  const c = await caches.open(TILES);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Map tiles you have already seen keep working with no signal.
  if (url.hostname === 'tile.openstreetmap.org') {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') { c.put(e.request, res.clone()); trimTiles(); }
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;

  // The page and scores: newest when online, cached copy when not.
  const fresh = e.request.mode === 'navigate' || /\/(scores\.json|index\.html|config\.js)$/.test(url.pathname);
  if (fresh) {
    e.respondWith(fetch(e.request).then(res => {
      if (res.ok) caches.open(VERSION).then(c => c.put(e.request, res.clone()));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
