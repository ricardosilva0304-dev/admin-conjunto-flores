"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import {
  Download, Upload, Loader2, ShieldCheck, ShieldAlert, AlertTriangle, CheckCircle2, RotateCcw, Lock,
  Database, History, Camera, Star, FileArchive, RefreshCw, Info, XCircle, Trash2,
} from "lucide-react";
import {
  crearPaqueteRespaldo, descargarBlob, descargarTexto, leerArchivoRespaldo, restaurarArchivosStorage,
  ClaveRequeridaError, MODULOS, formatearBytes,
  type PaqueteLeido, type VistaPrevia, type SnapshotInfo, type EstadoRespaldo, type RegistroBitacora,
} from "@/lib/respaldo";

interface Props {
  role?: string;
  colorAcento: string;
  txtAcento: string;
}

type Origen =
  | { tipo: "archivo"; paquete: PaqueteLeido; nombre: string }
  | { tipo: "snapshot"; id: string; titulo: string };

const TODOS_LOS_MODULOS = MODULOS.map(m => m.id);

interface EventoPapelera {
  id: number; fecha: string; tabla: string; pk: string | null; usuario_nombre: string | null; anterior: Record<string, unknown> | null;
}
const CAMPOS_RESUMEN = ["numero_recibo", "recibo_n", "nombre_completo", "nombre", "concepto", "pagado_a", "asunto", "titulo", "unidad", "monto_total", "monto"];
function resumenFila(a: Record<string, unknown> | null): string {
  if (!a) return "—";
  const partes = CAMPOS_RESUMEN.filter(k => a[k] !== null && a[k] !== undefined && a[k] !== "").slice(0, 3).map(k => `${k.replace(/_/g, " ")}: ${String(a[k])}`);
  return partes.join(" · ") || "—";
}

function fechaLarga(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
}
function hace(iso?: string | null): string {
  if (!iso) return "nunca";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 2) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}
function horasDesde(iso?: string | null): number {
  return iso ? (Date.now() - new Date(iso).getTime()) / 3600000 : Infinity;
}
function mensajeError(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Error desconocido";
}

function Tarjeta({ icono, titulo, acento, children, derecha }: {
  icono: ReactNode; titulo: string; acento: string; children: ReactNode; derecha?: ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white" style={{ backgroundColor: acento }}>{icono}</span>
          <h3 className="text-slate-800 font-black text-sm sm:text-[15px] truncate">{titulo}</h3>
        </div>
        {derecha}
      </header>
      <div className="p-4 sm:p-6">{children}</div>
    </section>
  );
}

