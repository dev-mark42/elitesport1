// Bitácora de eventos: cada acción importante queda registrada (solo el ADMIN puede leerla).
import { sb } from './bd.js';

const leer = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

export async function registrarEvento() { /* bitácora desactivada: no se guarda nada en la BD */ }

export async function listarBitacora(limite = 300) {
    const c = await sb(); if (!c) return { data: [], error: { message: 'Sin conexión' } };
    return c.from('bitacora').select('*').order('creado', { ascending: false }).limit(limite);
}
