// Zoom táctil fluido (pellizcar, arrastrar y doble toque). Usa solo transform (acelerado por GPU) y eventos de puntero,
// sin depender del zoom nativo del navegador, que se trababa con las animaciones de fondo.
const reinicios = new WeakMap();

export function activarZoom(caja, img, { max = 4, onTap = null, onSwipe = null } = {}) {
    let s = 1, x = 0, y = 0, inicio = null, movido = false, t0 = 0, ultimoToque = 0, tapT = 0, tocado = 0;
    const pts = new Map();
    img.style.transformOrigin = 'center'; img.style.transition = 'none'; img.style.willChange = 'transform'; img.draggable = false;
    const centro = () => { const r = caja.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
    const aplicar = () => { img.style.transform = `translate3d(${x}px,${y}px,0) scale(${s})`; };
    const limitar = () => { const c = centro(), mx = c.w * (s - 1) / 2, my = c.h * (s - 1) / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); };
    const reset = () => { s = 1; x = 0; y = 0; img.style.transition = 'transform .2s ease-out'; aplicar(); setTimeout(() => { img.style.transition = 'none'; }, 230); };
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const medio = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const comenzar = () => {
        if (pts.size >= 2) { const m = medio(), c = centro(); inicio = { d: dist(), s, ux: (m.x - c.x - x) / s, uy: (m.y - c.y - y) / s }; }
        else { const p = [...pts.values()][0]; inicio = { px: p.x, py: p.y, ox: x, oy: y }; }
    };
    caja.addEventListener('pointerdown', e => {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { caja.setPointerCapture(e.pointerId); } catch { }
        if (pts.size === 1) { movido = false; t0 = Date.now(); tocado = pts.size; } comenzar(); if (pts.size > 1) movido = true;
    });
    caja.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size >= 2 && inicio?.d) {
            const m = medio(), c = centro(); s = Math.min(max, Math.max(1, inicio.s * dist() / inicio.d));
            x = m.x - c.x - s * inicio.ux; y = m.y - c.y - s * inicio.uy; limitar(); aplicar(); movido = true;
        } else if (pts.size === 1 && inicio && inicio.px !== undefined) {
            const dx = e.clientX - inicio.px, dy = e.clientY - inicio.py;
            if (Math.abs(dx) + Math.abs(dy) > 8) movido = true;
            if (s > 1) { x = inicio.ox + dx; y = inicio.oy + dy; limitar(); aplicar(); }
        }
    });
    const soltar = e => {
        if (!pts.has(e.pointerId)) return;
        const p = pts.get(e.pointerId); pts.delete(e.pointerId);
        if (pts.size === 0) {
            if (s < 1.05) reset();
            const dt = Date.now() - t0;
            if (!movido && dt < 350 && e.type === 'pointerup') {          // toque
                const ahora = Date.now();
                if (ahora - ultimoToque < 320) {                              // doble toque: acercar / alejar donde tocaste
                    clearTimeout(tapT); ultimoToque = 0;
                    if (s > 1) reset(); else {
                        const c = centro(), ux = (p.x - c.x - x) / s, uy = (p.y - c.y - y) / s; s = 2.6; x = p.x - c.x - s * ux; y = p.y - c.y - s * uy; limitar();
                        img.style.transition = 'transform .2s ease-out'; aplicar(); setTimeout(() => { img.style.transition = 'none'; }, 230);
                    }
                } else { ultimoToque = ahora; if (s === 1 && onTap) tapT = setTimeout(onTap, 320); }
            } else if (movido && s === 1 && onSwipe && inicio && inicio.px !== undefined) {   // deslizar para cambiar de foto
                const dx = e.clientX - inicio.px, dy = e.clientY - inicio.py; if (Math.abs(dx) > 50 && Math.abs(dy) < 60) onSwipe(dx < 0 ? 1 : -1);
            }
            inicio = null;
        } else comenzar();
    };
    caja.addEventListener('pointerup', soltar); caja.addEventListener('pointercancel', soltar);
    reinicios.set(caja, () => { clearTimeout(tapT); s = 1; x = 0; y = 0; img.style.transform = ''; });
    return { reset };
}
export const reiniciarZoom = caja => reinicios.get(caja)?.();

/** Abre la foto a pantalla completa (con zoom fluido). */
export function abrirLightbox(src, alterna = '') {
    const lb = document.getElementById('lb'), im = lb.querySelector('img');
    reiniciarZoom(lb); im.dataset.probada = ''; im.dataset.alt = alterna; im.src = src; lb.classList.add('on'); document.body.classList.add('lb-abierto');
}
export function cerrarLightbox() { const lb = document.getElementById('lb'); lb.classList.remove('on'); document.body.classList.remove('lb-abierto'); }
