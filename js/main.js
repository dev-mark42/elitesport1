// Punto de entrada ÚNICO: un solo index.html con tres pantallas (acceso, tienda, panel admin).
// Enrutador por hash:  #/tienda/catalogo  ·  #/admin/ligas  ·  (sin sesión siempre se muestra el acceso)
import { iniciarDispositivo } from '../semana3/02-mobile-first-grid-flexbox/dispositivo.js';
import { inicializarTema } from '../semana1/01-modo-oscuro/tema.js';
import { inicializarAnimaciones } from '../semana2/02-carrusel-zoom-animaciones/animaciones.js';
import { iniciarHidratacion } from '../semana2/01-delegacion-eventos-hidratacion/hidratacion.js';
import { toast } from '../semana1/05-alertas-toast/alertas.js';
import { registrarPWA } from '../pwa/pwa.js';
import { getRol, getUsuario, validarSesion, logout } from './core/auth.js';
import { sb, bdActiva } from './core/bd.js';
import { sincronizarLigas } from './core/almacen.js';
import { cargarAjustes, aplicarMarca } from './core/ajustes.js';
import { REDES } from './core/config.js';
import { iniciarMusica } from './musica.js';
import { iniciarVisor } from './visor.js';

const $ = id => document.getElementById(id);
const PANT = { login: $('pantalla-login'), tienda: $('pantalla-tienda'), admin: $('pantalla-admin') };
const CARGA = { login: () => import('./views/login.js'), tienda: () => import('./views/catalogo.js'), admin: () => import('./views/admin.js') };
const TITULO = { login: 'Elite Sport | Ingresar', tienda: 'Elite Sport | Tienda de camisetas de fútbol', admin: 'Admin | Elite Sport' };
const modulos = {};
let actual = null, ocupado = false;

function destino() {
    const [, p = '', v = ''] = location.hash.split('/'), rol = getRol();
    if (location.hash.startsWith('#/login') && (!rol || getUsuario().invitado)) return { pant: 'login', vista: '' };
    if (!rol) return location.hash.startsWith('#/login') ? { pant: 'login', vista: '' } : { pant: 'tienda', vista: p === 'tienda' ? v : '' };   // entra directo al catálogo; el acceso es opcional
    if (rol === 'admin' || rol === 'empleado') return p === 'tienda' ? { pant: 'tienda', vista: v } : { pant: 'admin', vista: p === 'admin' ? v : '' };
    return { pant: 'tienda', vista: p === 'tienda' ? v : '' };
}

function liberarPantalla() {
    document.querySelectorAll('.modal.show').forEach(el => { try { bootstrap.Modal.getInstance(el)?.dispose(); } catch { } el.classList.remove('show'); el.style.display = 'none'; el.removeAttribute('aria-modal'); });
    document.querySelectorAll('.offcanvas.show').forEach(el => { try { bootstrap.Offcanvas.getInstance(el)?.dispose(); } catch { } el.classList.remove('show'); });
    document.querySelectorAll('.modal-backdrop, .offcanvas-backdrop, .wipe').forEach(el => el.remove());
    document.querySelector('#modalZoom')?.classList.remove('on');
    document.body.classList.remove('modal-open', 'no-scroll');
    document.body.style.removeProperty('overflow'); document.body.style.removeProperty('padding-right');
    document.documentElement.style.removeProperty('overflow');
}

