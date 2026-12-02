-- ======================================================================
-- Elite Sport · Esquema LIVIANO (solo lo que usa la tienda). Se puede ejecutar varias veces.
-- Tablas: perfiles (usuarios/roles), ligas, productos (solo texto + enlaces de fotos),
--         carrusel, favoritos, ajustes. SIN pedidos, pagos QR, bitácora ni Storage.
-- ======================================================================
-- 1) PERFILES y ROLES: cliente · empleado · admin · sistema (rol técnico reservado) -------------
create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text, email text, telefono text,
  rol text not null default 'cliente',
  creado timestamptz not null default now()
);
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('cliente','empleado','admin','sistema'));

create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre, email, telefono)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email,'@',1)), new.email, new.raw_user_meta_data->>'telefono')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.nuevo_usuario();

create or replace function public.rol_actual() returns text language sql security definer set search_path = public stable as
$$ select rol from public.perfiles where id = auth.uid() $$;
create or replace function public.es_admin()    returns boolean language sql security definer set search_path = public stable as $$ select coalesce(public.rol_actual() = 'admin', false) $$;
create or replace function public.es_empleado() returns boolean language sql security definer set search_path = public stable as $$ select coalesce(public.rol_actual() = 'empleado', false) $$;
create or replace function public.es_personal() returns boolean language sql security definer set search_path = public stable as $$ select coalesce(public.rol_actual() in ('empleado','admin'), false) $$;
create or replace function public.es_sistema()  returns boolean language sql security definer set search_path = public stable as $$ select coalesce(public.rol_actual() = 'sistema', false) $$;

-- 2) CATÁLOGO (lo administra el EMPLEADO) --------------------------------------------------------------
create table if not exists public.ligas (clave text primary key, nombre text not null, logo text default '', orden int default 0);
create table if not exists public.productos (
  id bigint primary key, titulo text not null, precio numeric not null default 0, stock int not null default 0,
  liga text not null, temporada text default '2025/26', tallas text[] default '{S,M}',
  imagen text default '', descripcion text default '', fecha_creacion text, creado timestamptz not null default now()
);
alter table public.productos add column if not exists imagenes jsonb not null default '[]'::jsonb;   -- NUEVO: varias fotos [{url, desc}]
create table if not exists public.carrusel (
  id bigint generated always as identity primary key, orden int not null default 0,
  img text default '', video text default '', badge text default '', titulo text not null, texto text default ''
);
alter table public.carrusel add column if not exists video text not null default '';
create table if not exists public.favoritos (
  usuario_id uuid not null references auth.users(id) on delete cascade, producto_id bigint not null,
  primary key (usuario_id, producto_id)
);

-- 3) AJUSTES de marca / tienda (los edita el ADMIN) ---------------------------------------------
create table if not exists public.ajustes (clave text primary key, valor jsonb not null default '{}'::jsonb, actualizado timestamptz default now());


-- 4) SEGURIDAD (RLS) ---------------------------------------------------------------------------------------
alter table public.perfiles enable row level security;   alter table public.ligas enable row level security;
alter table public.productos enable row level security;  alter table public.carrusel enable row level security;
alter table public.favoritos enable row level security;  alter table public.ajustes enable row level security;

do $$ declare t text; begin
  foreach t in array array['ligas','productos','carrusel'] loop
    execute format('drop policy if exists "leer_%1$s" on public.%1$s', t);
    execute format('drop policy if exists "empleado_%1$s" on public.%1$s', t);
    execute format('create policy "leer_%1$s" on public.%1$s for select using (true)', t);
    execute format('create policy "empleado_%1$s" on public.%1$s for all using (public.es_empleado()) with check (public.es_empleado())', t);
  end loop;
end $$;

drop policy if exists "ajustes_leer" on public.ajustes;  drop policy if exists "ajustes_admin" on public.ajustes;
create policy "ajustes_leer" on public.ajustes for select using (true);
create policy "ajustes_admin" on public.ajustes for all using (public.es_admin()) with check (public.es_admin());
drop policy if exists "perfil_propio_ver" on public.perfiles; drop policy if exists "perfil_admin" on public.perfiles;
create policy "perfil_propio_ver" on public.perfiles for select using (auth.uid() = id);
create policy "perfil_admin" on public.perfiles for all using (public.es_admin()) with check (public.es_admin());
drop policy if exists "favoritos_propios" on public.favoritos;
create policy "favoritos_propios" on public.favoritos for all using (auth.uid() = usuario_id) with check (auth.uid() = usuario_id);

-- 5) PERMISOS (evita "permission denied for table ...") ---------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.productos, public.ligas, public.carrusel, public.ajustes to anon, authenticated;
grant insert, update, delete on public.productos, public.ligas, public.carrusel, public.ajustes to authenticated;
grant select, insert, update on public.perfiles to authenticated;
grant select, insert, update, delete on public.favoritos to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- 6) TIEMPO REAL ---------------------------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['productos','ligas','carrusel','ajustes'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- 7) DATOS INICIALES (sin productos de ejemplo: los creas tú desde el panel admin) -----------------------------
insert into public.ligas (clave, nombre, logo, orden) values
 ('laliga','La Liga','assets/img/ligas/laliga.png',0), ('premier','Premier League','assets/img/ligas/premier.png',1),
 ('seriea','Serie A','assets/img/ligas/seriea.png',2), ('bundesliga','Bundesliga','assets/img/ligas/bundesliga.png',3),
 ('argentina','Liga Argentina','assets/img/ligas/argentina.png',4) on conflict (clave) do nothing;
insert into public.ajustes (clave, valor) values
 ('marca',  '{"nombre":"ELITE SPORT","logo":"","balon":"","acento":""}'),
 ('tienda', '{"whatsapp":"59162072154","ciudad":"La Paz, Bolivia","horario":"Lun a Sáb · 9:00 a 20:00"}')
 on conflict (clave) do nothing;
-- Las cuentas se crean en Supabase Auth y sus roles se asignan con supabase/usuarios_principales.sql.
