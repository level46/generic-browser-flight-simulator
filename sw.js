// Keeps the simulator's own files, so it starts offline. Online everything comes fresh from the network. Map tiles come
// from other sites and are not touched. Other apps may live on the same address, so this only touches its own caches (gbfs-*).
// Raise the version with every change to the files.
const CACHE = 'gbfs-v3';
const ASSETS = [
  './fly.html', './slotboard.ttf', './logo.svg', './manifest.webmanifest', './icons/icon.svg', './icons/tab.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './vendor/three.module.js', './vendor/three.core.js',
  './src/aircraft.js', './src/airfield.js', './src/buildings.js', './src/comic.js', './src/fires.js', './src/gamepad.js', './src/globe.js', './src/i18n.js', './src/install.js', './src/main.js', './src/minimap.js', './src/mobile.js', './src/models.js', './src/osm-worker.js', './src/paraglider.js', './src/parts.js', './src/places.js', './src/sleigh.js', './src/sound-worklet.js', './src/sound.js', './src/targets.js', './src/water.js', './src/weather.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gbfs-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const app = req.mode === 'navigate' && url.pathname.endsWith('/fly.html');
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req, req.mode === 'navigate' ? undefined : { cache: 'no-cache' });
      if (res.ok && !res.redirected && res.type === 'basic' && (app || req.mode !== 'navigate')) cache.put(app ? './fly.html' : req, res.clone());
      return res;
    } catch (err) {
      const kept = await cache.match(req.mode === 'navigate' ? './fly.html' : req, { ignoreSearch: true });
      if (kept) return kept;
      throw err;
    }
  })());
});
