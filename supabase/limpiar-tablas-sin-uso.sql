-- Ejecútalo UNA vez en tu Supabase actual: borra lo que ya no usas (pedidos, pagos QR, bitácora, Storage).
-- (Haz antes un backup si tienes dudas.) Después ejecuta supabase/schema.sql para dejar permisos al día.
drop table if exists public.pagos_recibidos cascade;
drop table if exists public.pedidos cascade;
drop table if exists public.bitacora cascade;
drop function if exists public.conciliar_pago() cascade;
drop function if exists public.validar_pedido_y_reservar_stock() cascade;
drop function if exists public.reservar_stock_pedido() cascade;
drop function if exists public.liberar_stock_pedido() cascade;
drop function if exists public.cancelar_pedido_propio(bigint) cascade;
drop function if exists public.registrar_comprobante_pedido(bigint,text,text) cascade;
drop function if exists public.expirar_pedidos() cascade;
delete from public.ajustes where clave = 'pago';
update public.ajustes set valor = jsonb_set(valor, '{whatsapp}', '"59162072154"') where clave = 'tienda';
-- Productos de ejemplo viejos (si quieres empezar limpio):
-- delete from public.productos;
