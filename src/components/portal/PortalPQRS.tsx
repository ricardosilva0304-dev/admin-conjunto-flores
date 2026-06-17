"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import {
  MessageSquarePlus, Plus, ChevronDown, ChevronUp,
  Loader2, CheckCircle2, Clock, Send, X, Paperclip,
  File, FileText, FileImage, FileVideo, FileAudio,
  Download, Eye, Trash2,
} from "lucide-react";

// ── Helpers de archivos ────────────────────────────────────────────────────────
const MAX_SIZE_MB = 20;
const MAX_FILES = 6;

function getFileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (["jpg", "jpeg", "png", "gif", "webp", "svg", "avif"].includes(ext))
    return <FileImage size={15} className="text-blue-500" />;
  if (["mp4", "mov", "avi", "mkv", "webm"].includes(ext))
    return <FileVideo size={15} className="text-purple-500" />;
  if (["mp3", "wav", "ogg", "m4a", "flac"].includes(ext))
    return <FileAudio size={15} className="text-pink-500" />;
  if (["pdf"].includes(ext))
    return <FileText size={15} className="text-red-500" />;
  return <File size={15} className="text-slate-500" />;
}

function isImage(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  return ["jpg", "jpeg", "png", "gif", "webp", "avif"].includes(ext);
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileName(url: string) {
  try {
    const decoded = decodeURIComponent(url);
    const parts = decoded.split("/");
    const raw = parts[parts.length - 1];
    // Remove the timestamp-random prefix (e.g. "1234567890-abc123.")
    return raw.replace(/^\d+-[a-z0-9]+\./, "");
  } catch {
    return url.split("/").pop() || "archivo";
  }
}

// ── Hook de subida de archivos ─────────────────────────────────────────────────
function useArchivosPortal() {
  const [archivos, setArchivos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<(string | null)[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function agregar(e: React.ChangeEvent<HTMLInputElement>) {
    const nuevos = Array.from(e.target.files || []);
    const validos: File[] = [];
    for (const f of nuevos) {
      if (archivos.length + validos.length >= MAX_FILES) {
        alert(`Máximo ${MAX_FILES} archivos por solicitud.`);
        break;
      }
      if (f.size > MAX_SIZE_MB * 1024 * 1024) {
        alert(`"${f.name}" supera ${MAX_SIZE_MB} MB.`);
        continue;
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

  async function subirTodos(carpeta: string): Promise<{ url: string; nombre: string; tipo: string; tamanio: number }[]> {
    if (archivos.length === 0) return [];
    setSubiendo(true);
    const resultado: { url: string; nombre: string; tipo: string; tamanio: number }[] = [];
    for (const f of archivos) {
      const ext = f.name.split(".").pop();
      const safeOriginalName = f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("portal-assets").upload(path, f, { upsert: true });
      if (!error) {
        const { data } = supabase.storage.from("portal-assets").getPublicUrl(path);
        resultado.push({
          url: data.publicUrl,
          nombre: safeOriginalName,
          tipo: f.type || "application/octet-stream",
          tamanio: f.size,
        });
      }
    }
    setSubiendo(false);
    return resultado;
  }

  return { archivos, previews, subiendo, inputRef, agregar, quitar, reset, subirTodos };
}

// ── Componente adjuntar archivos ───────────────────────────────────────────────
function ArchivosUpload({ hook }: { hook: ReturnType<typeof useArchivosPortal> }) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
        Adjuntar archivos <span className="font-medium normal-case text-slate-300">(opcional · máx. {MAX_FILES} · {MAX_SIZE_MB} MB c/u)</span>
      </p>

      {hook.archivos.length > 0 && (
        <div className="space-y-1.5">
          {hook.archivos.map((f, i) => (
            <div key={i} className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
              {hook.previews[i] ? (
                <img src={hook.previews[i]!} className="w-9 h-9 rounded-lg object-cover flex-shrink-0 border border-slate-200" alt="" />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0">
                  {getFileIcon(f.name)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-700 truncate">{f.name}</p>
                <p className="text-[10px] text-slate-400">{formatBytes(f.size)}</p>
              </div>
              <button type="button" onClick={() => hook.quitar(i)}
                className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors flex-shrink-0">
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {hook.archivos.length < MAX_FILES && (
        <button type="button" onClick={() => hook.inputRef.current?.click()}
          className="w-full border-2 border-dashed border-slate-200 rounded-xl py-4 flex flex-col items-center gap-1.5 hover:border-violet-400 hover:bg-violet-50/30 transition-all group">
          <Paperclip size={18} className="text-slate-300 group-hover:text-violet-500 transition-colors" />
          <span className="text-xs font-bold text-slate-400 group-hover:text-violet-600">
            {hook.archivos.length === 0 ? "Clic para adjuntar archivos" : "Agregar más archivos"}
          </span>
          <span className="text-[10px] text-slate-300">Imágenes, PDF, Word, Excel, videos y más</span>
        </button>
      )}
      <input ref={hook.inputRef} type="file" multiple onChange={hook.agregar} className="hidden" />
    </div>
  );
}

// ── Galería/Lista de adjuntos ──────────────────────────────────────────────────
interface Adjunto { url: string; nombre?: string; tipo?: string; tamanio?: number; }

function AdjuntosVer({ adjuntos }: { adjuntos?: Adjunto[] | string[] | null }) {
  if (!adjuntos || adjuntos.length === 0) return null;

  // Normalizar: puede ser array de strings (legacy) o array de objetos
  const items: Adjunto[] = adjuntos.map((a: any) =>
    typeof a === "string" ? { url: a, nombre: getFileName(a) } : a
  );

  const imagenes = items.filter(a => isImage(a.nombre || a.url));
  const otros = items.filter(a => !isImage(a.nombre || a.url));

  return (
    <div className="space-y-2 mt-3">
      {imagenes.length > 0 && (
        <div className={`grid gap-2 ${imagenes.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {imagenes.map((a, i) => (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="group relative rounded-xl overflow-hidden border border-slate-200 bg-white block">
              <img src={a.url} alt={a.nombre || ""} className="w-full object-contain max-h-48 group-hover:opacity-90 transition-opacity" />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                <Eye size={18} className="text-white" />
              </div>
            </a>
          ))}
        </div>
      )}
      {otros.length > 0 && (
        <div className="space-y-1.5">
          {otros.map((a, i) => (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" download={a.nombre}
              className="flex items-center gap-2.5 bg-white border border-slate-200 hover:border-violet-300 hover:bg-violet-50/40 rounded-xl px-3 py-2.5 transition-all group">
              <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0">
                {getFileIcon(a.nombre || a.url)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-700 truncate group-hover:text-violet-700">{a.nombre || getFileName(a.url)}</p>
                {a.tamanio && <p className="text-[10px] text-slate-400">{formatBytes(a.tamanio)}</p>}
              </div>
              <Download size={13} className="text-slate-300 group-hover:text-violet-500 flex-shrink-0 transition-colors" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tipos ─────────────────────────────────────────────────────────────────────
const TIPOS = ["Petición", "Queja", "Reclamo", "Sugerencia"] as const;
type TipoPQRS = typeof TIPOS[number];

const TIPO_CONFIG: Record<string, { color: string; bg: string; border: string }> = {
  "Petición": { color: "text-blue-700", bg: "bg-blue-50", border: "border-blue-200" },
  "Queja": { color: "text-rose-700", bg: "bg-rose-50", border: "border-rose-200" },
  "Reclamo": { color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200" },
  "Sugerencia": { color: "text-violet-700", bg: "bg-violet-50", border: "border-violet-200" },
};
const ESTADO_CONFIG: Record<string, { label: string; color: string; bg: string; border: string; dot: string }> = {
  "Abierto": { label: "Abierto", color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200", dot: "bg-amber-400" },
  "En proceso": { label: "En proceso", color: "text-blue-700", bg: "bg-blue-50", border: "border-blue-200", dot: "bg-blue-500" },
  "Cerrado": { label: "Resuelto", color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200", dot: "bg-emerald-500" },
};

interface PQRS {
  id: number; tipo: TipoPQRS; asunto: string; descripcion: string;
  estado: string; respuesta?: string; created_at: string; respondido_en?: string;
  adjuntos?: Adjunto[] | null;
  imagenes_urls?: string[] | null; // legacy
  respuesta_adjuntos?: Adjunto[] | null;
  respuesta_imagenes_urls?: string[] | null; // legacy
}

// ── Componente principal ───────────────────────────────────────────────────────
export default function PortalPQRS() {
  const { residente } = usePortal();
  const [pqrsList, setPqrsList] = useState<PQRS[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [exito, setExito] = useState(false);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [form, setForm] = useState<{ tipo: TipoPQRS; asunto: string; descripcion: string }>({
    tipo: "Petición", asunto: "", descripcion: "",
  });
  const archivosHook = useArchivosPortal();

  useEffect(() => { if (residente) cargarPQRS(); }, [residente]);

  async function cargarPQRS() {
    if (!residente) return;
    setLoading(true);
    const { data } = await supabase
      .from("pqrs").select("*")
      .eq("residente_id", residente.id)
      .order("created_at", { ascending: false });
    if (data) setPqrsList(data);
    setLoading(false);
  }

  async function handleEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (!residente || !form.asunto.trim() || !form.descripcion.trim()) return;
    setGuardando(true);
    const subidos = await archivosHook.subirTodos("pqrs/solicitudes");
    const { error } = await supabase.from("pqrs").insert([{
      residente_id: residente.id,
      tipo: form.tipo,
      asunto: form.asunto.trim(),
      descripcion: form.descripcion.trim(),
      adjuntos: subidos.length > 0 ? subidos : null,
      // Legacy compat: guardar imágenes también en imagenes_urls
      imagenes_urls: subidos.filter(a => isImage(a.nombre || a.url)).map(a => a.url),
    }]);
    setGuardando(false);
    if (!error) {
      setExito(true); setShowForm(false);
      setForm({ tipo: "Petición", asunto: "", descripcion: "" });
      archivosHook.reset();
      cargarPQRS();
      setTimeout(() => setExito(false), 5000);
    } else {
      alert("Error al enviar. Inténtalo de nuevo.");
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 className="animate-spin text-violet-500" size={28} />
    </div>
  );

  return (
    <div className="space-y-4">

      {/* Acción principal */}
      {!showForm && (
        <button onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-2.5 bg-violet-600 hover:bg-violet-700 active:scale-[0.98] text-white font-black py-4 rounded-2xl text-sm uppercase tracking-widest transition-all shadow-lg shadow-violet-500/20">
          <Plus size={17} /> Nueva solicitud
        </button>
      )}

      {exito && (
        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3.5">
          <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
          <p className="text-sm font-bold text-emerald-800">Solicitud enviada. La administración la revisará pronto.</p>
        </div>
      )}

      {/* ── FORMULARIO ── */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-violet-100 overflow-hidden shadow-sm">
          <div className="px-4 py-3.5 bg-violet-50 border-b border-violet-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquarePlus size={16} className="text-violet-600" />
              <h3 className="text-sm font-black text-slate-900">Nueva solicitud</h3>
            </div>
            <button onClick={() => setShowForm(false)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition-colors">
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleEnviar} className="p-4 space-y-4">
            {/* Tipo */}
            <div className="space-y-2">
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Tipo de solicitud</p>
              <div className="grid grid-cols-2 gap-2">
                {TIPOS.map(t => {
                  const cfg = TIPO_CONFIG[t];
                  return (
                    <button key={t} type="button" onClick={() => setForm({ ...form, tipo: t })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all border text-left flex items-center gap-2
                        ${form.tipo === t ? `${cfg.bg} ${cfg.color} ${cfg.border}` : "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300"}`}>
                      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${form.tipo === t ? cfg.color.replace("text-", "bg-") : "bg-slate-300"}`} />
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Asunto */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Asunto</label>
              <input value={form.asunto} onChange={e => setForm({ ...form, asunto: e.target.value })} maxLength={120}
                placeholder="Describe brevemente tu solicitud"
                className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-medium text-sm p-3.5 rounded-xl outline-none focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-500/10 transition-all placeholder:text-slate-400"
                required />
            </div>

            {/* Descripción */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Descripción</label>
              <textarea value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} rows={4}
                placeholder="Explica con detalle tu solicitud, queja o sugerencia..."
                className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-medium text-sm p-3.5 rounded-xl outline-none focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-500/10 transition-all placeholder:text-slate-400 resize-none"
                required />
            </div>

            {/* Adjuntar archivos */}
            <ArchivosUpload hook={archivosHook} />

            <div className="flex gap-3">
              <button type="submit" disabled={guardando}
                className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-black py-3.5 rounded-xl text-sm uppercase tracking-widest transition-all shadow-md shadow-violet-500/20 disabled:opacity-40 active:scale-[0.98]">
                {guardando
                  ? <><Loader2 size={15} className="animate-spin" /> {archivosHook.subiendo ? "Subiendo archivos..." : "Enviando..."}</>
                  : <><Send size={14} /> Enviar</>
                }
              </button>
              <button type="button" onClick={() => setShowForm(false)}
                className="px-5 bg-slate-100 text-slate-600 font-bold py-3.5 rounded-xl text-sm hover:bg-slate-200 transition-all">
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── LISTA ── */}
      <div className="space-y-3">
        {pqrsList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 py-16 text-center">
            <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <MessageSquarePlus size={24} className="text-slate-300" />
            </div>
            <p className="text-sm font-black text-slate-400">Aún no tienes solicitudes</p>
            <p className="text-xs text-slate-300 mt-1">Usa el botón de arriba para crear la primera.</p>
          </div>
        ) : pqrsList.map(pqr => {
          const estadoConf = ESTADO_CONFIG[pqr.estado] || ESTADO_CONFIG["Abierto"];
          const tipoConf = TIPO_CONFIG[pqr.tipo] || TIPO_CONFIG["Petición"];
          const isOpen = abierta === pqr.id;
          const fecha = new Date(pqr.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
          // Normalizar adjuntos: nuevo campo o legacy
          const adjuntosSolicitud: Adjunto[] | null =
            pqr.adjuntos ||
            (pqr.imagenes_urls ? pqr.imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);
          const adjuntosRespuesta: Adjunto[] | null =
            pqr.respuesta_adjuntos ||
            (pqr.respuesta_imagenes_urls ? pqr.respuesta_imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);

          return (
            <div key={pqr.id} className={`bg-white rounded-2xl border overflow-hidden shadow-sm transition-shadow ${isOpen ? "shadow-md" : ""} ${pqr.estado === "Cerrado" ? "border-emerald-100" : "border-slate-100"}`}>
              <button onClick={() => setAbierta(isOpen ? null : pqr.id)}
                className="w-full px-4 py-4 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className={`inline-flex text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-lg border ${tipoConf.bg} ${tipoConf.color} ${tipoConf.border}`}>
                      {pqr.tipo}
                    </span>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-lg border ${estadoConf.bg} ${estadoConf.color} ${estadoConf.border}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${estadoConf.dot}`} />{estadoConf.label}
                    </span>
                    {adjuntosSolicitud && adjuntosSolicitud.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                        <Paperclip size={9} /> {adjuntosSolicitud.length}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-slate-800 leading-snug truncate">{pqr.asunto}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{fecha}</p>
                </div>
                {isOpen ? <ChevronUp size={16} className="text-slate-300 flex-shrink-0" /> : <ChevronDown size={16} className="text-slate-300 flex-shrink-0" />}
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 px-4 py-4 space-y-3">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Tu solicitud</p>
                    <p className="text-sm text-slate-700 leading-relaxed">{pqr.descripcion}</p>
                    <AdjuntosVer adjuntos={adjuntosSolicitud} />
                  </div>
                  {pqr.respuesta ? (
                    <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 size={13} className="text-emerald-600" />
                        <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Respuesta de administración</p>
                      </div>
                      <p className="text-sm text-emerald-800 leading-relaxed">{pqr.respuesta}</p>
                      <AdjuntosVer adjuntos={adjuntosRespuesta} />
                      {pqr.respondido_en && (
                        <p className="text-[10px] text-emerald-500 font-medium mt-2">
                          {new Date(pqr.respondido_en).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-100 rounded-xl px-3.5 py-3">
                      <Clock size={14} className="text-amber-500 flex-shrink-0" />
                      <p className="text-sm text-amber-700 font-medium">Pendiente de respuesta por la administración.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}