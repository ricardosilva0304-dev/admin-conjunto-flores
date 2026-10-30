import { supabase } from "@/lib/supabase";
import { zipSync, unzipSync, strToU8, strFromU8, type Zippable } from "fflate";

/**
 * Respaldo completo — utilidades del lado del navegador.
 *
 * Formato del archivo (.zip, o .zip.enc si va cifrado):
 *   manifest.json   → metadatos + huella SHA-256 de datos.json y de cada archivo de Storage
 *   datos.json      → paquete completo generado por la función SQL `respaldo_exportar`
 *                     (se guarda EXACTAMENTE como lo entregó el servidor, sin reformatear)
 *   storage/<bucket>/<ruta>  → archivos de Storage (logos, adjuntos de comunicados, etc.)
 *   LEEME.txt       → explicación para una persona
 *
 * Cifrado opcional: "ACRB1" + sal(16) + iv(12) + AES-256-GCM(clave derivada con PBKDF2-SHA256, 310.000 iteraciones).
 * El script externo (scripts/respaldo-externo.mjs) usa el mismo formato, por lo que
 * sus copias se pueden restaurar desde esta misma pantalla.
 */

export const TIPO_PAQUETE = "paquete-respaldo-conjunto";
export const TIPO_DATOS = "respaldo-completo-conjunto";
const MAGIA = strToU8("ACRB1");
const PBKDF2_ITERACIONES = 310_000;
const BUCKETS = ["logos", "portal-assets"] as const;

export interface ArchivoManifiesto { bucket: string; ruta: string; sha256: string; tamano: number }
export interface ArchivoOmitido { bucket: string; ruta: string; motivo: string }
export interface ManifiestoPaquete {
  tipo: string;
  version: number;
  app: string;
  generado_en: string;
  nombre_conjunto: string;
  datos_sha256: string;
  datos_bytes: number;
  archivos: ArchivoManifiesto[];
  archivos_omitidos: ArchivoOmitido[];
}
export interface PaqueteLeido {
  origen: "zip" | "json";
  cifrado: boolean;
  manifiesto: ManifiestoPaquete | null;
  /** Texto exacto de datos.json (se envía tal cual al servidor para verificar huellas). */
  datosTexto: string;
  /** Clave "bucket/ruta" → bytes */
  archivos: Map<string, Uint8Array>;
}
export interface ResultadoCrearPaquete {
  blob: Blob;
  nombre: string;
  bytes: number;
  archivos: number;
  omitidos: ArchivoOmitido[];
  cifrado: boolean;
  huellaServidorOk: boolean;
}

export class ClaveRequeridaError extends Error {
  constructor() { super("Este respaldo está cifrado. Escribe la contraseña para abrirlo."); this.name = "ClaveRequeridaError"; }
}

// ───────────────────────── utilidades criptográficas ─────────────────────────
function aBuffer(u8: Uint8Array): ArrayBuffer {
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}

export async function sha256Hex(datos: Uint8Array): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", aBuffer(datos));
  return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function derivarClave(clave: string, sal: Uint8Array, uso: "encrypt" | "decrypt"): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", aBuffer(strToU8(clave)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: aBuffer(sal), iterations: PBKDF2_ITERACIONES, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, [uso],
  );
}

export async function cifrar(datos: Uint8Array, clave: string): Promise<Uint8Array> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const llave = await derivarClave(clave, sal, "encrypt");
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: aBuffer(iv) }, llave, aBuffer(datos)));
  const salida = new Uint8Array(MAGIA.length + sal.length + iv.length + cifrado.length);
  salida.set(MAGIA, 0);
  salida.set(sal, MAGIA.length);
  salida.set(iv, MAGIA.length + sal.length);
  salida.set(cifrado, MAGIA.length + sal.length + iv.length);
  return salida;
}

export function estaCifrado(bytes: Uint8Array): boolean {
  return MAGIA.every((b, i) => bytes[i] === b);
}

