// sw.js – díky němu aplikace funguje i offline a bez spuštěného serveru
const CACHE = 'sachy-v49';
const SHELL = [
  './', 'index.html', 'styles.css', 'app.js', 'vision.js', 'engines.js', 'engine.js', 'account.js', 'config.js', 'online.js', 'social.js', 'tri.js', 'tri-bot.js', 'tri-ui.js', 'admin.js',
  'manifest.webmanifest', 'boards/ice.svg', 'icon.svg', 'icon-192.png', 'icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Vrací uloženou verzi hned a na pozadí ji aktualizuje (stale-while-revalidate).
// Ukládá i knihovny z CDN (chess.js, Stockfish, figurky), takže po prvním spuštění jde vše offline.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin && url.hostname !== 'cdn.jsdelivr.net') return;
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req).then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || network;
    }),
  );
});
