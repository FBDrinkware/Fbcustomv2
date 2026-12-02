/* FB Custom – sw.js
   Guarda las FOTOS en el navegador del visitante para que la página abra al instante en visitas siguientes.
   - Solo fotos (img/… del sitio e imágenes externas como ImgBB). No toca el index, el Sheet ni el Apps Script.
   - Muestra la foto guardada y, en segundo plano, revisa si hay una nueva: si cambiaste una foto,
     se ve actualizada en la siguiente visita.
   - Va en la misma carpeta que index.html.
   - Para borrar todo lo guardado: abrir la página con ?refrescar=1 al final de la dirección. */
const CACHE = 'fb-img-v1';
const MAX_FOTOS = 400;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Borra versiones viejas de esta caché
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k.startsWith('fb-img') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

const esFoto = req => {
  if (req.method !== 'GET') return false;
  if (req.destination === 'image') return true;
  return /\.(webp|png|jpe?g|gif|svg|avif)(\?|$)/i.test(new URL(req.url).pathname);
};

async function recortar(cache) {
  const ks = await cache.keys();
  for (let i = 0; i < ks.length - MAX_FOTOS; i++) await cache.delete(ks[i]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (!esFoto(req)) return;                       // todo lo demás va directo a internet
  if (/^\/panel(\/|$)/i.test(new URL(req.url).pathname)) return;   // el panel (fbcustom.com.mx/Panel) no usa esta caché
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardada = await cache.match(req);
    const nueva = fetch(req).then(async res => {
      // Solo se guardan respuestas buenas (200) o de otros sitios (opaque); nunca un 404
      if (res && (res.ok || res.type === 'opaque')) {
        await cache.put(req, res.clone());
        recortar(cache);
      } else if (guardada) {
        await cache.delete(req);                    // la foto ya no existe en el sitio
      }
      return res;
    }).catch(() => guardada);
    if (guardada) { e.waitUntil(nueva); return guardada; }
    return nueva;
  })());
});
