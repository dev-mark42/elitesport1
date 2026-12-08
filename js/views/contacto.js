// Contacto + nosotros en una sola pantalla; el formulario abre WhatsApp
import { S } from '../db.js';
import { esc, ico, toast } from '../util.js';
import { WHATSAPP } from '../config.js';
import { enlaceWA, abrirWA } from '../pedido.js';
import { redesHTML } from './comun.js';

export function contacto(raiz) {
    const t = S.ajustes.tienda || {}, n = WHATSAPP;
    raiz.innerHTML = `<div class="view"><h2 class="sec">${ico('correo')} Contacto</h2>
  <div class="g2"><form id="fC" class="card-g pad" novalidate><div class="fld"><label class="lbl" for="cN">Nombre</label><input id="cN" class="campo" maxlength="40" placeholder="Tu nombre" autocomplete="name"></div>
    <div class="fld"><label class="lbl" for="cM">Mensaje</label><textarea id="cM" class="campo" rows="4" maxlength="300" placeholder="Cuéntanos qué camiseta buscas..."></textarea></div>
    <button class="btn btn-wa btn-lg w100">${ico('whatsapp')} Enviar por WhatsApp</button></form>
  <div class="card-g pad"><h3 class="disp" style="font-size:1.5rem">Elite Sport</h3><p class="t-m sm mb2">Camisetas de fútbol de las mejores ligas, con envíos a todo Bolivia.</p>
    <ul class="info sm"><li>${ico('ubicacion')}<span>${esc(t.ciudad || 'La Paz, Bolivia')}</span></li><li>${ico('reloj')}<span>${esc(t.horario || 'Lun a Sáb · 9:00 a 20:00')}</span></li><li>${ico('telefono')}<span>+${n.slice(0, 3)} ${n.slice(3)}</span></li></ul>
    <a class="btn btn-wa w100" href="${esc(enlaceWA('Hola Elite Sport'))}" target="_blank" rel="noopener">${ico('whatsapp')} WhatsApp directo</a>
    ${redesHTML() ? `<p class="lbl mt3">Síguenos</p>${redesHTML()}` : ''}</div></div></div>`;
    raiz.querySelector('#fC').addEventListener('submit', e => {
        e.preventDefault(); const nom = raiz.querySelector('#cN').value.trim(), m = raiz.querySelector('#cM').value.trim();
        if (nom.length < 2) return toast('Escribe tu nombre', 'warn'); if (m.length < 5) return toast('Escribe tu mensaje', 'warn');
        abrirWA(`Hola Elite Sport, soy ${nom}. ${m}`); e.target.reset();
    });
}
