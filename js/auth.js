// Sesión de usuarios con Supabase Auth. El SDK (~100 KB) se descarga SOLO cuando hace falta (login, panel, favoritos),
// así los visitantes que solo miran el catálogo no pagan ese peso.
import { SUPABASE_URL, SUPABASE_KEY, ADMIN_EMAIL_DOMINIO } from './config.js';
import { guardarLS, leerLS } from './util.js';

const KU = 'es:usuario';
let cliente = null, cargando = null;

export async function sdk() {
    if (cliente) return cliente;
    cargando ??= (async () => {
        let m;
        try { m = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'); }
        catch { m = await import('https://esm.sh/@supabase/supabase-js@2'); }   // respaldo si jsDelivr falla
        cliente = m.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
        return cliente;
    })().catch(e => { cargando = null; throw e; });
    return cargando;
}

export const getUsuario = () => leerLS(KU, null);
export const logueado = () => !!getUsuario();
export const rol = () => getUsuario()?.rol || '';
export const esStaff = () => ['admin', 'empleado'].includes(rol());
export const esAdmin = () => rol() === 'admin';

const TRAD = [['Invalid login credentials', 'Correo o contraseña incorrectos'], ['already registered', 'Ese correo ya está registrado'],
    ['Email not confirmed', 'Confirma tu correo antes de entrar (revisa tu bandeja)'], ['at least 6', 'La contraseña debe tener mínimo 6 caracteres'],
    ['rate limit', 'Demasiados intentos. Espera un momento'], ['Failed to fetch', 'Sin conexión con el servidor'], ['Invalid API key', 'La clave de Supabase no es válida']];
const traducir = m => (TRAD.find(([x]) => (m || '').includes(x)) || [0, m || 'Error inesperado'])[1];
const SIN_RED = { ok: false, msg: 'No hay conexión. Revisa tu internet e intenta de nuevo.' };

async function perfil(c, user) {
    const { data, error } = await c.from('perfiles').select('nombre,rol,telefono').eq('id', user.id).maybeSingle();
    if (error) return { error: error.message };
    return { nombre: data?.nombre || user.user_metadata?.nombre || user.email, rol: data?.rol || 'cliente', tel: data?.telefono || user.user_metadata?.telefono || '' };
}
function guardarSesion(user, p) {
    const u = { id: user.id, nombre: p.nombre, email: user.email, tel: p.tel || '', rol: p.rol };
    guardarLS(KU, u); document.dispatchEvent(new CustomEvent('auth:cambio')); return u;
}

export async function registrar({ nombre, email, tel, pass }) {
    email = email.trim().toLowerCase();
    try {
        const c = await sdk();
        const { data, error } = await c.auth.signUp({ email, password: pass, options: { data: { nombre: nombre.trim(), telefono: tel }, emailRedirectTo: new URL('./confirmado.html', location.href).href } });
        if (error) return { ok: false, msg: traducir(error.message) };
        if (data.user && data.user.identities && !data.user.identities.length) return { ok: false, msg: 'Ese correo ya está registrado' };
        if (!data.session) return { ok: true, pendiente: true, msg: 'Cuenta creada. Revisa tu correo para confirmarla y luego ingresa.' };
        const p = await perfil(c, data.user);
        return { ok: true, u: guardarSesion(data.user, p.error ? { nombre: nombre.trim(), rol: 'cliente', tel } : p) };
    } catch { return SIN_RED; }
}

export async function login(user, pass, { personal = false } = {}) {
    let email = user.trim().toLowerCase();
    if (personal && !email.includes('@')) email += ADMIN_EMAIL_DOMINIO;
    try {
        const c = await sdk();
        const { data, error } = await c.auth.signInWithPassword({ email, password: pass });
        if (error) return { ok: false, msg: traducir(error.message) };
        const p = await perfil(c, data.user);
        if (p.error) { await c.auth.signOut().catch(() => { }); return { ok: false, msg: 'Error de base de datos: ' + p.error + ' (¿ejecutaste actualizar_base_de_datos.sql?)' }; }
        if (personal && !['admin', 'empleado'].includes(p.rol)) { await c.auth.signOut().catch(() => { }); return { ok: false, msg: 'Esta cuenta no tiene permisos de administrador ni de empleado' }; }
        return { ok: true, u: guardarSesion(data.user, p) };
    } catch { return SIN_RED; }
}

/** Con una sesión guardada, comprueba en segundo plano que siga vigente y que el rol no haya cambiado. */
export async function validarSesion() {
    if (!getUsuario()) return;
    try {
        const c = await sdk();
        const { data: { session } } = await c.auth.getSession();
        if (!session) { localStorage.removeItem(KU); document.dispatchEvent(new CustomEvent('auth:cambio')); return; }
        const p = await perfil(c, session.user);
        if (!p.error && p.rol !== rol()) guardarSesion(session.user, p);
    } catch { /* sin red: se mantiene la sesión guardada */ }
}

export async function logout() {
    const tenia = !!getUsuario();
    localStorage.removeItem(KU);
    try { if (tenia || cliente) { const c = await sdk(); await Promise.race([c.auth.signOut({ scope: 'local' }), new Promise(r => setTimeout(r, 1500))]); } } catch { /* da igual */ }
    document.dispatchEvent(new CustomEvent('auth:cambio'));
}
