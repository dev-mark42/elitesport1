-- Asignar roles a las cuentas del negocio.
-- PASO 1: en Supabase → Authentication → Users → Add user, crea las cuentas (o regístralas desde la tienda).
-- PASO 2: cambia los correos de abajo por los reales y ejecuta este archivo.
--   admin    = bitácora, usuarios y roles, tienda/redes (también puede tocar el catálogo si quiere)
--   empleado = sube y edita productos, ligas y carrusel
-- Las contraseñas las eliges tú en Supabase; nunca se escriben en el código.
with cuentas(email, nombre, rol) as (
  values ('PON_AQUI_EL_CORREO_DEL_ADMIN', 'Administrador', 'admin'),
         ('PON_AQUI_EL_CORREO_DEL_EMPLEADO', 'Empleado', 'empleado'))
insert into public.perfiles (id, nombre, email, rol)
select u.id, c.nombre, u.email, c.rol from auth.users u join cuentas c on lower(c.email) = lower(u.email)
on conflict (id) do update set nombre = excluded.nombre, email = excluded.email, rol = excluded.rol;
