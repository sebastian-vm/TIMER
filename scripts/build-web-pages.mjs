/**
 * Prepara `dist/` (salida de `npx expo export -p web`) para GitHub Pages como app instalable:
 * manifiesto, iconos para iPhone/iPad, service worker (COOP/COEP + sin internet),
 * 404.html para las rutas y .nojekyll para que se publique la carpeta _expo.
 * Uso: node scripts/build-web-pages.mjs [dist]
 */
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const app = JSON.parse(readFileSync('app.json', 'utf8')).expo;
const base = `${(app.experiments?.baseUrl ?? '').replace(/\/$/, '')}/`;

for (const f of readdirSync('web')) copyFileSync(join('web', f), join(dist, f));

let html = readFileSync(join(dist, 'index.html'), 'utf8');
html = html
  .replace('<html lang="en">', '<html lang="es">')
  .replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />');

// Los scripts de la app se cargan solo cuando la página ya está aislada (o si no se puede).
const scripts = [...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)].map((m) => m[1]);
if (scripts.length === 0) throw new Error('No se encontraron los scripts de la app en index.html');
html = html.replace(/<script src="[^"]+" defer><\/script>/g, '');

const head = `
    <meta name="theme-color" content="#0B0F1A" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="TIMER" />
    <link rel="manifest" href="${base}manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${base}icon-180.png" />
    <style>html, body { background: #0B0F1A; }</style>
    <script>
      (function () {
        var scripts = ${JSON.stringify(scripts)};
        function loadApp() {
          scripts.forEach(function (src) {
            var s = document.createElement('script');
            s.src = src;
            s.async = false;
            document.body.appendChild(s);
          });
        }
        function start() {
          if (window.crossOriginIsolated) {
            sessionStorage.removeItem('timer-coi-reload');
            return loadApp();
          }
          if (!('serviceWorker' in navigator)) return loadApp();
          navigator.serviceWorker.register('${base}sw.js', { scope: '${base}' }).then(function () {
            if (sessionStorage.getItem('timer-coi-reload')) {
              sessionStorage.removeItem('timer-coi-reload');
              return loadApp();
            }
            sessionStorage.setItem('timer-coi-reload', '1');
            if (navigator.serviceWorker.controller) return location.reload();
            navigator.serviceWorker.addEventListener('controllerchange', function () { location.reload(); });
          }).catch(loadApp);
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
        else start();
      })();
    </script>
`;
html = html.replace('</head>', `${head}</head>`);

writeFileSync(join(dist, 'index.html'), html);
writeFileSync(join(dist, '404.html'), html);
writeFileSync(join(dist, '.nojekyll'), '');
console.log(`Web lista para GitHub Pages en ${dist}/ (base ${base}, ${scripts.length} scripts).`);
