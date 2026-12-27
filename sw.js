// Offline support. VERSION is a hash of the app's files, written by `npm run stamp`.
const VERSION = 'd1ffaac1c53e';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'src/app.js', 'src/core.js', 'src/content.js', 'src/exercises.js', 'src/store.js', 'src/ui.js', 'src/voice.js',
  'src/mind.js', 'src/vault.js', 'src/passkey.js', 'src/demo.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
const CACHE = `whetstone-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
// A new version takes over the next time the app is fully closed, never mid-exercise.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('whetstone-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
