#!/usr/bin/env node
/**
 * Respaldo EXTERNO (fuera de Supabase).
 *
 * Uso:
 *   node scripts/respaldo-externo.mjs crear                 → genera ./respaldos/respaldo-....zip[.enc]
 *   node scripts/respaldo-externo.mjs registrar ok          → anota en la bitácora que el respaldo se guardó
 *   node scripts/respaldo-externo.mjs registrar error "msg" → anota un fallo (la app mostrará la alerta)
 *
 * Variables de entorno:
 *   SUPABASE_URL                 https://xxxx.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY    clave service_role (SOLO en secretos de GitHub, jamás en el código)
 *   BACKUP_PASSPHRASE            (recomendado) contraseña de cifrado AES-256-GCM
 *
 * El archivo generado tiene el MISMO formato que la descarga de la app, así que se restaura
 * desde Configuración → Copias de Seguridad → Restaurar.
 */
import { createHash, randomBytes, pbkdf2Sync, createCipheriv } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { zipSync, strToU8 } from "fflate";

const URL_BASE = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const CLAVE = process.env.BACKUP_PASSPHRASE || "";
const DIR = "respaldos";
const META = `${DIR}/ultimo.json`;

if (!URL_BASE || !KEY) { console.error("Faltan SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY."); process.exit(2); }

const cabeceras = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const sha256 = (u8) => createHash("sha256").update(u8).digest("hex");

async function rpc(nombre, cuerpo = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/rpc/${nombre}`, { method: "POST", headers: cabeceras, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error(`RPC ${nombre} falló: HTTP ${r.status} ${await r.text()}`);
  return r.json();
}

function cifrar(datos, clave) {
  const sal = randomBytes(16), iv = randomBytes(12);
  const llave = pbkdf2Sync(Buffer.from(clave, "utf8"), sal, 310000, 32, "sha256");
  const c = createCipheriv("aes-256-gcm", llave, iv);
  const ct = Buffer.concat([c.update(datos), c.final()]);
  return Buffer.concat([Buffer.from("ACRB1"), sal, iv, ct, c.getAuthTag()]); // WebCrypto espera ct||tag
}

async function crear() {
  const datosTexto = await rpc("respaldo_exportar");               // texto exacto del servidor
  if (typeof datosTexto !== "string" || datosTexto.length < 10) throw new Error("Respuesta de exportación vacía.");
  const datos = strToU8(datosTexto);
  const paquete = JSON.parse(datosTexto);

  const archivos = {}, listado = [], omitidos = [];
  for (const a of paquete.storage ?? []) {
    try {
      const ruta = a.ruta.split("/").map(encodeURIComponent).join("/");
      const r = await fetch(`${URL_BASE}/storage/v1/object/${a.bucket}/${ruta}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const bytes = new Uint8Array(await r.arrayBuffer());
      archivos[`storage/${a.bucket}/${a.ruta}`] = [bytes, { level: 0 }];
      listado.push({ bucket: a.bucket, ruta: a.ruta, sha256: sha256(bytes), tamano: bytes.length });
    } catch (e) { omitidos.push({ bucket: a.bucket, ruta: a.ruta, motivo: String(e.message || e) }); }
  }
  if (omitidos.length) throw new Error(`No se pudieron descargar ${omitidos.length} archivo(s) de Storage: ${omitidos.map(o => o.ruta).join(", ")}`);

  const manifiesto = {
    tipo: "paquete-respaldo-conjunto", version: 1, app: "admin-conjunto",
    generado_en: paquete.generado_en, nombre_conjunto: paquete.nombre_conjunto,
    datos_sha256: sha256(datos), datos_bytes: datos.length, archivos: listado, archivos_omitidos: omitidos,
  };
  archivos["manifest.json"] = strToU8(JSON.stringify(manifiesto, null, 2));
  archivos["datos.json"] = [datos, { level: 6 }];
  archivos["LEEME.txt"] = strToU8("Copia externa automática. Restaurar desde Configuración → Copias de Seguridad → Restaurar.\r\n");

  let salida = Buffer.from(zipSync(archivos, { level: 6 }));
  if (CLAVE) salida = cifrar(salida, CLAVE);
  else console.warn("AVISO: BACKUP_PASSPHRASE no está definida; el archivo NO va cifrado.");

  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const nombre = `respaldo-externo-${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}_${p(d.getUTCHours())}${p(d.getUTCMinutes())}Z.zip${CLAVE ? ".enc" : ""}`;
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/${nombre}`, salida);
  const meta = { nombre, bytes: salida.length, sha256_datos: manifiesto.datos_sha256, sha256_archivo: sha256(salida),
                 filas: paquete.total_filas, archivos_storage: listado.length, cifrado: !!CLAVE };
  writeFileSync(META, JSON.stringify(meta));
  console.log(`OK ${nombre} · ${(salida.length / 1024).toFixed(0)} KB · ${paquete.total_filas} registros · ${listado.length} archivos`);
}

async function registrar(estado, mensaje) {
  const meta = existsSync(META) ? JSON.parse(readFileSync(META, "utf8")) : {};
  await rpc("respaldo_registrar_externo", {
    p_estado: estado === "ok" ? "ok" : "error",
    p_sha256: meta.sha256_datos ?? null,
    p_bytes: meta.bytes ?? null,
    p_detalle: estado === "ok" ? meta : { run: process.env.GITHUB_RUN_ID ?? null },
    p_error: estado === "ok" ? null : (mensaje || "El respaldo externo falló."),
  });
  console.log(`Bitácora actualizada (${estado}).`);
}

const [, , accion, a1, a2] = process.argv;
try {
  if (accion === "crear") await crear();
  else if (accion === "registrar") await registrar(a1, a2);
  else { console.error("Uso: crear | registrar <ok|error> [mensaje]"); process.exit(2); }
} catch (e) {
  console.error("ERROR:", e.message || e);
  process.exit(1);
}
