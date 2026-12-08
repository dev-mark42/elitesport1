// Catálogo: filtros por liga, búsqueda, orden y paginación (sin scroll interminable)
import { S } from '../db.js';
import { esc, ico, debounce } from '../util.js';
import { tarjeta, esqueletos, pie } from './comun.js';
import { POR_PAGINA } from '../config.js';

export const est = { liga: 'todas', q: '', orden: 'nuevo', disp: false, pag: 1 };
const porPag = () => matchMedia('(min-width: 992px)').matches ? POR_PAGINA.escritorio : POR_PAGINA.movil;

function filtrar() {
    const q = est.q.toLowerCase().trim();
    const l = S.productos.filter(p => (est.liga === 'todas' || p.liga === est.liga) && (!q || p.titulo.toLowerCase().includes(q) || (p.temporada || '').toLowerCase().includes(q)) && (!est.disp || p.stock > 0));
    if (est.orden === 'precio-asc') l.sort((a, b) => a.precio - b.precio);
    else if (est.orden === 'precio-desc') l.sort((a, b) => b.precio - a.precio);
    return l;
}

function paginas(total, act) {
    if (total <= 1) return '';
    const n = [...new Set([1, act - 1, act, act + 1, total])].filter(x => x >= 1 && x <= total).sort((a, b) => a - b);
    let h = `<button type="button" data-pag="${act - 1}" ${act <= 1 ? 'disabled' : ''} aria-label="Página anterior">${ico('izq')}</button>`, prev = 0;
    for (const x of n) { if (x - prev > 1) h += '<span class="t-m">…</span>'; h += `<button type="button" data-pag="${x}" class="${x === act ? 'on' : ''}" ${x === act ? 'aria-current="page"' : ''}>${x}</button>`; prev = x; }
    return h + `<button type="button" data-pag="${act + 1}" ${act >= total ? 'disabled' : ''} aria-label="Página siguiente">${ico('der')}</button>`;
}

function chips() {
    return [['todas', 'Todas'], ...Object.entries(S.ligas).map(([k, l]) => [k, l.n])].map(([k, n]) => `<button type="button" class="chip ${est.liga === k ? 'on' : ''}" data-liga="${esc(k)}" aria-pressed="${est.liga === k}">${esc(n)}</button>`).join('');
}

/** Redibuja solo la lista (así el buscador no pierde el foco al escribir). */
export function pintarLista(raiz = document) {
    const g = raiz.querySelector('#grid'); if (!g) return;
    const l = filtrar(), n = porPag(), tot = Math.max(1, Math.ceil(l.length / n));
    est.pag = Math.min(Math.max(1, est.pag), tot);
    raiz.querySelector('#cnt').textContent = S.listo ? `${l.length} producto${l.length === 1 ? '' : 's'}` : '';
    raiz.querySelector('#chips').innerHTML = chips();
    g.innerHTML = !S.listo ? (S.error ? `<div class="vacio">${ico('aviso')}<h3>No se pudo cargar el catálogo</h3><p class="sm">Revisa tu internet.</p><button type="button" class="btn btn-neon mt2" data-a="reintentar">Reintentar</button></div>` : esqueletos(8))
        : l.length ? l.slice((est.pag - 1) * n, est.pag * n).map((p, i) => tarjeta(p, i, i < 4)).join('')
            : `<div class="vacio">${ico('balon')}<h3>No se encontraron productos</h3><p class="sm">Prueba con otra liga o búsqueda.</p></div>`;
    raiz.querySelector('#pager').innerHTML = S.listo ? paginas(tot, est.pag) : '';
}

export function catalogo(raiz, liga) {
    if (liga !== undefined) { est.liga = liga && (liga === 'todas' || S.ligas[liga]) ? liga : 'todas'; est.pag = 1; }
    raiz.innerHTML = `<div class="view">
  <div class="flex ac jb"><h2 class="sec grow">${ico('camisa')} Catálogo</h2><small class="t-m" id="cnt"></small></div>
  <div class="tbar"><input type="search" id="q" class="campo" style="min-width:180px" placeholder="Buscar camiseta..." maxlength="60" autocomplete="off" aria-label="Buscar camiseta" value="${esc(est.q)}">
    <select id="orden" class="campo" style="max-width:180px" aria-label="Ordenar"><option value="nuevo">Recientes</option><option value="precio-asc">Menor precio</option><option value="precio-desc">Mayor precio</option></select>
    <label class="chk"><input type="checkbox" id="disp" ${est.disp ? 'checked' : ''}> Solo disponibles</label></div>
  <div class="chips" id="chips"></div>
  <div class="grid" id="grid"></div><nav class="pager" id="pager" aria-label="Páginas"></nav>${pie()}</div>`;
    raiz.querySelector('#orden').value = est.orden;
    pintarLista(raiz);
    const cambio = () => { est.pag = 1; pintarLista(raiz); };
    raiz.querySelector('#q').addEventListener('input', debounce(e => { est.q = e.target.value; cambio(); }, 180));
    raiz.querySelector('#orden').addEventListener('change', e => { est.orden = e.target.value; cambio(); });
    raiz.querySelector('#disp').addEventListener('change', e => { est.disp = e.target.checked; cambio(); });
    raiz.querySelector('#chips').addEventListener('click', e => { const b = e.target.closest('[data-liga]'); if (b) { est.liga = b.dataset.liga; history.replaceState(null, '', '#/catalogo' + (est.liga === 'todas' ? '' : '/' + est.liga)); cambio(); } });
    raiz.querySelector('#pager').addEventListener('click', e => { const b = e.target.closest('[data-pag]'); if (b && !b.disabled) { est.pag = +b.dataset.pag; pintarLista(raiz); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
}
