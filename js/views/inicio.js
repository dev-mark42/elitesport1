// Inicio compacto: carrusel, ligas (toca una y entras), carril horizontal de novedades. Casi sin scroll vertical.
import { S } from '../db.js';
import { esc, ico, img, normalizarImagen, miniatura } from '../util.js';
import { tarjeta, esqueletos, ligaIco, pie } from './comun.js';
import { enlaceWA } from '../pedido.js';

let timer = null;

function hero() {
    const sl = S.carrusel.length ? S.carrusel : [{ badge: 'ELITE SPORT', titulo: 'Viste la pasión', texto: 'Camisetas de las mejores ligas del mundo.', img: '' }];
    return `<section class="hero" aria-roledescription="carrusel" aria-label="Promociones">
  <div class="hero-t" id="heroT">${sl.map((s, k) => {
        const u = miniatura(s.img, 1400), d = normalizarImagen(s.img);
        return `<article class="slide ${k ? '' : 'on'} ${d ? 'amp' : ''}" ${d ? `data-full="${esc(d)}" role="button" tabindex="0" aria-label="Ampliar imagen: ${esc(s.titulo)}"` : ''}><div class="sbg" ${u ? `style="background-image:url('${esc(u)}')" data-alt="${esc(d)}"` : ''}></div>${d ? `<span class="ampi">${ico('expandir')}</span>` : ''}<div class="slide-in"><span class="badge">${esc(s.badge || 'ELITE SPORT')}</span><h2>${String(s.titulo).split(/\s+/).map((w, n) => `<span class="pal" style="--n:${n}">${esc(w)}</span>`).join(' ')}</h2><p>${esc(s.texto)}</p><a class="btn btn-neon" href="#/catalogo">Ver catálogo ${ico('flecha')}</a></div></article>`;
    }).join('')}</div>
  ${sl.length > 1 ? `<div class="dots">${sl.map((_, k) => `<button type="button" class="${k ? '' : 'on'}" data-i="${k}" aria-label="Ir al anuncio ${k + 1}"></button>`).join('')}</div>` : ''}</section>`;
}

function activarHero(raiz) {
    clearInterval(timer);
    const t = raiz.querySelector('#heroT'); if (!t) return;
    const sl = [...t.children], pts = [...raiz.querySelectorAll('.dots button')];
    // si la miniatura del fondo falla, usa la imagen original
    sl.forEach(s => { const b = s.querySelector('.sbg'); if (b?.dataset.alt) { const p = new Image(); p.onerror = () => { b.style.backgroundImage = `url('${b.dataset.alt}')`; }; p.src = b.style.backgroundImage.slice(5, -2); } });
    const ir = i => t.scrollTo({ left: i * t.clientWidth, behavior: 'smooth' });
    const marcar = () => { const i = Math.round(t.scrollLeft / (t.clientWidth || 1)); sl.forEach((s, k) => s.classList.toggle('on', k === i)); pts.forEach((p, k) => p.classList.toggle('on', k === i)); return i; };
    t.addEventListener('scroll', () => requestAnimationFrame(marcar), { passive: true });
    pts.forEach(p => p.addEventListener('click', () => ir(+p.dataset.i)));
    const abrirLb = s => { const lb = document.getElementById('lb'), im = lb.querySelector('img'); im.dataset.probada = ''; im.dataset.alt = s.dataset.full; im.src = miniatura(s.dataset.full, 1600) || s.dataset.full; lb.classList.add('on'); };
    t.addEventListener('click', e => { const s = e.target.closest('.slide.amp'); if (s && !e.target.closest('a,button')) abrirLb(s); });
    t.addEventListener('keydown', e => { const s = e.target.closest('.slide.amp'); if (s && e.target === s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrirLb(s); } });
    if (sl.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const auto = () => { clearInterval(timer); timer = setInterval(() => { if (document.hidden || !t.isConnected) return; ir((marcar() + 1) % sl.length); }, 6000); };
        auto(); raiz.querySelector('.hero').addEventListener('pointerdown', () => clearInterval(timer)); raiz.querySelector('.hero').addEventListener('pointerleave', auto);
    }
}

export function inicio(raiz) {
    const nuevos = S.productos.slice(0, 8);
    raiz.innerHTML = `<div class="view">${hero()}
  <h2 class="sec">${ico('trofeo')} Ligas</h2>
  <nav class="strip" aria-label="Ligas">${Object.entries(S.ligas).map(([k, l]) => `<a class="lg" href="#/catalogo/${esc(k)}">${ligaIco(k, 46)}<span>${esc(l.n)}</span></a>`).join('')}<a class="lg" href="#/catalogo">${ico('trofeo')}<span>Ver todo</span></a></nav>
  <h2 class="sec">${ico('camisa')} Lo más nuevo <a class="mas" href="#/catalogo">Ver todo ${ico('flecha')}</a></h2>
  <div class="rail" id="rail">${S.listo ? (nuevos.length ? nuevos.map((p, i) => tarjeta(p, i, i < 2)).join('') : '<p class="t-m">Pronto habrá productos nuevos.</p>') : esqueletos(4)}</div>
  <a class="cta-s mt2" href="${esc(enlaceWA('Hola Elite Sport, quisiera consultar por una camiseta.'))}" target="_blank" rel="noopener">${ico('whatsapp')}<span><b>¿Dudas? Escríbenos</b><small>Te atendemos por WhatsApp</small></span>${ico('flecha')}</a>
  ${pie()}</div>`;
    activarHero(raiz);
}
export const salirInicio = () => clearInterval(timer);
