// Panel de administración (mismo diseño en celular y PC). Todo se guarda EN la base de datos y se vuelve a leer de ella,
// por eso lo que subas desde el celular aparece igual en la laptop.
import { S, refrescar, producto } from '../db.js';
import { sdk, esAdmin, logout, registrarEvento } from '../auth.js';
import { esc, bs, ico, img, normalizarImagen, toast, confirmar } from '../util.js';
import { TALLAS, RED_INFO, FUNCION_DROPBOX } from '../config.js';
import { ligaIco } from './comun.js';

// admin = bitácora, usuarios y tienda (su función principal; el catálogo también puede tocarlo si quiere). empleado = catálogo.
const TABS = [['bitacora', 'Bitácora', 'historial', 'a'], ['usuarios', 'Usuarios', 'usuarios', 'a'], ['tienda', 'Tienda y redes', 'paleta', 'a'], ['productos', 'Productos', 'caja'], ['ligas', 'Ligas', 'bandera'], ['carrusel', 'Carrusel', 'imagenes']];
let raiz, vista = 'productos', ed = { id: null, fotos: [] }, edLiga = null, imgLiga = '', imgSlide = '', usuarios = [];
const $ = s => raiz.querySelector(s);
const slug = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '') || 'liga' + Date.now();

async function cli() {
    const c = await sdk(), { data: { session } } = await c.auth.getSession();
    if (!session) { toast('Tu sesión venció. Ingresa de nuevo.', 'warn'); await logout(); location.hash = '#/login'; throw new Error('sin sesión'); }
    return c;
}
const falla = (e, extra = '') => { console.error(e); toast((e.message || String(e)) + extra, 'error'); };
const permiso = m => /row-level|permission|policy/i.test(m || '') ? ' — tu cuenta no tiene permiso (revisa que ejecutaste actualizar_base_de_datos.sql y tu rol)' : '';

/** Sube la foto a Dropbox mediante una función segura de Supabase (el token de Dropbox vive allí, nunca en el sitio).
 *  Antes la reduce a WebP (~100-150 KB) para que cargue rápido. Devuelve el enlace de Dropbox; en la base solo se guarda ese texto. */
