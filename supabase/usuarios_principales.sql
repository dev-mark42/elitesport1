-- Asignar roles a las cuentas del negocio.
-- PASO 1: en Supabase → Authentication → Users → Add user, crea las cuentas (o regístralas desde la tienda).
-- PASO 2: cambia los correos de abajo por los reales y ejecuta este archivo.
--   admin    = todo (productos, ligas, carrusel, tienda/redes y usuarios)
--   empleado = productos, ligas y carrusel
with cuentas(email, nombre, rol) as (
  values ('admin@elitesport.com', 'Administrador principal', 'admin'),
         ('empleado@elitesport.com', 'Personal de catálogo', 'empleado'))
insert into public.perfiles (id, nombre, email, rol)
select u.id, c.nombre, u.email, c.rol from auth.users u join cuentas c on lower(c.email) = lower(u.email)
on conflict (id) do update set nombre = excluded.nombre, email = excluded.email, rol = excluded.rol;
