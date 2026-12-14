// Música de fondo local. Las canciones se listan en assets/audio/playlist.json (solo copia el .mp3 y añade una línea).
//  - 1 canción  → se repite sin fin.   - 2 o más → suenan como un mix con fundido suave y vuelve a empezar.
// Solo suena mientras el visitante está en el sitio: si cambia de pestaña, minimiza o sale de la app, se pausa; al volver continúa.
// Si el visitante la silencia, NO vuelve a sonar hasta que él mismo la active.
import { ico, toast } from './util.js';

const VOL = 0.32, KM = 'es:musica';
let lista = [{ archivo: 'musica.mp3', titulo: 'Estadio' }, { archivo: 'musica2.mp3', titulo: 'Tarde de Clásico' }], malos = new Set(), audio, i = 0, quiere = true, roto = false, fade = null, btn, sig;
try { quiere = localStorage.getItem(KM) !== 'off'; } catch { /* privado */ }

const sonando = () => audio && !audio.paused && !audio.ended;
function pintar() {
    if (!btn) return; const on = sonando();
    btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on));
    btn.innerHTML = on ? '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' : ico('silencio');
    const t = lista[i]?.titulo || 'Música'; btn.title = on ? `Sonando: ${t} · toca para silenciar` : 'Activar música'; btn.setAttribute('aria-label', on ? 'Silenciar música' : 'Activar música');
    if (sig) sig.classList.toggle('hide', roto || lista.length - malos.size < 2);
}
function suave(hasta, ms = 1200) {
    clearInterval(fade); const d = hasta - audio.volume, pasos = Math.max(1, ms / 60);
    fade = setInterval(() => { audio.volume = Math.min(1, Math.max(0, audio.volume + d / pasos)); if (Math.abs(audio.volume - hasta) <= Math.abs(d / pasos) + .001) { audio.volume = hasta; clearInterval(fade); } }, 60);
}
const cargar = n => { i = (n + lista.length) % lista.length; audio.src = 'assets/audio/' + lista[i].archivo; };
const reproducir = () => audio.play().catch(() => false);

async function leerLista() {
    try { const r = await fetch('assets/audio/playlist.json', { cache: 'no-cache' }); if (r.ok) { const j = await r.json(), l = (j.canciones || []).filter(c => c && /^[\w\-. ()]+\.(mp3|m4a|ogg|wav)$/i.test(c.archivo)); if (l.length) lista = l; } } catch { /* usa la canción por defecto */ }
}
const mezcla = () => lista.length - malos.size > 1;
/** Índice de la siguiente canción que sí existe (salta las que no se encuentran) */
const proxima = (desde = i) => { for (let k = 1; k <= lista.length; k++) { const n = (desde + k) % lista.length; if (!malos.has(n)) return n; } return -1; };

export async function iniciarMusica(boton, botonSig) {
    btn = boton; sig = botonSig; await leerLista();
    audio = new Audio(); audio.preload = 'none'; audio.volume = VOL; audio.loop = !mezcla(); cargar(0); pintar();
    audio.addEventListener('ended', () => { const n = proxima(); if (n < 0) return; cargar(n); if (quiere && !document.hidden) reproducir(); });
    audio.addEventListener('timeupdate', () => { if (mezcla() && audio.duration && audio.duration - audio.currentTime < 1.5 && audio.volume > .05) suave(0, 1400); });
    audio.addEventListener('playing', () => { if (mezcla()) { audio.volume = 0; suave(VOL); } pintar(); });
    audio.addEventListener('pause', pintar);
    audio.addEventListener('error', () => {
        // Si el archivo no existe o no se puede reproducir, salta automáticamente al siguiente .mp3
        console.warn('No se pudo cargar la canción:', lista[i]?.archivo); malos.add(i);
        const n = proxima(); audio.loop = !mezcla();
        if (n < 0) { roto = true; btn.classList.add('hide'); sig?.classList.add('hide'); return; }
        cargar(n); if (quiere && !document.hidden) reproducir(); pintar();
    });

    // Los navegadores bloquean el sonido automático: si no deja, empieza con el primer toque del visitante.
    const evs = ['pointerdown', 'keydown', 'touchstart'], primer = () => { evs.forEach(e => removeEventListener(e, primer, true)); if (quiere && !document.hidden && !roto) reproducir(); };
    if (quiere) reproducir().then(ok => { if (ok === false) evs.forEach(e => addEventListener(e, primer, { capture: true, passive: true })); });
    pintar();

    btn.addEventListener('click', e => {
        e.stopPropagation();
        if (sonando()) { quiere = false; try { localStorage.setItem(KM, 'off'); } catch { } audio.pause(); toast('Música silenciada', 'info'); }
        else { quiere = true; try { localStorage.setItem(KM, 'on'); } catch { } reproducir().then(ok => { if (ok === false) toast('Tu navegador bloqueó el sonido. Toca de nuevo.', 'warn'); }); }
        pintar();
    });
    sig?.addEventListener('click', e => {
        e.stopPropagation(); const n = proxima(); if (n < 0) return;
        quiere = true; try { localStorage.setItem(KM, 'on'); } catch { }
        cargar(n); reproducir().then(ok => { if (ok === false) toast('Toca de nuevo para activar el sonido', 'warn'); }); toast('♪ ' + (lista[n].titulo || 'Siguiente canción'), 'info'); pintar();
    });

    // Solo suena con el visitante en el sitio
    const pausar = () => { if (audio && !audio.paused) audio.pause(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); else if (quiere && !roto) reproducir(); });
    addEventListener('pagehide', pausar); addEventListener('freeze', pausar);
    addEventListener('pageshow', () => { if (quiere && !document.hidden && !roto) reproducir(); });
}
