// Network-first with cache fallback, so the app shell still opens offline. On install it also
// caches every recorded line (audio/voices.json), so the demo plays on weak wifi.
const CACHE = 'citiverse-demo-v3';
const SHELL = [
  './', './index.html', './styles.css', './manifest.webmanifest', './icon.svg', './data/index.json',
  './js/app.js', './js/geo.js', './js/storage.js', './js/locations.js',
  './js/map.js', './js/mapStyle.js', './js/mapData.js', './js/markers.js', './js/book.js', './js/route.js',
  './img/centraal.jpg', './img/markthal.jpg', './img/kubuswoningen.jpg', './img/erasmusbrug.jpg', './img/rechtbank.jpg',
  './img/euromast.jpg', './img/hetpark.jpg', './img/politiebureau.jpg', './img/stadhuis.jpg', './img/bibliotheek.jpg',
  './js/stops.js', './js/stop.js', './js/ai.js', './js/progress.js', './js/progressView.js',
  './js/games/index.js', './js/games/kit.js', './js/games/guide.js', './js/games/nepOfEcht.js', './js/games/nepOfEchtContent.js',
  './js/games/watNodig.js', './js/games/koopjesjacht.js', './js/games/moderator.js', './js/games/overDeBrug.js',
  './js/games/kruisverhoor.js', './js/games/overtuigDeStad.js', './js/games/ontsnapUitDeApp.js',
  './js/games/pitchInDeRaad.js', './js/games/algoritme.js', './js/brand.js', './js/twinny.js', './js/twinny3d.js', './js/ui.js', './js/tts.js', './js/stops3d.js',
  './js/demo/demo.js', './js/demo/flow.js', './js/demo/locks.js', './js/demo/texts.js', './audio/voices.json',
  // Digital Child Rights artwork (img/dcr): per theme a buddy, icon, GO stamp and star.
  './img/dcr/logo.png', './img/dcr/bg-portrait.jpg', './img/dcr/bg-landscape.jpg',
  './img/dcr/stamp-dcr.png', './img/dcr/star-dcr.png',
  ...['everybody', 'chances', 'fair', 'opinion', 'freedom', 'active', 'healthy', 'privacy', 'safe', 'rules'].flatMap((t) =>
    ['buddy', 'icon', 'stamp', 'star'].map((kind) => `./img/dcr/${kind}-${t}.png`),
  ),
];

self.addEventListener('install', (e) => {
  // 'reload' skips the browser's HTTP cache, so a new version never mixes with old files.
  const fresh = (url) => new Request(url, { cache: 'reload' });
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      await c.addAll(SHELL.map(fresh));
      // Every mp3 the manifest names (read from the copy just cached).
      const voices = await (await c.match('./audio/voices.json')).json();
      await c.addAll([...new Set(Object.values(voices))].map((f) => fresh(`./audio/${f}`)));
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The audio element asks for byte ranges; Safari wants those answered with a 206 part, not the
// whole cached file.
async function ranged(res, request) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!m || res.status !== 200) return res;
  const body = await res.arrayBuffer();
  const size = body.byteLength;
  let start = m[1] === '' ? size - Number(m[2]) : Number(m[1]);
  const end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  start = Math.max(0, start);
  if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'content-type': res.headers.get('content-type') ?? 'audio/mpeg',
      'content-range': `bytes ${start}-${end}/${size}`,
      'content-length': String(end - start + 1),
      'accept-ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const sameOrigin = url.origin === location.origin;
  // Map data and pictures are big and only change with a new version of the app (which gets a
  // new CACHE and so starts fresh): served from the cache when there, fetched once otherwise.
  if (sameOrigin && /\/(data|img|audio)\//.test(url.pathname) && !url.pathname.endsWith('/audio/voices.json')) {
    e.respondWith(
      caches.match(e.request).then((hit) => (hit ? ranged(hit, e.request) : fetch(e.request).then((res) => {
        // Only whole files: an mp3 can come back as a 206 part, which the cache refuses.
        if (res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }))),
    );
    return;
  }
  // Own files are revalidated with the server every time (GitHub Pages would otherwise serve them from cache for 10 min).
  e.respondWith(
    (sameOrigin ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request))
      .then((res) => {
        if (res.ok && sameOrigin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request)),
  );
});
