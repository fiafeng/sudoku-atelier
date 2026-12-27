const CACHE_NAME = 'sudoku-atelier-7c6c86fbfb96';
const PRECACHE = [
  "./index.html",
  "./manifest.webmanifest",
  "./assets/..-node_modules-canvg-lib-index.es.DFSe6Dom.js",
  "./assets/..-node_modules-dompurify-dist-purify.es.BhEq7q78.js",
  "./assets/..-node_modules-html2canvas-dist-html2canvas.esm.BTH0Ap93.js",
  "./assets/192x192-Cevsr3RF.png",
  "./assets/generate-worker-BI-_7pNg.js",
  "./assets/index-DNwg7Co3.css",
  "./assets/index-DPYkCzMt.js",
  "./assets/index-qOWDmdiF.css",
  "./assets/index.Bsgl3tut.js",
  "./assets/jspdf.es.min.BM---xm5.js",
  "./assets/uni.06f8b22d.css",
  "./static/app-icons/144x144.png",
  "./static/app-icons/192x192.png",
  "./static/app-icons/512x512.png",
  "./static/app-icons/72x72.png",
  "./static/app-icons/96x96.png",
  "./static/favicon.svg"
];
const INDEX_URL = new URL('./index.html', self.location.href).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('sudoku-atelier-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(INDEX_URL).then((cached) => cached || caches.match('./'))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(INDEX_URL));
    }),
  );
});
