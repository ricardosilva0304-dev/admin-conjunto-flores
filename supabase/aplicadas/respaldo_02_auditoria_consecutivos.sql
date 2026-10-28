-- =====================================================================
-- RESPALDO · Fase 2 (PENDIENTE DE APROBACIÓN)
-- Prevención de pérdida de datos:
--   A) Auditoría + "papelera": guarda quién cambió/borró qué, con el contenido anterior,
--      y permite recuperar una fila eliminada.
--   B) Consecutivos protegidos: un recibo/egreso/documento borrado NUNCA vuelve a emitirse
--      con el mismo número (hoy el siguiente número se calcula con MAX()+1).
--
-- No modifica ni elimina ninguna fila existente. Añade tablas nuevas, triggers AFTER
-- (solo escriben en tablas nuevas) y reemplaza 3 funciones de numeración.
-- =====================================================================

-- ───────────── A) AUDITORÍA ─────────────
create table if not exists public.auditoria (
  id              bigint generated always as identity primary key,
  fecha           timestamptz not null default now(),
  tabla           text not null,
  operacion       text not null check (operacion in ('INSERT','UPDATE','DELETE')),
  pk              text,
  usuario         uuid,
  usuario_nombre  text,
  anterior        jsonb,
  nuevo           jsonb
);
create index if not exists auditoria_tabla_fecha_idx on public.auditoria (tabla, fecha desc);
create index if not exists auditoria_op_fecha_idx on public.auditoria (operacion, fecha desc);
alter table public.auditoria enable row level security;
revoke all on public.auditoria from public, anon, authenticated;
grant select on public.auditoria to authenticated;
drop policy if exists "auditoria: lectura solo admin" on public.auditoria;
create policy "auditoria: lectura solo admin" on public.auditoria
  for select to authenticated using ((select public.mi_rol()) = 'admin');

create or replace function public.auditar_cambio()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare v_pk text; v_nombre text;
begin
  v_pk := coalesce(to_jsonb(NEW), to_jsonb(OLD)) ->> TG_ARGV[0];
  select nombre into v_nombre from public.perfiles_admin where auth_user_id = auth.uid() limit 1;
  insert into public.auditoria(tabla, operacion, pk, usuario, usuario_nombre, anterior, nuevo)
  values (TG_TABLE_NAME, TG_OP, v_pk, auth.uid(), v_nombre,
          case when TG_OP = 'INSERT' then null else to_jsonb(OLD) end,
          case when TG_OP = 'DELETE' then null else to_jsonb(NEW) end);
  return null;
end $$;
revoke all on function public.auditar_cambio() from public, anon, authenticated;

do $$
declare t record;
begin
  for t in select * from (values
      ('configuracion_global','id'), ('conceptos_pago','id'), ('tasas_mora_historico','id'),
      ('perfiles_admin','cedula'), ('residentes','id'), ('causaciones_globales','id'),
      ('deudas_residentes','id'), ('pagos','id'), ('pagos_detalle','id'), ('egresos','id'),
      ('presupuesto_anual','anio'), ('presupuesto_lineas','id'), ('documentos_generados','id'),
      ('comunicados','id'), ('pqrs','id'), ('reservas','id')
    ) v(tabla, pk) loop
    execute format('drop trigger if exists trg_auditoria on public.%I', t.tabla);
    execute format('drop trigger if exists trg_auditoria_upd on public.%I', t.tabla);
    execute format('create trigger trg_auditoria after insert or delete on public.%I for each row execute function public.auditar_cambio(%L)', t.tabla, t.pk);
    execute format('create trigger trg_auditoria_upd after update on public.%I for each row when (old.* is distinct from new.*) execute function public.auditar_cambio(%L)', t.tabla, t.pk);
  end loop;
end $$;

-- Recuperar una fila eliminada ("papelera")
create or replace function public.respaldo_recuperar_fila(p_auditoria_id bigint)
returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare a record;
begin
  if not respaldo.autorizado() then raise exception 'No autorizado' using errcode = '42501'; end if;
  select * into a from public.auditoria where id = p_auditoria_id;
  if not found then raise exception 'No existe ese evento de auditoría.'; end if;
  if a.operacion <> 'DELETE' or a.anterior is null then
    raise exception 'Solo se pueden recuperar registros que fueron eliminados.';
  end if;
  if a.tabla not in (select tabla from respaldo.catalogo() where tabla <> 'perfiles_admin') then
    raise exception 'Esta tabla no admite recuperación desde la papelera.';
  end if;
  begin
    execute format('insert into public.%1$I overriding system value select * from jsonb_populate_recordset(null::public.%1$I, jsonb_build_array($1))', a.tabla)
      using a.anterior;
  exception
    when unique_violation then
      raise exception 'Ese registro (o su número de recibo/documento) ya existe de nuevo; no se puede recuperar encima.';
    when foreign_key_violation then
      raise exception 'No se puede recuperar: depende de otro registro que también fue eliminado. Recupera primero ese (por ejemplo el residente o el recibo).';
  end;
  return jsonb_build_object('ok', true, 'tabla', a.tabla, 'pk', a.pk);