export async function descifrar(bytes: Uint8Array, clave: string): Promise<Uint8Array> {
  const sal = bytes.slice(MAGIA.length, MAGIA.length + 16);
  const iv = bytes.slice(MAGIA.length + 16, MAGIA.length + 28);
  const contenido = bytes.slice(MAGIA.length + 28);
  const llave = await derivarClave(clave, sal, "decrypt");
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: aBuffer(iv) }, llave, aBuffer(contenido)));
  } catch {
    throw new Error("Contraseña incorrecta o archivo dañado.");
  }
}

// ───────────────────────── crear el paquete ─────────────────────────
function slug(texto: string): string {
  return (texto || "conjunto")
    .toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "conjunto";
}

function marcaFecha(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}

export async function crearPaqueteRespaldo(opciones: {
  clave?: string;
  onProgreso?: (mensaje: string) => void;
}): Promise<ResultadoCrearPaquete> {
  const progreso = opciones.onProgreso ?? (() => { });

  progreso("Leyendo todos los datos desde Supabase…");
  const { data, error } = await supabase.rpc("respaldo_exportar");
  if (error) throw new Error(error.message);
  if (typeof data !== "string" || data.length < 10) throw new Error("El servidor devolvió una respuesta de respaldo vacía o inválida.");
  const datosTexto: string = data;
  const datosBytes = strToU8(datosTexto);
  const datosSha = await sha256Hex(datosBytes);

  let paquete: { nombre_conjunto?: string; generado_en?: string; storage?: { bucket: string; ruta: string }[] };
  try { paquete = JSON.parse(datosTexto); } catch { throw new Error("El respaldo recibido no es un JSON válido."); }

  const archivosZip: Zippable = {};
  const archivosManifiesto: ArchivoManifiesto[] = [];
  const omitidos: ArchivoOmitido[] = [];
  const lista = (paquete.storage ?? []).filter(a => (BUCKETS as readonly string[]).includes(a.bucket));

  let n = 0;
  for (const a of lista) {
    n++;
    progreso(`Descargando archivos (${n}/${lista.length})…`);
    try {
      const url = supabase.storage.from(a.bucket).getPublicUrl(a.ruta).data.publicUrl;
      const resp = await fetch(url, { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const bytes = new Uint8Array(await resp.arrayBuffer());
      archivosZip[`storage/${a.bucket}/${a.ruta}`] = [bytes, { level: 0 }];
      archivosManifiesto.push({ bucket: a.bucket, ruta: a.ruta, sha256: await sha256Hex(bytes), tamano: bytes.length });
    } catch (e) {
      omitidos.push({ bucket: a.bucket, ruta: a.ruta, motivo: e instanceof Error ? e.message : "error desconocido" });
    }
  }

  progreso("Armando el paquete…");
  const manifiesto: ManifiestoPaquete = {
    tipo: TIPO_PAQUETE,
    version: 1,
    app: "admin-conjunto",
    generado_en: paquete.generado_en ?? new Date().toISOString(),
    nombre_conjunto: paquete.nombre_conjunto ?? "conjunto",
    datos_sha256: datosSha,
    datos_bytes: datosBytes.length,
    archivos: archivosManifiesto,
    archivos_omitidos: omitidos,
  };
  archivosZip["manifest.json"] = strToU8(JSON.stringify(manifiesto, null, 2));
  archivosZip["datos.json"] = [datosBytes, { level: 6 }];
  archivosZip["LEEME.txt"] = strToU8(
    "COPIA DE SEGURIDAD COMPLETA\r\n" +
    `Conjunto: ${manifiesto.nombre_conjunto}\r\nGenerada: ${manifiesto.generado_en}\r\n\r\n` +
    "Para restaurar: Configuración → Copias de Seguridad → Restaurar desde archivo.\r\n" +
    "No edite estos archivos: cualquier cambio será detectado y la restauración se rechazará.\r\n" +
    "Contiene datos personales de residentes: guárdela en un lugar privado.\r\n",
  );
  let salida: Uint8Array = zipSync(archivosZip, { level: 6 });

  const cifradoActivo = !!opciones.clave;
  if (opciones.clave) {
    progreso("Cifrando el archivo…");
    salida = await cifrar(salida, opciones.clave);
  }

  progreso("Verificando contra el servidor…");
  const { data: reg } = await supabase.rpc("respaldo_registrar_descarga", {
    p_sha256: datosSha, p_bytes: salida.length, p_cifrado: cifradoActivo, p_archivos: archivosManifiesto.length,
  });
  const huellaServidorOk = !!(reg && (reg as { ok?: boolean }).ok);

  const nombre = `respaldo-completo-${slug(manifiesto.nombre_conjunto)}-${marcaFecha()}.zip${cifradoActivo ? ".enc" : ""}`;
  return {
    blob: new Blob([aBuffer(salida)], { type: cifradoActivo ? "application/octet-stream" : "application/zip" }),
    nombre, bytes: salida.length, archivos: archivosManifiesto.length, omitidos, cifrado: cifradoActivo, huellaServidorOk,
  };
}

export function descargarBlob(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function descargarTexto(texto: string, nombre: string) {
  descargarBlob(new Blob([texto], { type: "application/json" }), nombre);
}

// ───────────────────────── leer y verificar un archivo ─────────────────────────
export async function leerArchivoRespaldo(archivo: File, clave?: string): Promise<PaqueteLeido> {
  let bytes: Uint8Array = new Uint8Array(await archivo.arrayBuffer());
  const cifrado = estaCifrado(bytes);
  if (cifrado) {
    if (!clave) throw new ClaveRequeridaError();
    bytes = await descifrar(bytes, clave);
  }

  const esZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!esZip) {
    const texto = strFromU8(bytes);
    if (!texto.trimStart().startsWith("{")) throw new Error("El archivo no es un respaldo válido (ni .zip ni .json).");
    return { origen: "json", cifrado, manifiesto: null, datosTexto: texto, archivos: new Map() };
  }

  let entradas: Record<string, Uint8Array>;
  try { entradas = unzipSync(bytes); } catch { throw new Error("El archivo .zip está dañado o incompleto."); }
  const bm = entradas["manifest.json"];
  const bd = entradas["datos.json"];
  if (!bm || !bd) throw new Error("El .zip no contiene manifest.json y datos.json: no es un respaldo de esta aplicación.");

  let manifiesto: ManifiestoPaquete;
  try { manifiesto = JSON.parse(strFromU8(bm)); } catch { throw new Error("El manifiesto del respaldo está dañado."); }
  if (manifiesto.tipo !== TIPO_PAQUETE) throw new Error("Este archivo no es un respaldo reconocido por esta aplicación.");
  if (manifiesto.version > 1) throw new Error("Este respaldo fue creado con una versión más nueva y no se puede restaurar aquí.");

  if ((await sha256Hex(bd)) !== manifiesto.datos_sha256) {
    throw new Error("Los datos del respaldo fueron modificados o están dañados (la huella SHA-256 no coincide).");
  }

  const archivos = new Map<string, Uint8Array>();
  for (const a of manifiesto.archivos ?? []) {
    const contenido = entradas[`storage/${a.bucket}/${a.ruta}`];
    if (!contenido) throw new Error(`Falta el archivo ${a.bucket}/${a.ruta} dentro del respaldo.`);
    if ((await sha256Hex(contenido)) !== a.sha256) throw new Error(`El archivo ${a.bucket}/${a.ruta} está dañado (huella distinta).`);
    archivos.set(`${a.bucket}/${a.ruta}`, contenido);
  }
  return { origen: "zip", cifrado, manifiesto, datosTexto: strFromU8(bd), archivos };
}

// ───────────────────────── restaurar archivos de Storage ─────────────────────────
export async function restaurarArchivosStorage(
  archivos: Map<string, Uint8Array>,
  onProgreso?: (mensaje: string) => void,
): Promise<{ subidos: number; yaExistian: number; errores: string[] }> {
  let subidos = 0, yaExistian = 0;
  const errores: string[] = [];
  let n = 0;
  for (const [clave, bytes] of archivos) {
    n++;
    onProgreso?.(`Restaurando archivos (${n}/${archivos.size})…`);
    const i = clave.indexOf("/");
    const bucket = clave.slice(0, i);
    const ruta = clave.slice(i + 1);
    // upsert:false → NUNCA sobrescribe un archivo que ya existe.
    const { error } = await supabase.storage.from(bucket).upload(ruta, new Blob([aBuffer(bytes)]), { upsert: false });
    if (!error) { subidos++; continue; }
    if (/already exists|duplicate|409/i.test(error.message)) { yaExistian++; continue; }
    errores.push(`${clave}: ${error.message}`);
  }
  return { subidos, yaExistian, errores };
}

// ───────────────────────── tipos de las respuestas SQL ─────────────────────────
export interface FilaVistaPrevia {
  tabla: string; modulo: string; en_respaldo: number; actuales: number; crear: number; actualizar: number; eliminar: number;
}
export interface VistaPrevia {
  integridad: { ok: boolean; errores: string[] };
  nombre_conjunto: string;
  generado_en: string;
  total_filas: number;
  esquema_coincide: boolean;
  tablas: FilaVistaPrevia[];
}
export interface SnapshotInfo {
  id: string; creado_en: string; tipo: "automatico" | "manual" | "pre_restauracion"; motivo: string;
  total_filas: number; tamano_bytes: number; sha256: string; protegido: boolean;
}
export interface EstadoRespaldo {
  ahora: string;
  ultimo_automatico: { id: string; creado_en: string; total_filas: number; tamano_bytes: number } | null;
  ultimo_externo: { id: string; creado_en: string; tamano_bytes: number | null } | null;
  ultima_descarga: { id: string; creado_en: string; estado: string } | null;
  ultimo_error: { creado_en: string; tipo: string; error: string | null } | null;
  snapshots: { total: number; bytes: number };
  cron_activo: boolean;
}
export interface RegistroBitacora {
  id: string; creado_en: string; tipo: string; estado: "ok" | "error" | "advertencia"; origen: string | null;
  total_filas: number | null; tamano_bytes: number | null; error: string | null;
}

export const MODULOS: { id: string; titulo: string; detalle: string }[] = [
  { id: "configuracion", titulo: "Configuración", detalle: "Datos del conjunto, conceptos de cobro y tasas de mora" },
  { id: "residentes", titulo: "Residentes", detalle: "Residentes y accesos al portal" },
  { id: "cartera", titulo: "Cartera", detalle: "Causaciones, deudas, recibos de caja y abonos" },
  { id: "egresos", titulo: "Egresos", detalle: "Comprobantes de egreso" },
  { id: "presupuesto", titulo: "Presupuesto", detalle: "Presupuesto anual y sus líneas" },
  { id: "documentos", titulo: "Documentos", detalle: "Documentos oficiales generados" },
  { id: "comunicados", titulo: "Comunicados", detalle: "Comunicados, reacciones y respuestas" },
  { id: "pqrs", titulo: "PQRS", detalle: "Peticiones, quejas, reclamos y sugerencias" },
  { id: "reservas", titulo: "Reservas", detalle: "Reservas de zonas comunes y sus reglas" },
  { id: "asamblea", titulo: "Asambleas", detalle: "Asambleas, asistencia, poderes, votaciones y resultados" },
];

export function formatearBytes(n: number | null | undefined): string {
  if (!n) return "0 KB";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
