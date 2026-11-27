"use client";
import { useState, useEffect, useCallback, useMemo, useRef, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import { hashPin } from "./portal/PortalContext";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { formatearUnidad, hexToRgba } from "@/lib/utils";
import {
  KeyRound, MessageSquare, Megaphone, Loader2, CheckCircle2,
  PlusCircle, X, Send, Trash2, Pin, Eye, EyeOff,
  ChevronDown, ChevronUp, Clock, Search, Users,
  ShieldCheck, ShieldOff, ExternalLink, AlertCircle,
  Bell, RefreshCw,
  Paperclip, File, FileText, FileImage, FileVideo, FileAudio,
  Download, MessageCircle, Receipt,
} from "lucide-react";
import { HeaderLeaves } from "./ui/BrandDecor";
import { CargandoInline } from "@/components/ui/PantallaCarga";
import GestionPagos from "./PagosReportados";

type AdminTab = "pines" | "pqrs" | "comunicados" | "pagos";

// Colores por estado (explícitos: no dependen de variables CSS del contenedor)
const ESTADOS: Record<string, { bg: string; fg: string; borde: string; dot: string }> = {
  "Abierto": { bg: "#fffbeb", fg: "#b45309", borde: "#fde68a", dot: "#f59e0b" },
  "En proceso": { bg: "#eff6ff", fg: "#1d4ed8", borde: "#bfdbfe", dot: "#3b82f6" },
  "Cerrado": { bg: "#ecfdf5", fg: "#047857", borde: "#a7f3d0", dot: "#10b981" },
};

// ── ESTILO COMPARTIDO ─────────────────────────────────────────────────────────

// Negro puro, igual que Recaudo.
const FONDO_PANEL = "#000";
const SOMBRA_OSCURA = "shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]";


// ── ÚLTIMO INGRESO AL PORTAL ──────────────────────────────────────────────────
// La fecha la registra la función `portal_login` en la fila de `sesiones_portal`.
// Se detecta el nombre de la columna entre los más comunes (ver
// supabase/pendientes/portal_01_ultimo_acceso.sql si aún no existe).
const CAMPOS_ULTIMO_ACCESO = ["ultimo_acceso", "ultimo_ingreso", "ultimo_login", "ultima_conexion", "ultima_sesion", "last_login", "last_access", "last_seen"];

function detectarCampoUltimoAcceso(sesiones: any[]): string | null {
  for (const s of sesiones) {
    for (const c of CAMPOS_ULTIMO_ACCESO) if (c in s) return c;
  }
  return null;
}

// "Ahora", "hace 5 min", "hace 3 h", "hace 2 d" y, pasada una semana, la fecha corta.
function haceCuanto(iso: string): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return "—";
  const min = Math.max(0, Math.floor((Date.now() - t) / 60000));
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `hace ${d} d`;
  return new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

function fechaCompleta(iso: string): string {
  return new Date(iso).toLocaleString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });
}

// Hojas del AppHeader a su proporción real (150×56) para que nunca se recorten.
function HojasMarca({ color, className = "" }: { color: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`absolute pointer-events-none select-none aspect-[150/56] ${className}`}>
      <HeaderLeaves color={color} className="w-full h-full" />
    </div>
  );
}

