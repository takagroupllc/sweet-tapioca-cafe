/* Keeps a copy of the arcade on the phone, so it opens fast and works without signal.

   Releasing a new version: just upload the changed files. There is no version number to change.
   Each time the arcade opens, this checks for changed files in the background, downloads the whole set,
   and uses it from the next open on. A half-finished download is never used.
   Adding a game: add its files to FILES, or it will only work with signal. */
const FILES = [
  './', 'arcade.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  '../favicon-32x32.png', '../Sweet%20Tapioca%20Logo.png',
  'covers/butterfly-flutter.jpg', 'covers/boba-bowling.jpg', 'covers/boba-catch.jpg', 'covers/straw-pop.jpg',
  'butterfly-flutter/', 'butterfly-flutter/menu.js', 'butterfly-flutter/game.js', 'butterfly-flutter/butterfly.png', 'butterfly-flutter/logo.png',
  'boba-bowling/', 'boba-bowling/menu.js', 'boba-bowling/physics.js', 'boba-bowling/game.js', 'boba-bowling/three.min.js', 'boba-bowling/butterfly.png', 'boba-bowling/logo.png',
  'boba-catch/',
  'straw-pop/', 'straw-pop/game.js', 'straw-pop/three.min.js', 'straw-pop/butterfly.png', 'straw-pop/logo.png'
].map(f => new URL(f, self.registration.scope).href);

const HOME = FILES[0], SET = 'boba-arcade-set-', FONTS = 'boba-arcade-fonts', DONE = new URL('set-complete', HOME).href;
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
let current = null, checking = null;

// The newest set that finished downloading.
async function newestSet() {
  const names = (await caches.keys()).filter(n => n.startsWith(SET)).sort().reverse();
  for (const n of names) if (await caches.match(DONE, { cacheName: n })) return n;
  return null;
}

// Downloads every file. Files that have not changed cost almost nothing. Any network trouble throws, and the old set stays.
async function download() {
  const got = await Promise.all(FILES.map(async url => {
    const res = await fetch(url, { cache: 'no-cache' });
    if (res.status === 404) return null;
    if (!res.ok || res.redirected) throw new Error('Could not download ' + url);
    return [url, res];
  }));
  const files = got.filter(Boolean), old = await newestSet();
  if (old) {
    const before = await caches.open(old), kept = (await before.keys()).length - 1;
    const same = await Promise.all(files.map(async ([url, res]) => {
      const was = await before.match(url), tag = res.headers.get('etag');
      return !!(was && tag && tag === was.headers.get('etag'));
    }));
    if (kept === files.length && same.every(Boolean)) return;
  }
  const name = SET + Date.now(), next = await caches.open(name);
  try {
    await Promise.all(files.map(([url, res]) => next.put(url, res)));
    await next.put(DONE, new Response('ok'));
  } catch (e) { await caches.delete(name); throw e; }
}
const check = () => checking || (checking = download().finally(() => { checking = null; }));

// Google's fonts, saved when they can be. The games still work without them.
async function saveFonts() {
  const store = await caches.open(FONTS), pages = await caches.open(await newestSet());
  const sheets = new Set();
  for (const url of FILES.filter(f => f.endsWith('/'))) {
    const page = await pages.match(url), html = page ? await page.text() : '';
    for (const m of html.matchAll(/https:\/\/fonts\.googleapis\.com\/css2[^"']+/g)) sheets.add(m[0].replace(/&amp;/g, '&'));
  }
  await Promise.all([...sheets].map(async sheet => {
    const res = await fetch(sheet); if (!res.ok) return;
    const css = await res.clone().text(); await store.put(sheet, res);
    const latin = css.includes('/* latin */') ? css.split('/* ').filter(p => p.startsWith('latin */')).join('') : css;
    await Promise.all([...new Set([...latin.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))].map(async f => {
      if (!(await store.match(f))) { const font = await fetch(f); if (font.ok) await store.put(f, font); }
    }));
  }));
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(check().then(() => saveFonts().catch(() => {})));
});

self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function answer(req, url) {
  // A page always starts on the newest set, and its scripts and pictures then come from that same set.
  if (req.mode === 'navigate' || !current) current = await newestSet();
  const hit = current && await caches.match(url, { cacheName: current, ignoreVary: true });
  return hit || fetch(req);
}

async function tidy() {
  const keep = await newestSet();
  for (const n of await caches.keys()) if (n.startsWith(SET) && n < keep) await caches.delete(n);
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.match(req.url, { cacheName: FONTS, ignoreVary: true }).then(hit => hit || fetch(req)));
    return;
  }
  const clean = url.origin + url.pathname.replace(/\/index\.html$/, '/');
  if (FILES.includes(clean)) {
    e.respondWith(answer(req, clean));
    if (req.mode === 'navigate' && clean === HOME) e.waitUntil(tidy().then(check).catch(() => {}));
  } else if (req.mode === 'navigate' && FILES.includes(clean + '/')) {
    e.respondWith(Response.redirect(clean + '/' + url.search));
  }
});