function Chip({ tono, children }: { tono: "ok" | "warn" | "err" | "info"; children: ReactNode }) {
  const c = {
    ok: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warn: "bg-amber-50 text-amber-700 border-amber-200",
    err: "bg-rose-50 text-rose-700 border-rose-200",
    info: "bg-slate-50 text-slate-600 border-slate-200",
  }[tono];
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wide ${c}`}>{children}</span>;
}

export default function RespaldoCompleto({ role, colorAcento, txtAcento }: Props) {
  const esAdmin = role !== "contador";

  const [estado, setEstado] = useState<EstadoRespaldo | null>(null);
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [bitacora, setBitacora] = useState<RegistroBitacora[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [nombreConjunto, setNombreConjunto] = useState("");
  const [papelera, setPapelera] = useState<EventoPapelera[] | null>(null); // null = fase 2 aún no instalada
  const [recuperandoId, setRecuperandoId] = useState<number | null>(null);

  // Descarga
  const [clave, setClave] = useState("");
  const [clave2, setClave2] = useState("");
  const [generando, setGenerando] = useState(false);
  const [progreso, setProgreso] = useState("");
  const [resultadoDescarga, setResultadoDescarga] = useState<{ ok: boolean; texto: string; avisos: string[] } | null>(null);
  const [creandoSnapshot, setCreandoSnapshot] = useState(false);

  // Restauración
  const inputArchivo = useRef<HTMLInputElement>(null);
  const [origen, setOrigen] = useState<Origen | null>(null);
  const [archivoPendiente, setArchivoPendiente] = useState<File | null>(null);
  const [claveArchivo, setClaveArchivo] = useState("");
  const [pideClave, setPideClave] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [errorRestaurar, setErrorRestaurar] = useState<string | null>(null);
  const [modulos, setModulos] = useState<string[]>(TODOS_LOS_MODULOS);
  const [modo, setModo] = useState<"combinar" | "reemplazar">("combinar");
  const [vista, setVista] = useState<VistaPrevia | null>(null);
  const [calculandoVista, setCalculandoVista] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");
  const [incluirStorage, setIncluirStorage] = useState(true);
  const [restaurando, setRestaurando] = useState(false);
  const [resultadoRestauracion, setResultadoRestauracion] = useState<{ texto: string; avisos: string[] } | null>(null);

  // ── Carga de estado ───────────────────────────────────────────────
  const cargar = useCallback(async () => {
    if (!esAdmin) { setCargando(false); return; }
    setErrorCarga(null);
    try {
      const [est, snaps, bit, cfg] = await Promise.all([
        supabase.rpc("respaldo_estado"),
        supabase.rpc("respaldo_snapshots_listar"),
        supabase.from("backups_log")
          .select("id,creado_en,tipo,estado,origen,total_filas,tamano_bytes,error")
          .order("creado_en", { ascending: false }).limit(25),
        supabase.from("configuracion_global").select("nombre_conjunto").eq("id", 1).maybeSingle(),
      ]);
      if (est.error) throw est.error;
      if (snaps.error) throw snaps.error;
      if (bit.error) throw bit.error;
      setEstado(est.data as EstadoRespaldo);
      setSnapshots((snaps.data ?? []) as SnapshotInfo[]);
      setBitacora((bit.data ?? []) as RegistroBitacora[]);
      setNombreConjunto((cfg.data as { nombre_conjunto?: string } | null)?.nombre_conjunto ?? "");
      // Papelera (requiere la fase 2). Si la tabla no existe todavía, simplemente no se muestra.
      const pap = await supabase.from("auditoria")
        .select("id,fecha,tabla,pk,usuario_nombre,anterior")
        .eq("operacion", "DELETE").order("fecha", { ascending: false }).limit(20);
      setPapelera(pap.error ? null : ((pap.data ?? []) as EventoPapelera[]));
    } catch (e) {
      setErrorCarga(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [esAdmin]);

  useEffect(() => { void cargar(); }, [cargar]);

  // ── Salud / alertas ───────────────────────────────────────────────
  const alertas = useMemo(() => {
    const out: { tono: "warn" | "err" | "info"; texto: string }[] = [];
    if (!estado) return out;
    if (!estado.cron_activo) out.push({ tono: "err", texto: "La copia automática diaria está desactivada." });
    if (horasDesde(estado.ultimo_automatico?.creado_en) > 30)
      out.push({ tono: "err", texto: `No hay una copia automática reciente (última: ${hace(estado.ultimo_automatico?.creado_en)}).` });
    if (estado.ultimo_error)
      out.push({ tono: "err", texto: `Hubo un error de respaldo ${hace(estado.ultimo_error.creado_en)}: ${estado.ultimo_error.error ?? estado.ultimo_error.tipo}` });
    if (!estado.ultimo_externo)
      out.push({ tono: "info", texto: "Aún no hay copias externas (fuera de Supabase). Configúralas con la guía docs/RESPALDOS.md." });
    else if (horasDesde(estado.ultimo_externo.creado_en) > 30)
      out.push({ tono: "warn", texto: `La última copia externa fue ${hace(estado.ultimo_externo.creado_en)}.` });
    if (horasDesde(estado.ultima_descarga?.creado_en) > 24 * 30)
      out.push({ tono: "info", texto: "No has descargado una copia a tu equipo en más de 30 días." });
    return out;
  }, [estado]);
  const saludable = alertas.every(a => a.tono === "info");

  // ── Descargar copia completa ──────────────────────────────────────
  async function descargar() {
    setResultadoDescarga(null);
    if (clave && clave.length < 8) { setResultadoDescarga({ ok: false, texto: "La contraseña debe tener al menos 8 caracteres.", avisos: [] }); return; }
    if (clave !== clave2) { setResultadoDescarga({ ok: false, texto: "Las contraseñas no coinciden.", avisos: [] }); return; }
    setGenerando(true);
    try {
      const r = await crearPaqueteRespaldo({ clave: clave || undefined, onProgreso: setProgreso });
      descargarBlob(r.blob, r.nombre);
      const avisos: string[] = [];
      if (!r.huellaServidorOk) avisos.push("No se pudo confirmar la huella con el servidor. Descarga una nueva copia para estar seguro.");
      if (r.omitidos.length) avisos.push(`${r.omitidos.length} archivo(s) de Storage no se pudieron incluir: ${r.omitidos.map(o => o.ruta).join(", ")}`);
      if (!r.cifrado) avisos.push("El archivo NO está cifrado y contiene datos personales de residentes. Guárdalo en un lugar privado.");
      setResultadoDescarga({
        ok: r.huellaServidorOk && r.omitidos.length === 0,
        texto: `Copia descargada: ${r.nombre} (${formatearBytes(r.bytes)}, ${r.archivos} archivos de Storage).`,
        avisos,
      });
      setClave(""); setClave2("");
      void cargar();
    } catch (e) {
      setResultadoDescarga({ ok: false, texto: "No se pudo generar la copia: " + mensajeError(e), avisos: [] });
    } finally {
      setGenerando(false); setProgreso("");
    }
  }

  async function crearSnapshotAhora() {
    setCreandoSnapshot(true);
    try {
      const { error } = await supabase.rpc("respaldo_snapshot_ahora", { p_motivo: "Copia manual interna" });
      if (error) throw error;
      await cargar();
    } catch (e) {
      alert("No se pudo crear la copia interna: " + mensajeError(e));
    } finally { setCreandoSnapshot(false); }
  }

  async function descargarSnapshot(s: SnapshotInfo) {
    try {
      const { data, error } = await supabase.rpc("respaldo_snapshot_descargar", { p_id: s.id });
      if (error) throw error;
      descargarTexto(String(data), `copia-interna-${s.creado_en.slice(0, 16).replace(/[:T]/g, "-")}.json`);
    } catch (e) { alert("No se pudo descargar la copia: " + mensajeError(e)); }
  }

  async function alternarProteccion(s: SnapshotInfo) {
    const { error } = await supabase.rpc("respaldo_snapshot_proteger", { p_id: s.id, p_protegido: !s.protegido });
    if (error) alert(error.message); else void cargar();
  }

  async function recuperarFila(ev: EventoPapelera) {
    if (!confirm(`¿Recuperar este registro de «${ev.tabla}»?\n${resumenFila(ev.anterior)}`)) return;
    setRecuperandoId(ev.id);
    try {
      const { error } = await supabase.rpc("respaldo_recuperar_fila", { p_auditoria_id: ev.id });
      if (error) throw error;
      alert("Registro recuperado. Recarga la pantalla correspondiente para verlo.");
      await cargar();
    } catch (e) { alert(mensajeError(e)); }
    finally { setRecuperandoId(null); }
  }

  // ── Restauración ──────────────────────────────────────────────────
  function reiniciarRestauracion() {
    setOrigen(null); setVista(null); setErrorRestaurar(null); setConfirmacion("");
    setArchivoPendiente(null); setPideClave(false); setClaveArchivo("");
    setModulos(TODOS_LOS_MODULOS); setModo("combinar"); setIncluirStorage(true);
    if (inputArchivo.current) inputArchivo.current.value = "";
  }

  async function abrirArchivo(file: File, claveUsada?: string) {
    setErrorRestaurar(null); setResultadoRestauracion(null); setVista(null); setOrigen(null);
    setLeyendo(true);
    try {
      const paquete = await leerArchivoRespaldo(file, claveUsada);
      setPideClave(false); setArchivoPendiente(null);
      setOrigen({ tipo: "archivo", paquete, nombre: file.name });
    } catch (e) {
      if (e instanceof ClaveRequeridaError) { setArchivoPendiente(file); setPideClave(true); }
      else { setErrorRestaurar(mensajeError(e)); if (pideClave) setClaveArchivo(""); }
    } finally { setLeyendo(false); }
  }

  function elegirSnapshot(s: SnapshotInfo) {
    setErrorRestaurar(null); setResultadoRestauracion(null); setVista(null);
    setOrigen({ tipo: "snapshot", id: s.id, titulo: `Copia interna del ${fechaLarga(s.creado_en)}` });
    setTimeout(() => document.getElementById("panel-restaurar")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  // Recalcula la vista previa cada vez que cambia el origen, los módulos o el modo.
  useEffect(() => {
    if (!origen || modulos.length === 0) { setVista(null); return; }
    let cancelado = false;
    setCalculandoVista(true);
    (async () => {
      const args = origen.tipo === "snapshot"
        ? { p_snapshot_id: origen.id, p_modulos: modulos, p_modo: modo }
        : { p_datos: origen.paquete.datosTexto, p_modulos: modulos, p_modo: modo };
      const { data, error } = await supabase.rpc("respaldo_vista_previa", args);
      if (cancelado) return;
      if (error) { setErrorRestaurar(error.message); setVista(null); }
      else { setErrorRestaurar(null); setVista(data as VistaPrevia); }
      setCalculandoVista(false);
    })();
    return () => { cancelado = true; };
  }, [origen, modulos, modo]);

  function alternarModulo(id: string) {
    setModulos(prev => {
      const activo = prev.includes(id);
      let sig = activo ? prev.filter(m => m !== id) : [...prev, id];
      // Reemplazar "residentes" exige incluir sus dependientes.
      if (modo === "reemplazar" && !activo && id === "residentes") sig = Array.from(new Set([...sig, "cartera", "comunicados", "pqrs", "asamblea"]));
      if (modo === "reemplazar" && activo && ["cartera", "comunicados", "pqrs", "asamblea"].includes(id)) sig = sig.filter(m => m !== "residentes");
      return sig;
    });
  }

  const resumenPorModulo = useMemo(() => {
    const mapa: Record<string, { en: number; crear: number; actualizar: number; eliminar: number }> = {};
    for (const f of vista?.tablas ?? []) {
      const m = (mapa[f.modulo] ??= { en: 0, crear: 0, actualizar: 0, eliminar: 0 });
      m.en += f.en_respaldo; m.crear += f.crear; m.actualizar += f.actualizar; m.eliminar += f.eliminar;
    }
    return mapa;
  }, [vista]);
  const totales = useMemo(() => Object.values(resumenPorModulo).reduce(
    (a, m) => ({ crear: a.crear + m.crear, actualizar: a.actualizar + m.actualizar, eliminar: a.eliminar + m.eliminar }),
    { crear: 0, actualizar: 0, eliminar: 0 }), [resumenPorModulo]);

  const archivosDelPaquete = origen?.tipo === "archivo" ? origen.paquete.archivos : null;
  const confirmacionOk = confirmacion.trim() === nombreConjunto.trim() && nombreConjunto.trim() !== "";
  const puedeRestaurar = !!origen && !!vista?.integridad.ok && modulos.length > 0 && confirmacionOk && !restaurando && !calculandoVista;

  async function restaurar() {
    if (!origen || !puedeRestaurar) return;
    setRestaurando(true); setErrorRestaurar(null);
    try {
      const args = origen.tipo === "snapshot"
        ? { p_snapshot_id: origen.id, p_modulos: modulos, p_modo: modo, p_confirmacion: confirmacion.trim() }
        : { p_datos: origen.paquete.datosTexto, p_modulos: modulos, p_modo: modo, p_confirmacion: confirmacion.trim() };
      const { data, error } = await supabase.rpc("respaldo_restaurar", args);
      if (error) throw error;
      const avisos: string[] = [];
      let textoStorage = "";
      if (incluirStorage && archivosDelPaquete && archivosDelPaquete.size > 0) {
        const r = await restaurarArchivosStorage(archivosDelPaquete, setProgreso);
        textoStorage = ` Archivos: ${r.subidos} restaurados, ${r.yaExistian} ya existían.`;
        if (r.errores.length) avisos.push(`No se pudieron restaurar ${r.errores.length} archivo(s): ${r.errores.join(" | ")}`);
      }
      const res = data as { snapshot_id?: string };
      setResultadoRestauracion({
        texto: `Restauración completada en una sola transacción. Se guardó una copia previa del estado anterior (puedes deshacer desde "Copias internas").${textoStorage}${res?.snapshot_id ? "" : ""}`,
        avisos,
      });
      reiniciarRestauracion();
      await cargar();
    } catch (e) {
      setErrorRestaurar("No se restauró nada (la operación se revirtió completa): " + mensajeError(e));
    } finally { setRestaurando(false); setProgreso(""); }
  }

  // ── Render ────────────────────────────────────────────────────────
  if (!esAdmin) {
    return (
      <Tarjeta icono={<Lock size={18} />} titulo="Copias de seguridad" acento={colorAcento}>
        <p className="text-slate-500 text-sm">Solo un administrador puede crear o restaurar copias de seguridad.</p>
      </Tarjeta>
    );
  }
  if (cargando) {
    return <div className="flex items-center justify-center gap-2 py-16 text-slate-400 text-sm"><Loader2 className="animate-spin" size={18} /> Cargando copias de seguridad…</div>;
  }

  const botonPrimario = "flex items-center justify-center gap-2 font-black h-11 px-5 rounded-xl text-[11px] uppercase tracking-widest hover:opacity-90 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed";
  const botonSecundario = "flex items-center justify-center gap-2 bg-slate-100 text-slate-600 font-black h-9 px-3 rounded-lg text-[10px] uppercase tracking-wider hover:bg-slate-200 active:scale-95 transition-all disabled:opacity-40";
  const input = "w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300";

  return (
    <>
      {errorCarga && (
        <div role="alert" className="flex items-start gap-2 text-rose-600 text-xs font-semibold bg-rose-50 border border-rose-200 rounded-xl p-3">
          <AlertTriangle size={15} className="shrink-0 mt-0.5" /> No se pudo leer el estado de los respaldos: {errorCarga}
        </div>
      )}

      {/* ── ESTADO DE PROTECCIÓN ── */}
      <Tarjeta
        icono={saludable ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
        titulo={saludable ? "Tus datos están protegidos" : "Atención: revisa tus copias de seguridad"}
        acento={saludable ? "#059669" : "#dc2626"}
        derecha={<button type="button" onClick={() => { setCargando(true); void cargar(); }} className={botonSecundario} aria-label="Actualizar"><RefreshCw size={13} /></button>}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { t: "Copia automática diaria", v: estado?.ultimo_automatico, extra: estado?.ultimo_automatico ? `${estado.ultimo_automatico.total_filas.toLocaleString("es-CO")} registros` : "", ok: !!estado?.cron_activo && horasDesde(estado?.ultimo_automatico?.creado_en) <= 30 },
            { t: "Copia externa (fuera de Supabase)", v: estado?.ultimo_externo, extra: estado?.ultimo_externo ? formatearBytes(estado.ultimo_externo.tamano_bytes) : "no configurada", ok: !!estado?.ultimo_externo && horasDesde(estado.ultimo_externo.creado_en) <= 30 },
            { t: "Última descarga a tu equipo", v: estado?.ultima_descarga, extra: "", ok: horasDesde(estado?.ultima_descarga?.creado_en) <= 24 * 30 },
          ].map(k => (
            <div key={k.t} className="rounded-xl border border-slate-200 p-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{k.t}</p>
              <p className="text-slate-800 font-black text-sm mt-1 flex items-center gap-1.5">
                {k.ok ? <CheckCircle2 size={14} className="text-emerald-600" /> : <AlertTriangle size={14} className="text-amber-600" />}
                {hace(k.v?.creado_en)}
              </p>
              {k.extra && <p className="text-slate-400 text-[11px] mt-0.5">{k.extra}</p>}
            </div>
          ))}
        </div>
        {alertas.length > 0 && (
          <ul className="mt-4 space-y-2">
            {alertas.map((a, i) => (
              <li key={i} className={`flex items-start gap-2 text-xs font-semibold rounded-lg p-2.5 border ${a.tono === "err" ? "bg-rose-50 border-rose-200 text-rose-700" : a.tono === "warn" ? "bg-amber-50 border-amber-200 text-amber-700" : "bg-slate-50 border-slate-200 text-slate-600"}`}>
                {a.tono === "info" ? <Info size={14} className="shrink-0 mt-0.5" /> : <AlertTriangle size={14} className="shrink-0 mt-0.5" />} {a.texto}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      {/* ── DESCARGAR ── */}
      <Tarjeta icono={<Download size={18} />} titulo="Descargar copia completa" acento={colorAcento}>
        <p className="text-slate-500 text-xs leading-relaxed">
          Un único archivo <code className="bg-slate-100 px-1 rounded font-bold text-slate-600">.zip</code> con <strong>todo</strong>: configuración, residentes, cartera, recibos, egresos,
          presupuesto, documentos, comunicados, PQRS, reservas, y los archivos de Storage (logos y adjuntos). Incluye huellas SHA-256 para detectar cualquier daño o alteración.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Contraseña de cifrado (recomendada)</span>
            <input type="password" autoComplete="new-password" value={clave} onChange={e => setClave(e.target.value)} placeholder="Mínimo 8 caracteres" className={input + " mt-1"} />
          </label>
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Repetir contraseña</span>
            <input type="password" autoComplete="new-password" value={clave2} onChange={e => setClave2(e.target.value)} disabled={!clave} className={input + " mt-1"} />
          </label>
        </div>
        <p className="text-amber-700 bg-amber-50 border border-amber-200 rounded-lg text-[11px] font-semibold p-2.5 mt-3 flex gap-2">
          <Lock size={13} className="shrink-0 mt-0.5" /> Si cifras la copia y pierdes la contraseña, <strong className="mx-1">no hay forma de recuperarla</strong>. Anótala en un lugar seguro.
        </p>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-4">
          <button type="button" onClick={descargar} disabled={generando} className={botonPrimario} style={{ backgroundColor: colorAcento, color: txtAcento }}>
            {generando ? <Loader2 size={14} className="animate-spin" /> : <FileArchive size={14} />}
            {generando ? "Generando…" : clave ? "Descargar copia cifrada" : "Descargar copia"}
          </button>
          {generando && progreso && <span className="text-slate-400 text-xs font-semibold">{progreso}</span>}
        </div>
        {resultadoDescarga && (
          <div role="status" className={`mt-4 rounded-xl border p-3 text-xs font-semibold space-y-1.5 ${resultadoDescarga.ok ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-amber-50 border-amber-200 text-amber-800"}`}>
            <p className="flex items-start gap-2">{resultadoDescarga.ok ? <CheckCircle2 size={14} className="shrink-0 mt-0.5" /> : <AlertTriangle size={14} className="shrink-0 mt-0.5" />} {resultadoDescarga.texto}</p>
            {resultadoDescarga.avisos.map((a, i) => <p key={i} className="pl-6">• {a}</p>)}
          </div>
        )}
      </Tarjeta>

      {/* ── COPIAS INTERNAS ── */}
      <Tarjeta
        icono={<Database size={18} />} titulo="Copias internas (automáticas y puntos de restauración)" acento={colorAcento}
        derecha={<button type="button" onClick={crearSnapshotAhora} disabled={creandoSnapshot} className={botonSecundario}>
          {creandoSnapshot ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />} Crear ahora</button>}
      >
        <p className="text-slate-500 text-xs leading-relaxed mb-3">
          Cada día a las 3:00 a.m. se guarda una copia verificada dentro de Supabase (se conservan 14 diarias + 1 por mes durante 6 meses).
          Antes de cada restauración se crea otra automáticamente, por si necesitas deshacerla. Protege (⭐) las que quieras conservar siempre.
        </p>
        {snapshots.length === 0 ? (
          <p className="text-slate-400 text-xs">Todavía no hay copias internas.</p>
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-xs min-w-[560px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="px-1 py-2 font-black">Fecha</th><th className="px-1 py-2 font-black">Tipo</th>
                  <th className="px-1 py-2 font-black text-right">Registros</th><th className="px-1 py-2 font-black text-right">Tamaño</th><th className="px-1 py-2" />
                </tr>
              </thead>
              <tbody>
                {snapshots.slice(0, 20).map(s => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="px-1 py-2 text-slate-700 font-semibold whitespace-nowrap">{fechaLarga(s.creado_en)}</td>
                    <td className="px-1 py-2">
                      <Chip tono={s.tipo === "pre_restauracion" ? "warn" : s.tipo === "automatico" ? "ok" : "info"}>
                        {s.tipo === "pre_restauracion" ? "Antes de restaurar" : s.tipo === "automatico" ? "Automática" : "Manual"}
                      </Chip>
                    </td>
                    <td className="px-1 py-2 text-right text-slate-600">{s.total_filas.toLocaleString("es-CO")}</td>
                    <td className="px-1 py-2 text-right text-slate-600">{formatearBytes(s.tamano_bytes)}</td>
                    <td className="px-1 py-2">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => alternarProteccion(s)} className={botonSecundario} title={s.protegido ? "Quitar protección" : "Proteger (no se borrará)"}>
                          <Star size={13} className={s.protegido ? "fill-amber-400 text-amber-500" : ""} /></button>
                        <button type="button" onClick={() => descargarSnapshot(s)} className={botonSecundario} title="Descargar .json"><Download size={13} /></button>
                        <button type="button" onClick={() => elegirSnapshot(s)} className={botonSecundario}><RotateCcw size={13} /> Restaurar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      {/* ── RESTAURAR ── */}
      <div id="panel-restaurar" />
      <Tarjeta icono={<RotateCcw size={18} />} titulo="Restaurar" acento={colorAcento}>
        {resultadoRestauracion && (
          <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 p-3 text-xs font-semibold space-y-1.5">
            <p className="flex items-start gap-2"><CheckCircle2 size={14} className="shrink-0 mt-0.5" /> {resultadoRestauracion.texto}</p>
            {resultadoRestauracion.avisos.map((a, i) => <p key={i} className="pl-6 text-amber-700">• {a}</p>)}
            <button type="button" onClick={() => window.location.reload()} className={botonSecundario + " ml-6"}><RefreshCw size={13} /> Recargar la aplicación</button>
          </div>
        )}

        {!origen && (
          <div className="space-y-3">
            <p className="text-slate-500 text-xs leading-relaxed">
              Elige un archivo de respaldo (.zip, .zip.enc o .json) o usa el botón <strong>Restaurar</strong> de una copia interna. Antes de cambiar nada verás una vista previa
              exacta de lo que se creará, actualizará o eliminará.
            </p>
            <input ref={inputArchivo} type="file" accept=".zip,.enc,.json,application/zip,application/json" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) void abrirArchivo(f); }} />
            <button type="button" onClick={() => inputArchivo.current?.click()} disabled={leyendo} className={botonPrimario} style={{ backgroundColor: colorAcento, color: txtAcento }}>
              {leyendo ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {leyendo ? "Verificando archivo…" : "Elegir archivo de respaldo"}
            </button>
            {pideClave && archivoPendiente && (
              <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                <p className="text-xs font-semibold text-slate-600 flex items-center gap-2"><Lock size={13} /> Este respaldo está cifrado. Escribe su contraseña:</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input type="password" value={claveArchivo} onChange={e => setClaveArchivo(e.target.value)} className={input} autoFocus />
                  <button type="button" disabled={!claveArchivo || leyendo} onClick={() => void abrirArchivo(archivoPendiente, claveArchivo)} className={botonPrimario} style={{ backgroundColor: colorAcento, color: txtAcento }}>Abrir</button>
                </div>
              </div>
            )}
          </div>
        )}

        {errorRestaurar && (
          <div role="alert" className="mt-3 flex items-start gap-2 text-rose-700 text-xs font-semibold bg-rose-50 border border-rose-200 rounded-xl p-3">
            <XCircle size={15} className="shrink-0 mt-0.5" /> {errorRestaurar}
          </div>
        )}

        {origen && (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-slate-800 text-sm font-black truncate">{origen.tipo === "archivo" ? origen.nombre : origen.titulo}</p>
                <p className="text-slate-500 text-[11px] font-semibold">
                  {vista ? <>Conjunto: {vista.nombre_conjunto} · Generado: {fechaLarga(vista.generado_en)} · {Number(vista.total_filas).toLocaleString("es-CO")} registros</> : "Calculando…"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {vista && (vista.integridad.ok
                  ? <Chip tono="ok"><ShieldCheck size={11} /> Integridad verificada</Chip>
                  : <Chip tono="err"><XCircle size={11} /> Archivo dañado</Chip>)}
                <button type="button" onClick={reiniciarRestauracion} disabled={restaurando} className={botonSecundario}>Cambiar</button>
              </div>
            </div>

            {vista && !vista.integridad.ok && (
              <ul className="text-rose-700 text-xs font-semibold bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-1">
                {vista.integridad.errores.map((m, i) => <li key={i}>• {m}</li>)}
                <li className="pt-1">No se puede restaurar un respaldo que no pasa la verificación.</li>
              </ul>
            )}
            {vista?.integridad.ok && !vista.esquema_coincide && (
              <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs font-semibold flex gap-2">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" /> La estructura de la base de datos cambió desde que se hizo este respaldo. Las columnas nuevas quedarán vacías. Revisa la vista previa con cuidado.
              </p>
            )}

            {vista?.integridad.ok && (
              <>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">1 · ¿Cómo restaurar?</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {([
                      { id: "combinar", t: "Recuperar y completar (recomendado)", d: "Devuelve lo que falte y deja igual lo demás. Si borraste algo por error, vuelve. No elimina nada." },
                      { id: "reemplazar", t: "Volver exactamente a ese momento", d: "Deja los módulos elegidos idénticos a la copia. Lo creado después se elimina (queda en la copia previa)." },
                    ] as const).map(o => (
                      <button key={o.id} type="button" onClick={() => setModo(o.id)}
                        className={`text-left rounded-xl border p-3 transition-all ${modo === o.id ? "border-slate-800 bg-slate-50 ring-1 ring-slate-800" : "border-slate-200 hover:bg-slate-50"}`}>
                        <p className="text-sm font-black text-slate-800">{o.t}</p>
                        <p className="text-[11px] text-slate-500 mt-1 leading-snug">{o.d}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">2 · ¿Qué restaurar?</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MODULOS.map(m => {
                      const r = resumenPorModulo[m.id];
                      const activo = modulos.includes(m.id);
                      return (
                        <label key={m.id} className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-all ${activo ? "border-slate-300 bg-white" : "border-slate-100 bg-slate-50 opacity-70"}`}>
                          <input type="checkbox" checked={activo} onChange={() => alternarModulo(m.id)} className="mt-1 accent-slate-800" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-black text-slate-800">{m.titulo}</span>
                            <span className="block text-[11px] text-slate-400 leading-snug">{m.detalle}</span>
                            {activo && r && (
                              <span className="flex flex-wrap gap-1.5 mt-1.5">
                                <Chip tono="info">{r.en} en la copia</Chip>
                                {r.crear > 0 && <Chip tono="ok">+{r.crear} se crean</Chip>}
                                {r.actualizar > 0 && <Chip tono="info">{r.actualizar} coinciden</Chip>}
                                {r.eliminar > 0 && <Chip tono="err">−{r.eliminar} se eliminan</Chip>}
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {modo === "reemplazar" && (
                    <p className="text-[11px] text-slate-500 mt-2">Al reemplazar “Residentes” también se reemplazan Cartera, Comunicados y PQRS, porque dependen de ellos.</p>
                  )}
                </div>

                <div className={`rounded-xl border p-3 text-xs font-semibold ${totales.eliminar > 0 ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-slate-50 border-slate-200 text-slate-700"}`}>
                  {calculandoVista ? "Calculando…" : <>Resumen: <strong>{totales.crear}</strong> registros se crearán, <strong>{totales.actualizar}</strong> coinciden por identificador (se igualan a la copia) y <strong>{totales.eliminar}</strong> se eliminarán.</>}
                </div>

                {archivosDelPaquete && archivosDelPaquete.size > 0 && (
                  <label className="flex items-start gap-2 text-xs text-slate-600 font-semibold cursor-pointer">
                    <input type="checkbox" checked={incluirStorage} onChange={e => setIncluirStorage(e.target.checked)} className="mt-0.5 accent-slate-800" />
                    Restaurar también los {archivosDelPaquete.size} archivos de Storage que falten (nunca se sobrescribe uno existente).
                  </label>
                )}

                <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">3 · Confirmar</p>
                  <p className="text-xs text-slate-500 leading-relaxed flex gap-2"><Camera size={13} className="shrink-0 mt-0.5" /> Antes de aplicar, se guarda automáticamente una copia del estado actual. Todo ocurre en una sola transacción: si algo falla, no se cambia nada.</p>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600">Escribe el nombre del conjunto para confirmar: <strong>{nombreConjunto}</strong></span>
                    <input value={confirmacion} onChange={e => setConfirmacion(e.target.value)} className={input + " mt-1"} placeholder={nombreConjunto} autoComplete="off" />
                  </label>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                    <button type="button" onClick={restaurar} disabled={!puedeRestaurar} className={botonPrimario} style={{ backgroundColor: modo === "reemplazar" ? "#dc2626" : colorAcento, color: modo === "reemplazar" ? "#fff" : txtAcento }}>
                      {restaurando ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} {restaurando ? "Restaurando…" : "Restaurar ahora"}
                    </button>
                    {restaurando && progreso && <span className="text-slate-400 text-xs font-semibold">{progreso}</span>}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Tarjeta>

      {/* ── PAPELERA ── */}
      {papelera !== null && (
        <Tarjeta icono={<Trash2 size={18} />} titulo="Papelera: registros eliminados recientemente" acento={colorAcento}>
          <p className="text-slate-500 text-xs leading-relaxed mb-3">Todo registro que se elimine queda guardado aquí con su contenido original. Puedes devolverlo con un clic.</p>
          {papelera.length === 0 ? <p className="text-slate-400 text-xs">No hay registros eliminados.</p> : (
            <ul className="divide-y divide-slate-100">
              {papelera.map(ev => (
                <li key={ev.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-700 capitalize">{ev.tabla.replace(/_/g, " ")} <span className="text-slate-400 font-semibold normal-case">· {fechaLarga(ev.fecha)}{ev.usuario_nombre ? ` · ${ev.usuario_nombre}` : ""}</span></p>
                    <p className="text-[11px] text-slate-500 truncate">{resumenFila(ev.anterior)}</p>
                  </div>
                  <button type="button" onClick={() => recuperarFila(ev)} disabled={recuperandoId === ev.id} className={botonSecundario}>
                    {recuperandoId === ev.id ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} Recuperar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      )}

      {/* ── BITÁCORA ── */}
      <Tarjeta icono={<History size={18} />} titulo="Historial de respaldos" acento={colorAcento}>
        {bitacora.length === 0 ? <p className="text-slate-400 text-xs">Sin registros todavía.</p> : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-xs min-w-[520px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="px-1 py-2 font-black">Fecha</th><th className="px-1 py-2 font-black">Evento</th><th className="px-1 py-2 font-black">Origen</th>
                  <th className="px-1 py-2 font-black">Estado</th><th className="px-1 py-2 font-black text-right">Registros</th>
                </tr>
              </thead>
              <tbody>
                {bitacora.map(b => (
                  <tr key={b.id} className="border-t border-slate-100 align-top">
                    <td className="px-1 py-2 text-slate-700 font-semibold whitespace-nowrap">{fechaLarga(b.creado_en)}</td>
                    <td className="px-1 py-2 text-slate-600 capitalize">{b.tipo.replace("_", " ")}</td>
                    <td className="px-1 py-2 text-slate-500">{b.origen ?? "—"}</td>
                    <td className="px-1 py-2">
                      <Chip tono={b.estado === "ok" ? "ok" : b.estado === "error" ? "err" : "warn"}>{b.estado}</Chip>
                      {b.error && <span className="block text-rose-600 text-[10px] mt-0.5 max-w-[220px]">{b.error}</span>}
                    </td>
                    <td className="px-1 py-2 text-right text-slate-500">{b.total_filas?.toLocaleString("es-CO") ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
    </>
  );
}
