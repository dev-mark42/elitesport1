// Música de fondo: lee assets/musica/musica.json (["a.mp3","b.mp3"]). 1 pista = bucle infinito; varias = una tras otra en bucle.
export async function iniciarMusica() {
    let l = []; try { l = await (await fetch('assets/musica/musica.json', { cache: 'no-cache' })).json(); } catch { }
    const a = new Audio(); const hay = l.length > 0, b = document.createElement('button'); let i = +localStorage.getItem('eliteMusI') || 0; if (i >= l.length) i = 0;
    if (hay) a.src = 'assets/musica/' + l[i]; a.loop = l.length === 1; a.volume = .5;
    a.onended = () => { i = (i + 1) % l.length; a.src = 'assets/musica/' + l[i]; a.play(); };
    b.className = 'btn-musica'; b.setAttribute('aria-label', 'Música de fondo'); b.textContent = '🔇';
    b.onclick = () => { if (!hay) { alert('Agrega tus mp3 en assets/musica/ y sus nombres en musica.json'); return; } if (a.paused) { a.play().catch(() => { }); b.textContent = '🎵'; b.classList.add('on'); } else { a.pause(); b.textContent = '🔇'; b.classList.remove('on'); } };
    document.body.appendChild(b);
}
