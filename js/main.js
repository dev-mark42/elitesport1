// Punto de entrada. Arranca SIN pantalla de carga: pinta al instante con lo último guardado y refresca desde la base de datos.
// Los visitantes entran directo al Inicio; para comprar se pide iniciar sesión.
import { S, cargarCache, refrescar, vigilar, producto } from './db.js';
import { logueado, getUsuario, esStaff, logout, validarSesion } from './auth.js';
import { $, $$, esc, ico, toast, normalizarImagen, leerLS, confirmar } from './util.js';
import { favs, toggleFav, traerFavs, limpiarFavs } from './pedido.js';
import { requerirLogin } from './nav.js';
import { inicio, salirInicio } from './views/inicio.js';
import { catalogo, pintarLista, limpiarFiltros } from './views/catalogo.js';
import { contacto } from './views/contacto.js';
import { vistaLogin, acciones as accLogin } from './views/login.js';
import { tarjeta, esqueletos, pie } from './views/comun.js';
import * as Det from './views/detalle.js';
import * as Car from './views/carrito.js';
import { iniciarMusica } from './musica.js';

const app = $('#app');
let clave = '', navegados = 0, snapDet = '', tuvoCache = false;

/* ---------- Marca (nombre, logo, color) desde la base de datos ---------- */
function aplicarMarca() {
    const m = S.ajustes.marca || {}, [a, ...r] = (m.nombre || 'ELITE SPORT').trim().split(/\s+/);
    $$('.js-marca').forEach(e => { e.innerHTML = r.length ? `${esc(a)} <b>${esc(r.join(' '))}</b>` : esc(a); });
    const logo = normalizarImagen(m.logo) || 'assets/img/logo-128.png';
    $$('.js-logo').forEach(i => { if (i.getAttribute('src') !== logo) i.src = logo; });
    let st = $('#estiloMarca'); if (!st) { st = document.createElement('style'); st.id = 'estiloMarca'; document.head.appendChild(st); }
    st.textContent = /^#[0-9a-f]{6}$/i.test(m.acento || '') ? `:root,html[data-tema=claro]{--g:${m.acento};--gtxt:${m.acento}}` : '';
}

/* ---------- Tema ---------- */
function pintarTema() {
    const claro = document.documentElement.dataset.tema === 'claro';
    $$('.js-tema').forEach(b => { b.innerHTML = ico(claro ? 'sol' : 'luna'); });
    $('meta[name=theme-color]').content = claro ? '#eafbef' : '#030705';
}
const alternarTema = () => { const c = document.documentElement.dataset.tema !== 'claro'; document.documentElement.dataset.tema = c ? 'claro' : 'oscuro'; try { localStorage.setItem('es:tema', c ? 'claro' : 'oscuro'); } catch { } pintarTema(); };

/* ---------- Estructura fija: cabecera y barra inferior ---------- */
const NAV = [['inicio', 'Inicio', 'casa'], ['catalogo', 'Catálogo', 'camisa'], ['favoritos', 'Favoritos', 'corazon'], ['contacto', 'Contacto', 'correo']];
function montarShell() {
    $('#top').innerHTML = `<a class="brand" href="#/inicio" aria-label="Elite Sport · Inicio"><img class="js-logo" src="assets/img/logo-128.png" alt="" width="46" height="46"><span class="js-marca">ELITE <b>SPORT</b></span></a>
  <nav class="nav" aria-label="Menú principal">${NAV.map(n => `<a class="pill" data-n="${n[0]}" href="#/${n[0]}">${n[1]}</a>`).join('')}</nav>
  <div class="tools"><button type="button" class="musica" id="btnMusica" aria-label="Música"></button><button type="button" class="btn-ico sig hide" id="btnSig" aria-label="Siguiente canción" title="Siguiente canción">${ico('siguiente')}</button>
    <button type="button" class="btn-ico js-tema dsk" data-a="tema" aria-label="Cambiar tema"></button>
    <button type="button" class="carro" data-a="abrir-carrito" aria-label="Abrir carrito">${ico('carrito')}<span class="carro-t">Carrito</span><span class="cnt js-cart hide">0</span></button>
    <button type="button" class="btn-ico" data-a="menu" aria-label="Mi cuenta" id="btnUser">${ico('usuario')}</button></div>`;
    $('#bnav').innerHTML = NAV.map(n => `<a data-n="${n[0]}" href="#/${n[0]}">${ico(n[2])}${n[1]}</a>`).join('');
    $('#btnMusica').innerHTML = ico('silencio'); pintarTema(); Car.pintarContador();
    const dust = $('.bg-dust'), k = matchMedia('(min-width:992px)').matches ? 22 : 9;
    for (let i = 0; i < k; i++) { const s = document.createElement('i'), t = 3 + Math.random() * 6; s.style.cssText = `left:${Math.random() * 100}%;width:${t}px;height:${t}px;animation-duration:${10 + Math.random() * 16}s;animation-delay:${-Math.random() * 20}s`; dust.appendChild(s); }
}
function marcarNav(seg) { $$('[data-n]').forEach(a => a.classList.toggle('on', a.dataset.n === seg)); }

