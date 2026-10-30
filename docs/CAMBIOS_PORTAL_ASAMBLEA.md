# Cambios: portal de residentes, reservas, pagos y asambleas

## Orden de despliegue
1. La base de datos **ya está actualizada** (migraciones `portal_01…07` y `asamblea_01…05` aplicadas en Supabase).
2. Despliega este código (Vercel).
3. Cuando el nuevo portal esté en línea, ejecuta `supabase/pendientes/post_deploy_01_cerrar_lectura_reservas.sql`
   (cierra la lectura pública de todas las reservas; antes de desplegar rompería el calendario de la versión vieja).
4. Opcional: push al celular → `docs/NOTIFICACIONES_PUSH.md`.

## Qué incluye
- **Notificaciones**: campana en el portal + recordatorios automáticos de pago (8:00 a. m.). Ajustes › Notificaciones ahora guarda las preferencias (faltaban las funciones en la base de datos).
- **"Ya pagué"**: el residente reporta su pago con comprobante; la administración lo ve en Portal Residentes › *Pagos reportados* y lo registra en Ingresos con un clic (valor, método, referencia y fecha precargados). Al guardar el recibo, el reporte queda aprobado y enlazado.
- **Paz y salvo** descargable desde el portal (solo si la unidad no tiene obligaciones vencidas; misma numeración que el de administración).
- **Reservas**: reglas por espacio (costo, depósito, anticipación, límite mensual, bloqueo por mora, aprobación, cancelación), mis reservas con cancelación y solicitudes por aprobar. Todo viene **desactivado** (sin límites) hasta que lo actives en *Reservas Áreas › Reglas*.
- **Asambleas**: ver `docs/ASAMBLEA.md`.
- **App instalable (PWA)** y pantalla sin conexión.
- **Respaldos**: nuevas tablas incluidas (módulo "Asambleas"; 32 tablas en total).

## Correcciones que se hicieron de paso
- Los adjuntos de PQRS que subían los residentes **nunca se guardaban** (el bucket solo permitía subir a la administración y el error se ignoraba). Ahora la carpeta `pqrs/` acepta subidas del portal.
- Cualquier persona con la llave pública podía leer todas las reservas con nombres y unidades. La nueva pantalla ya no lo necesita (ver paso 3).
- Fechas del portal (reservas, vencimientos) usan la hora de Colombia en lugar de UTC.

## Pendiente / a tener en cuenta
- El login del portal sigue siendo solo el PIN (4–8 caracteres) sin límite de intentos fallidos: conviene agregar bloqueo temporal en `portal_login`.
- Los comprobantes de pago van a un bucket **privado**; los adjuntos de PQRS y los documentos de asamblea siguen en el bucket público `portal-assets` (igual que los comunicados).
- Comprobantes subidos sin llegar a enviar el reporte quedan huérfanos en el bucket (límite 8 MB por archivo); se pueden limpiar manualmente de vez en cuando.
