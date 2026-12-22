-- ═══════════════════════════════════════════════════════════════════
-- NOTIFICACIONES PUSH (opcional) — ver docs/NOTIFICACIONES_PUSH.md
-- Cada notificación del portal que se crea en la base de datos se reenvía como
-- push al celular del residente mediante la Edge Function "enviar-push".
-- Pasos previos: desplegar la función y definir los secretos (ver el documento).
-- ═══════════════════════════════════════════════════════════════════
create extension if not exists pg_net with schema extensions;

-- 1) Guarda el secreto compartido en Vault (cámbialo por una cadena larga y aleatoria; el MISMO valor va en el secreto PUSH_WEBHOOK_SECRET de la función)
-- select vault.create_secret('PEGA_AQUI_UNA_CADENA_ALEATORIA_LARGA', 'push_webhook_secret');

create or replace function public.trg_push_notificacion() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_secret text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret' limit 1;
  if v_secret is null then return new; end if;                      -- push no configurado: no hace nada
  if not exists (select 1 from public.portal_push_suscripciones where residente_id = new.residente_id) then return new; end if;
  perform net.http_post(
    url     := 'https://vwfenuntgbccxktjkxzs.supabase.co/functions/v1/enviar-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body    := jsonb_build_object('record', to_jsonb(new)));
  return new;
end $$;

drop trigger if exists trg_push_notificacion on public.portal_notificaciones;
create trigger trg_push_notificacion after insert on public.portal_notificaciones
  for each row execute function public.trg_push_notificacion();
