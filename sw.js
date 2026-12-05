/* Salida Segura · service worker: la app funciona sin señal y guarda las zonas del mapa ya vistas */
const V = 'salida-segura-v5';
const TILES = 'salida-segura-mapas';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => 0)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== TILES).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (/script\.google|googleusercontent|open-meteo|wa\.me|whatsapp/.test(u.host)) return;   // datos en vivo: siempre a la red
  if (/opentopomap|tile\.openstreetmap|arcgisonline/.test(u.host)) { e.respondWith(tile(r)); return; }
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put('index.html', c)); return res; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); }
    return res;
  })));
});
async function tile(r) {
  const c = await caches.open(TILES);
  const hit = await c.match(r);
  if (hit) return hit;
  try {
    const res = await fetch(r);
    if (res.ok || res.type === 'opaque') { c.put(r, res.clone()); recortar(c); }
    return res;
  } catch (x) { return new Response('', { status: 504 }); }
}
let ocupado = false;
async function recortar(c) {
  if (ocupado) return; ocupado = true;
  const k = await c.keys();
  if (k.length > 4000) for (const x of k.slice(0, k.length - 4000)) await c.delete(x);
  ocupado = false;
}
