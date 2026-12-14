// Carrito lateral: productos agrupados con sus tallas y cantidades; el pedido se envía a WhatsApp
import { esc, bs, ico, img, toast, confirmar } from '../util.js';
import { detalle, cambiar, quitar, vaciar, contar, mensajeWA, abrirWA, resumenPedido, cliente, pedirDatos } from '../pedido.js';

const cont = () => document.getElementById('capa-car');

export function pintarContador() {
    const n = contar(), f = document.getElementById('fab');
    document.querySelectorAll('.js-cart').forEach(b => { b.textContent = n; b.classList.toggle('hide', !n); });
    if (f) { const t = n ? detalle().total : 0; f.classList.toggle('hide', !n || location.hash.startsWith('#/login')); f.innerHTML = `${ico('carrito')}<span><b>${n}</b> ${n === 1 ? 'prenda' : 'prendas'} · ${bs(t)}</span>`; }
}
export function dibujarCarrito() {
    pintarContador();
    const c = cont(); if (!c || !c.classList.contains('on')) return;
    const d = detalle();
    c.querySelector('.dr-b').innerHTML = d.grupos.length ? d.grupos.map(x => `<div class="cl"><div class="cl-h">${img(x.p.imagenes[0], { w: 120, alt: x.p.titulo })}<div class="grow"><b class="ell" style="display:block">${esc(x.p.titulo)}</b><small class="t-m">${bs(x.p.precio)} c/u</small></div></div>
      ${x.filas.map(f => `<div class="cl-r"><b>Talla ${esc(f.talla)}</b><span class="step"><button type="button" data-a="car-menos" data-id="${x.p.id}" data-t="${esc(f.talla)}" aria-label="Menos">${ico('menos')}</button><b>${f.cant}</b><button type="button" data-a="car-mas" data-id="${x.p.id}" data-t="${esc(f.talla)}" aria-label="Más">${ico('mas')}</button></span><span class="sub">${bs(f.sub)}</span><button type="button" class="x" data-a="car-quitar" data-id="${x.p.id}" data-t="${esc(f.talla)}" aria-label="Quitar talla ${esc(f.talla)}">${ico('basura')}</button></div>`).join('')}</div>`).join('')
        : `<div class="vacio" style="padding:40px 0">${ico('carrito')}<p>Tu carrito está vacío</p><a class="btn btn-neon mt2" href="#/catalogo" data-a="car-cerrar">Ver catálogo</a></div>`;
    const cl = cliente(); c.querySelector('#car-cli').innerHTML = cl.nombre ? `Pedido a nombre de <b>${esc(cl.nombre)}</b> · <button type="button" class="lnk" data-a="cambiar-datos">cambiar</button>` : 'Al enviar te pediremos tu nombre (no necesitas cuenta).';
    c.querySelector('#car-total').innerHTML = `<span>${d.unidades} ${d.unidades === 1 ? 'prenda' : 'prendas'}</span><b>${bs(d.total)}</b>`;
    c.querySelectorAll('[data-a="car-enviar"],[data-a="car-vaciar"]').forEach(b => { b.disabled = !d.grupos.length; });
}
export function abrir() {
    const c = cont();
    c.innerHTML = `<div class="vel" data-a="car-cerrar"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Mi carrito"><div class="dr-h"><h3 class="disp" style="font-size:1.6rem">${ico('carrito')} Mi carrito</h3><button type="button" class="btn-ico" data-a="car-cerrar" aria-label="Cerrar carrito">${ico('cerrar')}</button></div><div class="dr-b"></div>
    <div class="dr-f"><p class="xs t-m tc" id="car-cli"></p><div class="total" id="car-total"></div><button type="button" class="btn btn-wa btn-lg" data-a="car-enviar">${ico('whatsapp')} Enviar pedido por WhatsApp</button><button type="button" class="btn btn-ghost btn-sm" data-a="car-vaciar">Vaciar carrito</button></div></aside>`;
    c.classList.add('on'); document.body.classList.add('lock'); dibujarCarrito();
}
export function cerrar() { const c = cont(); c.classList.remove('on'); c.innerHTML = ''; if (!document.getElementById('capa-det')?.classList.contains('on')) document.body.classList.remove('lock'); }

export const acciones = {
    'car-cerrar': () => cerrar(),
    'car-mas': el => { const r = cambiar(+el.dataset.id, el.dataset.t, 1); if (r.msg) toast(r.msg, 'warn'); },
    'car-menos': el => cambiar(+el.dataset.id, el.dataset.t, -1),
    'car-quitar': el => quitar(+el.dataset.id, el.dataset.t),
    'car-vaciar': async () => { if (await confirmar('Se quitarán todos los productos del carrito.', { titulo: 'Vaciar carrito', ok: 'Vaciar' })) vaciar(); },
    'cambiar-datos': async () => { await pedirDatos(true); dibujarCarrito(); },
    'car-enviar': async () => {
        const d = detalle(); if (!d.grupos.length) return toast('Tu carrito está vacío', 'warn');
        const c = await pedirDatos(); if (!c) return; dibujarCarrito();
        abrirWA(mensajeWA(d, c), resumenPedido(d)); toast('Abriendo WhatsApp con tu pedido…', 'info');
    }
};
