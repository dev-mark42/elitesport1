// Visor a pantalla completa: toca la foto del producto → imagen completa, zoom con pellizco/rueda/doble toque y arrastre.
export function iniciarVisor() {
    const v = document.createElement('div'); v.className = 'visor'; v.hidden = true;
    v.innerHTML = '<button class="visor-x" aria-label="Cerrar">×</button><img alt="">'; document.body.appendChild(v);
    const im = v.querySelector('img'), P = new Map(); let s = 1, x = 0, y = 0, d0 = 0, s0 = 1;
    const ap = () => { im.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
    const cerrar = () => { v.hidden = true; s = 1; x = y = 0; ap(); };
    const zoom = n => { s = Math.min(6, Math.max(1, n)); if (s === 1) x = y = 0; ap(); };
    document.addEventListener('click', e => { const t = e.target.closest('#zoomImg'); if (t && t.src) { im.src = t.currentSrc || t.src; v.hidden = false; } });
    v.querySelector('.visor-x').onclick = cerrar; document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
    v.addEventListener('wheel', e => { e.preventDefault(); zoom(s * (e.deltaY < 0 ? 1.15 : .87)); }, { passive: false });
    im.addEventListener('dblclick', () => zoom(s > 1 ? 1 : 2.5));
    v.addEventListener('pointerdown', e => { P.set(e.pointerId, e); v.setPointerCapture(e.pointerId); if (P.size === 2) { const [a, b] = [...P.values()]; d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); s0 = s; } });
    v.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return;
        if (P.size === 2) { P.set(e.pointerId, e); const [a, b] = [...P.values()]; zoom(s0 * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / d0); }
        else if (s > 1) { x += e.clientX - p.clientX; y += e.clientY - p.clientY; P.set(e.pointerId, e); ap(); } });
    const fin = e => { const p = P.get(e.pointerId); P.delete(e.pointerId); if (p && !P.size && s === 1 && e.target === v) cerrar(); };
    v.addEventListener('pointerup', fin); v.addEventListener('pointercancel', fin);
}
