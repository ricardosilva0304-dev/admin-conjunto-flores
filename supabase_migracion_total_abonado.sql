-- =============================================================================
-- MIGRACIÓN: corrige el bug de saldos inflados en deudas con tarifa
-- diferenciada (pronto pago / mora).
--
-- CÓMO CORRERLA:
--   1. Abre el SQL Editor de tu proyecto en Supabase.
--   2. Pega y ejecuta este script COMPLETO, una sola vez.
--   3. Después de correrlo, despliega el código actualizado (utils.ts,
--      Ingresos.tsx, Causacion.tsx, HistorialRecibos.tsx, Reportes.tsx).
--      No despliegues el código antes de correr esta migración: el código
--      nuevo espera que exista la columna total_abonado.
--
-- QUÉ HACE:
--   1. Agrega la columna total_abonado (el monto real abonado a cada
--      obligación, sin importar en qué tarifa se pagó).
--   2. La reconstruye desde la fuente más confiable que existe: la tabla
--      `pagos`, que guarda cada recibo con su concepto y monto exactos. Esto
--      corrige automáticamente cualquier deuda que haya quedado
--      desincronizada por el bug (no depende de precio_m1/saldo_pendiente,
--      que son justamente los campos que se desincronizaron).
--   3. Resincroniza saldo_pendiente con ese total_abonado real.
--
-- LIMITACIÓN CONOCIDA: si alguna deuda fue eliminada y no queda ningún
-- concepto_nombre igual en deudas_residentes, ese pago no se puede
-- reconciliar automáticamente (no hay a qué obligación asignarlo). Revisa el
-- SELECT de verificación al final: lista pagos "huérfanos" para que los
-- revises manualmente si aparece alguno.
-- =============================================================================

-- 1. Columna nueva: cuánto se ha abonado realmente a esta obligación.
ALTER TABLE deudas_residentes
  ADD COLUMN IF NOT EXISTS total_abonado numeric NOT NULL DEFAULT 0;

-- 2. Backfill desde el historial real de pagos (pagos.concepto_texto trae
--    líneas "NOMBRE_CONCEPTO|$MONTO" separadas por "||").
WITH pagos_expandido AS (
  SELECT
    p.residente_id,
    trim(split_part(linea, '|', 1)) AS concepto_nombre,
    NULLIF(regexp_replace(split_part(linea, '|', 2), '[^0-9]', '', 'g'), '')::numeric AS monto
  FROM pagos p,
  LATERAL unnest(string_to_array(p.concepto_texto, '||')) AS linea
  WHERE p.concepto_texto IS NOT NULL AND trim(linea) <> ''
),
totales AS (
  SELECT residente_id, concepto_nombre, SUM(monto) AS total_pagado
  FROM pagos_expandido
  WHERE monto IS NOT NULL
  GROUP BY residente_id, concepto_nombre
)
UPDATE deudas_residentes d
SET total_abonado = t.total_pagado
FROM totales t
WHERE d.residente_id = t.residente_id
  AND d.concepto_nombre = t.concepto_nombre;

-- 3. Resincroniza saldo_pendiente con el total_abonado real. monto_original
--    siempre guarda la tarifa tardía (m2) fija del periodo, así que sirve
--    como techo. Se excluyen los ANTICIPO porque su saldo_pendiente puede
--    ser negativo (crédito a favor) y ese signo se debe conservar.
UPDATE deudas_residentes
SET saldo_pendiente = GREATEST(monto_original - total_abonado, 0)
WHERE (estado IS NULL OR estado <> 'ANTICIPO')
  AND monto_original IS NOT NULL;

-- =============================================================================
-- VERIFICACIÓN: corre esto después y revisa el resultado.
-- Si aparece alguna fila, son pagos que no se pudieron emparejar a ninguna
-- deuda existente (probablemente la deuda fue borrada) — revísalos a mano.
-- =============================================================================
WITH pagos_expandido AS (
  SELECT
    p.id AS pago_id,
    p.numero_recibo,
    p.residente_id,
    trim(split_part(linea, '|', 1)) AS concepto_nombre
  FROM pagos p,
  LATERAL unnest(string_to_array(p.concepto_texto, '||')) AS linea
  WHERE p.concepto_texto IS NOT NULL AND trim(linea) <> ''
)
SELECT pe.*
FROM pagos_expandido pe
WHERE NOT EXISTS (
  SELECT 1 FROM deudas_residentes d
  WHERE d.residente_id = pe.residente_id AND d.concepto_nombre = pe.concepto_nombre
);
