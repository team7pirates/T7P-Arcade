// Offline support for T7P Arcade.
// On first visit this saves every file in APP_FILES on the phone. After that the
// game opens from that copy, with or without internet.
//
// RELEASING AN UPDATE: bump CACHE_VERSION (and APP_VERSION in core/version.js)
// to the same number, and add any new files to APP_FILES.

const CACHE_VERSION = '0.64.0';
const APP_CACHE = `t7p-app-${CACHE_VERSION}`;
const ART_CACHE = 't7p-art'; // portraits, models and music: kept across versions
// Art that was replaced under the same file names. Each entry clears that
// folder from the saved art once (a marker remembers it), so phones download
// the new pictures. v0.55.0: Trophies 2.0.
const ART_REFRESH = [['trophies-2', '/art/afl/trophies/']];

// Songs in the current playlist. Saved songs not on this list are deleted
// when an update installs (keep it in step with TRACKS in core/music.js).
const MUSIC_FILES = [
  'groovy-hip-hop.mp3',
  'hood-2-hood.mp3',
  'lighter.mp3',
  'low-rider.mp3',
  'low-riders.mp3',
  'whats-the-rush.mp3',
  'get-my-punk-on.mp3',
  'how-to-dance.mp3',
  'miami-vintage.mp3',
  'the-flower.mp3',
];

const APP_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'whats-new.json',
  'styles/tokens.css',
  'styles/base.css',
  'styles/screens.css',
  'styles/modes.css',
  'styles/themes.css',
  'core/app.js',
  'core/ui-scale.js',
  'core/sfx.js',
  'core/version.js',
  'core/store.js',
  'core/settings.js',
  'core/profile.js',
  'core/characters.js',
  'core/modes.js',
  'core/ui.js',
  'core/router.js',
  'core/install.js',
  'core/records.js',
  'core/cards.js',
  'core/card-view.js',
  'core/cards-quick.js',
  'core/card-sets.js',
  'core/grid.js',
  'core/grid-board.js',
  'core/mode-kit.js',
  'core/whats-new.js',
  'core/card.js',
  'core/combat.js',
  'core/overall.js',
  'core/themes.js',
  'core/elements.js',
  'core/save-code.js',
  'core/battle-view.js',
  'core/music.js',
  'core/screens/loading.js',
  'core/screens/menu.js',
  'core/screens/feedback.js',
  'core/playtime.js',
  'core/feedback.js',
  'core/ai.js',
  'core/ai-setup.js',
  'core/language.js',
  'core/phone-ai.js',
  'core/phone-bonds.js',
  'core/phone-prefs.js',
  'core/phone-scenes.js',
  'modes/fusion-contracts.js',
  'core/screens/icon-picker.js',
  'core/screens/get-app.js',
  'core/screens/settings.js',
  'core/screens/about.js',
  'core/screens/records.js',
  'core/screens/binder.js',
  'core/screens/fight-lab.js',
  'core/screens/changelog.js',
  'core/motion-art.js',
  'modes/grids.js',
  'modes/gauntlet.js',
  'modes/tier-target.js',
  'modes/blind-tier-list.js',
  'modes/forbidden-fusion.js',
  'modes/brawl.js',
  'modes/my-career.js',
  'modes/career-rules.js',
  'modes/career-phone.js',
  'modes/career-story.js',
  'modes/cards-drop.js',
  'modes/career-gear.js',
  'core/face-grid.js',
  'modes/brawl-rules.js',
  'modes/dynasty.js',
  'modes/dynasty-rules.js',
  'modes/dynasty-off.js',
  'modes/dynasty-media.js',
  'modes/osm-reader.js',
  'modes/afl-view.js',
  'modes/career-voice.js',
  'modes/career-coach.js',
  'modes/dynasty-press.js',
  'modes/league-feed.js',
  'modes/coach-types.js',
  'modes/osm-extra.js',
  'modes/berry-shop.js',
  'modes/berry-ui.js',
  'core/berries.js',
  'modes/dynasty-loans.js',
  'modes/summer-league.js',
  'modes/summer-view.js',
  'modes/dynasty-rivalry.js',
  'modes/dynasty-honors.js',
  'modes/dynasty-arena.js',
  'modes/dynasty-identity.js',
  'modes/dynasty-identity-ui.js',
  'modes/dynasty-calendar.js',
  'modes/dynasty-calendar-ui.js',
  'modes/dynasty-legacy.js',
  'modes/dynasty-weekly.js',
  'modes/dynasty-map.js',
  'modes/dynasty-tamper.js',
  'modes/dynasty-waivers.js',
  'modes/dynasty-chamber.js',
  'modes/fusion-rules.js',
  'modes/fusion-phone.js',
  'core/phone-ui.js',
  'core/cleanup.js',
  'core/phone-core.js',
  'core/phone-dating.js',
  'modes/dynasty-phone.js',
  'data/roster.json',
  'fonts/poppins-600.woff2',
  'fonts/poppins-700.woff2',
  'fonts/poppins-800.woff2',
  'fonts/poppins-700-italic.woff2',
  'fonts/poppins-800-italic.woff2',
  'fonts/inter-400.woff2',
  'fonts/inter-500.woff2',
  'fonts/inter-600.woff2',
  'fonts/inter-600-italic.woff2',
  'fonts/bangers-400.woff2',
  'fonts/permanent-marker-400.woff2',
  'fonts/cinzel-700.woff2',
  'fonts/cinzel-900.woff2',
  'fonts/pixelify-600.woff2',
  'fonts/pixelify-700.woff2',
  'fonts/orbitron-700.woff2',
  'fonts/orbitron-900.woff2',
  'icons/mascot.webp',
  'icons/badge.webp',
  'icons/favicon-64.png',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_CACHE).then((cache) =>
      // cache: 'reload' skips the browser's own cache so we save fresh files.
      cache.addAll(APP_FILES.map((url) => new Request(url, { cache: 'reload' }))),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k.startsWith('t7p-app-') && k !== APP_CACHE)
        .map((k) => caches.delete(k))))
      .then(() => caches.open(ART_CACHE))
      .then((art) => art.keys().then((reqs) => Promise.all(reqs
        .filter((r) => r.url.includes('/music/') && !MUSIC_FILES.some((f) => r.url.endsWith(`/music/${f}`)))
        .map((r) => art.delete(r)))))
      .then(() => refreshArt())
      .then(() => self.clients.claim()),
  );
});

