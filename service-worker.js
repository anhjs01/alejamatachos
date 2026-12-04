const CACHE_NAME = 'aleja-shell-v23';
const CACHE_PREFIX = 'aleja-shell-';
const SHELL = [
  './',
  './index.html',
  './gatito-estelar.html',
  './rompecabezas.html',
  './manifest.webmanifest',
  './icon.svg',
  './catalogo-canciones.js',
  './contenido-calendario.js',
  './contenido-portada.js',
  './reproductor.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;

  const isAppCode =
    request.mode === 'navigate' ||
    request.destination === 'script' ||
    request.destination === 'style' ||
    /\\.(?:html|js|css)(?:$|\\?)/i.test(url.pathname);

  if (isAppCode) {
    // HTML y código de la aplicación: priorizar siempre la versión publicada.
    // Si no hay conexión, recurrir a la última copia válida disponible.
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return (await caches.match('./index.html')) || Response.error();
          }
          return Response.error();
        })
    );
    return;
  }

  // Imágenes, iconos y demás recursos estáticos: caché primero.
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