/* ---------- Favoritos ---------- */
function vistaFavs(r) {
    const l = S.productos.filter(p => favs().includes(p.id));
    r.innerHTML = `<div class="view"><h2 class="sec">${ico('corazon')} Mis favoritos</h2><div class="grid">${!S.listo ? esqueletos(4) : l.length ? l.map((p, i) => tarjeta(p, i, i < 4)).join('') : `<div class="vacio">${ico('corazon')}<h3>Aún no tienes favoritos</h3><p class="sm">Toca el corazón de una camiseta para guardarla.</p><a class="btn btn-neon mt2" href="#/catalogo">Ver catálogo</a></div>`}</div>${pie()}</div>`;
}

/* ---------- Enrutador ---------- */
const TITULO = { inicio: 'Elite Sport | Camisetas de fútbol', catalogo: 'Catálogo | Elite Sport', favoritos: 'Favoritos | Elite Sport', contacto: 'Contacto | Elite Sport', login: 'Ingresar | Elite Sport', admin: 'Panel | Elite Sport' };
const parse = () => { const [, seg = 'inicio', arg = ''] = (location.hash.split('?')[0]).split('/'); return { seg: seg || 'inicio', arg }; };

async function pintar(seg, arg, forzar = false) {
    const k = seg + '/' + (seg === 'admin' ? arg : '');
    if (k === clave && !forzar) return;
    const cambioVista = seg !== clave.split('/')[0];
    clave = k; salirInicio(); document.title = TITULO[seg] || TITULO.inicio; marcarNav(seg);
    $('#bnav').classList.toggle('hide', seg === 'login');
    if (seg === 'catalogo') catalogo(app, arg || (cambioVista ? 'todas' : undefined));
    else if (seg === 'favoritos') vistaFavs(app);
    else if (seg === 'contacto') contacto(app);
    else if (seg === 'login') vistaLogin(app);
    else if (seg === 'admin') { const m = await import('./views/admin.js'); Object.assign(A, m.acciones); await m.admin(app, arg); }
    else inicio(app);
    if (!forzar) window.scrollTo(0, 0);
}

async function ir() {
    let { seg, arg } = parse();
    Car.cerrar(); cerrarMenu(); Car.pintarContador();
    if (seg === 'producto') {
        if (!clave) await pintar('inicio', '');
        Det.mostrarDetalle(+arg); snapDet = JSON.stringify(producto(+arg) || null); navegados++; return;
    }
    Det.ocultarDetalle();
    if (seg === 'favoritos' && requerirLogin({ accion: 'ver-favs' }, 'Inicia sesión para ver tus favoritos')) return;
    if (seg === 'admin' && !esStaff()) { toast('Ingresa con tu cuenta de personal', 'info'); location.hash = '#/login'; return; }
    if (seg === 'login' && logueado()) { location.hash = esStaff() ? '#/admin' : '#/inicio'; return; }
    if (!['inicio', 'catalogo', 'favoritos', 'contacto', 'login', 'admin'].includes(seg)) { seg = 'inicio'; arg = ''; }
    await pintar(seg, arg); navegados++;
}

