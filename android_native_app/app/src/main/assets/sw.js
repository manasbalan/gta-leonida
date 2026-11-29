const CACHE_NAME = 'vice-leonida-v12';
const ASSETS = [
  './',
  './index.html',
  './three.min.js',
  './js/engine_core.js',
  './js/engine_graphics.js',
  './js/engine_entities.js',
  './js/act_transitions.js',
  './js/world_leonida.js',
  './js/game_story.js',
  './pricedown.otf',
  './rage.ttf',
  './gta_logo.png',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './screenshot1.png',
  './screenshot2.png',
  './menu_sound.mp3',
  './police_catch.mp3',
  './dino_scream.m4a'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        ASSETS.map((url) =>
          cache.add(url).catch((err) => console.warn('Cache bypass for:', url, err))
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((k) => {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Network-First Strategy: always fetches live code updates/commits first, falls back to cache offline!
self.addEventListener('fetch', (e) => {
  e.respondWith(
    fetch(e.request)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200 && e.request.method === 'GET') {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() => caches.match(e.request).then((res) => res || caches.match('./index.html')))
  );
});