async function mostrar() {
    if (ocupado) return; ocupado = true;
    try {
        const d = destino();
        if (d.pant !== actual) {
            liberarPantalla();
            Object.entries(PANT).forEach(([k, el]) => { el.hidden = k !== d.pant; });
            actual = d.pant; document.title = TITULO[d.pant];
            if (!modulos[d.pant]) modulos[d.pant] = (await CARGA[d.pant]()).default();
            const m = await modulos[d.pant]; await m?.entrar?.();
            window.scrollTo(0, 0);
        }
        const m = await modulos[d.pant];
        if (d.pant === 'login') { if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
        else if (!location.hash.startsWith('#/' + d.pant)) history.replaceState(null, '', '#/' + d.pant);
        if (d.pant !== 'login') m?.mostrarVista?.(d.vista || (d.pant === 'tienda' ? 'inicio' : ''));
    } catch (e) { console.error(e); toast('Ocurrió un error al cargar la pantalla', 'error'); }
    finally { ocupado = false; }
}

// ==========================================
// CONTROL DE ANIMACIONES (Por defecto APAGADAS)
// ==========================================
function iniciarControlAnimaciones() {
    // Por defecto: apagadas en celular/tablet, encendidas en laptop
    const esLaptop = document.documentElement.dataset.dispositivo === 'laptop';
    const guardado = localStorage.getItem('eliteAnimaciones');
    const activadas = guardado === null ? !matchMedia('(prefers-reduced-motion: reduce)').matches : guardado === '1';

    document.body.classList.toggle('animaciones-on', activadas);
    document.body.classList.toggle('animaciones-off', !activadas);

    const btn = $('btnAnimaciones');
    if (btn) {
        const pintar = () => {
            const on = document.body.classList.contains('animaciones-on');
            btn.setAttribute('aria-pressed', String(on));
            btn.textContent = on ? '✨ Animaciones: ON' : '🔇 Animaciones: OFF';
        };
        pintar();

        btn.addEventListener('click', () => {
            const on = !document.body.classList.contains('animaciones-on');
            document.body.classList.toggle('animaciones-on', on);
            document.body.classList.toggle('animaciones-off', !on);
            localStorage.setItem('eliteAnimaciones', on ? '1' : '0');
            pintar();
            toast(on ? 'Animaciones encendidas ✨' : 'Animaciones apagadas 🔇', 'info');
        });
    }
}


async function arrancar() {
    iniciarDispositivo();

    // Control de animaciones (por defecto apagadas en celular/tablet, encendidas en laptop)
    iniciarControlAnimaciones();

    window.irLogin = () => { document.querySelectorAll('.modal.show').forEach(el => bootstrap.Modal.getInstance(el)?.hide()); liberarPantalla(); location.hash = '#/login'; if (getRol()) { actual = null; mostrar(); } };
    window.logout = async () => {
        liberarPantalla(); sessionStorage.setItem('eliteIrLogin', '1');
        try { await logout(); } catch { }
    };
    const esVisitante = () => !getRol() || getUsuario().invitado;
    const ajustarCuenta = () => {
        const v = esVisitante();
        document.querySelectorAll('[data-bs-target="#modalPerfil"]').forEach(b => {
            b.dataset.visitante = v ? '1' : '';
            if (b.classList.contains('btn-neon')) b.innerHTML = v ? '<i class="fa-solid fa-right-to-bracket"></i> Iniciar sesión' : '<i class="fa-solid fa-user"></i> Mi cuenta';
            b.setAttribute('aria-label', v ? 'Iniciar sesión' : 'Mi cuenta');
        });
    };
    document.addEventListener('click', e => { const b = e.target.closest('[data-bs-target="#modalPerfil"]'); if (b && esVisitante()) { e.preventDefault(); e.stopPropagation(); window.irLogin(); } }, true);
    document.addEventListener('auth:cambio', () => setTimeout(ajustarCuenta, 50)); setTimeout(ajustarCuenta, 300); setTimeout(ajustarCuenta, 1500);
    sincronizarLigas();
    inicializarTema();
    inicializarAnimaciones();
    registrarPWA();

    let ultimoAviso = 0;
    document.addEventListener('bd:error', e => { if (Date.now() - ultimoAviso > 4000) { ultimoAviso = Date.now(); toast(e.detail, 'warn'); } });

    // Accesibilidad por teclado
    document.addEventListener('keydown', e => {
        const el = e.target.closest?.('[role="button"]');
        if (el && (e.key === 'Enter' || e.key === ' ') && !e.target.matches('input,textarea,select,button,a')) { e.preventDefault(); el.click(); }
    });

    document.querySelectorAll('.js-tiktok,.js-insta,.js-face').forEach(a => { const u = REDES[a.classList.contains('js-tiktok') ? 'tiktok' : a.classList.contains('js-insta') ? 'instagram' : 'facebook']; if (u) { a.href = u; a.hidden = false; } });
    iniciarMusica(); iniciarVisor();
    aplicarMarca();
    sb().then(() => { const e = $('infoBD'); if (e) e.textContent = bdActiva() ? 'Supabase' : 'sin conexión'; });   // sin esperar: la tienda abre al instante
    cargarAjustes().catch(() => { });
    validarSesion().catch(() => { });

    addEventListener('hashchange', mostrar);
    document.addEventListener('auth:cambio', () => { actual = null; history.replaceState(null, '', location.pathname + location.search + (sessionStorage.getItem('eliteIrLogin') ? '#/login' : '')); sessionStorage.removeItem('eliteIrLogin'); mostrar(); });
    await mostrar();
    iniciarHidratacion();
}
arrancar();
