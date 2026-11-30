/* Service worker de la herramienta de medición (generado; sin dependencias). */
const VERSION = "medicion-b241a7ea93de";
const ARCHIVOS = ["./","./assets/index-DGs7Urvb.css","./assets/ensayo-DNb0Sykx.js","./assets/index-9qGBJDKB.js","./assets/procedencia-DrDV1-UJ.js","./assets/esm-D4SMyiv-.js","./assets/esm-eW59xXB1.js","./assets/web-CAucBsJ_.js","./assets/web-HEykp53J.js","./ensayo-a89.html","./index.html"];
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
