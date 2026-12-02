const V='es-v10',S=['./','index.html','css/tema.css','css/fondo.css','css/catalogo.css','js/app.js','manifest.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(S)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x))))));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||/\.(mp3|ogg|m4a)$/i.test(r.url))return;
 const img=/\.(webp|png|jpe?g)$/i.test(r.url);
 e.respondWith(img?caches.match(r).then(c=>c||fetch(r).then(x=>{caches.open(V).then(ch=>ch.put(r,x.clone()));return x})):fetch(r).then(x=>{caches.open(V).then(ch=>ch.put(r,x.clone()));return x}).catch(()=>caches.match(r)))});
