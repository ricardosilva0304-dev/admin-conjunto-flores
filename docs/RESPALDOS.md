# Sistema de respaldos — guía de operación

## Resumen: 5 capas

| Capa | Qué hace | Dónde vive | Quién la ejecuta |
|---|---|---|---|
| 1. Copia **externa** diaria | Guarda datos + archivos de Storage **fuera de Supabase**, cifrada | GitHub Actions → artefacto (30 días) y, opcional, bucket S3/R2/B2 | Automático, 03:30 a.m. (Colombia) |
| 2. Copia **interna** diaria | Snapshot completo verificado dentro de Supabase | Esquema privado `respaldo` | `pg_cron`, 03:00 a.m. (Colombia) |
| 3. Descarga manual completa | `.zip` con manifiesto + huellas SHA-256, cifrado opcional | Configuración → Copias de Seguridad | Un administrador |
| 4. Restauración segura | Vista previa, copia previa automática, una sola transacción | Misma pantalla | Un administrador |
| 5. Prevención y monitoreo | Auditoría/papelera, consecutivos protegidos, alertas | Tabla `backups_log` + indicadores en pantalla | Automático |

Las capas 2, 3, 4 y 5 están **activas** en Supabase, incluida la auditoría/papelera y los consecutivos protegidos
(`supabase/aplicadas/respaldo_02_auditoria_consecutivos.sql`, aplicada el 28-oct-2026). La capa 1 (copia externa) se activa
configurando los secretos de GitHub descritos abajo.

### Qué se respalda
Las 19 tablas de datos (configuración, conceptos, tasas de mora, cuentas de administradores, residentes, accesos al
portal, causaciones, deudas, recibos, abonos, egresos, presupuesto, documentos, comunicados con reacciones y respuestas,
PQRS, reservas), la estructura de Storage (`logos`, `portal-assets`) y los archivos que contienen.
No se respaldan los `portal_tokens` (sesiones temporales de 24 h).

### Objetivos
- **Pérdida máxima de datos (RPO):** 24 horas con las copias automáticas; 0 para lo que se descargue justo antes de un cambio grande.
- **Tiempo de recuperación (RTO):** minutos para restaurar desde una copia interna; ~15–30 min desde un archivo externo.

---

## 1. Activar la copia externa (una sola vez, ~10 minutos)

1. Sube el proyecto a un repositorio **privado** de GitHub.
2. En el repositorio: *Settings → Secrets and variables → Actions → New repository secret*. Crea:

| Secreto | Valor |
|---|---|
| `SUPABASE_URL` | `https://vwfenuntgbccxktjkxzs.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → *Project Settings → API → service_role*. **Nunca** la pongas en el código ni en variables `NEXT_PUBLIC_*`. |
| `BACKUP_PASSPHRASE` | Una contraseña larga. **Guárdala también fuera de GitHub** (gestor de contraseñas). Sin ella la copia no se puede abrir. |

3. *Actions → Respaldo externo diario → Run workflow* para probarlo. Debe terminar en verde y, en la app, el indicador
   "Copia externa" pasará a "hace un momento".
4. **Muy recomendado:** un destino adicional fuera de GitHub. Crea un bucket en Cloudflare R2, Backblaze B2 o AWS S3 y añade los
   secretos `S3_BUCKET`, `S3_ENDPOINT` (R2/B2), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` y `S3_REGION`. El workflow lo detecta solo.
   Configura en el bucket una regla de ciclo de vida (p. ej. conservar 90 días de copias diarias).
5. Activa las notificaciones de GitHub por correo para fallos de *Actions*. Además, si el respaldo externo falla, la
   app lo muestra en rojo en la pestaña de copias.

> Los artefactos de GitHub duran 30 días. Con el bucket externo puedes conservar el historial que quieras.

## 2. Qué verás en la app

*Configuración → Copias de Seguridad* muestra el estado de protección: última copia automática, última externa, última
descarga. Se pone en rojo si pasan más de 30 horas sin copia, si el cron está inactivo o si hubo un error en los últimos 7 días.

## 3. Restaurar

**Caso A — borré algo por error.** Restaurar → elige la copia (interna o archivo) → modo **"Recuperar y completar"** → marca solo
el módulo afectado → revisa la vista previa → escribe el nombre del conjunto → *Restaurar ahora*. No elimina nada.
(También puedes usar la **Papelera**: recupera un registro eliminado con un clic.)

**Caso B — volver exactamente a un momento anterior.** Modo **"Volver exactamente a ese momento"**. Lo creado después se elimina,
pero antes la app guarda una copia del estado actual ("Antes de restaurar") para poder deshacerlo.

**Garantías de la restauración**
- Se verifican las huellas SHA-256 de cada tabla y de cada archivo; un respaldo alterado o dañado se rechaza.
- Todo ocurre en **una sola transacción**: si algo falla, no cambia nada.
- Los identificadores originales se conservan y las secuencias nunca retroceden (no se reutilizan números).
- `perfiles_admin` nunca se restaura desde la app (evita quedarte sin acceso); se incluye en el respaldo por si lo necesitas.
- Los archivos de Storage solo se agregan si faltan; nunca se sobrescriben.

**Emergencia por SQL (si la app no abre).** En el *SQL Editor* de Supabase, con un respaldo interno:
```sql
select id, creado_en, tipo, total_filas from respaldo.snapshots order by creado_en desc;
-- Vista previa:
select public.respaldo_vista_previa(null, '<ID_DEL_SNAPSHOT>'::uuid, null, 'combinar');
-- Restaurar (el último parámetro debe ser el nombre exacto del conjunto):
select public.respaldo_restaurar(null, '<ID_DEL_SNAPSHOT>'::uuid, array['cartera'], 'combinar', '<NOMBRE DEL CONJUNTO>');
```

## 4. Simulacro de restauración (cada 3 meses)
Una copia que nunca se ha restaurado no es una garantía. Cada trimestre:
1. Crea un proyecto Supabase vacío de prueba y aplica el esquema.
2. Descarga la última copia externa, ábrela con su contraseña y restáurala **en ese proyecto de prueba**.
3. Comprueba totales (residentes, recibos, egresos) contra producción. Anota fecha y resultado.

## 5. Seguridad
- Los respaldos contienen datos personales (residentes, contactos) y hashes de PIN. Trátalos como información sensible
  (Ley 1581 de 2012, Habeas Data): cifrado activado, acceso limitado, borrado cuando ya no se necesiten.
- Todas las funciones `respaldo_*` verifican que quien llama sea administrador (o `service_role`); `anon` no puede ejecutarlas.
- Las copias internas viven en el esquema `respaldo`, no expuesto por la API, con RLS activada y sin permisos para `anon`/`authenticated`.
- La clave `service_role` solo se usa en GitHub Actions; la app web nunca la ve.

## 6. Retención
- Copias internas: 14 diarias + la primera de cada mes durante 6 meses; 10 "antes de restaurar"; 10 manuales. Las marcadas con ⭐ no se borran.
- Bitácora `backups_log`: 18 meses. Auditoría: 24 meses.

## 7. Notas técnicas
- La base de datos quedó registrada con las migraciones `respaldo_01_infraestructura` y `respaldo_02_auditoria_consecutivos` (Supabase → *Database → Migrations*).
- Una copia diaria completa pesa ~1,5 MB de datos + ~9 MB de archivos; el costo de almacenamiento es insignificante.
- El respaldo **no** sustituye los backups propios de Supabase de tu plan. Verifica en *Database → Backups* qué incluye el tuyo
  (los diarios y el Point-in-Time Recovery dependen del plan contratado).
