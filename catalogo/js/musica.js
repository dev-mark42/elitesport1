// Música de fondo local con botón para silenciar.
// Para agregar más canciones: copia los .mp3 a assets/audio/ y añade su ruta a PLAYLIST.
//  - 1 canción  → se repite sin fin.
//  - 2 o más    → suenan una tras otra como un mix (con fundido suave) y vuelve a empezar.
import { ico, toast } from './util.js';

export const PLAYLIST = ['assets/audio/musica.mp3'];
const VOL = 0.35, KM = 'es:musica';
let audio, i = 0, quiere = localStorage.getItem(KM) !== 'off', roto = false, fade = null;

const pintar = btn => {
    const sonando = audio && !audio.paused;
    btn.innerHTML = ico(sonando ? 'vol' : 'silencio');
    btn.setAttribute('aria-pressed', String(!!sonando));
    btn.setAttribute('aria-label', sonando ? 'Silenciar música' : 'Activar música'); btn.title = sonando ? 'Silenciar música' : 'Activar música';
};
function suave(a, hasta, ms = 1200) {
    clearInterval(fade); const d = hasta - a.volume, pasos = Math.max(1, ms / 60);
    fade = setInterval(() => { a.volume = Math.min(1, Math.max(0, a.volume + d / pasos)); if (Math.abs(a.volume - hasta) < Math.abs(d / pasos) + .001) { a.volume = hasta; clearInterval(fade); } }, 60);
}
function cargar(n) { i = (n + PLAYLIST.length) % PLAYLIST.length; audio.src = PLAYLIST[i]; }

export function iniciarMusica(btn) {
    if (!PLAYLIST.length) { btn.classList.add('hide'); return; }
    audio = new Audio(); audio.preload = 'none'; audio.volume = VOL;
    audio.loop = PLAYLIST.length === 1;
    cargar(0);
    audio.addEventListener('ended', () => { cargar(i + 1); audio.play().catch(() => { }); });
    audio.addEventListener('timeupdate', () => { if (PLAYLIST.length > 1 && audio.duration && audio.duration - audio.currentTime < 1.5 && audio.volume > .05) suave(audio, 0, 1400); });
    audio.addEventListener('playing', () => { if (PLAYLIST.length > 1) { audio.volume = 0; suave(audio, VOL); } pintar(btn); });
    audio.addEventListener('pause', () => pintar(btn));
    audio.addEventListener('error', () => { if (roto) return; roto = true; btn.classList.add('hide'); console.warn('No se encontró el archivo de música:', PLAYLIST[i]); });
    pintar(btn);

    const arrancar = () => { if (!quiere || roto) return; audio.play().catch(() => { }); };
    // Los navegadores bloquean el sonido automático: si no deja, empieza con el primer toque del visitante.
    const primerToque = () => { ['pointerdown', 'keydown', 'touchstart'].forEach(ev => removeEventListener(ev, primerToque, true)); arrancar(); };
    if (quiere) audio.play().catch(() => { ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, primerToque, { capture: true, passive: true })); });

    btn.addEventListener('click', e => {
        e.stopPropagation();
        if (audio.paused) { quiere = true; localStorage.setItem(KM, 'on'); audio.play().catch(() => toast('Tu navegador bloqueó el sonido. Toca de nuevo.', 'warn')); }
        else { quiere = false; localStorage.setItem(KM, 'off'); audio.pause(); }
        pintar(btn);
    });
    // Respeta al visitante: en segundo plano se pausa y al volver continúa
    document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); else if (quiere && !roto) audio.play().catch(() => { }); });
}
