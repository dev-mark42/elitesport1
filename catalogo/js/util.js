// Utilidades compartidas: escape de HTML, formato, imágenes (Dropbox), avisos y confirmaciones
import { ico } from './icons.js';
import { PROXY_IMAGENES } from './config.js';
export { ico };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = t => (t == null ? '' : String(t)).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const bs = n => 'Bs. ' + Number(n || 0).toLocaleString('es-BO', { maximumFractionDigits: 2 });
export const debounce = (f, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
export const guardarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const leerLS = (k, d = null) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };

/* ---------- Imágenes ---------- */
/** Acepta enlaces https (Dropbox incluido) o rutas del proyecto. Devuelve '' si no es válido. */
export function normalizarImagen(url) {
    url = String(url || '').trim();
    if (!url) return '';
    if (url.startsWith('assets/')) return url;
    try {
        const u = new URL(url);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
        if (/(^|\.)dropbox\.com$/.test(u.hostname)) { u.searchParams.delete('dl'); u.searchParams.set('raw', '1'); }
        return u.toString();
    } catch { return ''; }
}
const esExterna = u => /^https?:/i.test(u) && !/supabase\.co\//i.test(u);
/** URL reducida (WebP) para tarjetas, miniaturas y galería; así las fotos grandes de Dropbox cargan rápido. */
export function miniatura(url, w = 480) {
    const u = normalizarImagen(url);
    if (!u || !PROXY_IMAGENES || !esExterna(u)) return u;
    return `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&we=1&output=webp&q=76`;
}
export function imgFallback(titulo = '') {
    const ini = (String(titulo).match(/[A-Za-zÁ-ú0-9]/g) || ['E', 'S']).slice(0, 2).join('').toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00ff66"/><stop offset="1" stop-color="#007a30"/></linearGradient></defs><rect width="400" height="400" fill="#071109"/><path d="M130 60l-80 50 35 60 35-20v170h160V150l35 20 35-60-80-50c-10 25-35 40-70 40s-60-15-70-40z" fill="url(#g)" stroke="#fff" stroke-width="4"/><text x="200" y="255" font-size="70" font-family="Arial" font-weight="900" text-anchor="middle" fill="#021208">${ini}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
/** <img> con carga diferida, miniatura rápida y respaldo automático (proxy → original → camiseta genérica). */
export function img(url, { w = 480, alt = '', eager = false, titulo = '', cls = '' } = {}) {
    const directa = normalizarImagen(url), fb = imgFallback(titulo || alt), src = miniatura(url, w) || fb;
    return `<img class="${cls}" src="${esc(src)}" ${directa && src !== directa ? `data-alt="${esc(directa)}"` : ''} data-fb="${esc(fb)}" alt="${esc(alt)}" decoding="async" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
}
// Respaldo global de imágenes rotas
document.addEventListener('error', e => {
    const im = e.target;
    if (!im || im.tagName !== 'IMG') return;
    if (im.dataset.alt && !im.dataset.probada) { im.dataset.probada = '1'; im.src = im.dataset.alt; }
    else if (im.dataset.fb && im.src !== im.dataset.fb) { im.src = im.dataset.fb; }
}, true);

/* ---------- Avisos y confirmaciones ---------- */
const IC = { ok: 'ok', error: 'err', warn: 'aviso', info: 'info' };
export function toast(msg, tipo = 'ok') {
    const c = document.getElementById('toasts'); if (!c) return;
    const t = document.createElement('div');
    t.className = 'toast ' + tipo; t.setAttribute('role', 'status');
    t.innerHTML = `${ico(IC[tipo] || 'ok')}<span>${esc(msg)}</span>`;
    c.appendChild(t);
    const quitar = () => { t.classList.add('out'); setTimeout(() => t.remove(), 320); };
    setTimeout(quitar, tipo === 'error' ? 5500 : 3200); t.addEventListener('click', quitar);
    while (c.children.length > 3) c.firstChild.remove();
}
export function confirmar(msg, { titulo = '¿Estás seguro?', ok = 'Sí, continuar', cancelar = 'Cancelar' } = {}) {
    return new Promise(res => {
        const w = document.createElement('div'); w.className = 'cf'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
        w.innerHTML = `<div class="cf-b"><h4>${esc(titulo)}</h4><p class="t-m sm">${esc(msg)}</p><div class="flex gap2"><button class="btn btn-ghost w100" data-r="0">${esc(cancelar)}</button><button class="btn btn-neon w100" data-r="1">${esc(ok)}</button></div></div>`;
        const fin = v => { w.remove(); res(v); };
        w.addEventListener('click', e => { if (e.target === w) fin(false); const b = e.target.closest('[data-r]'); if (b) fin(b.dataset.r === '1'); });
        document.body.appendChild(w); w.querySelector('[data-r="1"]').focus();
    });
}
