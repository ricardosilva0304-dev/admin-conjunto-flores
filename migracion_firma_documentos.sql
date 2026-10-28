-- Firma de los DOCUMENTOS (independiente de las firmas del Recibo de Caja).
-- Ejecutar una sola vez en Supabase › SQL Editor.
alter table public.configuracion_global
  add column if not exists firma_documentos_url text;