async function refreshArt() {
  const art = await caches.open(ART_CACHE);
  for (const [id, path] of ART_REFRESH) {
    const marker = `./__art-refresh/${id}`;
    if (await art.match(marker)) continue;
    const reqs = await art.keys();
    await Promise.all(reqs.filter((r) => new URL(r.url).pathname.includes(path)).map((r) => art.delete(r)));
    await art.put(marker, new Response('done'));
  }
}

// The page asks for this when the player taps "Reload" on the update message.
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Opening the app: answer with the saved index.html.
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('index.html', { cacheName: APP_CACHE })
        .then((hit) => hit || fetch(req)),
    );
    return;
  }

  // Release notes: always try the internet first so the update pop-up can
  // describe the new version; fall back to the saved copy offline.
  if (url.pathname.endsWith('/whats-new.json')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .catch(() => caches.match('whats-new.json', { cacheName: APP_CACHE })),
    );
    return;
  }

  // v0.43.0: video clips (art/fx). Phones ask for videos in pieces (a Range
  // request), so save the whole file once and hand back the piece asked for.
  if (url.pathname.includes('/art/fx/') && url.pathname.endsWith('.mp4')) {
    event.respondWith(serveVideo(req, url));
    return;
  }

  // Portraits, 3D models and music: saved the first time they are used.
  if (url.pathname.includes('/portraits/') || url.pathname.includes('/models/') || url.pathname.includes('/art/')
      || url.pathname.includes('/music/')) {
    event.respondWith(
      caches.open(ART_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // Everything else: the saved copy first, the network if it is missing.
  event.respondWith(
    caches.match(req, { cacheName: APP_CACHE, ignoreSearch: true })
      .then((hit) => hit || fetch(req)),
  );
});

async function serveVideo(req, url) {
  const cache = await caches.open(ART_CACHE);
  const key = url.origin + url.pathname;
  let full = await cache.match(key);
  if (!full) {
    try {
      const res = await fetch(key, { cache: 'no-store' });
      if (!res.ok) return res;
      await cache.put(key, res.clone());
      full = res;
    } catch (e) {
      return new Response('', { status: 504 });
    }
  }
  const range = req.headers.get('range');
  if (!range) return full;
  const buf = await full.clone().arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const size = buf.byteLength;
  let start = m && m[1] ? Number(m[1]) : 0;
  let end = m && m[2] ? Number(m[2]) : size - 1;
  if (m && !m[1] && m[2]) { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  end = Math.min(end, size - 1);
  if (start > end || start >= size) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}
