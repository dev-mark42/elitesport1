// Service Worker de Elite Sport. Reglas simples para que SIEMPRE se vea lo último:
//  - Código propio (HTML/JS/CSS): red primero (máx. 3 s) y respaldo en caché si no hay internet.
//  - Imágenes propias y música: caché primero.
//  - Base de datos, fotos externas (Dropbox / proxy) y CDN: no se tocan (los maneja el navegador).
const V = 'elite-sport-v12';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/main.js', 'js/util.js', 'js/db.js', 'js/auth.js', 'js/pedido.js', 'js/nav.js', 'js/icons.js', 'js/config.js', 'js/musica.js', 'js/zoom.js',
  'js/views/comun.js', 'js/views/inicio.js', 'js/views/catalogo.js', 'js/views/detalle.js', 'js/views/carrito.js', 'js/views/login.js', 'js/views/contacto.js', 'manifest.json', 'assets/img/logo-128.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
const conTiempo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('tiempo')), ms))]);
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (/\.(png|jpe?g|webp|svg|mp3|woff2?)$/i.test(u.pathname)) {
    e.respondWith(caches.match(r).then(c => c || fetch(r).then(res => { if (res.ok && !/\.mp3$/i.test(u.pathname)) { const cp = res.clone(); caches.open(V).then(ch => ch.put(r, cp)); } return res; })));
    return;
  }
  e.respondWith(conTiempo(fetch(r), 3000).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(ch => ch.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then(c => c || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
