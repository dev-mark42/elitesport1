// Edge Function: sube una foto a Dropbox y devuelve el enlace directo.
// El token de Dropbox vive aquí como SECRETO de Supabase; nunca viaja al navegador.
// Solo permite subir a personal (empleado o admin), comprobando su sesión.
//
// Secretos (Supabase → Edge Functions → Secrets, o `supabase secrets set ...`):
//   DROPBOX_REFRESH_TOKEN + DROPBOX_APP_KEY + DROPBOX_APP_SECRET   (recomendado: no caduca)
//   o bien DROPBOX_TOKEN (token de acceso; los nuevos caducan en pocas horas)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function tokenDropbox(): Promise<string> {
  const rt = Deno.env.get('DROPBOX_REFRESH_TOKEN');
  if (!rt) { const t = Deno.env.get('DROPBOX_TOKEN'); if (!t) throw new Error('Dropbox no está configurado en el servidor'); return t; }
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: rt, client_id: Deno.env.get('DROPBOX_APP_KEY') ?? '', client_secret: Deno.env.get('DROPBOX_APP_SECRET') ?? '' }) });
  const j = await r.json(); if (!r.ok) throw new Error('No se pudo renovar el acceso a Dropbox'); return j.access_token;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  try {
    // 1) ¿Quién llama? Debe ser personal del negocio.
    const auth = req.headers.get('Authorization') ?? '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ error: 'Sesión no válida' }, 401);
    const { data: p } = await sb.from('perfiles').select('rol').eq('id', user.id).maybeSingle();
    if (!p || !['admin', 'empleado'].includes(p.rol)) return json({ error: 'Sin permiso para subir fotos' }, 403);

    // 2) Validar el archivo
    const url = new URL(req.url), carpeta = (url.searchParams.get('carpeta') ?? 'productos').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'productos';
    const ext = url.searchParams.get('ext') === 'jpg' ? 'jpg' : 'webp';
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (!bytes.length || bytes.length > 4_000_000) return json({ error: 'La imagen está vacía o pesa más de 4 MB' }, 400);

    // 3) Subir a Dropbox y crear enlace compartido
    const tk = await tokenDropbox(), ruta = `/EliteSport/${carpeta}/${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${ext}`;
    const up = await fetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: { Authorization: `Bearer ${tk}`, 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': JSON.stringify({ path: ruta, mode: 'add', autorename: true, mute: true }) }, body: bytes });
    if (!up.ok) return json({ error: 'Dropbox rechazó la subida: ' + (await up.text()).slice(0, 160) }, 502);
    const subido = await up.json();
    let sh = await fetch('https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings', { method: 'POST', headers: { Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ path: subido.path_lower, settings: { requested_visibility: 'public' } }) });
    let link: string | undefined;
    if (sh.ok) link = (await sh.json()).url;
    else { const l = await fetch('https://api.dropboxapi.com/2/sharing/list_shared_links', { method: 'POST', headers: { Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ path: subido.path_lower, direct_only: true }) }); link = (await l.json()).links?.[0]?.url; }
    if (!link) return json({ error: 'No se pudo crear el enlace de Dropbox' }, 502);
    const u = new URL(link); u.searchParams.delete('dl'); u.searchParams.set('raw', '1');
    return json({ url: u.toString() });
  } catch (e) { return json({ error: (e as Error).message }, 500); }
});
