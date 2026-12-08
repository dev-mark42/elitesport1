// Piezas compartidas por las pantallas: tarjeta de producto, ligas, redes, pie de página
import { S, ligaNombre } from '../db.js';
import { esc, bs, ico, img } from '../util.js';
import { favs } from '../pedido.js';
import { ORDEN_TALLAS, RED_INFO } from '../config.js';

export const ordenarTallas = t => [...t].sort((a, b) => (ORDEN_TALLAS.indexOf(a) + 100) % 100 - (ORDEN_TALLAS.indexOf(b) + 100) % 100);

export function ligaIco(k, px = 18) {
    const l = S.ligas[k];
    return l && l.logo ? img(l.logo, { w: 96, alt: '', titulo: l.n }).replace('<img ', `<img width="${px}" height="${px}" `) : ico('balon');
}

export function tarjeta(p, i = 0, eager = false) {
    const on = favs().includes(p.id);
    const rib = p.stock <= 0 ? '<span class="ribbon ag">AGOTADO</span>' : p.stock <= 3 ? '<span class="ribbon ul">ÚLTIMAS</span>' : (Date.now() - p.creado < 6048e5 ? '<span class="ribbon">NUEVO</span>' : '');
    return `<article class="card" data-id="${p.id}">
  <button type="button" class="fav ${on ? 'on' : ''}" data-a="fav" data-id="${p.id}" aria-pressed="${on}" aria-label="Favorito: ${esc(p.titulo)}">${ico(on ? 'corazon' : 'corazonv')}</button>
  <a class="c-img" href="#/producto/${p.id}" aria-label="Ver ${esc(p.titulo)}">${rib}${p.imagenes.length > 1 ? `<span class="nfotos">${ico('fotos')} ${p.imagenes.length}</span>` : ''}${img(p.imagenes[0], { w: 480, alt: p.titulo, eager })}</a>
  <a class="c-body" href="#/producto/${p.id}">
    <span class="c-liga">${ligaIco(p.liga)} <span class="ell">${esc(ligaNombre(p.liga))}${p.temporada ? ' · ' + esc(p.temporada) : ''}</span></span>
    <span class="c-tit">${esc(p.titulo)}</span>
    <span class="c-tallas">${ordenarTallas(p.tallas).map(t => `<span class="tg">${esc(t)}</span>`).join('')}</span>
    <span class="c-foot"><span class="precio">${bs(p.precio)}</span>${p.anterior > p.precio ? `<span class="antes">${bs(p.anterior)}</span>` : ''}</span>
  </a></article>`;
}

export const esqueletos = n => Array.from({ length: n }, () => '<div class="card sk" aria-hidden="true"></div>').join('');

export function redesHTML() {
    const r = S.ajustes.redes || {};
    const l = Object.keys(RED_INFO).filter(k => /^https?:\/\//i.test(r[k] || ''))
        .map(k => `<a class="red" href="${esc(r[k])}" target="_blank" rel="noopener noreferrer" aria-label="${RED_INFO[k].n}" title="${RED_INFO[k].n}">${ico(RED_INFO[k].ico)}</a>`);
    return l.length ? `<div class="redes">${l.join('')}</div>` : '';
}

export function pie() {
    const t = S.ajustes.tienda || {};
    return `<footer class="pie">${redesHTML()}<span>${esc(t.ciudad || 'La Paz, Bolivia')} · © ${new Date().getFullYear()} Elite Sport</span></footer>`;
}