async function subirFoto(file, carpeta) {
    if (!file.type.startsWith('image/')) throw new Error('El archivo debe ser una imagen');
    const bmp = await createImageBitmap(file).catch(() => null); if (!bmp) throw new Error('No se pudo leer la imagen');
    const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    let blob = await new Promise(r => cv.toBlob(r, 'image/webp', .82)); if (!blob || blob.type !== 'image/webp') blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', .84));
    const c = await cli(), { data: { session } } = await c.auth.getSession(), ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    let r; try { r = await fetch(`${FUNCION_DROPBOX}?carpeta=${encodeURIComponent(carpeta)}&ext=${ext}`, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': blob.type }, body: blob }); }
    catch { throw new Error('No hay conexión con el servicio de subida'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 404) throw new Error('La función «subir-dropbox» aún no está publicada en Supabase (mira el README, paso 3). Mientras tanto pega enlaces de Dropbox.');
    if (!r.ok || !j.url) throw new Error(j.error || 'No se pudo subir la foto a Dropbox');
    return j.url;
}
const elegirArchivos = (multiple, alElegir) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = multiple; i.onchange = () => alElegir([...i.files]); i.click(); };

/* ====================== PRODUCTOS ====================== */
const pintarFotos = () => {
    $('#fotos').innerHTML = ed.fotos.map((u, i) => `<div class="foto">${img(u, { w: 160, alt: 'Foto ' + (i + 1) })}${i ? `<button type="button" class="fm" data-a="ad-foto-main" data-i="${i}" title="Hacer principal" aria-label="Hacer principal">${ico('arriba')}</button>` : '<span class="fp">PRINCIPAL</span>'}<button type="button" class="fx" data-a="ad-foto-del" data-i="${i}" aria-label="Quitar foto">${ico('cerrar')}</button></div>`).join('') || '<p class="ayuda" style="grid-column:1/-1">Aún no hay fotos.</p>';
};
function formProducto() {
    return `<form id="fP" class="card-g pad" novalidate><h3 class="disp" id="fPt" style="font-size:1.5rem;margin-bottom:12px">Nuevo producto</h3>
  <div class="fld"><label class="lbl" for="pT">Nombre</label><input id="pT" class="campo" maxlength="70" placeholder="Ej. Camiseta Real Madrid Local"></div>
  <div class="flex gap2"><div class="fld grow"><label class="lbl" for="pQ2">Equipo</label><input id="pQ2" class="campo" maxlength="40" list="equipos" placeholder="Ej. Real Madrid"><datalist id="equipos">${[...new Set(S.productos.map(p => p.equipo).filter(Boolean))].map(e => `<option value="${esc(e)}">`).join('')}</datalist></div><div class="fld grow"><label class="lbl" for="pCo">Color</label><input id="pCo" class="campo" maxlength="20" list="colores" placeholder="Ej. Blanco"><datalist id="colores">${['Blanco', 'Negro', 'Rojo', 'Azul', 'Celeste', 'Verde', 'Amarillo', 'Naranja', 'Morado', 'Rosado', 'Gris', 'Vino', 'Dorado'].map(c => `<option>${c}</option>`).join('')}</datalist></div></div>
  <div class="flex gap2"><div class="fld grow"><label class="lbl" for="pP">Precio (Bs)</label><input id="pP" type="number" inputmode="decimal" min="1" class="campo" placeholder="380"></div><div class="fld grow"><label class="lbl" for="pA">Antes (opcional)</label><input id="pA" type="number" inputmode="decimal" min="0" class="campo" placeholder="450"></div><div class="fld grow"><label class="lbl" for="pS">Stock</label><input id="pS" type="number" inputmode="numeric" min="0" class="campo" placeholder="15"></div></div>
  <div class="flex gap2"><div class="fld grow"><label class="lbl" for="pL">Liga</label><select id="pL" class="campo">${Object.entries(S.ligas).map(([k, l]) => `<option value="${esc(k)}">${esc(l.n)}</option>`).join('')}</select></div><div class="fld grow"><label class="lbl" for="pE">Temporada</label><input id="pE" class="campo" list="temps" value="2025/26"><datalist id="temps"><option>2024/25</option><option>2025/26</option><option>2026/27</option><option>Retro</option></datalist></div></div>
  ${Object.entries(TALLAS).map(([g, l]) => `<div class="fld"><span class="lbl">Tallas · ${g}</span><div class="sz">${l.map(t => `<label><input type="checkbox" name="talla" value="${t}"><span>${t}</span></label>`).join('')}</div></div>`).join('')}
  <div class="fld"><span class="lbl">Fotos (la primera es la principal · hasta 8)</span><div class="fotos" id="fotos"></div>
    <textarea id="pU" class="campo" rows="2" placeholder="Pega aquí los enlaces de Dropbox (uno por línea)"></textarea>
    <div class="flex gap2 mt1"><button type="button" class="btn btn-ghost btn-sm grow" data-a="ad-urls">${ico('enlace')} Agregar enlaces</button><button type="button" class="btn btn-ghost btn-sm grow" data-a="ad-subir">${ico('subir')} Subir desde galería</button></div>
    <p class="ayuda">Dropbox: en la foto elige «Compartir → Copiar enlace» y pégalo; se convierte solo. «Subir desde galería» reduce la foto, la guarda en tu Dropbox y en la base solo queda el enlace.</p></div>
  <div class="fld"><label class="lbl" for="pD">Descripción</label><textarea id="pD" class="campo" rows="3" maxlength="400" placeholder="Detalles de la camiseta..."></textarea></div>
  <button class="btn btn-neon btn-lg w100" id="pG">Guardar producto</button><button type="button" class="btn btn-ghost w100 mt1 hide" data-a="ad-cancel">Cancelar edición</button></form>`;
}
function listaProductos() {
    const q = ($('#pQ')?.value || '').toLowerCase().trim(), lg = $('#pF')?.value || 'todas';
    const l = S.productos.filter(p => p.titulo.toLowerCase().includes(q) && (lg === 'todas' || p.liga === lg));
    $('#pLista').innerHTML = l.map(p => `<div class="ai" data-id="${p.id}">${img(p.imagenes[0], { w: 140, alt: p.titulo, titulo: p.titulo })}
    <div class="grow"><b class="ell" style="display:block">${esc(p.titulo)}</b><small class="t-m">${ligaIco(p.liga, 14)} ${esc(S.ligas[p.liga]?.n || p.liga)} · ${bs(p.precio)}</small><div class="step" style="margin:4px 0 0"><button type="button" data-a="ad-stock" data-id="${p.id}" data-d="-1" aria-label="Menos stock">${ico('menos')}</button><b style="color:${p.stock > 3 ? 'var(--gtxt)' : 'var(--rojo)'}" title="Stock">${p.stock}</b><button type="button" data-a="ad-stock" data-id="${p.id}" data-d="1" aria-label="Más stock">${ico('mas')}</button></div></div>
    <div class="acc"><button type="button" class="btn-ico" data-a="ad-edit" data-id="${p.id}" aria-label="Editar">${ico('editar')}</button><button type="button" class="btn-ico btn-del" data-a="ad-del" data-id="${p.id}" aria-label="Eliminar">${ico('basura')}</button></div></div>`).join('') || '<p class="t-m tc" style="padding:30px 0">No hay productos. Crea el primero.</p>';
}
function resetProducto() {
    ed = { id: null, fotos: [] }; $('#fP').reset(); $('#fPt').textContent = 'Nuevo producto'; $('#pG').textContent = 'Guardar producto'; $('[data-a="ad-cancel"]').classList.add('hide'); pintarFotos();
}
function vProductos() {
    $('#cont').innerHTML = `<div class="ag dos">${formProducto()}<div><div class="flex gap2 wrap mb2"><input id="pQ" class="campo grow" placeholder="Buscar..." aria-label="Buscar producto"><select id="pF" class="campo" style="width:auto" aria-label="Filtrar por liga"><option value="todas">Todas las ligas</option>${Object.entries(S.ligas).map(([k, l]) => `<option value="${esc(k)}">${esc(l.n)}</option>`).join('')}</select></div><div class="alist" id="pLista"></div></div></div>`;
    pintarFotos(); listaProductos();
    $('#pQ').addEventListener('input', listaProductos); $('#pF').addEventListener('change', listaProductos);
    $('#fP').addEventListener('submit', async e => {
        e.preventDefault();
        const titulo = $('#pT').value.trim(), precio = Number($('#pP').value), stock = Number($('#pS').value || 0), tallas = [...raiz.querySelectorAll('[name=talla]:checked')].map(i => i.value);
        if (titulo.length < 3) return toast('Escribe el nombre del producto', 'warn'); if (!(precio > 0)) return toast('Escribe un precio válido', 'warn');
        if (!tallas.length) return toast('Marca al menos una talla', 'warn'); if (!$('#pL').value) return toast('Primero crea una liga', 'warn');
        const fila = { id: ed.id || Date.now(), titulo, precio, precio_anterior: Number($('#pA').value) || null, stock: Math.max(0, Math.floor(stock)), liga: $('#pL').value, temporada: $('#pE').value.trim(), equipo: $('#pQ2').value.trim(), color: $('#pCo').value.trim(), tallas,
            imagen: ed.fotos[0] || '', imagenes: ed.fotos.map(url => ({ url, desc: '' })), descripcion: $('#pD').value.trim() };
        const b = $('#pG'); b.disabled = true;
        try {
            const c = await cli(); let r = await c.from('productos').upsert(fila);
            if (r.error && /precio_anterior|equipo|color/.test(r.error.message)) throw new Error('Falta ejecutar actualizar_base_de_datos.sql en Supabase (columnas nuevas)');
            if (r.error) throw new Error(r.error.message + permiso(r.error.message));
            registrarEvento(ed.id ? 'producto_editado' : 'producto_creado', `${titulo} · ${bs(precio)} · stock ${fila.stock}`); toast(ed.id ? 'Producto actualizado' : 'Producto guardado'); await recargar(); resetProducto();
        } catch (er) { if (er.message !== 'sin sesión') falla(er); } finally { b.disabled = false; }
    });
}

/* ====================== LIGAS ====================== */
function vLigas() {
    $('#cont').innerHTML = `<div class="ag dos"><form id="fL" class="card-g pad" novalidate><h3 class="disp" id="fLt" style="font-size:1.5rem;margin-bottom:12px">Nueva liga</h3>
  <div class="fld"><label class="lbl" for="lN">Nombre</label><input id="lN" class="campo" maxlength="30" placeholder="Ej. Ligue 1"></div>
  <div class="fld"><span class="lbl">Logo</span><input id="lU" class="campo" placeholder="Enlace de Dropbox / https" autocomplete="off"><button type="button" class="btn btn-ghost btn-sm w100 mt1" data-a="ad-liga-subir">${ico('subir')} Subir desde galería</button><div class="ai mt1" id="lV" style="justify-content:center;min-height:70px"><span class="t-m sm">Vista previa</span></div></div>
  <button class="btn btn-neon btn-lg w100">Guardar liga</button><button type="button" class="btn btn-ghost w100 mt1 hide" data-a="ad-liga-cancel">Cancelar edición</button></form>
  <div class="alist">${Object.entries(S.ligas).map(([k, l]) => `<div class="ai">${img(l.logo, { w: 100, alt: '', titulo: l.n, cls: 'lgo' })}<div class="grow"><b>${esc(l.n)}</b><div class="t-m xs">${S.productos.filter(p => p.liga === k).length} productos</div></div><div class="acc"><button type="button" class="btn-ico" data-a="ad-liga-edit" data-k="${esc(k)}" aria-label="Editar">${ico('editar')}</button><button type="button" class="btn-ico btn-del" data-a="ad-liga-del" data-k="${esc(k)}" aria-label="Eliminar">${ico('basura')}</button></div></div>`).join('') || '<p class="t-m">No hay ligas.</p>'}</div></div>`;
    const prev = () => { const u = $('#lU').value; $('#lV').innerHTML = normalizarImagen(u) ? img(u, { w: 120, alt: 'Vista previa', cls: 'lgo' }) : '<span class="t-m sm">Vista previa</span>'; };
    $('#lU').addEventListener('input', prev); edLiga = null; imgLiga = '';
    $('#fL').addEventListener('submit', async e => {
        e.preventDefault(); const n = $('#lN').value.trim(); if (n.length < 2) return toast('Escribe el nombre de la liga', 'warn');
        const logo = $('#lU').value.trim(); if (logo && !normalizarImagen(logo)) return toast('El enlace del logo no es válido', 'warn');
        const clave = edLiga || slug(n); if (!edLiga && S.ligas[clave]) return toast('Ya existe una liga con ese nombre', 'warn');
        try { const c = await cli(); const r = await c.from('ligas').upsert({ clave, nombre: n, logo, orden: edLiga ? Object.keys(S.ligas).indexOf(clave) : Object.keys(S.ligas).length }); if (r.error) throw new Error(r.error.message + permiso(r.error.message)); registrarEvento('liga_guardada', n); toast('Liga guardada'); await recargar(); } catch (er) { if (er.message !== 'sin sesión') falla(er); }
    });
}

/* ====================== CARRUSEL ====================== */
function vCarrusel() {
    $('#cont').innerHTML = `<div class="ag dos"><form id="fC" class="card-g pad" novalidate><h3 class="disp" style="font-size:1.5rem;margin-bottom:12px">Agregar anuncio</h3>
  <div class="fld"><span class="lbl">Imagen horizontal</span><input id="cU" class="campo" placeholder="Enlace de Dropbox / https" autocomplete="off"><button type="button" class="btn btn-ghost btn-sm w100 mt1" data-a="ad-slide-subir">${ico('subir')} Subir desde galería</button></div>
  <div class="flex gap2"><div class="fld grow" style="flex:2"><label class="lbl" for="cT">Título</label><input id="cT" class="campo" maxlength="40"></div><div class="fld grow"><label class="lbl" for="cB">Etiqueta</label><input id="cB" class="campo" maxlength="20" placeholder="OFERTA"></div></div>
  <div class="fld"><label class="lbl" for="cX">Texto</label><input id="cX" class="campo" maxlength="100"></div><button class="btn btn-neon btn-lg w100">Agregar</button></form>
  <div class="alist">${S.carrusel.map((s, i) => `<div class="ai">${img(s.img, { w: 160, alt: '', titulo: s.titulo })}<div class="grow"><b class="ell" style="display:block">${esc(s.titulo)}</b><small class="t-m">${esc(s.badge)}</small></div><div class="acc"><button type="button" class="btn-ico" data-a="ad-slide-mover" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Subir">${ico('arriba')}</button><button type="button" class="btn-ico" data-a="ad-slide-mover" data-i="${i}" data-d="1" ${i < S.carrusel.length - 1 ? '' : 'disabled'} aria-label="Bajar">${ico('abajo')}</button><button type="button" class="btn-ico btn-del" data-a="ad-slide-del" data-i="${i}" aria-label="Eliminar">${ico('basura')}</button></div></div>`).join('') || '<p class="t-m">Sin anuncios.</p>'}</div></div>`;
    $('#fC').addEventListener('submit', async e => {
        e.preventDefault(); const t = $('#cT').value.trim(), u = $('#cU').value.trim(); if (t.length < 3) return toast('Escribe un título', 'warn'); if (u && !normalizarImagen(u)) return toast('El enlace de la imagen no es válido', 'warn');
        try { const c = await cli(); const r = await c.from('carrusel').insert({ orden: S.carrusel.length, img: u, badge: $('#cB').value.trim(), titulo: t, texto: $('#cX').value.trim() }); if (r.error) throw new Error(r.error.message + permiso(r.error.message)); toast('Anuncio agregado'); await recargar(); } catch (er) { if (er.message !== 'sin sesión') falla(er); }
    });
}

/* ====================== TIENDA (solo admin) ====================== */
function vTienda() {
    const m = S.ajustes.marca, t = S.ajustes.tienda, r = S.ajustes.redes;
    $('#cont').innerHTML = `<form id="fT" class="ag" style="max-width:760px" novalidate><div class="card-g pad"><h3 class="disp" style="font-size:1.5rem;margin-bottom:12px">Marca y datos</h3>
  <div class="fld"><label class="lbl" for="tN">Nombre de la tienda</label><input id="tN" class="campo" maxlength="30" value="${esc(m.nombre || 'ELITE SPORT')}"></div>
  <div class="fld"><label class="lbl" for="tL">Logo (enlace, opcional)</label><input id="tL" class="campo" value="${esc(m.logo || '')}" placeholder="Enlace de Dropbox / https"></div>
  <div class="flex gap2 wrap"><div class="fld"><label class="lbl" for="tA">Color de acento</label><input id="tA" type="color" class="campo" style="width:70px;padding:4px" value="${/^#[0-9a-f]{6}$/i.test(m.acento || '') ? m.acento : '#00ff66'}"></div><div class="fld grow"><label class="lbl" for="tC">Ciudad / dirección</label><input id="tC" class="campo" maxlength="80" value="${esc(t.ciudad || 'La Paz, Bolivia')}"></div></div>
  <div class="fld"><label class="lbl" for="tH">Horario</label><input id="tH" class="campo" maxlength="80" value="${esc(t.horario || 'Lun a Sáb · 9:00 a 20:00')}"></div></div>
  <div class="card-g pad"><h3 class="disp" style="font-size:1.5rem;margin-bottom:12px">Redes sociales</h3><p class="ayuda mb2">Pega el enlace completo de cada perfil. Las que dejes vacías no se muestran.</p>
  ${Object.entries(RED_INFO).map(([k, v]) => `<div class="fld"><label class="lbl" for="r_${k}">${v.n}</label><input id="r_${k}" class="campo" inputmode="url" placeholder="https://..." value="${esc(r[k] || '')}"></div>`).join('')}
  <button class="btn btn-neon btn-lg w100">Guardar</button></div></form>`;
    $('#fT').addEventListener('submit', async e => {
        e.preventDefault(); const redes = {};
        for (const k of Object.keys(RED_INFO)) { const v = $('#r_' + k).value.trim(); if (v && !/^https?:\/\//i.test(v)) return toast(`El enlace de ${RED_INFO[k].n} debe empezar con https://`, 'warn'); redes[k] = v; }
        const f = (clave, valor) => ({ clave, valor, actualizado: new Date().toISOString() });
        try { const c = await cli(); const r = await c.from('ajustes').upsert([f('marca', { nombre: $('#tN').value.trim() || 'ELITE SPORT', logo: $('#tL').value.trim(), acento: $('#tA').value }), f('tienda', { ciudad: $('#tC').value.trim(), horario: $('#tH').value.trim() }), f('redes', redes)]);
            if (r.error) throw new Error(r.error.message + permiso(r.error.message)); registrarEvento('tienda_actualizada', 'Marca, contacto y redes'); toast('Guardado. Se ve en todos los equipos.'); await recargar(false); } catch (er) { if (er.message !== 'sin sesión') falla(er); }
    });
}

/* ====================== USUARIOS (solo admin) ====================== */
async function vUsuarios() {
    $('#cont').innerHTML = '<div class="tc" style="padding:30px"><span class="spin"></span></div>';
    try {
        const c = await cli(), { data, error } = await c.from('perfiles').select('id,nombre,email,rol,creado').order('creado', { ascending: false }).limit(300);
        if (error) throw new Error(error.message + permiso(error.message)); usuarios = data || [];
        $('#cont').innerHTML = `<div class="card-g pad"><p class="t-m sm mb2">Para crear un empleado: que la persona se registre en la tienda y aquí cámbiale el rol a «Empleado» (puede gestionar productos, ligas y carrusel).</p><div class="tw"><table class="tabla"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th></tr></thead><tbody>${usuarios.map(u => `<tr><td data-l="Nombre">${esc(u.nombre || '—')}</td><td data-l="Correo">${esc(u.email || '')}</td><td data-l="Rol"><select class="campo" style="width:auto;padding:.3rem .5rem" data-uid="${u.id}" aria-label="Rol de ${esc(u.nombre)}">${['cliente', 'empleado', 'admin'].map(r => `<option ${u.rol === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div></div>`;
        $('#cont').querySelectorAll('select[data-uid]').forEach(s => s.addEventListener('change', async () => {
            if (!await confirmar(`¿Cambiar el rol a «${s.value}»?`, { titulo: 'Cambiar rol' })) { await vUsuarios(); return; }
            const r = await c.from('perfiles').update({ rol: s.value }).eq('id', s.dataset.uid); r.error ? falla(r.error, permiso(r.error.message)) : (registrarEvento('rol_cambiado', `${s.closest('tr').children[1].textContent} → ${s.value}`), toast('Rol actualizado'));
        }));
    } catch (er) { if (er.message !== 'sin sesión') { $('#cont').innerHTML = `<p class="t-m">No se pudo leer: ${esc(er.message)}</p>`; } }
}


/* ====================== BITÁCORA (solo admin) ====================== */
let bit = [], bitMax = 60;
const ACC = { ingreso: 'Ingresó', salida: 'Salió', registro: 'Se registró', pedido_whatsapp: 'Pedido a WhatsApp', producto_creado: 'Creó producto', producto_editado: 'Editó producto', producto_eliminado: 'Eliminó producto', liga_guardada: 'Guardó liga', tienda_actualizada: 'Cambió la tienda', rol_cambiado: 'Cambió un rol' };
const fecha = f => new Date(f).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });
function pintarBit() {
    const f = $('#bF').value, q = $('#bQ').value.toLowerCase().trim();
    const l = bit.filter(b => (!f || b.accion === f) && (!q || `${b.usuario_nombre} ${b.usuario_email} ${b.detalle}`.toLowerCase().includes(q)));
    $('#bInfo').textContent = `${l.length} evento${l.length === 1 ? '' : 's'} · ${new Set(bit.filter(b => b.accion === 'ingreso').map(b => b.usuario_email)).size} personas han ingresado`;
    $('#bTab').innerHTML = l.slice(0, bitMax).map(b => `<tr><td data-l="Cuándo" class="xs" style="white-space:nowrap">${fecha(b.creado)}</td><td data-l="Quién"><span><b class="sm">${esc(b.usuario_nombre || '—')}</b><div class="xs t-m">${esc(b.usuario_email || '')}</div></span></td><td data-l="Rol"><span class="tg">${esc(b.rol || '')}</span></td><td data-l="Acción" class="sm">${esc(ACC[b.accion] || b.accion)}</td><td data-l="Detalle" class="xs t-m">${esc(b.detalle || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="t-m tc">Sin eventos todavía</td></tr>';
    $('#bMas').classList.toggle('hide', l.length <= bitMax);
}
async function vBitacora() {
    $('#cont').innerHTML = `<div class="card-g pad"><div class="flex gap2 wrap mb2"><select id="bF" class="campo" style="width:auto" aria-label="Filtrar"><option value="">Todas las acciones</option>${Object.entries(ACC).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><input id="bQ" class="campo grow" placeholder="Buscar persona o detalle" aria-label="Buscar"><button type="button" class="btn btn-ghost btn-sm" data-a="ad-bit-recargar">${ico('recargar')}</button><button type="button" class="btn btn-ghost btn-sm" data-a="ad-bit-csv">${ico('descargar')} CSV</button></div><p class="ayuda mb2" id="bInfo">Cargando…</p><div class="tw"><table class="tabla"><thead><tr><th>Cuándo</th><th>Quién</th><th>Rol</th><th>Acción</th><th>Detalle</th></tr></thead><tbody id="bTab"></tbody></table></div><button type="button" class="btn btn-ghost w100 mt2 hide" id="bMas">Ver más</button></div>`;
    $('#bF').addEventListener('change', pintarBit); $('#bQ').addEventListener('input', pintarBit); $('#bMas').addEventListener('click', () => { bitMax += 100; pintarBit(); });
    try {
        const c = await cli(), { data, error } = await c.from('bitacora').select('*').order('creado', { ascending: false }).limit(1500);
        if (error) throw new Error(error.message + permiso(error.message)); bit = data || []; bitMax = 60; pintarBit();
    } catch (er) { if (er.message !== 'sin sesión') { $('#bInfo').textContent = 'No se pudo leer: ' + er.message; } }
}

/* ====================== Estructura ====================== */
async function recargar(redibujar = true) {
    await refrescar(); document.dispatchEvent(new CustomEvent('cat:cambio'));
    estado(); if (redibujar) pintarVista();
}
function estado() {
    const e = $('#est'); if (!e) return;
    e.className = 'estado' + (S.error ? ' mal' : ''); e.innerHTML = S.error ? '<i></i> Sin conexión con la base de datos' : `<i></i> Conectado a la base de datos · ${S.productos.length} productos · ${Object.keys(S.ligas).length} ligas · ${S.carrusel.length} anuncios`;
}
function pintarVista() {
    raiz.querySelectorAll('.atabs a').forEach(a => a.classList.toggle('on', a.dataset.v === vista));
    ({ bitacora: vBitacora, productos: vProductos, ligas: vLigas, carrusel: vCarrusel, tienda: vTienda, usuarios: vUsuarios }[vista] || vProductos)();
}
export async function admin(r, v) {
    raiz = r; const ok = TABS.filter(t => t[3] !== 'a' || esAdmin()).map(t => t[0]); vista = ok.includes(v) ? v : (esAdmin() ? 'bitacora' : 'productos');
    raiz.innerHTML = `<div class="view"><div class="flex ac jb wrap gap2 mb2"><h2 class="sec grow" style="margin:0">${ico('engranaje')} Panel ${esAdmin() ? 'del administrador' : 'del empleado'}</h2><a class="btn btn-ghost btn-sm" href="#/inicio">${ico('tienda')} Ver tienda</a></div>
  <nav class="atabs" aria-label="Secciones del panel">${TABS.filter(t => ok.includes(t[0])).map(t => `<a class="chip" data-v="${t[0]}" href="#/admin/${t[0]}">${ico(t[2])} ${t[1]}</a>`).join('')}</nav>
  <div class="estado" id="est"><span class="spin"></span> Leyendo la base de datos…</div><div id="cont"></div></div>`;
    await refrescar(); estado(); pintarVista();
}
export const redibujarAdmin = () => { if (raiz?.isConnected && vista !== 'usuarios') { estado(); } };

export const acciones = {
    'ad-bit-recargar': () => vBitacora(),
    'ad-bit-csv': () => {
        const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, f = ['Fecha', 'Nombre', 'Correo', 'Rol', 'Acción', 'Detalle'];
        const t = [f, ...bit.map(b => [b.creado, b.usuario_nombre, b.usuario_email, b.rol, ACC[b.accion] || b.accion, b.detalle])].map(r => r.map(q).join(',')).join('\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = 'bitacora.csv'; a.click(); URL.revokeObjectURL(a.href);
    },
    'ad-urls': () => {
        const ls = $('#pU').value.split(/[\s,]+/).filter(Boolean), bad = [];
        for (const l of ls) { const u = normalizarImagen(l); if (!u) bad.push(l); else if (ed.fotos.length < 8 && !ed.fotos.includes(u)) ed.fotos.push(u); }
        $('#pU').value = bad.join('\n'); pintarFotos(); if (bad.length) toast(`${bad.length} enlace(s) no válidos (deben empezar con https://)`, 'warn');
    },
    'ad-subir': () => elegirArchivos(true, async fs => {
        for (const f of fs.slice(0, 8 - ed.fotos.length)) { try { toast('Subiendo ' + f.name + '…', 'info'); ed.fotos.push(await subirFoto(f, 'productos')); pintarFotos(); } catch (e) { falla(e); } }
    }),
    'ad-foto-del': el => { ed.fotos.splice(+el.dataset.i, 1); pintarFotos(); },
    'ad-foto-main': el => { const [f] = ed.fotos.splice(+el.dataset.i, 1); ed.fotos.unshift(f); pintarFotos(); },
    'ad-edit': el => {
        const p = producto(+el.dataset.id); if (!p) return; ed = { id: p.id, fotos: [...p.imagenes] };
        $('#pT').value = p.titulo; $('#pP').value = p.precio; $('#pA').value = p.anterior || ''; $('#pS').value = p.stock; $('#pL').value = p.liga; $('#pE').value = p.temporada; $('#pQ2').value = p.equipo; $('#pCo').value = p.color; $('#pD').value = p.descripcion;
        raiz.querySelectorAll('[name=talla]').forEach(i => { i.checked = p.tallas.includes(i.value); });
        $('#fPt').textContent = 'Editando producto'; $('#pG').textContent = 'Guardar cambios'; $('[data-a="ad-cancel"]').classList.remove('hide'); pintarFotos(); $('#fP').scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    'ad-cancel': () => resetProducto(),
    'ad-del': async el => {
        const p = producto(+el.dataset.id); if (!p || !await confirmar(`Se eliminará «${p.titulo}» para todos.`, { titulo: 'Eliminar producto', ok: 'Eliminar' })) return;
        try { const c = await cli(), r = await c.from('productos').delete().eq('id', p.id); if (r.error) throw new Error(r.error.message + permiso(r.error.message)); registrarEvento('producto_eliminado', p.titulo); toast('Producto eliminado', 'info'); await recargar(); } catch (e) { if (e.message !== 'sin sesión') falla(e); }
    },
    'ad-stock': async el => {
        const p = producto(+el.dataset.id); if (!p) return; const n = Math.max(0, p.stock + +el.dataset.d); if (n === p.stock) return;
        try { const c = await cli(), r = await c.from('productos').update({ stock: n }).eq('id', p.id); if (r.error) throw new Error(r.error.message + permiso(r.error.message)); p.stock = n; await recargar(); } catch (e) { if (e.message !== 'sin sesión') falla(e); }
    },
    'ad-liga-subir': () => elegirArchivos(false, async ([f]) => { if (!f) return; try { toast('Subiendo logo…', 'info'); $('#lU').value = await subirFoto(f, 'ligas'); $('#lU').dispatchEvent(new Event('input')); } catch (e) { falla(e); } }),
    'ad-liga-edit': el => { const k = el.dataset.k, l = S.ligas[k]; edLiga = k; $('#lN').value = l.n; $('#lU').value = l.logo || ''; $('#lU').dispatchEvent(new Event('input')); $('#fLt').textContent = 'Editando liga'; $('[data-a="ad-liga-cancel"]').classList.remove('hide'); $('#fL').scrollIntoView({ behavior: 'smooth' }); },
    'ad-liga-cancel': () => vLigas(),
    'ad-liga-del': async el => {
        const k = el.dataset.k, n = S.productos.filter(p => p.liga === k).length;
        if (!await confirmar(n ? `Hay ${n} producto(s) en esta liga; seguirán existiendo pero sin liga visible.` : 'Se eliminará la liga.', { titulo: 'Eliminar liga', ok: 'Eliminar' })) return;
        try { const c = await cli(), r = await c.from('ligas').delete().eq('clave', k); if (r.error) throw new Error(r.error.message + permiso(r.error.message)); toast('Liga eliminada', 'info'); await recargar(); } catch (e) { if (e.message !== 'sin sesión') falla(e); }
    },
    'ad-slide-subir': () => elegirArchivos(false, async ([f]) => { if (!f) return; try { toast('Subiendo imagen…', 'info'); $('#cU').value = await subirFoto(f, 'carrusel'); } catch (e) { falla(e); } }),
    'ad-slide-del': async el => {
        const s = S.carrusel[+el.dataset.i]; if (!s || !await confirmar('Se eliminará este anuncio.', { titulo: 'Eliminar anuncio', ok: 'Eliminar' })) return;
        try { const c = await cli(), r = await c.from('carrusel').delete().eq('id', s.id); if (r.error) throw new Error(r.error.message + permiso(r.error.message)); await recargar(); } catch (e) { if (e.message !== 'sin sesión') falla(e); }
    },
    'ad-slide-mover': async el => {
        const i = +el.dataset.i, j = i + +el.dataset.d, l = [...S.carrusel]; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]];
        try { const c = await cli(); const rs = await Promise.all(l.map((s, k) => c.from('carrusel').update({ orden: k }).eq('id', s.id))); const er = rs.find(r => r.error); if (er) throw new Error(er.error.message + permiso(er.error.message)); await recargar(); } catch (e) { if (e.message !== 'sin sesión') falla(e); }
    }
};
