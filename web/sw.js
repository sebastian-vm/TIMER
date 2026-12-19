/*
 * Service worker de TIMER en la web (GitHub Pages).
 * 1) Agrega los encabezados COOP/COEP que GitHub Pages no permite configurar.
 *    expo-sqlite los necesita (SharedArrayBuffer) para guardar los datos en el navegador.
 * 2) Guarda una copia de la app para que abra sin internet (primero red, luego caché).
 */
const CACHE = 'timer-web-v1';
const BASE = new URL('./', self.location).pathname; // "/TIMER/"

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

function isolate(res) {
  if (!res || res.status === 0) return res; // respuestas opacas: no se pueden tocar
  const headers = new Headers(res.headers);
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      // Rutas de la app (p. ej. /TIMER/run) llegan como 404.html: se sirven como página normal.
      if (req.mode === 'navigate' && res.status === 404) {
        return isolate(new Response(res.body, { status: 200, headers: res.headers }));
      }
      return isolate(res);
    } catch (err) {
      const hit = (await cache.match(req)) ?? (req.mode === 'navigate' ? await cache.match(BASE) : undefined);
      if (hit) return isolate(hit);
      throw err;
    }
  })());
});
