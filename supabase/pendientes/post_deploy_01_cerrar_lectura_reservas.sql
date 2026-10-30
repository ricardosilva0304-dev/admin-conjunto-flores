-- ═══════════════════════════════════════════════════════════════════
-- EJECUTAR SOLO DESPUÉS de desplegar la nueva versión del portal.
-- Hoy cualquier persona con la llave pública puede leer TODAS las reservas
-- (nombres y unidades de los demás residentes). La nueva pantalla de reservas
-- ya no la necesita: usa portal_reservas_info(), que solo entrega fecha, zona y
-- jornada de lo ocupado y marca cuáles son del propio residente.
-- (Si se ejecuta antes del despliegue, la versión VIEJA del portal dejará de mostrar el calendario.)
-- ═══════════════════════════════════════════════════════════════════
drop policy if exists "anon: lectura reservas (portal)" on public.reservas;
