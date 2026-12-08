// Capa de datos. UNA sola fuente de verdad: la base de datos (Supabase).
// - Lectura pública por REST (sin descargar el SDK): rápida para los visitantes.
// - Caché local SOLO para pintar al instante; siempre se refresca desde la base, así celular y laptop ven lo mismo.
import { SUPABASE_URL, SUPABASE_KEY, LIGAS_DEFECTO, REDES_DEF, VERSION_CACHE } from './config.js';
import { guardarLS, leerLS } from './util.js';

export const S = { productos: [], ligas: {}, carrusel: [], ajustes: { marca: {}, tienda: {}, redes: { ...REDES_DEF } }, listo: false, error: false };
let ultimo = '';

const deFila = r => {
    let im = (Array.isArray(r.imagenes) ? r.imagenes : []).map(i => typeof i === 'string' ? i : String(i?.url || '')).filter(Boolean);
    if (!im.length && r.imagen) im = [r.imagen];
    return {
        id: Number(r.id), titulo: r.titulo || '', precio: Number(r.precio) || 0, anterior: Number(r.precio_anterior) || 0,
        stock: Number(r.stock) || 0, liga: r.liga || '', temporada: r.temporada || '', equipo: r.equipo || '', color: r.color || '',
        tallas: Array.isArray(r.tallas) && r.tallas.length ? r.tallas : ['M'], imagenes: im.slice(0, 8),
        descripcion: r.descripcion || '', creado: r.creado ? Date.parse(r.creado) : Number(r.id)
    };
};

async function pedir(tabla, qs = 'select=*', ms = 9000) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    try {
        const r = await fetch(`${SUPABASE_URL}/rest/v1/${tabla}?${qs}`, { headers: { apikey: SUPABASE_KEY }, cache: 'no-store', signal: ac.signal });
        if (!r.ok) throw new Error(`${tabla}: ${r.status}`);
        return await r.json();
    } finally { clearTimeout(t); }
}

function aplicar(d) {
    S.productos = (d.productos || []).map(deFila).sort((a, b) => b.creado - a.creado);
    const lg = (d.ligas || []).sort((a, b) => (a.orden || 0) - (b.orden || 0));
    S.ligas = lg.length ? Object.fromEntries(lg.map(l => [l.clave, { n: l.nombre, logo: l.logo || '' }])) : { ...LIGAS_DEFECTO };
    S.carrusel = (d.carrusel || []).sort((a, b) => (a.orden || 0) - (b.orden || 0)).map(c => ({ id: c.id, img: c.img || '', badge: c.badge || '', titulo: c.titulo || '', texto: c.texto || '' }));
    const aj = Object.fromEntries((d.ajustes || []).map(a => [a.clave, a.valor || {}]));
    S.ajustes = { marca: aj.marca || {}, tienda: aj.tienda || {}, redes: { ...REDES_DEF, ...(aj.redes || {}) } };
    S.listo = true;
}

/** Pinta con lo último guardado en este equipo (instantáneo). Devuelve true si había caché. */
export function cargarCache() {
    const c = leerLS(VERSION_CACHE);
    if (!c || !c.d) return false;
    aplicar(c.d); ultimo = JSON.stringify(c.d); return true;
}

/** Trae los datos reales de la base. Devuelve true si algo cambió respecto a lo que se estaba mostrando. */
export async function refrescar() {
    try {
        const [productos, ligas, carrusel, ajustes] = await Promise.all([
            pedir('productos', 'select=*&order=id.desc'), pedir('ligas').catch(() => []), pedir('carrusel').catch(() => []), pedir('ajustes').catch(() => [])
        ]);
        const d = { productos, ligas, carrusel, ajustes }, h = JSON.stringify(d);
        S.error = false;
        if (h === ultimo && S.listo) return false;
        ultimo = h; aplicar(d); guardarLS(VERSION_CACHE, { t: Date.now(), d });
        return true;
    } catch (e) {
        console.warn('No se pudo leer la base de datos:', e.message);
        S.error = !S.listo; return false;
    }
}

export const producto = id => S.productos.find(p => p.id === id);
export const ligaNombre = k => S.ligas[k]?.n || k || '';

/** Re-sincroniza cada 45 s mientras la pestaña está visible y al volver a ella (celular ↔ laptop). */
export function vigilar(alCambiar) {
    let t = 0;
    const f = async () => { if (document.hidden || Date.now() - t < 15000) return; t = Date.now(); if (await refrescar()) alCambiar(); };
    setInterval(f, 45000);
    document.addEventListener('visibilitychange', f); addEventListener('online', f); addEventListener('focus', f);
}
