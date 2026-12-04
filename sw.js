// DBI server — service worker: app boleh dibuka tanpa internet selepas kali pertama.
const CACHE = 'dbi-server-v32';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './icon-maskable-512.png', './apple-touch-icon.png',
  './modul/dc-mini.js', './modul/bioscan.html', './modul/biocontrol.html', './modul/terminal.html', './modul/holomind.html', './modul/organscan.html', './modul/kokpit.html',
  './modul/organ/body.jpg', './modul/organ/otak.jpg', './modul/organ/jantung.jpg', './modul/organ/paru.jpg', './modul/organ/hati.jpg',
  './modul/organ/ginjal.jpg', './modul/organ/lambung.jpg', './modul/organ/usus.jpg', './modul/organ/repro.jpg', './modul/organ/tulang.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Rangkaian dahulu (supaya kemas kini sampai), cache jika tiada internet.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Video & muzik: biar pelayar urus sendiri (permintaan Range / 206)
  if (e.request.headers.has('range') || /\.(mp4|m4a|enc|mp3)$/.test(new URL(e.request.url).pathname) || /\/live\//.test(new URL(e.request.url).pathname)) return;
  e.respondWith(
    fetch(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}).then(r => {
      if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
