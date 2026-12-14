// Detalle del producto: galería, tallas con cantidad por talla, agregar al carrito o pedir por WhatsApp
import { S, producto, ligaNombre } from '../db.js';
import { esc, bs, ico, img, miniatura, normalizarImagen, toast } from '../util.js';
import { ligaIco, ordenarTallas } from './comun.js';
import { agregar, abrirWA, mensajeWA, resumenPedido, favs, toggleFav, pedirDatos } from '../pedido.js';
import { abrirCarrito } from '../nav.js';
import { activarZoom, abrirLightbox } from '../zoom.js';

const cont = () => document.getElementById('capa-det');
const d = { id: null, sel: {}, foto: 0 };
const suma = () => Object.values(d.sel).reduce((a, n) => a + n, 0);

function filas(p) {
    return ordenarTallas(p.tallas).map(t => { const n = d.sel[t] || 0;
        return `<div class="trow ${n ? 'sel' : ''}"><span class="tn">${esc(t)}</span><span class="step"><button type="button" data-a="det-menos" data-t="${esc(t)}" aria-label="Menos talla ${esc(t)}" ${n ? '' : 'disabled'}>${ico('menos')}</button><b aria-live="polite">${n}</b><button type="button" data-a="det-mas" data-t="${esc(t)}" aria-label="Más talla ${esc(t)}" ${p.stock <= 0 ? 'disabled' : ''}>${ico('mas')}</button></span></div>`; }).join('');
}
function resumen(p) {
    const n = suma(), c = cont(); if (!c) return;
    c.querySelector('#det-tallas').innerHTML = filas(p);
    c.querySelector('#det-res').innerHTML = n ? `<span>${n} ${n === 1 ? 'prenda' : 'prendas'}</span><b>${bs(n * p.precio)}</b>` : `<span class="t-m sm">Elige talla(s) y cantidad(es)</span><b>${bs(p.precio)}</b>`;
    c.querySelectorAll('[data-a="det-add"],[data-a="det-wa"]').forEach(b => { b.disabled = p.stock <= 0; });
}
function galeria(p) {
    const f = p.imagenes.length ? p.imagenes : [''];
    d.foto = Math.min(d.foto, f.length - 1);
    return `<div class="gal-main" data-a="lightbox" role="button" tabindex="0" aria-label="Ampliar foto">${img(f[d.foto], { w: 1000, alt: p.titulo, eager: true, titulo: p.titulo })}</div>
    ${f.length > 1 ? `<div class="thumbs" role="tablist" aria-label="Fotos">${f.map((u, i) => `<button type="button" role="tab" class="${i === d.foto ? 'on' : ''}" data-a="det-foto" data-i="${i}" aria-label="Foto ${i + 1}" aria-selected="${i === d.foto}">${img(u, { w: 140, alt: '', titulo: p.titulo })}</button>`).join('')}</div>` : ''}`;
}
const abrirLb = () => { const p = producto(d.id); if (!p) return; const u = p.imagenes[d.foto]; abrirLightbox(miniatura(u, 1400) || normalizarImagen(u), normalizarImagen(u)); };
/** En celular la foto se puede pellizcar, arrastrar y tocar dos veces para acercar, con fluidez; deslizar cambia de foto. */
function iniciarGal() {
    const g = cont()?.querySelector('.gal-main'), p = producto(d.id); if (!g || !p || !matchMedia('(pointer: coarse)').matches) return;
    g.removeAttribute('data-a'); g.style.touchAction = 'pan-y';
    activarZoom(g, g.querySelector('img'), { onTap: abrirLb, onSwipe: dir => { const n = Math.min(Math.max(0, d.foto + dir), Math.max(0, p.imagenes.length - 1)); if (n !== d.foto) { d.foto = n; cont().querySelector('#det-gal').innerHTML = galeria(p); iniciarGal(); } } });
}
function pintarFav(p) { const b = cont()?.querySelector('[data-a="det-fav"]'); if (b) { const on = favs().includes(p.id); b.innerHTML = ico(on ? 'corazon' : 'corazonv'); b.style.color = on ? 'var(--rojo)' : ''; b.setAttribute('aria-pressed', on); } }

