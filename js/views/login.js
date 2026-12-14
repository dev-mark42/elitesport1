// Ingresar / Registrarme / Personal. Tras entrar se retoma lo que el cliente quería hacer (agregar al carrito, etc.)
import { esc, ico, toast } from '../util.js';
import { login, registrar } from '../auth.js';
import { tomarPendiente } from '../nav.js';
import { agregar, toggleFav, traerFavs } from '../pedido.js';
import { abrirCarrito } from '../nav.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const campoPass = (id, ph = 'Mínimo 6 caracteres', ac = 'current-password') => `<div class="pw"><input id="${id}" type="password" class="campo" autocomplete="${ac}" placeholder="${ph}" maxlength="40"><button type="button" class="ojo" data-a="ojo" aria-label="Mostrar contraseña">${ico('ojo')}</button></div>`;

function despues(u) {
    traerFavs();
    if (['admin', 'empleado'].includes(u.rol)) { location.hash = '#/admin'; return; }
    const p = tomarPendiente();
    if (p?.accion === 'add') { const r = agregar(p.id, p.sel); toast(r.ok ? 'Producto agregado a tu carrito' : r.msg, r.ok ? 'ok' : 'warn'); location.hash = '#/inicio'; setTimeout(abrirCarrito, 350); }
    else if (p?.accion === 'carrito') { location.hash = '#/inicio'; setTimeout(abrirCarrito, 350); }
    else if (p?.accion === 'fav') { toggleFav(p.id); location.hash = '#/producto/' + p.id; }
    else location.hash = '#/inicio';
    toast(`¡Bienvenido, ${u.nombre.split(' ')[0]}!`, 'info');
}

export function vistaLogin(raiz) {
    raiz.innerHTML = `<div class="view log">
  <section class="log-h"><div class="lg-stripes" aria-hidden="true"></div><img class="lg-logo" src="assets/img/logo-128.png" alt="" width="64" height="64"><h1 class="glitch" data-t="Viste la pasión">Viste<br>la <span>pasión</span></h1><p class="t-m mt2">Tu cuenta es opcional: puedes pedir sin registrarte. Con cuenta guardas tus favoritos y tus datos.</p><a class="btn btn-ghost mt2" href="#/inicio">${ico('izq')} Volver a la tienda</a></section>
  <div class="lg-card"><section class="card-g pad"><div class="tabs" role="tablist"><button type="button" class="on" role="tab" data-f="fIn">Ingresar</button><button type="button" role="tab" data-f="fReg">Registrarme</button></div>
    <form id="fIn" novalidate><div class="fld"><label class="lbl" for="lE">Correo</label><input id="lE" type="email" class="campo" autocomplete="email" placeholder="tucorreo@ejemplo.com" maxlength="80"></div><div class="fld"><label class="lbl" for="lP">Contraseña</label>${campoPass('lP')}</div><button class="btn btn-neon btn-lg w100">Entrar</button></form>
    <form id="fReg" class="hide" novalidate><div class="fld"><label class="lbl" for="rN">Nombre completo</label><input id="rN" class="campo" autocomplete="name" maxlength="40" placeholder="Tu nombre"></div><div class="fld"><label class="lbl" for="rE">Correo</label><input id="rE" type="email" class="campo" autocomplete="email" maxlength="80" placeholder="tucorreo@ejemplo.com"></div><div class="fld"><label class="lbl" for="rT">Celular (opcional)</label><input id="rT" class="campo" inputmode="numeric" autocomplete="tel" maxlength="8" placeholder="71234567"></div><div class="fld"><label class="lbl" for="rP">Contraseña</label>${campoPass('rP', 'Mínimo 6 caracteres', 'new-password')}</div><div class="fld"><label class="lbl" for="rP2">Repetir contraseña</label>${campoPass('rP2', 'Repite tu contraseña', 'new-password')}</div><button class="btn btn-neon btn-lg w100">Crear cuenta</button></form>
    <form id="fAd" class="hide" novalidate><p class="t-m sm mb2">Acceso solo para el equipo de Elite Sport.</p><div class="fld"><label class="lbl" for="aU">Correo</label><input id="aU" type="email" class="campo" autocomplete="username" maxlength="80" placeholder="correo@ejemplo.com"></div><div class="fld"><label class="lbl" for="aP">Contraseña</label>${campoPass('aP', 'Contraseña')}</div><button class="btn btn-neon btn-lg w100">Entrar al panel</button></form><p class="tc mt2"><button type="button" class="lnk" id="verAd">Acceso del personal</button></p></section></div></div>`;
    const $ = s => raiz.querySelector(s);
    raiz.addEventListener('click', e => {
        const t = e.target.closest('.tabs [data-f]');
        if (t) { raiz.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b === t)); ['fIn', 'fReg'].forEach(f => $('#' + f).classList.toggle('hide', f !== t.dataset.f)); }
    });
    $('#verAd').addEventListener('click', () => { const ver = $('#fAd').classList.contains('hide'); ['fIn', 'fReg'].forEach(f => $('#' + f).classList.toggle('hide', ver)); $('#fAd').classList.toggle('hide', !ver); $('.tabs').classList.toggle('hide', ver); $('#verAd').textContent = ver ? 'Volver al ingreso de clientes' : 'Acceso del personal'; });
    const enviar = async (form, fn) => {
        const b = form.querySelector('.btn'), txt = b.textContent; b.disabled = true; b.textContent = 'Un momento…';
        const r = await fn(); b.disabled = false; b.textContent = txt;
        if (!r.ok) { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); return toast(r.msg, 'error'); }
        if (r.pendiente) { toast(r.msg, 'info'); $('.tabs button').click(); return; }
        despues(r.u);
    };
    $('#fIn').addEventListener('submit', e => { e.preventDefault();
        if (!EMAIL.test($('#lE').value.trim())) return toast('Escribe un correo válido', 'warn'); if ($('#lP').value.length < 6) return toast('La contraseña tiene mínimo 6 caracteres', 'warn');
        enviar(e.target, () => login($('#lE').value, $('#lP').value)); });
    $('#fReg').addEventListener('submit', e => { e.preventDefault();
        const n = $('#rN').value.trim(), t = $('#rT').value.trim();
        if (n.length < 3) return toast('Escribe tu nombre completo', 'warn'); if (!EMAIL.test($('#rE').value.trim())) return toast('Correo no válido', 'warn');
        if (t && !/^[67]\d{7}$/.test(t)) return toast('Celular boliviano de 8 dígitos (ej. 71234567)', 'warn');
        if ($('#rP').value.length < 6) return toast('La contraseña tiene mínimo 6 caracteres', 'warn'); if ($('#rP').value !== $('#rP2').value) return toast('Las contraseñas no coinciden', 'warn');
        enviar(e.target, () => registrar({ nombre: n, email: $('#rE').value, tel: t, pass: $('#rP').value })); });
    $('#fAd').addEventListener('submit', e => { e.preventDefault();
        if (!EMAIL.test($('#aU').value.trim()) || !$('#aP').value) return toast('Escribe tu correo y contraseña', 'warn');
        enviar(e.target, () => login($('#aU').value, $('#aP').value, { personal: true })); });
}
export const acciones = {
    ojo: el => { const i = el.parentElement.querySelector('input'), v = i.type === 'password'; i.type = v ? 'text' : 'password'; el.innerHTML = ico(v ? 'ojoNo' : 'ojo'); }
};
