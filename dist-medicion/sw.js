/* Service worker de la herramienta de medición (generado; sin dependencias). */
const VERSION = "medicion-5043efb34ec0";
const ARCHIVOS = ["./","./assets/index-DGs7Urvb.css","./assets/ensayo-C8AnFFle.js","./assets/index-_Lkvjnik.js","./assets/procedencia-DrDV1-UJ.js","./assets/esm-BAl9DaKx.js","./assets/esm-r6Gjq0Gd.js","./assets/web-DEIaistO.js","./assets/web-DjUAiwYW.js","./assets/ensayo-C8AnFFle.js.map","./assets/index-_Lkvjnik.js.map","./assets/procedencia-DrDV1-UJ.js.map","./assets/esm-BAl9DaKx.js.map","./assets/esm-r6Gjq0Gd.js.map","./assets/web-DEIaistO.js.map","./assets/web-DjUAiwYW.js.map","./index.html","./ensayo-a89.html"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('medicion-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(VERSION).then((c) =>
      c.match(r, { ignoreSearch: true }).then((hit) =>
        hit || fetch(r).catch(() => (r.mode === 'navigate' ? c.match('./') : Response.error())),
      ),
    ),
  );
});
