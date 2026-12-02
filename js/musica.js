// Música de fondo. Fuentes (sin base de datos):
//  1) assets/musica/musica.json, ya sea ["a.mp3"] o [{name, artist, url, cover}]
//  2) detección automática: musica.mp3, musica1.mp3, musica2.mp3 … (solo copia el archivo a assets/musica/)
const DIR = 'assets/musica/';
const existe = async u => { try { const r = await fetch(u, { method: 'HEAD', cache: 'no-cache' }); return r.ok; } catch { return false; } };
async function lista() {
    const out = [], ya = new Set(), poner = (u, n) => { if (u && !ya.has(u)) { ya.add(u); out.push({ url: u, name: n || u.split('/').pop() }); } };
    try { const j = await (await fetch(DIR + 'musica.json', { cache: 'no-cache' })).json();
        (Array.isArray(j) ? j : []).forEach(x => typeof x === 'string' ? poner(x.includes('/') ? x : DIR + x) : poner(x.url ? (x.url.includes('/') ? x.url : DIR + x.url) : '', x.name)); } catch { }
    const nombres = ['musica.mp3', ...Array.from({ length: 30 }, (_, i) => `musica${i + 1}.mp3`)];
    const ok = await Promise.all(nombres.map(n => existe(DIR + n)));
    nombres.forEach((n, i) => ok[i] && poner(DIR + n));
    const real = await Promise.all(out.map(async x => (await existe(x.url)) ? x : null));
    return real.filter(Boolean);
}
export async function iniciarMusica() {
    const b = document.createElement('button'); b.className = 'btn-musica'; b.type = 'button'; b.setAttribute('aria-label', 'Activar o quitar la música');
    document.body.appendChild(b);
    const l = await lista(); let i = 0, quiere = localStorage.getItem('eliteMusOff') !== '1';
    const a = new Audio(); a.volume = .5; a.preload = 'auto';
    const poner = () => { a.src = l[i].url; a.loop = l.length === 1; b.title = l[i].name; };
    const pintar = () => { const on = !a.paused; b.innerHTML = on ? '<span>🎵</span><small>Música</small>' : '<span>🔇</span><small>Música</small>'; b.classList.toggle('on', on); };
    if (!l.length) { b.innerHTML = '<span>🔇</span><small>Sin música</small>'; b.onclick = () => alert('Copia tus mp3 en assets/musica/ (musica.mp3, musica1.mp3, musica2.mp3 …)'); return; }
    poner();
    a.onended = () => { i = (i + 1) % l.length; poner(); a.play().catch(() => { }); };
    a.onerror = () => { if (l.length > 1) { i = (i + 1) % l.length; poner(); a.play().catch(() => { }); } };
    a.onplay = a.onpause = pintar;
    b.onclick = e => { e.stopPropagation(); if (a.paused) { quiere = true; localStorage.removeItem('eliteMusOff'); a.play().catch(() => { }); } else { quiere = false; localStorage.setItem('eliteMusOff', '1'); a.pause(); } };
    pintar();
    // Intenta sonar al cargar; si el navegador lo bloquea, empieza con el primer toque en cualquier parte.
    if (quiere) a.play().catch(() => {
        const arrancar = () => { if (quiere && a.paused) a.play().catch(() => { }); };
        ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, arrancar, { once: true, passive: true }));
    });
}
