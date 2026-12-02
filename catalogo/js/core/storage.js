// Subida de imágenes a Supabase Storage (bucket público "imagenes"). Devuelve la URL pública que se guarda en la BD,
// por eso lo que subes desde el celular se ve igual en la laptop (y en cualquier otro equipo).
import { CLOUDINARY_CLOUD, CLOUDINARY_PRESET } from './config.js';
import { leerImagen } from '../../semana2/05-seguridad-xss-subida-imagen/subida-imagen.js';

const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/gif': 'gif' };

/** Sube un Blob/File o un data:URL y devuelve la URL pública. */
export async function subirImagen(origen, carpeta = 'productos') {
    if (!CLOUDINARY_CLOUD || !CLOUDINARY_PRESET) throw new Error('Configura CLOUDINARY_CLOUD y CLOUDINARY_PRESET en js/core/config.js (o pega un enlace de Dropbox).');
    const blob = typeof origen === 'string' ? await (await fetch(origen)).blob() : origen;
    const fd = new FormData(); fd.append('file', blob); fd.append('upload_preset', CLOUDINARY_PRESET); fd.append('folder', carpeta);
    const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`, { method: 'POST', body: fd });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'No se pudo subir la imagen');
    return j.secure_url.replace('/upload/', '/upload/f_auto,q_auto,w_1400/');   // WebP/AVIF automático y liviano
}

/** Atajo: redimensiona en el navegador (liviano) y sube. opt = { max, tipo, q } */
export async function subirArchivo(file, carpeta, opt = {}) {
    const data = await leerImagen(file, opt);
    return subirImagen(data, carpeta);
}
