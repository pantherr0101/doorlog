// Door Log offline cache. Bump VERSION whenever the app changes so phones pick up the update.
const VERSION = 'doorlog-v4';
const TILES = 'doorlog-tiles';
const MAX_TILES = 3000;
// Street scores are not here: signed in, the app keeps them in its own 'doorlog-scores' cache.
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'vendor/leaflet.min.js', 'vendor/leaflet.min.css',
  'vendor/supabase.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache: 'reload' goes to the server, never the browser's own cache, so the offline copy is the new version.
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  const ready = caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== TILES && k !== 'doorlog-scores').map(k => caches.delete(k))))
    .then(() => self.clients.claim());
  e.waitUntil(ready);
  // Once this version is in charge, reload screens still showing an older one (old versions can't
  // reload themselves). Done after activation finishes: the reload needs this worker to answer it.
  ready.then(() => new Promise(r => setTimeout(r, 100)))
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(cs => cs.forEach(c => { if (c.navigate) c.navigate(c.url).catch(() => {}); }));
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

  // The page and config: newest when online (skipping the browser's own cache), cached copy when not.
  const fresh = e.request.mode === 'navigate' || /\/(scores\.json|index\.html|config\.js)$/.test(url.pathname);
  if (fresh) {
    e.respondWith(fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (res.ok) caches.open(VERSION).then(c => c.put(e.request, res.clone()));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