// Texto legible (blanco u oscuro) sobre el color de acento que elija el usuario.
function textoSobre(hex: string): string {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (h.length !== 6) return "#ffffff";
  const [r, g, b] = [0, 2, 4]
    .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

// Tarjeta KPI del panel oscuro. En celular se oculta el icono y el subtítulo para que quepan 3 en fila.
function KpiOscuro({ icono: Icono, color, label, valor, sub }: {
  icono: ComponentType<{ size?: number }>; color: string; label: string; valor: ReactNode; sub?: string;
}) {
  return (
    <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5 sm:p-3 min-w-0 flex items-center gap-2.5 sm:gap-3">
      <span className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center shrink-0 ring-1"
        style={{ backgroundColor: hexToRgba(color, 0.18), color, ["--tw-ring-color" as any]: hexToRgba(color, 0.35) }}>
        <Icono size={16} />
      </span>
      <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
      <div className="min-w-0">
        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">{label}</p>
        <p className="text-white font-extrabold text-xl sm:text-2xl tabular-nums leading-tight truncate">{valor}</p>
        {sub && <p className="hidden sm:block text-[10.5px] text-slate-500 font-semibold truncate">{sub}</p>}
      </div>
    </div>
  );
}

// Interruptor (reemplaza los iconos ToggleLeft/Right: más grande y claro para tocar)
function Interruptor({ activo, onChange, acento, color, etiqueta }: {
  activo: boolean; onChange: () => void; acento: string; color?: string; etiqueta: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} onClick={onChange}
      className="relative w-11 h-6 rounded-full transition-colors shrink-0 active:scale-95"
      style={{ backgroundColor: activo ? (color || acento) : "#cbd5e1" }}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${activo ? "translate-x-5" : ""}`} />
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS DE ARCHIVOS
// ─────────────────────────────────────────────────────────────────────────────
const MAX_SIZE_MB = 20;
const MAX_FILES = 6;

function isImage(name: string) {
  const ext = (name || "").split(".").pop()?.toLowerCase() || "";
  return ["jpg", "jpeg", "png", "gif", "webp", "avif"].includes(ext);
}

function getFileName(url: string) {
  try {
    const decoded = decodeURIComponent(url);
    const raw = decoded.split("/").pop() || "";
    return raw.replace(/^\d+-[a-z0-9]+\./, "");
  } catch { return url.split("/").pop() || "archivo"; }
}

function formatBytes(bytes: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(name: string) {
  const ext = (name || "").split(".").pop()?.toLowerCase() || "";
  if (["jpg", "jpeg", "png", "gif", "webp", "svg", "avif"].includes(ext))
    return <FileImage size={14} className="text-blue-500" />;
  if (["mp4", "mov", "avi", "mkv", "webm"].includes(ext))
    return <FileVideo size={14} className="text-purple-500" />;
  if (["mp3", "wav", "ogg", "m4a"].includes(ext))
    return <FileAudio size={14} className="text-pink-500" />;
  if (ext === "pdf") return <FileText size={14} className="text-red-500" />;
  return <File size={14} className="text-slate-500" />;
}

interface Adjunto { url: string; nombre?: string; tipo?: string; tamanio?: number; }

// ─────────────────────────────────────────────────────────────────────────────
// HOOK: subida de cualquier tipo de archivo
// ─────────────────────────────────────────────────────────────────────────────
function useArchivos(carpeta: string) {
  const [archivos, setArchivos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<(string | null)[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function agregar(e: React.ChangeEvent<HTMLInputElement>) {
    const nuevos = Array.from(e.target.files || []);
    const validos: File[] = [];
    for (const f of nuevos) {
      if (archivos.length + validos.length >= MAX_FILES) {
        alert(`Máximo ${MAX_FILES} archivos.`); break;
      }
      if (f.size > MAX_SIZE_MB * 1024 * 1024) {
        alert(`"${f.name}" supera ${MAX_SIZE_MB} MB.`); continue;
      }
      validos.push(f);
    }
    setArchivos(p => [...p, ...validos]);
    validos.forEach(f => {
      if (isImage(f.name)) {
        const r = new FileReader();
        r.onload = ev => setPreviews(p => [...p, ev.target?.result as string]);
        r.readAsDataURL(f);
      } else {
        setPreviews(p => [...p, null]);
      }
    });
    if (inputRef.current) inputRef.current.value = "";
  }

  function quitar(idx: number) {
    setArchivos(p => p.filter((_, i) => i !== idx));
    setPreviews(p => p.filter((_, i) => i !== idx));
  }

  function reset() { setArchivos([]); setPreviews([]); }

  async function subirTodos(): Promise<Adjunto[]> {
    if (archivos.length === 0) return [];
    setSubiendo(true);
    const resultado: Adjunto[] = [];
    for (const f of archivos) {
      const ext = f.name.split(".").pop();
      const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("portal-assets").upload(path, f, { upsert: true });
      if (!error) {
        const { data } = supabase.storage.from("portal-assets").getPublicUrl(path);
        resultado.push({ url: data.publicUrl, nombre: safe, tipo: f.type || "application/octet-stream", tamanio: f.size });
      }
    }
    setSubiendo(false);
    return resultado;
  }

  return { archivos, previews, subiendo, inputRef, agregar, quitar, reset, subirTodos };
}

// ─────────────────────────────────────────────────────────────────────────────
// WIDGET: selector/preview de archivos para subir
// ─────────────────────────────────────────────────────────────────────────────
function ArchivosUpload({ hook, label = "Adjuntar archivos (opcional)" }: {
  hook: ReturnType<typeof useArchivos>;
  label?: string;
}) {
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-1.5 flex-wrap text-[10px] font-black text-slate-500 uppercase tracking-widest">
        <Paperclip size={11} className="text-slate-400" /> {label}
        <span className="font-semibold normal-case tracking-normal text-slate-400">· máx. {MAX_FILES} · {MAX_SIZE_MB} MB c/u</span>
      </label>
      {hook.archivos.length > 0 && (
        <div className="space-y-1.5">
          {hook.archivos.map((f, i) => (
            <div key={i} className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
              {hook.previews[i] ? (
                <img src={hook.previews[i]!} className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-slate-200" alt="" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0">
                  {getFileIcon(f.name)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-700 truncate">{f.name}</p>
                <p className="text-[10px] text-slate-400">{formatBytes(f.size)}</p>
              </div>
              <button type="button" onClick={() => hook.quitar(i)} aria-label="Quitar archivo"
                className="w-9 h-9 flex items-center justify-center text-slate-300 hover:text-white hover:bg-rose-500 rounded-xl transition-colors flex-shrink-0">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      {hook.archivos.length < MAX_FILES && (
        <button type="button" onClick={() => hook.inputRef.current?.click()}
          className="w-full border-2 border-dashed border-slate-200 rounded-xl py-4 flex flex-col items-center gap-1.5 transition-all group hover:border-[var(--accent)] hover:bg-slate-50">
          <Paperclip size={18} className="text-slate-300 transition-colors group-hover:text-[var(--accent)]" />
          <span className="text-xs font-bold text-slate-400 group-hover:text-[var(--accent)]">
            {hook.archivos.length === 0 ? "Toca para adjuntar archivos" : "Agregar más archivos"}
          </span>
          <span className="text-[10px] text-slate-300">Imágenes, PDF, Word, Excel, videos y más</span>
        </button>
      )}
      <input ref={hook.inputRef} type="file" multiple onChange={hook.agregar} className="hidden" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// WIDGET: ver adjuntos guardados (imágenes en galería, resto como chips)
// ─────────────────────────────────────────────────────────────────────────────
function AdjuntosVer({ adjuntos, legacyUrls }: {
  adjuntos?: Adjunto[] | null;
  legacyUrls?: string[] | null;
}) {
  // Normalizar: nuevo campo o legacy imagenes_urls
  const items: Adjunto[] =
    adjuntos ||
    (legacyUrls ? legacyUrls.map(u => ({ url: u, nombre: getFileName(u) })) : []);
  if (items.length === 0) return null;

  const imagenes = items.filter(a => isImage(a.nombre || a.url));
  const otros = items.filter(a => !isImage(a.nombre || a.url));

  return (
    <div className="space-y-2 mt-3">
      {imagenes.length > 0 && (
        <div className={`grid gap-2 ${imagenes.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {imagenes.map((a, i) => (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer"
              className="block rounded-xl overflow-hidden border border-slate-200 bg-white hover:opacity-90 transition-opacity">
              <img src={a.url} alt={a.nombre || ""} className="w-full object-contain max-h-44" />
            </a>
          ))}
        </div>
      )}
      {otros.length > 0 && (
        <div className="space-y-1.5">
          {otros.map((a, i) => (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" download={a.nombre}
              className="flex items-center gap-2.5 bg-white border border-slate-200 hover:border-[var(--accent)] hover:bg-slate-50 rounded-xl px-3 py-2.5 transition-all group">
              <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0">
                {getFileIcon(a.nombre || a.url)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-700 truncate group-hover:text-slate-900">
                  {a.nombre || getFileName(a.url)}
                </p>
                {a.tamanio ? <p className="text-[10px] text-slate-400">{formatBytes(a.tamanio)}</p> : null}
              </div>
              <Download size={14} className="text-slate-300 group-hover:text-[var(--accent)] flex-shrink-0 transition-colors" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// GESTIÓN DE PINES
// ─────────────────────────────────────────────────────────────────────────────
function GestionPines({ slot }: { slot: HTMLElement | null }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const txtAcento = textoSobre(acento);
  const [residentes, setResidentes] = useState<any[]>([]);
  const [sesiones, setSesiones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPin, setShowPin] = useState<Record<number, boolean>>({});
  const [pinVisible, setPinVisible] = useState<Record<number, boolean>>({});
  const [nuevoPin, setNuevoPin] = useState<Record<number, string>>({});
  const [guardando, setGuardando] = useState<number | null>(null);
  const [exito, setExito] = useState<number | null>(null);
  const [filtroIngreso, setFiltroIngreso] = useState<"todos" | "ingresaron" | "nunca">("todos");

  const cargar = useCallback(async () => {
    setLoading(true);
    const [rRes, sRes] = await Promise.all([
      supabase.from("residentes").select("id,nombre,torre,apartamento")
        .neq("torre", "Torre 1").order("torre").order("apartamento"),
      supabase.from("sesiones_portal").select("*"),
    ]);
    if (rRes.data) setResidentes(rRes.data);
    if (sRes.data) setSesiones(sRes.data);
    setLoading(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const getSesion = (resId: number) => sesiones.find(s => s.residente_id === resId);

  // Columna donde `portal_login` guarda el último ingreso (null si aún no existe)
  const campoAcceso = useMemo(() => detectarCampoUltimoAcceso(sesiones), [sesiones]);
  const ultimoIngreso = (resId: number): string | null => {
    const ses = getSesion(resId);
    return campoAcceso && ses ? (ses[campoAcceso] ?? null) : null;
  };

  async function guardarPin(resId: number) {
    const pin = nuevoPin[resId]?.trim();
    if (!pin || pin.length < 4) { alert("El PIN debe tener al menos 4 caracteres."); return; }
    if (!/^[a-zA-Z0-9]+$/.test(pin)) { alert("El PIN solo puede contener letras y números."); return; }
    setGuardando(resId);
    const pinHash = await hashPin(pin.toUpperCase());
    const sesionExistente = getSesion(resId);
    if (sesionExistente) {
      await supabase.from("sesiones_portal").update({ pin_hash: pinHash, pin_plano: pin.toUpperCase(), activo: true }).eq("id", sesionExistente.id);
    } else {
      await supabase.from("sesiones_portal").insert([{ residente_id: resId, pin_hash: pinHash, pin_plano: pin.toUpperCase(), activo: true }]);
    }
    setGuardando(null);
    setNuevoPin(prev => ({ ...prev, [resId]: "" }));
    setExito(resId);
    setTimeout(() => setExito(null), 3000);
    cargar();
  }

  async function toggleActivo(resId: number) {
    const ses = getSesion(resId);
    if (!ses) return;
    await supabase.from("sesiones_portal").update({ activo: !ses.activo }).eq("id", ses.id);
    cargar();
  }

  const [aplicandoTodos, setAplicandoTodos] = useState(false);

  async function toggleTodos(activar: boolean) {
    const idsConAcceso = sesiones
      .filter(s => residentes.some(r => r.id === s.residente_id))
      .map(s => s.id);
    if (idsConAcceso.length === 0) return;
    const mensaje = activar
      ? `¿Activar el acceso al portal para las ${idsConAcceso.length} unidades con PIN asignado?`
      : `¿Desactivar el acceso al portal para las ${idsConAcceso.length} unidades con PIN asignado?`;
    if (!window.confirm(mensaje)) return;
    setAplicandoTodos(true);
    await supabase.from("sesiones_portal").update({ activo: activar }).in("id", idsConAcceso);
    setAplicandoTodos(false);
    cargar();
  }

  const filtrados = residentes.filter(r => {
    if (campoAcceso && filtroIngreso !== "todos") {
      const ingreso = ultimoIngreso(r.id);
      if (filtroIngreso === "ingresaron" && !ingreso) return false;
      if (filtroIngreso === "nunca" && (ingreso || !getSesion(r.id))) return false;
    }
    return true;
  });

  const porTorre: Record<string, any[]> = {};
  filtrados.forEach(r => {
    const t = r.torre;
    if (!porTorre[t]) porTorre[t] = [];
    porTorre[t].push(r);
  });

  const totalActivos = sesiones.filter(s => s.activo && residentes.some(r => r.id === s.residente_id)).length;
  const totalSinAcceso = residentes.filter(r => !getSesion(r.id)).length;
  const totalIngresaron = campoAcceso ? residentes.filter(r => ultimoIngreso(r.id)).length : 0;
  const totalNuncaIngresaron = campoAcceso ? residentes.filter(r => getSesion(r.id) && !ultimoIngreso(r.id)).length : 0;

  if (loading) return (
    <div className="flex justify-center py-20">
      <CargandoInline acento={config.colorAcento} mensaje="Cargando portal" />
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">

      {slot && createPortal(
        <>
          <KpiOscuro icono={Users} color={acento} label="Unidades" valor={residentes.length} sub="Sin contar Torre 1" />
          <KpiOscuro icono={ShieldCheck} color="#34d399" label="Con acceso" valor={totalActivos} sub="PIN activo" />
          <KpiOscuro icono={ShieldOff} color="#94a3b8" label="Sin PIN" valor={totalSinAcceso} sub="Sin acceso aún" />
        </>, slot
      )}

      {/* ── CONTROL DE ACCESO ── */}
      <section className="relative bg-white rounded-2xl border border-slate-200 shadow-sm">
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          <HojasMarca color={acento} className="top-0 right-0 h-[52px] sm:h-[64px] rotate-180 opacity-70" />
        </div>

        <div className="relative p-3 sm:p-4 space-y-2.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
              <KeyRound size={19} style={{ color: acento }} />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Control de acceso</p>
              <h3 className="text-base sm:text-[17px] font-black text-slate-900 tracking-tight leading-tight mt-0.5">PINs del portal</h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="w-4 h-[3px] rounded-full shrink-0" style={{ backgroundColor: acento }} />
                <p className="text-[11px] sm:text-xs text-slate-400 font-semibold">
                  <span className="sm:hidden">Letras y números · mín. 4 caracteres</span>
                  <span className="hidden sm:inline">Letras y números · mínimo 4 caracteres · Torre 1 excluida</span>
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {/* Filtro por ingreso al portal (solo si ya se registra el último acceso) */}
            {campoAcceso && (
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl w-full">
                {([
                  { key: "todos", label: "Todos", n: residentes.length },
                  { key: "ingresaron", label: "Ya ingresaron", n: totalIngresaron },
                  { key: "nunca", label: "Nunca ingresaron", n: totalNuncaIngresaron },
                ] as const).map(({ key, label, n }) => {
                  const activo = filtroIngreso === key;
                  return (
                    <button key={key} type="button" onClick={() => setFiltroIngreso(key)}
                      className="h-9 flex items-center justify-center gap-1.5 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-black whitespace-nowrap transition-all active:scale-[0.97]"
                      style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#64748b" }}>
                      <span>{label}</span>
                      <span className="hidden sm:inline text-[10px] tabular-nums px-1.5 py-0.5 rounded-md leading-none shrink-0"
                        style={activo ? { backgroundColor: "rgba(255,255,255,0.22)" } : { backgroundColor: "#e2e8f0", color: "#64748b" }}>{n}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!campoAcceso && sesiones.length > 0 && (
            <p className="flex items-start gap-1.5 text-[10.5px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-snug">
              <AlertCircle size={13} className="shrink-0 mt-px" />
              Para ver cuándo ingresó cada propietario falta registrar la fecha en el inicio de sesión del portal (ver supabase/pendientes/portal_01_ultimo_acceso.sql).
            </p>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 sm:p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                <span className="w-1 h-3.5 rounded-full" style={{ backgroundColor: acento }} /> Acceso masivo
              </p>
              <span className="text-[10px] text-slate-400 font-semibold text-right"><span className="sm:hidden">Solo con PIN</span><span className="hidden sm:inline">Solo unidades con PIN asignado</span></span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => toggleTodos(true)} disabled={aplicandoTodos}
                className="h-10 flex items-center justify-center gap-1.5 sm:gap-2 px-2 rounded-lg text-[10.5px] sm:text-[11px] font-black uppercase tracking-wider sm:tracking-widest whitespace-nowrap transition-all active:scale-[0.98] disabled:opacity-40 hover:opacity-90"
                style={{ backgroundColor: acento, color: txtAcento }}>
                {aplicandoTodos ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                Activar<span className="hidden sm:inline">&nbsp;todos</span>
              </button>
              <button type="button" onClick={() => toggleTodos(false)} disabled={aplicandoTodos}
                className="h-10 flex items-center justify-center gap-1.5 sm:gap-2 px-2 rounded-lg text-[10.5px] sm:text-[11px] font-black uppercase tracking-wider sm:tracking-widest whitespace-nowrap transition-all active:scale-[0.98] disabled:opacity-40 bg-white text-slate-600 border border-slate-200 hover:bg-slate-100">
                {aplicandoTodos ? <Loader2 size={14} className="animate-spin" /> : <ShieldOff size={14} />}
                Desactivar<span className="hidden sm:inline">&nbsp;todos</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {Object.keys(porTorre).length === 0 && (
        <div className="py-14 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-white">
          <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Search size={24} className="text-slate-300" />
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Sin resultados</p>
        </div>
      )}

      {/* ── UNIDADES POR TORRE ── */}
      {Object.entries(porTorre).map(([torre, residRes]) => {
        const activos = residRes.filter(r => getSesion(r.id)?.activo).length;
        return (
          <section key={torre} className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm">
            <div className="px-4 sm:px-5 py-2.5 flex items-center gap-2.5 border-b border-white/[0.08]" style={{ background: FONDO_PANEL }}>
              <span className="w-1 h-4 rounded-full" style={{ backgroundColor: acento }} />
              <p className="text-[11px] font-black uppercase tracking-widest text-white">{torre}</p>
              <span className="text-[10px] font-bold text-slate-300 bg-white/10 px-2 py-0.5 rounded-full">{residRes.length}</span>
              <span className="ml-auto text-[10px] font-black uppercase tracking-wide tabular-nums" style={{ color: acento }}>
                {activos}/{residRes.length} activos
              </span>
            </div>

            <div className="p-2.5 sm:p-3 bg-slate-50/60 grid gap-2 sm:gap-2.5 grid-cols-[repeat(auto-fill,minmax(min(100%,215px),1fr))]">
              {residRes.map(r => {
                const ses = getSesion(r.id);
                const tieneAcceso = !!ses;
                const activo = ses?.activo ?? false;
                const mostrarPin = showPin[r.id];
                const unidad = formatearUnidad(`T${r.torre.slice(-1)}`, r.apartamento, config.formatoUnidad);
                const esExito = exito === r.id;
                return (
                  <div key={r.id}
                    className="bg-white rounded-xl border p-3 transition-all"
                    style={
                      esExito ? { borderColor: hexToRgba(acento, 0.5), boxShadow: `0 0 0 3px ${hexToRgba(acento, 0.14)}` }
                        : tieneAcceso && !activo ? { opacity: 0.6, borderColor: "#e2e8f0" }
                          : !tieneAcceso ? { borderStyle: "dashed", borderColor: "#cbd5e1" }
                            : { borderColor: "#e2e8f0" }
                    }
                  >
                    <div className="flex items-center gap-2.5 mb-2">
                      <span className="px-2.5 py-1.5 rounded-lg text-[10.5px] font-black text-white bg-black whitespace-nowrap leading-none">{unidad}</span>
                      <p className="flex-1 min-w-0 text-[12px] font-black text-slate-900 truncate uppercase leading-tight">{r.nombre.split(" ").slice(0, 2).join(" ")}</p>
                      {tieneAcceso && (
                        <Interruptor activo={activo} onChange={() => toggleActivo(r.id)} acento={acento} etiqueta="Activar o desactivar acceso" />
                      )}
                    </div>

                    <div className="mb-2 min-h-4 flex items-center justify-between gap-2">
                      {esExito ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-slate-700">
                          <CheckCircle2 size={11} style={{ color: acento }} /> PIN actualizado
                        </span>
                      ) : tieneAcceso ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-slate-500 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activo ? "#10b981" : "#cbd5e1" }} />
                            {activo ? "Acceso activo" : "Desactivado"}
                          </span>
                          {campoAcceso && (() => {
                            const ingreso = ultimoIngreso(r.id);
                            if (!ingreso) return <span className="text-[9.5px] font-bold text-slate-400 italic truncate" title="Aún no ha entrado al portal">Nunca ingresó</span>;
                            const reciente = Date.now() - new Date(ingreso).getTime() < 24 * 3600 * 1000;
                            return (
                              <span className="text-[9.5px] font-bold tabular-nums truncate" style={{ color: reciente ? "#059669" : "#94a3b8" }} title={`Último ingreso: ${fechaCompleta(ingreso)}`}>
                                Ingresó {haceCuanto(ingreso)}
                              </span>
                            );
                          })()}
                        </>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400 italic">Sin PIN asignado</span>
                      )}
                    </div>

                    {tieneAcceso && (
                      <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 h-9">
                        <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 shrink-0">PIN actual</span>
                        {ses?.pin_plano ? (
                          <span className="flex items-center gap-1 min-w-0">
                            <span className="text-[13px] font-black tracking-[0.2em] text-slate-800 tabular-nums truncate select-all">
                              {pinVisible[r.id] ? ses.pin_plano : "•".repeat(String(ses.pin_plano).length)}
                            </span>
                            <button type="button" onClick={() => setPinVisible(prev => ({ ...prev, [r.id]: !prev[r.id] }))}
                              aria-label={pinVisible[r.id] ? "Ocultar PIN actual" : "Ver PIN actual"}
                              className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 shrink-0">
                              {pinVisible[r.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 italic truncate" title="Asigna un PIN nuevo para poder verlo aquí">No disponible</span>
                        )}
                      </div>
                    )}

                    <button type="button" onClick={() => {
                      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
                      const pin = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
                      setNuevoPin(prev => ({ ...prev, [r.id]: pin }));
                      setShowPin(prev => ({ ...prev, [r.id]: true }));
                    }}
                      className="w-full mb-1.5 h-8 rounded-lg border border-dashed border-slate-300 text-[10px] font-black uppercase tracking-wide text-slate-500 transition-all flex items-center justify-center gap-1.5 active:scale-[0.98] hover:bg-slate-50 hover:border-[var(--accent)] hover:text-[var(--accent)]">
                      <RefreshCw size={11} /> PIN aleatorio
                    </button>

                    <div className="flex gap-1.5">
                      <div className="relative flex-1 min-w-0">
                        <input type={mostrarPin ? "text" : "password"} maxLength={8}
                          placeholder={tieneAcceso ? "Cambiar PIN…" : "Asignar PIN"}
                          value={nuevoPin[r.id] || ""}
                          onChange={e => setNuevoPin(prev => ({ ...prev, [r.id]: e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() }))}
                          onKeyDown={e => { if (e.key === "Enter" && nuevoPin[r.id]) guardarPin(r.id); }}
                          className="w-full h-9 bg-slate-50 border border-slate-200 pl-3 pr-9 rounded-lg text-[13px] font-black tracking-widest text-slate-800 outline-none focus:bg-white focus:border-[var(--accent)] transition-all placeholder:tracking-normal placeholder:font-semibold placeholder:text-[11px] placeholder:text-slate-400" />
                        <button type="button" onClick={() => setShowPin(prev => ({ ...prev, [r.id]: !prev[r.id] }))}
                          aria-label={mostrarPin ? "Ocultar PIN" : "Mostrar PIN"}
                          className="absolute right-0.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700">
                          {mostrarPin ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      </div>
                      <button onClick={() => guardarPin(r.id)} disabled={!nuevoPin[r.id] || guardando === r.id}
                        aria-label="Guardar PIN"
                        className="h-9 w-9 rounded-lg disabled:opacity-30 hover:opacity-90 active:scale-95 transition-all flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: acento, color: txtAcento }}>
                        {guardando === r.id ? <Loader2 size={14} className="animate-spin" /> : esExito ? <CheckCircle2 size={14} /> : <KeyRound size={14} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// GESTIÓN DE PQRS
// ─────────────────────────────────────────────────────────────────────────────
function PQRSItem({ p, onRefresh }: { p: any; onRefresh: () => void }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const txtAcento = textoSobre(acento);
  const [abierto, setAbierto] = useState(false);
  const [respuesta, setRespuesta] = useState("");
  const [guardando, setGuardando] = useState(false);
  const archivosHook = useArchivos("pqrs/respuestas");
  const conf = ESTADOS[p.estado] || ESTADOS["Abierto"];
  const res = p.residentes;
  const unidad = res ? formatearUnidad(`T${res.torre?.slice(-1)}`, res.apartamento, config.formatoUnidad) : "—";
  const fecha = new Date(p.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });

  // Normalizar adjuntos de la solicitud
  const adjuntosSolicitud: Adjunto[] | null =
    p.adjuntos || (p.imagenes_urls ? p.imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);
  const adjuntosRespuesta: Adjunto[] | null =
    p.respuesta_adjuntos || (p.respuesta_imagenes_urls ? p.respuesta_imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);

  const cantAdjuntos = adjuntosSolicitud?.length || 0;

  async function guardarRespuesta(estadoNuevo: string) {
    const texto = respuesta.trim();
    if (!texto && estadoNuevo !== "En proceso") { alert("Escribe una respuesta antes de marcar como resuelto."); return; }
    setGuardando(true);
    const nuevosAdjuntos = await archivosHook.subirTodos();
    await supabase.from("pqrs").update({
      estado: estadoNuevo,
      respuesta: texto || null,
      respuesta_adjuntos: nuevosAdjuntos.length > 0 ? nuevosAdjuntos : null,
      // Legacy compat
      respuesta_imagenes_urls: nuevosAdjuntos.filter(a => isImage(a.nombre || a.url)).map(a => a.url),
      respondido_en: texto ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("id", p.id);
    setGuardando(false);
    setRespuesta("");
    archivosHook.reset();
    setAbierto(false);
    onRefresh();
  }

  return (
    <div className={`bg-white rounded-2xl border overflow-hidden transition-shadow ${abierto ? "shadow-md" : "shadow-sm"}`}
      style={{ borderColor: abierto ? conf.borde : "#e2e8f0" }}>
      <button onClick={() => setAbierto(!abierto)}
        className="w-full px-4 py-3.5 sm:py-4 flex items-center gap-3 hover:bg-slate-50/70 transition-colors text-left">
        <span className="w-1.5 self-stretch rounded-full shrink-0" style={{ backgroundColor: conf.dot }} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
            <span className="text-[9.5px] font-black text-white bg-[#151c27] px-2 py-0.5 rounded-md uppercase tracking-wide">{p.tipo}</span>
            <span className="text-[10.5px] font-semibold text-slate-400">{unidad} · {fecha}</span>
            {cantAdjuntos > 0 && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                <Paperclip size={9} /> {cantAdjuntos}
              </span>
            )}
          </div>
          <p className="text-[13.5px] font-black text-slate-900 leading-snug truncate">{p.asunto}</p>
          {res && <p className="text-[10.5px] text-slate-400 font-semibold mt-0.5 truncate uppercase">{res.nombre}</p>}
        </div>
        <span className="hidden sm:inline-flex flex-shrink-0 text-[10px] font-black px-2.5 py-1 rounded-lg border uppercase tracking-wide"
          style={{ backgroundColor: conf.bg, color: conf.fg, borderColor: conf.borde }}>
          {p.estado}
        </span>
        <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all"
          style={abierto ? { backgroundColor: acento, color: txtAcento } : { backgroundColor: "#f1f5f9", color: "#94a3b8" }}>
          {abierto ? <ChevronUp size={15} strokeWidth={2.5} /> : <ChevronDown size={15} strokeWidth={2.5} />}
        </span>
      </button>

      {/* Estado visible en pantallas muy angostas */}
      <div className="sm:hidden px-4 pb-3 -mt-1">
        <span className="inline-flex text-[10px] font-black px-2.5 py-1 rounded-lg border uppercase tracking-wide"
          style={{ backgroundColor: conf.bg, color: conf.fg, borderColor: conf.borde }}>
          {p.estado}
        </span>
      </div>

      {abierto && (
        <div className="border-t border-slate-100 px-4 py-4 space-y-3 bg-slate-50/60">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-3 min-w-0">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Residente</p>
              <p className="text-xs font-black text-slate-800 truncate uppercase">{res?.nombre}</p>
              <p className="text-[10.5px] text-slate-500 font-semibold">{unidad}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3 min-w-0">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Fecha</p>
              <p className="text-xs font-black text-slate-800">{fecha}</p>
              <p className="text-[10.5px] text-slate-500 font-semibold truncate">{p.tipo}</p>
            </div>
          </div>

          {/* Solicitud del residente */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Solicitud</p>
            <p className="text-sm text-slate-700 leading-relaxed break-words">{p.descripcion}</p>
            <AdjuntosVer adjuntos={adjuntosSolicitud} />
          </div>

          {/* Respuesta ya registrada */}
          {p.respuesta && (
            <div className="rounded-xl p-3.5 border" style={{ backgroundColor: hexToRgba(acento, 0.06), borderColor: hexToRgba(acento, 0.25) }}>
              <p className="text-[9px] font-black uppercase tracking-widest mb-1.5 flex items-center gap-1.5" style={{ color: acento }}>
                <CheckCircle2 size={11} /> Respuesta registrada
              </p>
              <p className="text-sm leading-relaxed text-slate-700 break-words">{p.respuesta}</p>
              <AdjuntosVer adjuntos={adjuntosRespuesta} />
            </div>
          )}

          {/* Formulario respuesta */}
          {p.estado !== "Cerrado" && (
            <div className="space-y-3 pt-1">
              <textarea rows={3} value={respuesta}
                onChange={e => setRespuesta(e.target.value)}
                placeholder="Escribe la respuesta para el residente…"
                className="w-full bg-white border border-slate-200 text-slate-800 text-sm p-3.5 rounded-xl outline-none focus:border-[var(--accent)] focus:ring-4 transition-all resize-none placeholder:text-slate-400"
                style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }} />
              <ArchivosUpload hook={archivosHook} label="Adjuntar archivos a la respuesta (opcional)" />
              <div className="flex gap-2">
                <button onClick={() => guardarRespuesta("En proceso")} disabled={guardando}
                  className="h-12 px-4 rounded-xl text-[11px] font-black uppercase tracking-wide transition-all flex items-center gap-1.5 border active:scale-95 disabled:opacity-50 hover:opacity-80"
                  style={{ backgroundColor: ESTADOS["En proceso"].bg, color: ESTADOS["En proceso"].fg, borderColor: ESTADOS["En proceso"].borde }}>
                  <Clock size={13} /> En proceso
                </button>
                <button onClick={() => guardarRespuesta("Cerrado")} disabled={guardando}
                  className="flex-1 h-12 rounded-xl text-[11px] font-black uppercase tracking-wide hover:opacity-90 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60"
                  style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 12px 24px -12px ${hexToRgba(acento, 0.6)}` }}>
                  {guardando
                    ? <><Loader2 size={14} className="animate-spin" /> {archivosHook.subiendo ? "Subiendo archivos…" : "Guardando…"}</>
                    : <><Send size={13} /> Responder y cerrar</>}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GestionPQRS({ slot }: { slot: HTMLElement | null }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const txtAcento = textoSobre(acento);
  const [pqrsList, setPqrsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState("Todos");

  const cargar = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("pqrs").select("*, residentes(nombre, torre, apartamento)")
      .order("created_at", { ascending: false });
    if (data) setPqrsList(data);
    setLoading(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const estadoFiltros = ["Todos", "Abierto", "En proceso", "Cerrado"];
  const filtrados = pqrsList.filter(p => filtroEstado === "Todos" ? true : p.estado === filtroEstado);
  const contadores = pqrsList.reduce<Record<string, number>>((acc, p) => {
    acc[p.estado] = (acc[p.estado] || 0) + 1; return acc;
  }, {});

  if (loading) return <div className="flex justify-center py-20"><CargandoInline acento={acento} mensaje="Cargando PQRS" /></div>;

  return (
    <div className="space-y-4 sm:space-y-6">

      {slot && createPortal(
        <>
          <KpiOscuro icono={AlertCircle} color="#fbbf24" label="Abiertos" valor={contadores["Abierto"] || 0} sub="Sin atender" />
          <KpiOscuro icono={Clock} color="#60a5fa" label="En proceso" valor={contadores["En proceso"] || 0} sub="En gestión" />
          <KpiOscuro icono={CheckCircle2} color="#34d399" label="Cerrados" valor={contadores["Cerrado"] || 0} sub="Resueltos" />
        </>, slot
      )}

      <section className="relative bg-white rounded-2xl border border-slate-200 shadow-sm">
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          <HojasMarca color={acento} className="top-0 right-0 h-[72px] sm:h-[96px] rotate-180 opacity-70" />
        </div>

        <div className="relative p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
              <MessageSquare size={22} style={{ color: acento }} />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Solicitudes</p>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-tight mt-0.5">Peticiones, quejas y reclamos</h3>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="w-5 h-[3px] rounded-full shrink-0" style={{ backgroundColor: acento }} />
                <p className="text-[11px] sm:text-xs text-slate-400 font-semibold">{filtrados.length} de {pqrsList.length} {pqrsList.length === 1 ? "solicitud" : "solicitudes"}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
            {estadoFiltros.map(f => {
              const activo = filtroEstado === f;
              const cant = f === "Todos" ? pqrsList.length : (contadores[f] || 0);
              return (
                <button key={f} onClick={() => setFiltroEstado(f)}
                  className="h-11 flex items-center justify-center gap-1.5 px-2 rounded-lg text-[10px] sm:text-xs font-black transition-all active:scale-[0.97]"
                  style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#64748b" }}>
                  <span className="truncate">{f}</span>
                  <span className="text-[10px] tabular-nums px-1.5 py-0.5 rounded-md leading-none shrink-0"
                    style={activo ? { backgroundColor: "rgba(255,255,255,0.22)" } : { backgroundColor: "#e2e8f0", color: "#64748b" }}>
                    {cant}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {filtrados.length === 0 ? (
              <div className="py-14 text-center border-2 border-dashed border-slate-200 rounded-2xl">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <MessageSquare size={24} className="text-slate-300" />
                </div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Sin solicitudes</p>
              </div>
            ) : filtrados.map(p => <PQRSItem key={p.id} p={p} onRefresh={cargar} />)}
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// GESTIÓN DE COMUNICADOS
// ─────────────────────────────────────────────────────────────────────────────
function ComunicadoAdminItem({ c, onRefresh }: { c: any; onRefresh: () => void }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [reacciones, setReacciones] = useState<any[]>([]);
  const [numRespuestas, setNumRespuestas] = useState<number>(0);
  const [loadingStats, setLoadingStats] = useState(false);
  const [abierto, setAbierto] = useState(false);

  async function cargarStats() {
    if (loadingStats || abierto) return;
    setLoadingStats(true);
    const [rRes, cRes] = await Promise.all([
      supabase.from("comunicados_reacciones").select("emoji").eq("comunicado_id", c.id),
      supabase.from("comunicados_respuestas").select("id", { count: "exact", head: true }).eq("comunicado_id", c.id),
    ]);
    if (rRes.data) setReacciones(rRes.data);
    if (cRes.count !== null) setNumRespuestas(cRes.count);
    setLoadingStats(false);
    setAbierto(true);
  }

  async function toggleActivo() {
    await supabase.from("comunicados").update({ activo: !c.activo }).eq("id", c.id);
    onRefresh();
  }

  async function eliminar() {
    if (!confirm("¿Eliminar este comunicado y todas sus reacciones/respuestas?")) return;
    await supabase.from("comunicados_reacciones").delete().eq("comunicado_id", c.id);
    await supabase.from("comunicados_respuestas").delete().eq("comunicado_id", c.id);
    await supabase.from("comunicados").delete().eq("id", c.id);
    onRefresh();
  }

  const adjuntos: any[] | null =
    c.adjuntos || (c.imagenes_urls ? c.imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);

  // Agrupar reacciones
  const conteos: Record<string, number> = {};
  reacciones.forEach(r => { conteos[r.emoji] = (conteos[r.emoji] || 0) + 1; });

  return (
    <div className={`bg-white rounded-2xl border overflow-hidden shadow-sm transition-all ${!c.activo ? "opacity-60" : ""}`}
      style={{ borderColor: c.importante ? "#fcd34d" : "#e2e8f0", borderLeftWidth: c.importante ? 4 : 1 }}>

      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={c.importante ? { backgroundColor: "#fffbeb", color: "#d97706" } : { backgroundColor: hexToRgba(acento, 0.14), color: acento }}>
            {c.importante ? <Pin size={17} /> : <Megaphone size={17} />}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
              {c.importante && (
                <span className="inline-flex items-center gap-1 text-[9.5px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md uppercase tracking-wide">
                  <Pin size={8} /> Importante
                </span>
              )}
              <span className="text-[9.5px] font-black px-2 py-0.5 rounded-md uppercase tracking-wide"
                style={c.activo ? { color: "#047857", backgroundColor: "#ecfdf5" } : { color: "#94a3b8", backgroundColor: "#f1f5f9" }}>
                {c.activo ? "Visible" : "Oculto"}
              </span>
              <span className="text-[10.5px] text-slate-400 font-semibold">
                {new Date(c.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
              </span>
              {adjuntos && adjuntos.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                  <Paperclip size={9} /> {adjuntos.length}
                </span>
              )}
            </div>
            <p className="text-[14px] font-black text-slate-900 leading-snug">{c.titulo}</p>
            <p className="text-xs text-slate-500 leading-relaxed mt-1 line-clamp-2">{c.cuerpo}</p>
          </div>

          {/* Acciones */}
          <div className="flex flex-col sm:flex-row gap-1.5 flex-shrink-0">
            <button onClick={toggleActivo} title={c.activo ? "Ocultar" : "Mostrar"} aria-label={c.activo ? "Ocultar" : "Mostrar"}
              className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-400 hover:text-[var(--accent)] hover:border-[var(--accent)] transition-all active:scale-95">
              {c.activo ? <Eye size={15} /> : <EyeOff size={15} />}
            </button>
            <button onClick={eliminar} title="Eliminar" aria-label="Eliminar"
              className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-400 hover:bg-rose-500 hover:border-rose-500 hover:text-white transition-all active:scale-95">
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Adjuntos */}
        {adjuntos && adjuntos.length > 0 && (
          <AdjuntosVer adjuntos={adjuntos} />
        )}

        {/* Stats engagement — toggle */}
        <button onClick={cargarStats}
          className="mt-3 w-full flex items-center gap-3 text-[11px] text-slate-400 hover:text-slate-700 transition-colors border-t border-slate-100 pt-3">
          {loadingStats
            ? <Loader2 size={13} className="animate-spin" />
            : <>
              <span className="flex items-center gap-1.5 font-semibold">
                <MessageCircle size={13} /> {numRespuestas > 0 ? `${numRespuestas} comentario${numRespuestas !== 1 ? "s" : ""}` : "Ver interacciones"}
              </span>
              {Object.entries(conteos).length > 0 && (
                <span className="flex items-center gap-0.5">
                  {Object.entries(conteos).map(([emoji]) => (
                    <span key={emoji} className="text-sm">{emoji}</span>
                  ))}
                  <span className="ml-1 font-semibold">{reacciones.length}</span>
                </span>
              )}
              {!abierto && <ChevronDown size={12} className="ml-auto" />}
            </>
          }
        </button>

        {/* Detalle engagement expandido */}
        {abierto && (
          <div className="mt-2 space-y-2 animate-in slide-in-from-top-1 duration-200">
            {Object.entries(conteos).length > 0 ? (
              <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-3">
                <p className="text-[9.5px] font-black text-amber-700 uppercase tracking-widest mb-2">Reacciones</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(conteos).sort((a, b) => b[1] - a[1]).map(([emoji, count]) => (
                    <span key={emoji} className="flex items-center gap-1 bg-white border border-amber-200 px-2.5 py-1 rounded-lg text-sm font-bold text-slate-700">
                      {emoji} <span className="text-[11px] text-slate-500">{count}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 text-center py-1">Sin reacciones aún.</p>
            )}
            <div className="flex items-center gap-2 px-1">
              <MessageCircle size={13} className="text-slate-400" />
              <p className="text-xs text-slate-500 font-medium">
                {numRespuestas > 0
                  ? `${numRespuestas} residente${numRespuestas !== 1 ? "s" : ""} comentaron en este comunicado.`
                  : "Nadie ha comentado aún."}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function GestionComunicados({ slot }: { slot: HTMLElement | null }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const txtAcento = textoSobre(acento);
  const [comunicados, setComunicados] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState({ titulo: "", cuerpo: "", importante: false });
  const archivosHook = useArchivos("comunicados");

  const cargar = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("comunicados").select("*").order("created_at", { ascending: false });
    if (data) setComunicados(data);
    setLoading(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!form.titulo.trim() || !form.cuerpo.trim()) return;
    setGuardando(true);
    const adjuntos = await archivosHook.subirTodos();
    await supabase.from("comunicados").insert([{
      titulo: form.titulo.trim(),
      cuerpo: form.cuerpo.trim(),
      importante: form.importante,
      activo: true,
      adjuntos: adjuntos.length > 0 ? adjuntos : null,
      // Legacy compat
      imagenes_urls: adjuntos.filter(a => isImage(a.nombre || a.url)).map(a => a.url),
    }]);
    setGuardando(false);
    setShowForm(false);
    setForm({ titulo: "", cuerpo: "", importante: false });
    archivosHook.reset();
    cargar();
  }

  const cerrarForm = () => { archivosHook.reset(); setForm({ titulo: "", cuerpo: "", importante: false }); setShowForm(false); };

  if (loading) return <div className="flex justify-center py-20"><CargandoInline acento={acento} mensaje="Cargando comunicados" /></div>;

  const visibles = comunicados.filter(c => c.activo).length;
  const importantes = comunicados.filter(c => c.importante).length;
  const campo = "w-full bg-slate-50 border border-slate-200 px-4 rounded-xl text-sm text-slate-800 outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all placeholder:text-slate-400 placeholder:font-normal";
  const ringStyle = { ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) };

  return (
    <div className="space-y-4 sm:space-y-6">

      {slot && createPortal(
        <>
          <KpiOscuro icono={Megaphone} color={acento} label="Publicados" valor={comunicados.length} sub="Comunicados" />
          <KpiOscuro icono={Eye} color="#34d399" label="Visibles" valor={visibles} sub="En el portal" />
          <KpiOscuro icono={Pin} color="#fbbf24" label="Importantes" valor={importantes} sub="Destacados" />
        </>, slot
      )}

      {showForm ? (
        /* ── FORMULARIO: cabecera y pie oscuros, cuerpo claro ── */
        <form onSubmit={guardar} className={`relative rounded-2xl bg-white border border-slate-200 ${SOMBRA_OSCURA}`}>
          <div className="relative overflow-hidden rounded-t-2xl flex items-center justify-between gap-3 px-4 sm:px-6 py-4 sm:py-5 border-b border-white/[0.06]" style={{ background: FONDO_PANEL }}>
            <HojasMarca color={acento} className="bottom-0 right-0 h-[72%] sm:h-full opacity-60" />
            <div className="relative flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
                <Megaphone size={21} style={{ color: txtAcento }} />
              </div>
              <span className="w-px h-9 bg-white/10 shrink-0 hidden sm:block" />
              <div className="min-w-0">
                <h3 className="text-white font-bold text-[16px] sm:text-xl leading-tight">Nuevo comunicado</h3>
                <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 sm:mt-1.5">Se publicará en el portal de residentes</p>
              </div>
            </div>
            <button type="button" onClick={cerrarForm} aria-label="Cerrar formulario"
              className="relative h-10 w-10 shrink-0 flex items-center justify-center bg-white/10 hover:bg-white/15 rounded-xl text-slate-300 hover:text-white transition-colors">
              <X size={18} />
            </button>
          </div>

          <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Título</label>
              <input value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })}
                placeholder="Título del comunicado"
                className={`${campo} h-12 font-bold`} style={ringStyle} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Contenido</label>
              <textarea value={form.cuerpo} onChange={e => setForm({ ...form, cuerpo: e.target.value })} rows={5}
                placeholder="Escribe el contenido del comunicado…"
                className={`${campo} py-3.5 font-medium resize-none`} style={ringStyle} required />
            </div>

            <ArchivosUpload hook={archivosHook} label="Adjuntar archivos (imágenes, PDF, Word, Excel y más)" />

            <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-100 rounded-2xl px-4 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0"><Bell size={17} /></span>
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-800">Marcar como importante</p>
                  <p className="text-[10.5px] text-slate-500 font-medium">Aparecerá destacado en el portal</p>
                </div>
              </div>
              <Interruptor activo={form.importante} onChange={() => setForm({ ...form, importante: !form.importante })}
                acento={acento} color="#f59e0b" etiqueta="Marcar como importante" />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-b-2xl px-4 sm:px-6 py-4 sm:py-5 border-t border-white/[0.06] flex gap-2.5" style={{ background: FONDO_PANEL }}>
            <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-40" />
            <button type="button" onClick={cerrarForm}
              className="relative h-12 px-5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-black text-[11px] uppercase tracking-widest transition-colors active:scale-95">
              Cancelar
            </button>
            <button type="submit" disabled={guardando}
              className="relative flex-1 sm:flex-none sm:px-8 h-12 rounded-xl font-black text-[11px] uppercase tracking-widest transition-all disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98] hover:opacity-90"
              style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 12px 24px -10px ${hexToRgba(acento, 0.55)}` }}>
              {guardando
                ? <><Loader2 size={15} className="animate-spin" /> {archivosHook.subiendo ? "Subiendo archivos…" : "Publicando…"}</>
                : <><Send size={14} /> Publicar comunicado</>}
            </button>
          </div>
        </form>
      ) : (
        <section className="relative bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
            <HojasMarca color={acento} className="top-0 right-0 h-[72px] sm:h-[96px] rotate-180 opacity-70" />
          </div>
          <div className="relative p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-4 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
                <Megaphone size={22} style={{ color: acento }} />
              </div>
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Publicaciones</p>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-tight mt-0.5">Comunicados del portal</h3>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="w-5 h-[3px] rounded-full shrink-0" style={{ backgroundColor: acento }} />
                  <p className="text-[11px] sm:text-xs text-slate-400 font-semibold">{comunicados.length} publicados · {visibles} visibles</p>
                </div>
              </div>
            </div>
            <button onClick={() => setShowForm(true)}
              className="h-12 px-6 rounded-xl font-black text-[11px] uppercase tracking-widest transition-all active:scale-95 hover:opacity-90 flex items-center justify-center gap-2 shrink-0"
              style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 12px 24px -12px ${hexToRgba(acento, 0.6)}` }}>
              <PlusCircle size={16} /> Nuevo comunicado
            </button>
          </div>
        </section>
      )}

      <div className="space-y-3">
        {comunicados.length === 0 ? (
          <div className="py-14 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-white">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Megaphone size={24} className="text-slate-300" />
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Sin comunicados publicados</p>
          </div>
        ) : comunicados.map(c => (
          <ComunicadoAdminItem key={c.id} c={c} onRefresh={cargar} />
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENTE PRINCIPAL
// ─────────────────────────────────────────────────────────────────────────────
export default function AdminPortal({ onNavigate }: { onNavigate?: (tab: string) => void } = {}) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const txtAcento = textoSobre(acento);
  const [tab, setTab] = useState<AdminTab>("pines");
  // Las pestañas inyectan sus KPIs en este contenedor (vía portal) para que vivan dentro del panel oscuro
  const [slotKpis, setSlotKpis] = useState<HTMLDivElement | null>(null);

  const TABS: { id: AdminTab; label: string; labelCorto: string; icon: React.ReactNode }[] = [
    { id: "pines", label: "Acceso / PINs", labelCorto: "PINs", icon: <KeyRound size={15} /> },
    { id: "pqrs", label: "PQRS", labelCorto: "PQRS", icon: <MessageSquare size={15} /> },
    { id: "comunicados", label: "Comunicados", labelCorto: "Avisos", icon: <Megaphone size={15} /> },
    { id: "pagos", label: "Pagos reportados", labelCorto: "Pagos", icon: <Receipt size={15} /> },
  ];

  return (
    <div className="w-full max-w-none space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      {/* ══════════════════════════════════════════════════════════════
          PORTAL DE RESIDENTES — panel oscuro: cabecera, pestañas y KPIs
      ══════════════════════════════════════════════════════════════ */}
      <section className={`relative rounded-2xl ${SOMBRA_OSCURA}`} style={{ background: FONDO_PANEL }}>
        <div className="relative overflow-hidden rounded-t-2xl flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]">
          <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
            <KeyRound size={19} style={{ color: txtAcento }} />
          </div>
          <span className="relative w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
          <div className="relative min-w-0 flex-1">
            <h2 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight">Portal de Residentes</h2>
            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">Administración del portal público</p>
          </div>
          <a href="/portal" target="_blank" rel="noopener noreferrer" aria-label="Ver portal"
            className="relative shrink-0 h-10 w-10 sm:w-auto sm:px-4 rounded-xl flex items-center justify-center gap-2 bg-white/10 hover:bg-white/15 border border-white/10 text-white text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
            <ExternalLink size={15} />
            <span className="hidden sm:inline">Ver portal</span>
          </a>
        </div>

        <div className="relative p-2.5 sm:p-3 space-y-2">
          {/* Pestañas */}
          <div className="grid grid-cols-4 gap-1 bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl">
            {TABS.map(t => {
              const activo = tab === t.id;
              return (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className="h-9 flex items-center justify-center gap-1 sm:gap-2 rounded-lg text-[10px] sm:text-xs font-black uppercase tracking-wide transition-all active:scale-[0.97]"
                  style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#94a3b8" }}>
                  <span className="hidden min-[420px]:inline-flex">{t.icon}</span>
                  <span className="sm:hidden">{t.labelCorto}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* KPIs de la pestaña activa */}
          <div ref={setSlotKpis} className="grid grid-cols-3 gap-2 empty:hidden" />
        </div>
      </section>

      {tab === "pines" && <GestionPines slot={slotKpis} />}
      {tab === "pqrs" && <GestionPQRS slot={slotKpis} />}
      {tab === "comunicados" && <GestionComunicados slot={slotKpis} />}
      {tab === "pagos" && <GestionPagos slot={slotKpis} onNavigate={onNavigate} />}
    </div>
  );
}