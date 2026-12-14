// Carrito (en el dispositivo), favoritos y pedido por WhatsApp. No hay pagos: el pedido se envía como mensaje al negocio.
import { WHATSAPP, ORDEN_TALLAS } from './config.js';
import { S, producto, ligaNombre } from './db.js';
import { bs, guardarLS, leerLS } from './util.js';
import { getUsuario, sdk, registrarEvento } from './auth.js';

const KC = 'es:carrito', KF = 'es:favs';
const avisar = () => document.dispatchEvent(new CustomEvent('carrito:cambio'));
const orden = t => { const i = ORDEN_TALLAS.indexOf(t); return i < 0 ? 99 : i; };

/* ---------- Carrito ---------- */
const leer = () => leerLS(KC, []);
const guardar = c => { guardarLS(KC, c); avisar(); };
export const contar = () => leer().reduce((a, l) => a + l.cant, 0);

/** Agrega varias tallas de golpe: sel = { M: 2, L: 1 }. Respeta el stock del producto. */
export function agregar(id, sel) {
    const p = producto(id); if (!p) return { ok: false, msg: 'Producto no disponible' };
    if (p.stock <= 0) return { ok: false, msg: 'Producto agotado' };
    const c = leer(), nuevos = Object.entries(sel).filter(([, n]) => n > 0);
    if (!nuevos.length) return { ok: false, msg: 'Elige al menos una talla y cantidad' };
    const yaTiene = c.filter(l => l.id === id).reduce((a, l) => a + l.cant, 0), suma = nuevos.reduce((a, [, n]) => a + n, 0);
    if (yaTiene + suma > p.stock) return { ok: false, msg: `Solo quedan ${p.stock} unidades de este producto${yaTiene ? ` (ya tienes ${yaTiene} en el carrito)` : ''}` };
    for (const [talla, n] of nuevos) { const l = c.find(x => x.id === id && x.talla === talla); l ? l.cant += n : c.push({ id, talla, cant: n }); }
    guardar(c); return { ok: true, unidades: suma };
}
export function cambiar(id, talla, delta) {
    const c = leer(), l = c.find(x => x.id === id && x.talla === talla), p = producto(id); if (!l) return { ok: false };
    if (delta > 0 && p && c.filter(x => x.id === id).reduce((a, x) => a + x.cant, 0) + delta > p.stock) return { ok: false, msg: `Solo quedan ${p.stock} unidades` };
    l.cant += delta; guardar(l.cant <= 0 ? c.filter(x => x !== l) : c); return { ok: true };
}
export const quitar = (id, talla) => guardar(leer().filter(l => !(l.id === id && l.talla === talla)));
export const vaciar = () => guardar([]);

/** Une el carrito con los productos vigentes (precio actual) y agrupa por producto. */
export function detalle() {
    const g = new Map();
    for (const l of leer()) {
        const p = producto(l.id); if (!p || !p.tallas.includes(l.talla)) continue;
        if (!g.has(p.id)) g.set(p.id, { p, filas: [], sub: 0 });
        const x = g.get(p.id), sub = p.precio * l.cant; x.filas.push({ talla: l.talla, cant: l.cant, sub }); x.sub += sub;
    }
    const grupos = [...g.values()]; grupos.forEach(x => x.filas.sort((a, b) => orden(a.talla) - orden(b.talla)));
    return { grupos, total: grupos.reduce((a, x) => a + x.sub, 0), unidades: grupos.reduce((a, x) => a + x.filas.reduce((s, f) => s + f.cant, 0), 0) };
}