/** Cuando llegan datos nuevos de la base: redibuja lo visible sin saltos. */
function actualizarVista() {
    aplicarMarca();
    const { seg } = parse(), s = clave.split('/')[0];
    if (s === 'catalogo') pintarLista(app); else if (s === 'inicio' || s === 'favoritos' || s === 'contacto') { const y = scrollY; pintar(s, '', true).then(() => scrollTo(0, y)); }
    if (Det.detalleAbierto()) { const n = JSON.stringify(producto(+parse().arg) || null); if (n !== snapDet) { snapDet = n; Det.dibujarDetalle(); } }
    Car.dibujarCarrito();
}

/* ---------- Instalar como app (PWA) ---------- */
let evInstalar = null;
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
const puedeInstalar = () => !instalada() && (!!evInstalar || esIOS);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); evInstalar = e; barraInstalar(); });
addEventListener('appinstalled', () => { evInstalar = null; $('#barraInst')?.remove(); toast('¡App instalada!'); });
function barraInstalar() {
    if (!puedeInstalar() || $('#barraInst') || leerLS('es:inst-no')) return;
    const b = document.createElement('div'); b.id = 'barraInst'; b.className = 'barra-inst';
    b.innerHTML = `<img src="assets/img/icon-192.png" alt="" width="40" height="40"><span><b>Instala Elite Sport</b><small>Acceso directo en tu pantalla de inicio</small></span><button type="button" class="btn btn-neon btn-sm" data-a="instalar">Instalar</button><button type="button" class="x" data-a="inst-cerrar" aria-label="Cerrar">${ico('cerrar')}</button>`;
    document.body.appendChild(b);
}

/* ---------- Menú de cuenta ---------- */
function abrirMenu() {
    const c = $('#capa-menu'), u = getUsuario();
    c.innerHTML = `<div class="vel" data-a="menu-cerrar"></div><div class="menu" role="dialog" aria-label="Mi cuenta">${u
        ? `<b class="ell" style="display:block">${esc(u.nombre)}</b><small class="t-g ell" style="display:block">${esc(u.email)}</small>${esStaff() ? `<a class="btn btn-neon mt2" href="#/admin" data-a="menu-cerrar">${ico('engranaje')} Panel de administración</a>` : ''}<a class="btn btn-ghost" href="#/favoritos" data-a="menu-cerrar">${ico('corazon')} Mis favoritos</a><button type="button" class="btn btn-ghost" data-a="abrir-carrito">${ico('carrito')} Mi carrito</button>${puedeInstalar() ? `<button type="button" class="btn btn-ghost" data-a="instalar">${ico('descargar')} Instalar la app</button>` : ''}<button type="button" class="btn btn-ghost js-tema-txt" data-a="tema">${ico('luna')} Cambiar tema claro/oscuro</button><button type="button" class="btn btn-del" data-a="salir">${ico('salir')} Cerrar sesión</button>`
        : `<p class="sm t-m">Navegas como invitado. Para hacer pedidos necesitas una cuenta.</p><a class="btn btn-neon mt2" href="#/login" data-a="menu-cerrar">${ico('usuario')} Ingresar / Registrarme</a>${puedeInstalar() ? `<button type="button" class="btn btn-ghost" data-a="instalar">${ico('descargar')} Instalar la app</button>` : ''}<button type="button" class="btn btn-ghost" data-a="tema">${ico('luna')} Cambiar tema claro/oscuro</button>`}</div>`;
    c.classList.add('on');
}
function cerrarMenu() { const c = $('#capa-menu'); c.classList.remove('on'); c.innerHTML = ''; }

