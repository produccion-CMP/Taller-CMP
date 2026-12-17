const VERSION = 'tcmp-v19';
const BASE = ['./', 'index.html', 'app.css?v=19', 'config.js?v=19', 'core.js?v=19', 'datos.js?v=19', 'graficos.js?v=19', 'visuales.js?v=19', 'vistas.js?v=19', 'informes.js?v=19', 'cola.js?v=19', 'pasos.js?v=19', 'cronometro.js?v=19', 'jornada.js?v=19', 'trabajo.js?v=19', 'combo.js?v=19', 'nuevo.js?v=19', 'ordenes.js?v=19', 'docot.js?v=19', 'admin.js?v=19', 'app.js?v=19', 'logo-cmp.png', 'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
const EXTERNOS = ['https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(BASE.concat(EXTERNOS).map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname.endsWith('script.google.com') || u.hostname.endsWith('googleusercontent.com')) return;
  const propio = u.origin === self.location.origin;
  const permitido = propio || u.hostname === 'cdnjs.cloudflare.com' || u.hostname.endsWith('gstatic.com') || u.hostname === 'fonts.googleapis.com';
  if (!permitido) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const copia = res.clone(); caches.open(VERSION).then(c => c.put('index.html', copia)); return res; }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(cache => {
    const red = fetch(r).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copia = res.clone(); caches.open(VERSION).then(c => c.put(r, copia)); }
      return res;
    }).catch(() => cache);
    return cache || red;
  }));
});