/* ---------- Datos del cliente: NO hace falta cuenta; solo el nombre (y celular opcional) ---------- */
const KCL = 'es:cliente';
export function cliente() { const u = getUsuario(), g = leerLS(KCL, {}); return { nombre: (u?.nombre || g.nombre || '').trim(), tel: u?.tel || g.tel || '', email: u?.email || '' }; }
/** Devuelve los datos guardados o, si faltan, pregunta el nombre en una ventanita. null si el cliente cancela. */
export function pedirDatos(forzar = false) {
    const c = cliente(); if (c.nombre && !forzar) return Promise.resolve(c);
    return new Promise(res => {
        const w = document.createElement('div'); w.className = 'cf'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
        w.innerHTML = `<form class="cf-b" style="text-align:left" novalidate><h4 style="text-align:center">¿A nombre de quién?</h4><p class="t-m sm mb2" style="text-align:center">Para armar tu pedido. No necesitas crear una cuenta.</p>
        <div class="fld"><label class="lbl" for="cdN">Tu nombre</label><input id="cdN" class="campo" maxlength="40" autocomplete="name" value="${(c.nombre || '').replace(/"/g, '&quot;')}" placeholder="Ej. Juan Pérez"></div>
        <div class="fld"><label class="lbl" for="cdT">Celular (opcional)</label><input id="cdT" class="campo" inputmode="numeric" maxlength="8" autocomplete="tel" value="${(c.tel || '').replace(/\D/g, '').slice(0, 8)}" placeholder="71234567"></div>
        <p class="err hide" id="cdE"></p><div class="flex gap2 mt2"><button type="button" class="btn btn-ghost w100" data-r="0">Cancelar</button><button class="btn btn-neon w100">Continuar</button></div></form>`;
        const fin = v => { w.remove(); res(v); };
        w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-r="0"]')) fin(null); });
        w.querySelector('form').addEventListener('submit', e => {
            e.preventDefault(); const n = w.querySelector('#cdN').value.trim(), t = w.querySelector('#cdT').value.trim(), er = w.querySelector('#cdE');
            const mal = n.length < 2 ? 'Escribe tu nombre' : (t && !/^[67]\d{7}$/.test(t) ? 'El celular debe tener 8 dígitos (ej. 71234567)' : '');
            if (mal) { er.textContent = mal; er.classList.remove('hide'); return; }
            guardarLS(KCL, { nombre: n, tel: t }); fin({ nombre: n, tel: t, email: getUsuario()?.email || '' });
        });
        document.body.appendChild(w); w.querySelector('#cdN').focus();
    });
}

/* ---------- Pedido por WhatsApp ---------- */
/** Arma la "comanda": cliente, cada producto con talla, cantidad y precio, y el total. */
export function mensajeWA(d, u = cliente()) {
    const L = ['🛒 *NUEVO PEDIDO · ELITE SPORT*', ''];
    if (u && u.nombre) { L.push(`👤 *Cliente:* ${u.nombre}`); if (u.email) L.push(`📧 ${u.email}`); if (u.tel) L.push(`📞 ${u.tel}`); L.push(''); }
    L.push('*PEDIDO*');
    d.grupos.forEach((x, i) => {
        L.push(`${i + 1}) ${x.p.titulo}${x.p.temporada ? ' (' + x.p.temporada + ')' : ''} · ${ligaNombre(x.p.liga)}`);
        x.filas.forEach(f => L.push(`   • Talla ${f.talla} × ${f.cant} — ${bs(x.p.precio)} c/u = ${bs(f.sub)}`));
    });
    L.push('', `💰 *TOTAL: ${bs(d.total)}* (${d.unidades} ${d.unidades === 1 ? 'prenda' : 'prendas'})`, '', 'Quedo atento a la confirmación y a los datos de entrega. ¡Gracias!');
    return L.join('\n');
}
export function abrirWA(texto, resumen = '') {
    if (resumen) registrarEvento('pedido_whatsapp', resumen);
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;
    const w = window.open(url, '_blank', 'noopener');
    if (!w) location.href = url;   // si el navegador bloquea la ventana nueva, abre en la misma pestaña
}
/** Resumen corto del pedido para la bitácora */
export const resumenPedido = d => d.grupos.map(x => `${x.p.titulo}: ` + x.filas.map(f => `${f.talla}×${f.cant}`).join(', ')).join(' | ') + ` | Total ${bs(d.total)}`;
export const enlaceWA = texto => `https://wa.me/${WHATSAPP}${texto ? '?text=' + encodeURIComponent(texto) : ''}`;

/* ---------- Favoritos (en el equipo + espejo en la base si hay sesión) ---------- */
export const favs = () => leerLS(KF, []);
export function toggleFav(id) {
    const f = favs(), i = f.indexOf(id), on = i < 0;
    on ? f.push(id) : f.splice(i, 1); guardarLS(KF, f);
    const u = getUsuario();
    if (u) sdk().then(c => on ? c.from('favoritos').upsert({ usuario_id: u.id, producto_id: id }) : c.from('favoritos').delete().match({ usuario_id: u.id, producto_id: id })).catch(() => { });
    return on;
}
export async function traerFavs() {
    const u = getUsuario(); if (!u) return;
    try {
        const c = await sdk(), { data, error } = await c.from('favoritos').select('producto_id').eq('usuario_id', u.id);
        if (!error && data) { guardarLS(KF, data.map(r => Number(r.producto_id))); document.dispatchEvent(new CustomEvent('favs:cambio')); }
    } catch { /* sin red */ }
}
export const limpiarFavs = () => localStorage.removeItem(KF);

// Si un producto desapareció o cambió de tallas, el carrito se limpia solo cuando llegan datos nuevos
document.addEventListener('cat:cambio', () => { if (S.listo) avisar(); });