/* ---------- Acciones (data-a) ---------- */
const A = {
    ...Det.acciones, ...Car.acciones, ...accLogin,
    tema: alternarTema,
    instalar: async () => {
        cerrarMenu();
        if (evInstalar) { evInstalar.prompt(); const r = await evInstalar.userChoice.catch(() => ({})); if (r.outcome === 'accepted') $('#barraInst')?.remove(); evInstalar = null; }
        else if (esIOS) await confirmar('Toca el botón Compartir (el cuadrado con la flecha hacia arriba) de Safari y elige «Añadir a pantalla de inicio».', { titulo: 'Instalar en iPhone', ok: 'Entendido', cancelar: 'Cerrar' });
    },
    'inst-cerrar': () => { $('#barraInst')?.remove(); try { localStorage.setItem('es:inst-no', '1'); } catch { } },
    menu: () => $('#capa-menu').classList.contains('on') ? cerrarMenu() : abrirMenu(),
    'menu-cerrar': () => cerrarMenu(),
    'abrir-carrito': () => { cerrarMenu(); Car.abrir(); },
    salir: async () => { cerrarMenu(); await logout(); limpiarFavs(); toast('Sesión cerrada', 'info'); location.hash = '#/inicio'; },
    'limpiar-filtros': () => limpiarFiltros(app),
    reintentar: async () => { await refrescar(); actualizarVista(); },
    fav: (el, e) => {
        e.preventDefault(); e.stopPropagation(); const id = +el.dataset.id;
        if (requerirLogin({ accion: 'fav', id }, 'Inicia sesión para guardar favoritos')) return;
        const on = toggleFav(id);
        $$(`.fav[data-id="${id}"]`).forEach(b => { b.classList.toggle('on', on); b.innerHTML = ico(on ? 'corazon' : 'corazonv'); b.setAttribute('aria-pressed', on); });
        toast(on ? 'Añadido a favoritos' : 'Quitado de favoritos', on ? 'ok' : 'info');
        if (clave.startsWith('favoritos')) vistaFavs(app);
    }
};
document.addEventListener('click', e => {
    if (e.target.closest('#lb')) { $('#lb').classList.remove('on'); return; }
    const el = e.target.closest('[data-a]'); if (!el) return;
    const f = A[el.dataset.a]; if (f) f(el, e);
});
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        if ($('#lb').classList.contains('on')) return $('#lb').classList.remove('on');
        if ($('#capa-menu').classList.contains('on')) return cerrarMenu();
        if ($('#capa-car').classList.contains('on')) return Car.cerrar();
        if (Det.detalleAbierto()) return cerrarDetalle();
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-a]')) { e.preventDefault(); e.target.click(); }
});
function cerrarDetalle() { navegados > 1 ? history.back() : location.replace('#/catalogo'); }
document.addEventListener('det:cerrar', cerrarDetalle);
document.addEventListener('abrir:carrito', () => Car.abrir());
document.addEventListener('carrito:cambio', () => Car.dibujarCarrito());
document.addEventListener('cat:cambio', () => { /* la vista se redibuja desde actualizarVista */ });
document.addEventListener('favs:cambio', () => { if (clave.startsWith('favoritos')) vistaFavs(app); });
document.addEventListener('auth:cambio', () => {
    Car.pintarContador(); const u = getUsuario(), b = $('#btnUser'); if (b) b.style.color = u ? 'var(--gtxt)' : '';
    const s = clave.split('/')[0];
    if (!u) { if (s === 'admin' || s === 'favoritos') location.hash = '#/inicio'; }
});
addEventListener('hashchange', ir);
document.addEventListener('dispositivo:cambio', () => { if (clave.startsWith('catalogo')) pintarLista(app); });
matchMedia('(min-width:992px)').addEventListener?.('change', () => { if (clave.startsWith('catalogo')) pintarLista(app); });

/* ---------- Arranque ---------- */
function arrancar() {
    montarShell();
    tuvoCache = cargarCache();
    aplicarMarca();
    document.dispatchEvent(new CustomEvent('auth:cambio'));
    ir();
    refrescar().then(cambio => { if (cambio || !tuvoCache) actualizarVista(); });
    vigilar(actualizarVista);
    const reposo = window.requestIdleCallback || (f => setTimeout(f, 600));
    reposo(() => {
        iniciarMusica($('#btnMusica'), $('#btnSig'));
        if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => { });
        validarSesion().then(traerFavs);
        if (esIOS) setTimeout(barraInstalar, 4000);
    });
}
arrancar();