end $$;
revoke all on function public.respaldo_recuperar_fila(bigint) from public, anon;
grant execute on function public.respaldo_recuperar_fila(bigint) to authenticated, service_role;

-- Retención de la auditoría: 24 meses (cada domingo)
select cron.schedule('auditoria-purga', '0 9 * * 0',
  $q$delete from public.auditoria where fecha < now() - interval '24 months'$q$);

-- ───────────── B) CONSECUTIVOS PROTEGIDOS ─────────────
create table if not exists public.consecutivos_control (
  clave          text primary key,
  ultimo         bigint not null default 0,
  actualizado_en timestamptz not null default now()
);
alter table public.consecutivos_control enable row level security;
revoke all on public.consecutivos_control from public, anon, authenticated;

-- Punto de partida = lo que ya existe hoy (solo lee las tablas actuales)
insert into public.consecutivos_control(clave, ultimo)
select 'recibo', coalesce(max(regexp_replace(numero_recibo, '\D', '', 'g')::bigint), 0)
  from public.pagos where numero_recibo ~ '^\d+$'
on conflict (clave) do update set ultimo = greatest(public.consecutivos_control.ultimo, excluded.ultimo);

insert into public.consecutivos_control(clave, ultimo)
select 'egreso', coalesce(max(regexp_replace(recibo_n, '\D', '', 'g')::bigint), 0)
  from public.egresos where recibo_n ~ '^\d+$'
on conflict (clave) do update set ultimo = greatest(public.consecutivos_control.ultimo, excluded.ultimo);

insert into public.consecutivos_control(clave, ultimo)
select 'doc:' || tipo_documento, max(numero)
  from public.documentos_generados group by tipo_documento
on conflict (clave) do update set ultimo = greatest(public.consecutivos_control.ultimo, excluded.ultimo);

create or replace function public.registrar_consecutivo()
returns trigger language plpgsql security definer
set search_path = public, pg_temp as $$
declare v_clave text; v_txt text;
begin
  if TG_TABLE_NAME = 'pagos' then
    v_clave := 'recibo'; v_txt := NEW.numero_recibo;
  elsif TG_TABLE_NAME = 'egresos' then
    v_clave := 'egreso'; v_txt := NEW.recibo_n;
  else
    v_clave := 'doc:' || NEW.tipo_documento; v_txt := NEW.numero::text;
  end if;
  if v_txt is null or v_txt !~ '^\d+$' then return null; end if;
  insert into public.consecutivos_control(clave, ultimo) values (v_clave, v_txt::bigint)
  on conflict (clave) do update
    set ultimo = greatest(public.consecutivos_control.ultimo, excluded.ultimo), actualizado_en = now();
  return null;
end $$;
revoke all on function public.registrar_consecutivo() from public, anon, authenticated;

drop trigger if exists trg_consecutivo on public.pagos;
create trigger trg_consecutivo after insert or update of numero_recibo on public.pagos
  for each row execute function public.registrar_consecutivo();
drop trigger if exists trg_consecutivo on public.egresos;
create trigger trg_consecutivo after insert or update of recibo_n on public.egresos
  for each row execute function public.registrar_consecutivo();
drop trigger if exists trg_consecutivo on public.documentos_generados;
create trigger trg_consecutivo after insert or update of numero on public.documentos_generados
  for each row execute function public.registrar_consecutivo();

-- Mismas firmas y mismo comportamiento, pero nunca por debajo del número más alto jamás emitido
create or replace function public.siguiente_numero_recibo()
returns text language plpgsql security definer set search_path to 'public' as $$
declare ultimo_num bigint; hwm bigint;
begin
  lock table pagos in share row exclusive mode;
  select coalesce(max(regexp_replace(numero_recibo, '\D', '', 'g')::bigint), 0) into ultimo_num
    from pagos where numero_recibo ~ '^\d+$';
  select coalesce(ultimo, 0) into hwm from consecutivos_control where clave = 'recibo';
  return (greatest(ultimo_num, coalesce(hwm, 0)) + 1)::text;
end $$;

create or replace function public.siguiente_numero_egreso()
returns text language plpgsql security definer set search_path to 'public' as $$
declare ultimo_num bigint; hwm bigint;
begin
  lock table egresos in share row exclusive mode;
  select coalesce(max(regexp_replace(recibo_n, '\D', '', 'g')::bigint), 0) into ultimo_num
    from egresos where recibo_n ~ '^\d+$';
  select coalesce(ultimo, 0) into hwm from consecutivos_control where clave = 'egreso';
  return (greatest(ultimo_num, coalesce(hwm, 0)) + 1)::text;
end $$;

create or replace function public.siguiente_numero_documento(p_tipo text)
returns integer language sql security definer set search_path to 'public' as $$
  select (greatest(
            coalesce(max(numero), 0),
            coalesce((select ultimo from consecutivos_control where clave = 'doc:' || p_tipo), 0)
          ) + 1)::integer
  from documentos_generados where tipo_documento = p_tipo;
$$;
