-- ======================================================================
-- Elite Sport · Base de datos (versión catálogo + WhatsApp)
-- Supabase → SQL Editor → New query → pega TODO → Run.
-- Se puede ejecutar varias veces y NO borra productos, ligas ni usuarios.
-- Sirve tanto para una base nueva como para la que ya tenías.
-- ======================================================================

-- 1) Tablas del catálogo ------------------------------------------------
create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text, email text, telefono text, rol text not null default 'cliente',
  creado timestamptz not null default now());
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('cliente','empleado','admin','sistema'));

create table if not exists public.ligas (clave text primary key, nombre text not null, logo text default '', orden int default 0);
create table if not exists public.productos (
  id bigint primary key, titulo text not null, precio numeric not null default 0, stock int not null default 0,
  liga text not null, temporada text default '2025/26', tallas text[] default '{S,M}',
  imagen text default '', descripcion text default '', fecha_creacion text, creado timestamptz not null default now());
alter table public.productos add column if not exists imagenes jsonb not null default '[]'::jsonb;
alter table public.productos add column if not exists precio_anterior numeric;          -- precio tachado (opcional)
alter table public.productos add column if not exists equipo text default '';            -- NUEVO: para filtrar por equipo
alter table public.productos add column if not exists color text default '';             -- NUEVO: para filtrar por color
create table if not exists public.carrusel (
  id bigint generated always as identity primary key, orden int not null default 0,
  img text default '', video text default '', badge text default '', titulo text not null, texto text default '');
create table if not exists public.favoritos (
  usuario_id uuid not null references auth.users(id) on delete cascade, producto_id bigint not null, primary key (usuario_id, producto_id));
create table if not exists public.bitacora (
  id bigint generated always as identity primary key,
  usuario_id uuid, usuario_email text, usuario_nombre text, rol text, accion text not null, detalle text,
  creado timestamptz not null default now());
alter table public.bitacora add column if not exists usuario_nombre text;
create index if not exists bitacora_creado_idx on public.bitacora (creado desc);
create table if not exists public.ajustes (clave text primary key, valor jsonb not null default '{}'::jsonb, actualizado timestamptz default now());

-- 2) Perfil automático al registrarse -----------------------------------
create or replace function public.nuevo_usuario() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre, email, telefono)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email,'@',1)), new.email, new.raw_user_meta_data->>'telefono')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.nuevo_usuario();

create or replace function public.rol_actual() returns text language sql security definer set search_path = public stable as $$ select rol from public.perfiles where id = auth.uid() $$;
create or replace function public.es_admin()    returns boolean language sql security definer set search_path = public stable as $$ select coalesce(public.rol_actual() = 'admin', false) $$;
create or replace function public.es_personal() returns boolean language sql security definer set search_path = public stable as $$ select coalesce(public.rol_actual() in ('empleado','admin'), false) $$;

-- 3) Pagos: ya no existen. Se quitan sus disparadores para que nada toque el stock ------
drop trigger if exists al_pagar_pedido on public.pedidos;
drop trigger if exists al_recibir_pago on public.pagos_recibidos;
drop trigger if exists pedidos_validar_antes_insertar on public.pedidos;
drop trigger if exists pedidos_reservar_stock on public.pedidos;
drop trigger if exists pedidos_liberar_stock on public.pedidos;
drop function if exists public.descontar_stock();
drop function if exists public.conciliar_pago();
drop function if exists public.validar_pedido_y_reservar_stock();
drop function if exists public.reservar_stock_pedido();
drop function if exists public.liberar_stock_pedido();
drop function if exists public.expirar_pedidos();
drop function if exists public.cancelar_pedido_propio(bigint);
drop function if exists public.registrar_comprobante_pedido(bigint,text,text);
do $$ begin if exists (select 1 from pg_extension where extname='pg_cron') then perform cron.unschedule('elite-expirar-pedidos'); end if; exception when others then null; end $$;
-- Opcional (borra el historial de pedidos y pagos antiguos; quita el "--" de las dos líneas para ejecutarlo):
-- drop table if exists public.pagos_recibidos;
-- drop table if exists public.pedidos;

-- 4) Seguridad (RLS) ----------------------------------------------------
alter table public.perfiles enable row level security; alter table public.ligas enable row level security;
alter table public.productos enable row level security; alter table public.carrusel enable row level security;
alter table public.favoritos enable row level security; alter table public.ajustes enable row level security;
alter table public.bitacora enable row level security;

-- Catálogo: lo ve cualquiera (también sin cuenta). Lo modifica el personal (empleado Y admin).
do $$ declare t text; begin
  foreach t in array array['ligas','productos','carrusel'] loop
    execute format('drop policy if exists "leer_%1$s" on public.%1$s', t);
    execute format('drop policy if exists "admin_%1$s" on public.%1$s', t);
    execute format('drop policy if exists "empleado_%1$s" on public.%1$s', t);
    execute format('drop policy if exists "personal_%1$s" on public.%1$s', t);
    execute format('create policy "leer_%1$s" on public.%1$s for select using (true)', t);
    execute format('create policy "personal_%1$s" on public.%1$s for all to authenticated using (public.es_personal()) with check (public.es_personal())', t);
  end loop;
end $$;

drop policy if exists "ajustes_leer" on public.ajustes; drop policy if exists "ajustes_admin" on public.ajustes;
create policy "ajustes_leer" on public.ajustes for select using (true);
create policy "ajustes_admin" on public.ajustes for all to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "perfil_propio_ver" on public.perfiles; drop policy if exists "perfil_admin" on public.perfiles;
create policy "perfil_propio_ver" on public.perfiles for select to authenticated using (auth.uid() = id);
create policy "perfil_admin" on public.perfiles for all to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "favoritos_propios" on public.favoritos;
create policy "favoritos_propios" on public.favoritos for all to authenticated using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

-- Bitácora: cada persona solo puede escribir SUS propios eventos; solo el ADMIN puede leerlos.
drop policy if exists "bitacora_insertar" on public.bitacora; drop policy if exists "bitacora_ver" on public.bitacora;
create policy "bitacora_insertar" on public.bitacora for insert to authenticated with check (usuario_id = auth.uid());
create policy "bitacora_ver" on public.bitacora for select to authenticated using (public.es_admin());

-- 5) Las fotos NO van a la base: viven en Dropbox (la base solo guarda el enlace).
--    Si antes subiste fotos al almacén de Supabase, quita permisos de escritura del bucket:
drop policy if exists "img_subir" on storage.objects; drop policy if exists "img_borrar" on storage.objects;

-- 6) Datos iniciales (solo si faltan) -------------------------------------
insert into public.ligas (clave, nombre, logo, orden) values
 ('laliga','La Liga','assets/img/ligas/laliga.png',0), ('premier','Premier League','assets/img/ligas/premier.png',1),
 ('seriea','Serie A','assets/img/ligas/seriea.png',2), ('bundesliga','Bundesliga','assets/img/ligas/bundesliga.png',3),
 ('argentina','Liga Argentina','assets/img/ligas/argentina.png',4) on conflict (clave) do nothing;
insert into public.ajustes (clave, valor) values
 ('marca',  '{"nombre":"ELITE SPORT","logo":"","acento":""}'),
 ('tienda', '{"ciudad":"La Paz, Bolivia","horario":"Lun a Sáb · 9:00 a 20:00"}'),
 ('redes',  '{"facebook":"","instagram":"","tiktok":"","youtube":""}') on conflict (clave) do nothing;
