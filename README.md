# Elite Sport · Catálogo + pedidos por WhatsApp

Catálogo de camisetas. Los visitantes entran directo al Inicio y solo miran; para pedir deben registrarse/ingresar.
El pedido (producto, talla, cantidad, precio y total) se envía como mensaje al WhatsApp **+591 62072154**.

## Puesta en marcha (una sola vez)
1. Supabase → SQL Editor → pega y ejecuta `supabase/actualizar_base_de_datos.sql` (no borra tus datos; arregla los permisos de escritura y quita los pagos).
2. Asigna roles: edita los correos de `supabase/usuarios_principales.sql` y ejecútalo. `admin` hace todo; `empleado` gestiona productos, ligas y carrusel.
3. Sube la carpeta a tu hosting (GitHub Pages sirve). Debe ser por HTTPS.

## Por qué ahora se ve igual en celular y laptop
Todo se guarda en la base de datos y cada equipo la vuelve a leer al abrir, al volver a la pestaña y cada 45 s. Ya no existe una copia local "verdadera". Antes el rol `admin` no tenía permiso de escribir productos (solo `empleado`); eso está corregido.

## Fotos
- **Dropbox (recomendado):** sube la foto, «Compartir → Copiar enlace», pégalo en el panel (varios, uno por línea). Se convierte solo a enlace directo.
- Las fotos se sirven reducidas (WebP) por un proxy gratuito (`wsrv.nl`); si falla, carga la original. Se apaga con `PROXY_IMAGENES = false` en `js/config.js`.
- «Subir desde galería» reduce la foto (~100 KB) y la guarda en el almacén de imágenes de Supabase (no en las tablas) y queda como enlace.
- Consejo: sube a Dropbox fotos ya livianas (máx. ~1200 px).

## Cambiar cosas
- **Número de WhatsApp:** `WHATSAPP` en `js/config.js`.
- **Redes sociales:** Panel → Tienda. Las vacías no se muestran (no hay botones muertos).
- **Música:** `assets/audio/musica.mp3` (pista de ejemplo generada para el proyecto). Para más canciones, copia los .mp3 a esa carpeta y añádelos a `PLAYLIST` en `js/musica.js`: con una se repite; con varias suenan como mix. El botón 🔊 arriba silencia/activa. Los navegadores solo permiten sonido tras el primer toque.
- **Tallas:** `TALLAS` en `js/config.js` (adulto S–3XL, niño 4–16).

## Estructura
`index.html` · `css/app.css` · `js/` (main, db, auth, pedido, musica, util, icons, views/) · `supabase/` · `sw.js` · `manifest.json`.
Sin Bootstrap, sin Font Awesome, sin pantalla de carga; el SDK de Supabase solo se descarga al iniciar sesión o abrir el panel.
