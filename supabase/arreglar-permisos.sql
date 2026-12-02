-- Ejecuta esto UNA vez en Supabase → SQL Editor (arregla "permission denied for table productos").
grant usage on schema public to anon, authenticated;
grant select on public.productos, public.ligas, public.carrusel, public.ajustes to anon, authenticated;
grant insert, update, delete on public.productos, public.ligas, public.carrusel, public.ajustes to authenticated;
grant select, insert, update on public.perfiles to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
