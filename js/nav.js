// Navegación compartida: acción pendiente (para retomar la compra después de iniciar sesión)
import { toast } from './util.js';
import { logueado } from './auth.js';

const KP = 'es:pendiente';
export const guardarPendiente = p => { try { sessionStorage.setItem(KP, JSON.stringify(p)); } catch { /* modo privado */ } };
export const tomarPendiente = () => { try { const p = JSON.parse(sessionStorage.getItem(KP)); sessionStorage.removeItem(KP); return p; } catch { return null; } };

/** Los invitados solo pueden mirar. Para comprar hay que iniciar sesión o registrarse; luego se retoma lo que quería hacer. */
export function requerirLogin(pendiente = null, msg = 'Inicia sesión o regístrate para hacer tu pedido') {
    if (logueado()) return false;
    if (pendiente) guardarPendiente(pendiente);
    toast(msg, 'info'); location.hash = '#/login';
    return true;
}
export const abrirCarrito = () => document.dispatchEvent(new CustomEvent('abrir:carrito'));
