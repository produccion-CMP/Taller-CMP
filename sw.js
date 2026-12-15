const VERSION = 'tcmp-v17';
const BASE = ['./', 'index.html', 'app.css?v=17', 'config.js?v=17', 'core.js?v=17', 'datos.js?v=17', 'graficos.js?v=17', 'visuales.js?v=17', 'vistas.js?v=17', 'informes.js?v=17', 'cola.js?v=17', 'pasos.js?v=17', 'cronometro.js?v=17', 'jornada.js?v=17', 'trabajo.js?v=17', 'combo.js?v=17', 'ordenes.js?v=17', 'docot.js?v=17', 'admin.js?v=17', 'app.js?v=17', 'logo-cmp.png', 'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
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
