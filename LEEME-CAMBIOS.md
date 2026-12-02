# Cambios (sobre tu proyecto original)
- Entra directo al catálogo; el login/registro es opcional (`#/login`, botón Mi cuenta). Supabase sigue solo para ligas/productos/ajustes y correos de registro.
- Sin pagos: carrito y botón "Pedir por WhatsApp" arman la comanda (producto, talla, cantidad, precios, total).
- Bitácora desactivada (ya no escribe en la BD). Pedidos/ventas/pagos/bitácora ocultos en el admin.
- Imágenes: se suben a Cloudinary (gratis). Rellena CLOUDINARY_CLOUD y CLOUDINARY_PRESET en js/core/config.js. También sirven enlaces de Dropbox pegados.
- Música: copia mp3 a assets/musica/ y escribe sus nombres en assets/musica/musica.json, ej. ["tema1.mp3","tema2.mp3"].
- Visor: toca la foto del producto para verla completa con zoom.
