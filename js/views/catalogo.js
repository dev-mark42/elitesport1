// Catálogo: se filtra por liga, equipo, año (temporada) y color para no tener que bajar y bajar. Paginado.
import { S } from '../db.js';
import { esc, ico, debounce } from '../util.js';
import { tarjeta, esqueletos, pie } from './comun.js';
import { POR_PAGINA } from '../config.js';

export const est = { liga: 'todas', equipo: '', temporada: '', color: '', q: '', orden: 'nuevo', disp: false, pag: 1 };
const porPag = () => matchMedia('(min-width: 992px)').matches ? POR_PAGINA.escritorio : POR_PAGINA.movil;
const norm = t => String(t || '').trim().toLowerCase();
const unicos = (l, k) => [...new Set(l.map(p => (p[k] || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
const nFiltros = () => ['equipo', 'temporada', 'color'].filter(k => est[k]).length + (est.disp ? 1 : 0) + (est.orden !== 'nuevo' ? 1 : 0);

function filtrar() {
    const q = norm(est.q);
    const l = S.productos.filter(p => (est.liga === 'todas' || p.liga === est.liga)
        && (!est.equipo || norm(p.equipo) === norm(est.equipo))
        && (!est.temporada || norm(p.temporada) === norm(est.temporada))
        && (!est.color || norm(p.color) === norm(est.color))
        && (!q || norm(p.titulo).includes(q) || norm(p.equipo).includes(q)) && (!est.disp || p.stock > 0));
    if (est.orden === 'precio-asc') l.sort((a, b) => a.precio - b.precio); else if (est.orden === 'precio-desc') l.sort((a, b) => b.precio - a.precio);
    return l;
}
function paginas(total, act) {
    if (total <= 1) return '';
    const n = [...new Set([1, act - 1, act, act + 1, total])].filter(x => x >= 1 && x <= total).sort((a, b) => a - b);
    let h = `<button type="button" data-pag="${act - 1}" ${act <= 1 ? 'disabled' : ''} aria-label="Página anterior">${ico('izq')}</button>`, prev = 0;
    for (const x of n) { if (x - prev > 1) h += '<span class="t-m">…</span>'; h += `<button type="button" data-pag="${x}" class="${x === act ? 'on' : ''}" ${x === act ? 'aria-current="page"' : ''}>${x}</button>`; prev = x; }
    return h + `<button type="button" data-pag="${act + 1}" ${act >= total ? 'disabled' : ''} aria-label="Página siguiente">${ico('der')}</button>`;
}
const chips = () => [['todas', 'Todas'], ...Object.entries(S.ligas).map(([k, l]) => [k, l.n])].map(([k, n]) => `<button type="button" class="chip ${est.liga === k ? 'on' : ''}" data-liga="${esc(k)}" aria-pressed="${est.liga === k}">${esc(n)}</button>`).join('');
const activos = () => ['equipo', 'temporada', 'color'].filter(k => est[k]).map(k => `<button type="button" class="chip on" data-quitar="${k}">${esc(est[k])} ${ico('cerrar')}</button>`).join('');

/** Redibuja solo la lista (así el buscador no pierde el foco al escribir). */
export function pintarLista(raiz = document) {
    const g = raiz.querySelector('#grid'); if (!g) return;
    const l = filtrar(), n = porPag(), tot = Math.max(1, Math.ceil(l.length / n));
    est.pag = Math.min(Math.max(1, est.pag), tot);
    raiz.querySelector('#cnt').textContent = S.listo ? `${l.length} producto${l.length === 1 ? '' : 's'}` : '';
    raiz.querySelector('#chips').innerHTML = chips();
    raiz.querySelector('#act').innerHTML = activos();
    const nf = nFiltros(); raiz.querySelector('#btnFiltros').innerHTML = `${ico('filtro')} Filtros${nf ? ` <span class="cnt" style="position:static">${nf}</span>` : ''}`;
    g.innerHTML = !S.listo ? (S.error ? `<div class="vacio">${ico('aviso')}<h3>No se pudo cargar el catálogo</h3><p class="sm">Revisa tu internet.</p><button type="button" class="btn btn-neon mt2" data-a="reintentar">Reintentar</button></div>` : esqueletos(6))
        : l.length ? l.slice((est.pag - 1) * n, est.pag * n).map((p, i) => tarjeta(p, i, i < 4)).join('')
            : `<div class="vacio">${ico('balon')}<h3>No hay productos con esos filtros</h3><button type="button" class="btn btn-ghost mt2" data-a="limpiar-filtros">Quitar filtros</button></div>`;
    raiz.querySelector('#pager').innerHTML = S.listo ? paginas(tot, est.pag) : '';
}

/* ---------- Hoja de filtros ---------- */
const opts = (l, sel, todos) => `<option value="">${todos}</option>` + l.map(v => `<option ${norm(v) === norm(sel) ? 'selected' : ''}>${esc(v)}</option>`).join('');
function hoja(raiz) {
    const w = document.createElement('div'); w.className = 'capa on'; w.id = 'capa-filtros';
    const pintar = () => {
        const base = S.productos.filter(p => est.liga === 'todas' || p.liga === est.liga);
        const eq = unicos(base, 'equipo'), te = unicos(base, 'temporada'), co = unicos(base, 'color');
        w.innerHTML = `<div class="vel" data-f="cerrar"></div><div class="hoja" role="dialog" aria-modal="true" aria-label="Filtros"><div class="dr-h"><h3 class="disp" style="font-size:1.5rem">${ico('filtro')} Filtros</h3><button type="button" class="btn-ico" data-f="cerrar" aria-label="Cerrar">${ico('cerrar')}</button></div>
  <div class="dr-b">
   <div class="fld"><label class="lbl" for="fLg">Liga</label><select id="fLg" class="campo"><option value="todas">Todas las ligas</option>${Object.entries(S.ligas).map(([k, l]) => `<option value="${esc(k)}" ${est.liga === k ? 'selected' : ''}>${esc(l.n)}</option>`).join('')}</select></div>
   ${eq.length ? `<div class="fld"><label class="lbl" for="fEq">Equipo</label><select id="fEq" class="campo">${opts(eq, est.equipo, 'Todos los equipos')}</select></div>` : ''}
   ${te.length ? `<div class="fld"><label class="lbl" for="fTe">Año / temporada</label><select id="fTe" class="campo">${opts(te, est.temporada, 'Todos los años')}</select></div>` : ''}
   ${co.length ? `<div class="fld"><label class="lbl" for="fCo">Color</label><select id="fCo" class="campo">${opts(co, est.color, 'Todos los colores')}</select></div>` : ''}
   <div class="fld"><label class="lbl" for="fOr">Ordenar</label><select id="fOr" class="campo"><option value="nuevo">Más recientes</option><option value="precio-asc" ${est.orden === 'precio-asc' ? 'selected' : ''}>Menor precio</option><option value="precio-desc" ${est.orden === 'precio-desc' ? 'selected' : ''}>Mayor precio</option></select></div>
   <label class="chk"><input type="checkbox" id="fDi" ${est.disp ? 'checked' : ''}> Solo disponibles</label></div>
  <div class="dr-f"><button type="button" class="btn btn-neon btn-lg" data-f="cerrar">Ver ${filtrar().length} productos</button><button type="button" class="btn btn-ghost btn-sm" data-f="limpiar">Limpiar filtros</button></div></div>`;
    };
    const aplicar = () => { est.pag = 1; pintarLista(raiz); pintar(); };
    w.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; if (b.dataset.f === 'cerrar') w.remove(); if (b.dataset.f === 'limpiar') { Object.assign(est, { equipo: '', temporada: '', color: '', orden: 'nuevo', disp: false }); aplicar(); } });
    w.addEventListener('change', e => {
        const m = { fLg: v => { est.liga = v; est.equipo = est.temporada = est.color = ''; history.replaceState(null, '', '#/catalogo' + (v === 'todas' ? '' : '/' + v)); }, fEq: v => { est.equipo = v; }, fTe: v => { est.temporada = v; }, fCo: v => { est.color = v; }, fOr: v => { est.orden = v; } };
        if (e.target.id === 'fDi') est.disp = e.target.checked; else m[e.target.id]?.(e.target.value); aplicar();
    });
    pintar(); document.body.appendChild(w);
}

export function limpiarFiltros(raiz) { Object.assign(est, { equipo: '', temporada: '', color: '', orden: 'nuevo', disp: false, q: '' }); est.pag = 1; pintarLista(raiz); }

export function catalogo(raiz, liga) {
    if (liga !== undefined) { const nueva = liga && (liga === 'todas' || S.ligas[liga]) ? liga : 'todas'; if (nueva !== est.liga) est.equipo = est.temporada = est.color = ''; est.liga = nueva; est.pag = 1; }
    raiz.innerHTML = `<div class="view">
  <div class="flex ac jb"><h2 class="sec grow">${ico('camisa')} Catálogo</h2><small class="t-m" id="cnt"></small></div>
  <div class="tbar"><div class="busca2 grow">${ico('buscar')}<input type="search" id="q" class="campo" placeholder="Buscar equipo o camiseta" maxlength="60" autocomplete="off" aria-label="Buscar" value="${esc(est.q)}"></div><button type="button" class="btn btn-ghost" id="btnFiltros"></button></div>
  <div class="chips" id="chips"></div><div class="chips" id="act" style="padding-top:0"></div>
  <div class="grid" id="grid"></div><nav class="pager" id="pager" aria-label="Páginas"></nav>${pie()}</div>`;
    pintarLista(raiz);
    const cambio = () => { est.pag = 1; pintarLista(raiz); };
    raiz.querySelector('#q').addEventListener('input', debounce(e => { est.q = e.target.value; cambio(); }, 180));
    raiz.querySelector('#btnFiltros').addEventListener('click', () => hoja(raiz));
    raiz.querySelector('#chips').addEventListener('click', e => { const b = e.target.closest('[data-liga]'); if (b) { if (est.liga !== b.dataset.liga) est.equipo = est.temporada = est.color = ''; est.liga = b.dataset.liga; history.replaceState(null, '', '#/catalogo' + (est.liga === 'todas' ? '' : '/' + est.liga)); cambio(); } });
    raiz.querySelector('#act').addEventListener('click', e => { const b = e.target.closest('[data-quitar]'); if (b) { est[b.dataset.quitar] = ''; cambio(); } });
    raiz.querySelector('#pager').addEventListener('click', e => { const b = e.target.closest('[data-pag]'); if (b && !b.disabled) { est.pag = +b.dataset.pag; pintarLista(raiz); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
}