export function dibujarDetalle() {
    const c = cont(); if (!c || d.id == null) return;
    const p = producto(d.id);
    if (!p) {
        c.innerHTML = `<div class="det"><div class="det-in"><div class="det-top"><button type="button" class="btn-ico" data-a="det-cerrar" aria-label="Volver">${ico('izq')}</button></div><div class="vacio" style="grid-column:1/-1">${S.listo ? `${ico('aviso')}<h3>Este producto ya no está disponible</h3>` : '<span class="spin"></span>'}</div></div></div>`; return;
    }
    const stock = p.stock <= 0 ? '<span class="b" style="color:var(--rojo)">Agotado</span>' : p.stock <= 5 ? `<span class="b" style="color:var(--naranja)">¡Últimas ${p.stock} unidades!</span>` : '<span class="b t-g">Disponible</span>';
    c.innerHTML = `<div class="det" role="dialog" aria-modal="true" aria-label="${esc(p.titulo)}"><div class="det-in">
  <div class="det-top"><button type="button" class="btn-ico" data-a="det-cerrar" aria-label="Volver al catálogo">${ico('izq')}</button>
    <div class="flex gap2"><button type="button" class="btn-ico" data-a="det-share" aria-label="Compartir">${ico('compartir')}</button><button type="button" class="btn-ico" data-a="det-fav" aria-label="Favorito"></button></div></div>
  <div class="col-l" id="det-gal">${galeria(p)}</div>
  <div class="col-r">
    <div class="flex ac gap1 b sm t-g" style="text-transform:uppercase">${ligaIco(p.liga, 26)} ${esc(ligaNombre(p.liga))}</div>
    <h2 class="mt1">${esc(p.titulo)}</h2>${p.temporada ? `<p class="t-m sm">Temporada ${esc(p.temporada)}</p>` : ''}
    <div class="flex ac gap2 mt1"><span class="precio">${bs(p.precio)}</span>${p.anterior > p.precio ? `<span class="antes">${bs(p.anterior)}</span>` : ''}</div>
    <p class="sm mt1">${stock}</p>
    ${p.descripcion ? `<p class="t-m mt2">${esc(p.descripcion)}</p>` : ''}
    <h3 class="mt3 mb2 sm b">Elige tus tallas y cuántas llevar de cada una</h3><div class="tallas" id="det-tallas"></div>
  </div></div>
  <div class="barra-det"><div class="in"><div class="total" id="det-res"></div>
    <div class="bt"><button type="button" class="btn btn-neon btn-lg" data-a="det-add">${ico('carrito')} Agregar al carrito</button><button type="button" class="btn btn-wa btn-lg" data-a="det-wa">${ico('whatsapp')} Pedir por WhatsApp</button></div></div></div></div>`;
    resumen(p); pintarFav(p); iniciarGal();
}

let lupa = false;
function activarLupa() {   // Zoom en laptop: la imagen se acerca justo donde está el mouse, sin deformarse
    if (lupa) return; lupa = true;
    cont().addEventListener('mousemove', e => { const g = e.target.closest?.('.gal-main'); if (!g) return; const r = g.getBoundingClientRect(); g.style.setProperty('--zx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%'); g.style.setProperty('--zy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%'); });
}
export function mostrarDetalle(id) {
    activarLupa();
    if (d.id !== id) { d.id = id; d.sel = {}; d.foto = 0; }
    const c = cont(); c.classList.add('on'); document.body.classList.add('lock');
    dibujarDetalle(); c.querySelector('.det')?.scrollTo(0, 0);
    const p = producto(id); document.title = p ? `${p.titulo} | Elite Sport` : 'Elite Sport';
}
export function ocultarDetalle() { const c = cont(); if (!c) return; c.classList.remove('on'); c.innerHTML = ''; d.id = null; document.body.classList.remove('lock'); }
export const detalleAbierto = () => d.id != null;

export const acciones = {
    'det-cerrar': () => document.dispatchEvent(new CustomEvent('det:cerrar')),
    'det-foto': el => { d.foto = +el.dataset.i; const p = producto(d.id); if (p) { cont().querySelector('#det-gal').innerHTML = galeria(p); iniciarGal(); } },
    'det-mas': el => { const p = producto(d.id); if (!p) return; if (suma() >= p.stock) return toast(`Solo hay ${p.stock} unidades de este producto`, 'warn'); d.sel[el.dataset.t] = (d.sel[el.dataset.t] || 0) + 1; resumen(p); },
    'det-menos': el => { const p = producto(d.id); if (!p) return; const t = el.dataset.t; d.sel[t] = Math.max(0, (d.sel[t] || 0) - 1); if (!d.sel[t]) delete d.sel[t]; resumen(p); },
    'det-add': () => {
        const p = producto(d.id); if (!p) return;
        if (!suma()) return toast('Elige al menos una talla y la cantidad', 'warn');
        const r = agregar(p.id, d.sel);
        if (!r.ok) return toast(r.msg, 'warn');
        toast(`${r.unidades} ${r.unidades === 1 ? 'prenda agregada' : 'prendas agregadas'} al carrito`); d.sel = {}; resumen(p); abrirCarrito();
    },
    'det-wa': async () => {
        const p = producto(d.id); if (!p) return;
        if (!suma()) return toast('Elige al menos una talla y la cantidad', 'warn');
        const cl = await pedirDatos(); if (!cl) return;
        const fl = ordenarTallas(Object.keys(d.sel)).map(t => ({ talla: t, cant: d.sel[t], sub: d.sel[t] * p.precio })), total = fl.reduce((a, f) => a + f.sub, 0);
        const ped = { grupos: [{ p, filas: fl, sub: total }], total, unidades: suma() }; abrirWA(mensajeWA(ped, cl), resumenPedido(ped)); toast('Abriendo WhatsApp con tu pedido…', 'info');
    },
    'det-fav': () => {
        const p = producto(d.id); if (!p) return;
        const on = toggleFav(p.id); pintarFav(p); toast(on ? 'Añadido a favoritos' : 'Quitado de favoritos', on ? 'ok' : 'info');
    },
    'det-share': async () => {
        const p = producto(d.id); if (!p) return;
        const x = { title: p.titulo, text: `${p.titulo} - ${bs(p.precio)} en Elite Sport`, url: location.href };
        try { if (navigator.share) await navigator.share(x); else { await navigator.clipboard.writeText(`${x.text} ${x.url}`); toast('Enlace copiado', 'info'); } } catch { /* cancelado */ }
    },
    'lightbox': () => abrirLb()
};
