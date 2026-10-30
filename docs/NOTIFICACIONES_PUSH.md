# Notificaciones en el portal, app instalable y push

## Lo que ya funciona sin configurar nada
- **Campana de notificaciones** en el portal: avisos de pagos registrados, respuestas de PQRS, comunicados nuevos,
  reservas, recordatorios de pago (cuota por vencer y mora, cada día a las 8:00 a. m.) y todo lo de la asamblea.
  Respeta las preferencias que cada residente elige en **Ajustes › Notificaciones**.
- **App instalable (PWA)**: botón "Instalar la app" en Ajustes (en iPhone aparecen las instrucciones de Safari).
- **Pantalla sin conexión** amable cuando no hay internet.

## Push al celular (opcional, 3 pasos)
Hace que el aviso llegue al celular aunque el portal esté cerrado. Es el único punto que requiere configuración externa.

1. **Generar las llaves VAPID** (una sola vez, en tu computador):
   `npx web-push generate-vapid-keys`
2. **Variables**
   - En Vercel (y `.env.local`): `NEXT_PUBLIC_VAPID_PUBLIC_KEY=<llave pública>` y volver a desplegar.
   - En Supabase › Edge Functions › Secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:tu-correo`) y `PUSH_WEBHOOK_SECRET` (una cadena larga aleatoria).
3. **Desplegar la función y el disparador**
   - Copia `supabase/pendientes/functions/enviar-push` a `supabase/functions/` y ejecuta `supabase functions deploy enviar-push --no-verify-jwt`.
   - En el SQL Editor ejecuta `supabase/pendientes/push_01_enviar_push.sql` (antes, descomenta la línea de `vault.create_secret` con el mismo valor de `PUSH_WEBHOOK_SECRET`).

Mientras no se completen los pasos, el botón "Activar avisos en este celular" simplemente no aparece y todo lo demás funciona normal.
