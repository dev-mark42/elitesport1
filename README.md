# Elite Sport · Catálogo + pedidos por WhatsApp

Los visitantes entran directo al Inicio y pueden pedir SIN crear cuenta (solo se les pide su nombre al enviar el pedido). La cuenta es opcional: guarda favoritos y datos.
El pedido (producto, talla, cantidad, precio y total) sale como mensaje al WhatsApp **+591 62072154**.

## Roles
- **cliente**: opcional; se registra solo desde la tienda. Quien pide sin cuenta no queda en la bitácora (solo se registran las personas con cuenta).
- **empleado**: sube y edita productos, ligas y carrusel.
- **admin**: bitácora (quién entró, cuándo, qué pedidos envió), usuarios y roles, tienda y redes. También puede tocar el catálogo si quiere.
No hay usuarios ni contraseñas en el código: las cuentas del personal las creas tú en Supabase.

## Puesta en marcha (una sola vez)
1. **Base de datos:** Supabase → SQL Editor → pega y ejecuta `supabase/actualizar_base_de_datos.sql` (no borra tus datos).
2. **Roles:** crea las cuentas (Authentication → Users), pon sus correos en `supabase/usuarios_principales.sql` y ejecútalo.
3. **Fotos a Dropbox (opcional, para «Subir desde galería»):** el token de Dropbox NO va en el código del sitio (cualquiera podría verlo). Va como secreto de Supabase:
   - En dropbox.com/developers crea una app con permisos `files.content.write` y `sharing.write`.
   - `supabase secrets set DROPBOX_APP_KEY=... DROPBOX_APP_SECRET=... DROPBOX_REFRESH_TOKEN=...`
   - `supabase functions deploy subir-dropbox`
   Sin este paso, igual puedes pegar enlaces de Dropbox en el panel.
4. Sube la carpeta a tu hosting con HTTPS (GitHub Pages sirve).

## La base de datos solo guarda texto
Usuarios (formulario de registro), productos (tallas, stock, precios, enlaces de fotos), ligas, anuncios, ajustes y la bitácora. Las fotos viven en Dropbox.

## Música
Las canciones se listan en `assets/audio/playlist.json`. Para agregar una: copia el .mp3 a `assets/audio/` y añade una línea. Una sola canción se repite sin fin; varias suenan como mix. Solo suena mientras el visitante está en el sitio (se pausa al salir o cambiar de app y vuelve al regresar) y, si la silencia, no suena hasta que la active.

## Otros ajustes
- WhatsApp: `WHATSAPP` en `js/config.js`. Tallas: `TALLAS`. Productos por página: `POR_PAGINA`.
- Redes sociales: Panel → Tienda y redes (las vacías no se muestran).
- Proxy de imágenes (fotos reducidas): `PROXY_IMAGENES` en `js/config.js`.
