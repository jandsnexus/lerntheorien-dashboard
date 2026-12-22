/* Offline-Hülle für S.A.M. Bei jeder Veröffentlichung VERSION erhöhen.
   Der Origin wird mit anderen Seiten geteilt: Dieser Worker fasst nur Caches mit
   dem Präfix samgym- und nur Anfragen im eigenen Unterordner an. */
'use strict';

const PREFIX = 'samgym-';
const VERSION = '1';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href);
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'fonts/hanken-grotesk.woff2',
  'fonts/saira.woff2',
  'js/data.js',
  'js/logic.js',
  'js/store.js',
  'js/viz.js',
  'js/boot.js',
  'js/app.js',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png'
];

const abs = f => new URL(f, SCOPE).href;
const usable = r => r && r.ok && r.type === 'basic' && !r.redirected;
const ownCaches = async () => (await caches.keys()).filter(k => k.startsWith(PREFIX));

/* Eine fehlende Datei stoppt die Installation nicht. Wenn möglich, wird die alte Fassung übernommen. */
async function install() {
  const cache = await caches.open(CACHE);
  const old = (await ownCaches()).filter(k => k !== CACHE);
  await Promise.all(FILES.map(async f => {
    const url = abs(f);
    try {
      const res = await fetch(url, { cache: 'reload' });
      if (usable(res)) { await cache.put(url, res); return; }
    } catch (e) { /* offline oder unterbrochen */ }
    for (const name of old) {
      const hit = await (await caches.open(name)).match(url);
      if (hit) { await cache.put(url, hit); return; }
    }
  }));
  await self.skipWaiting();
}

async function activate() {
  await Promise.all((await ownCaches()).filter(k => k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
}

self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(activate()));

/* Seite, CSS und Skripte gehören zusammen und werden nur als ganzer Satz erneuert.
   So mischt ein Laden nie alte und neue Skripte, auch wenn VERSION vergessen wurde. */
const CODE = FILES.filter(f => f === './' || /\.(html|css|js|webmanifest)$/.test(f));

async function fetchCode() {
  const set = await Promise.all(CODE.map(async f => {
    const res = await fetch(abs(f), { cache: 'no-cache' });
    if (res.status !== 404 && !usable(res)) throw new Error('Server');
    return [abs(f), res];
  }));
  if (set[0][1].status === 404) throw new Error('Seite fehlt');
  /* Erst alles vollständig laden, dann speichern */
  const ready = await Promise.all(set.filter(x => x[1].ok).map(async ([url, res]) => [url, await res.blob(), res.headers]));
  return ready.map(([url, body, headers]) => [url, new Response(body, { headers })]);
}
async function saveCode(set) {
  const cache = await caches.open(CACHE);
  await Promise.all(set.map(([url, res]) => cache.put(url, res)));
}
const wait = ms => new Promise(ok => setTimeout(ok, ms));

/* HTML: Netz zuerst. Bei schwachem Empfang nach 2,5 Sekunden der gespeicherte Satz.
   Kommt der neue später an, wird er erst abgelegt, wenn die laufende Seite fertig geladen ist. */
async function page(event) {
  const cache = await caches.open(CACHE);
  const saved = async () => (await cache.match(abs('./'))) || cache.match(abs('index.html'));
  const own = [abs('./'), abs('index.html')].includes(event.request.url.split(/[?#]/)[0]);
  if (!own) return fetch(event.request).catch(async () => (await saved()) || Response.error());
  const net = fetchCode();
  const fresh = await Promise.race([net.catch(() => null), wait(2500).then(() => null)]);
  if (fresh) {
    try { await saveCode(fresh); } catch (e) { return fetch(event.request); }
  } else {
    event.waitUntil(net.then(async set => { await wait(8000); await saveCode(set); }).catch(() => {}));
  }
  return (await saved()) || fetch(event.request);
}

/* Alles andere kommt aus dem Cache und nur bei Lücken aus dem Netz. */
async function asset(event) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(event.request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(event.request);
  if (usable(res)) event.waitUntil(cache.put(event.request.url.split('?')[0], res.clone()).catch(() => {}));
  return res;
}

self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('range')) return;
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  event.respondWith(req.mode === 'navigate' ? page(event) : asset(event));
});
