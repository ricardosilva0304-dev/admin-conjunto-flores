"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { hexToRgba } from "@/lib/utils";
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
    return <FileImage size={16} className="text-blue-400" />;
  if (["mp4", "mov", "avi", "mkv", "webm"].includes(ext))
    return <FileVideo size={16} className="text-purple-400" />;
  if (["mp3", "wav", "ogg", "m4a", "flac"].includes(ext))
    return <FileAudio size={16} className="text-pink-400" />;
  if (["pdf"].includes(ext))
    return <FileText size={16} className="text-red-400" />;
  return <File size={16} className="text-[var(--portal-text-muted)]" />;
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
function ArchivosUpload({ hook, acento }: { hook: ReturnType<typeof useArchivosPortal>; acento: string }) {
  return (
    <div className="space-y-2.5">
      <p className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-widest">
        Adjuntar archivos <span className="font-medium normal-case text-[var(--portal-text-faint)]">(opcional · máx. {MAX_FILES} · {MAX_SIZE_MB} MB c/u)</span>
      </p>

      {hook.archivos.length > 0 && (
        <div className="space-y-2">
          {hook.archivos.map((f, i) => (
            <div key={i} className="flex items-center gap-3 bg-[var(--portal-input-bg)] border border-[var(--portal-input-border)] rounded-lg px-3.5 py-3">
              {hook.previews[i] ? (
                <img src={hook.previews[i]!} className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-[var(--portal-input-border)]" alt="" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-[var(--portal-surface)] border border-[var(--portal-input-border)] flex items-center justify-center flex-shrink-0">
                  {getFileIcon(f.name)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--portal-text-secondary)] truncate">{f.name}</p>
                <p className="text-xs text-[var(--portal-text-faint)]">{formatBytes(f.size)}</p>
              </div>
              <button type="button" onClick={() => hook.quitar(i)}
                className="p-2 text-[var(--portal-text-faint)] hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors flex-shrink-0">
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}

      {hook.archivos.length < MAX_FILES && (
        <button type="button" onClick={() => hook.inputRef.current?.click()}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = acento; e.currentTarget.style.backgroundColor = hexToRgba(acento, 0.05); }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--portal-input-border)"; e.currentTarget.style.backgroundColor = "transparent"; }}
          className="w-full border-2 border-dashed border-[var(--portal-input-border)] rounded-lg py-5 flex flex-col items-center gap-1.5 transition-all group">
          <Paperclip size={20} className="text-[var(--portal-text-faint)] transition-colors" />
          <span className="text-sm font-bold text-[var(--portal-text-muted)]">
            {hook.archivos.length === 0 ? "Toca para adjuntar archivos" : "Agregar más archivos"}
          </span>
          <span className="text-xs text-[var(--portal-text-dim)]">Imágenes, PDF, Word, Excel, videos y más</span>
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

  const items: Adjunto[] = adjuntos.map((a: any) =>
    typeof a === "string" ? { url: a, nombre: getFileName(a) } : a
  );

  const imagenes = items.filter(a => isImage(a.nombre || a.url));
  const otros = items.filter(a => !isImage(a.nombre || a.url));

  return (
    <div className="space-y-2.5 mt-3">
      {imagenes.length > 0 && (
        <div className={`grid gap-2 ${imagenes.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {imagenes.map((a, i) => (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="group relative rounded-lg overflow-hidden border border-[var(--portal-input-border)] bg-[var(--portal-input-bg)] block">
              <img src={a.url} alt={a.nombre || ""} className="w-full object-contain max-h-48 group-hover:opacity-90 transition-opacity" />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                <Eye size={20} className="text-[var(--portal-text)]" />
              </div>
            </a>
          ))}
        </div>
      )}
      {otros.length > 0 && (
        <div className="space-y-2">
          {otros.map((a, i) => (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" download={a.nombre}
              className="flex items-center gap-3 bg-[var(--portal-input-bg)] border border-[var(--portal-input-border)] hover:border-[var(--portal-border-strong)] hover:bg-[var(--portal-surface-hover)] rounded-lg px-3.5 py-3 transition-all group">
              <div className="w-9 h-9 rounded-lg bg-[var(--portal-surface)] border border-[var(--portal-input-border)] flex items-center justify-center flex-shrink-0">
                {getFileIcon(a.nombre || a.url)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--portal-text-secondary)] truncate">{a.nombre || getFileName(a.url)}</p>
                {a.tamanio && <p className="text-xs text-[var(--portal-text-faint)]">{formatBytes(a.tamanio)}</p>}
              </div>
              <Download size={15} className="text-[var(--portal-text-faint)] flex-shrink-0 transition-colors" />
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
  "Petición": { color: "text-blue-300", bg: "bg-blue-500/10", border: "border-blue-500/30" },
  "Queja": { color: "text-rose-300", bg: "bg-rose-500/10", border: "border-rose-500/30" },
  "Reclamo": { color: "text-amber-300", bg: "bg-amber-500/10", border: "border-amber-500/30" },
  "Sugerencia": { color: "text-violet-300", bg: "bg-violet-500/10", border: "border-violet-500/30" },
};
const ESTADO_CONFIG: Record<string, { label: string; color: string; bg: string; border: string; dot: string }> = {
  "Abierto": { label: "Abierto", color: "text-amber-300", bg: "bg-amber-500/10", border: "border-amber-500/30", dot: "bg-amber-400" },
  "En proceso": { label: "En proceso", color: "text-blue-300", bg: "bg-blue-500/10", border: "border-blue-500/30", dot: "bg-blue-400" },
  "Cerrado": { label: "Resuelto", color: "text-emerald-300", bg: "bg-emerald-500/10", border: "border-emerald-500/30", dot: "bg-emerald-400" },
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
  const { residente, colorAcento } = usePortal();
  const acento = colorAcento;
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
      <Loader2 className="animate-spin" style={{ color: acento }} size={30} />
    </div>
  );

  return (
    <div className="space-y-4">

      {/* Acción principal */}
      {!showForm && (
        <button onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-2.5 active:scale-[0.98] text-white font-black py-4.5 rounded-lg text-base uppercase tracking-widest transition-all shadow-lg"
          style={{ backgroundColor: acento, boxShadow: `0 14px 24px -10px ${hexToRgba(acento, 0.4)}` }}>
          <Plus size={19} /> Nueva solicitud
        </button>
      )}

      {exito && (
        <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-4">
          <CheckCircle2 size={18} className="text-emerald-400 flex-shrink-0" />
          <p className="text-base font-bold text-emerald-300">Solicitud enviada. La administración la revisará pronto.</p>
        </div>
      )}

      {/* ── FORMULARIO ── */}
      {showForm && (
        <div className="bg-[var(--portal-card)] rounded-lg border overflow-hidden" style={{ borderColor: hexToRgba(acento, 0.25) }}>
          <div className="px-4 py-4 flex items-center justify-between border-b" style={{ backgroundColor: hexToRgba(acento, 0.1), borderColor: hexToRgba(acento, 0.2) }}>
            <div className="flex items-center gap-2.5">
              <MessageSquarePlus size={18} style={{ color: acento }} />
              <h3 className="text-base font-black text-[var(--portal-text)]">Nueva solicitud</h3>
            </div>
            <button onClick={() => setShowForm(false)} className="p-2 text-[var(--portal-text-muted)] hover:text-[var(--portal-text-secondary)] rounded-lg transition-colors">
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleEnviar} className="p-4 space-y-4">
            {/* Tipo */}
            <div className="space-y-2.5">
              <p className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-widest">Tipo de solicitud</p>
              <div className="grid grid-cols-2 gap-2">
                {TIPOS.map(t => {
                  const cfg = TIPO_CONFIG[t];
                  return (
                    <button key={t} type="button" onClick={() => setForm({ ...form, tipo: t })}
                      className={`py-3 px-3.5 rounded-lg text-sm font-bold transition-all border text-left flex items-center gap-2.5
                        ${form.tipo === t ? `${cfg.bg} ${cfg.color} ${cfg.border}` : "bg-[var(--portal-input-bg)] text-[var(--portal-text-muted)] border-[var(--portal-input-border)] hover:border-[var(--portal-input-border)]"}`}>
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${form.tipo === t ? cfg.color.replace("text-", "bg-") : "bg-slate-600"}`} />
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Asunto */}
            <div className="space-y-2">
              <label className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-widest">Asunto</label>
              <input value={form.asunto} onChange={e => setForm({ ...form, asunto: e.target.value })} maxLength={120}
                placeholder="Describe brevemente tu solicitud"
                onFocus={(e) => { e.currentTarget.style.borderColor = acento; e.currentTarget.style.boxShadow = `0 0 0 4px ${hexToRgba(acento, 0.15)}`; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = "var(--portal-input-border)"; e.currentTarget.style.boxShadow = "none"; }}
                className="w-full bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] text-[var(--portal-text-secondary)] font-medium text-base p-3.5 rounded-lg outline-none transition-all placeholder:text-[var(--portal-text-dim)]"
                required />
            </div>

            {/* Descripción */}
            <div className="space-y-2">
              <label className="text-sm font-black text-[var(--portal-text-muted)] uppercase tracking-widest">Descripción</label>
              <textarea value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} rows={4}
                placeholder="Explica con detalle tu solicitud, queja o sugerencia..."
                onFocus={(e) => { e.currentTarget.style.borderColor = acento; e.currentTarget.style.boxShadow = `0 0 0 4px ${hexToRgba(acento, 0.15)}`; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = "var(--portal-input-border)"; e.currentTarget.style.boxShadow = "none"; }}
                className="w-full bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] text-[var(--portal-text-secondary)] font-medium text-base p-3.5 rounded-lg outline-none transition-all placeholder:text-[var(--portal-text-dim)] resize-none"
                required />
            </div>

            {/* Adjuntar archivos */}
            <ArchivosUpload hook={archivosHook} acento={acento} />

            <div className="flex gap-3">
              <button type="submit" disabled={guardando}
                className="flex-1 flex items-center justify-center gap-2 text-white font-black py-4 rounded-lg text-sm uppercase tracking-widest transition-all disabled:opacity-40 active:scale-[0.98]"
                style={{ backgroundColor: acento, boxShadow: `0 10px 18px -8px ${hexToRgba(acento, 0.35)}` }}>
                {guardando
                  ? <><Loader2 size={17} className="animate-spin" /> {archivosHook.subiendo ? "Subiendo archivos..." : "Enviando..."}</>
                  : <><Send size={16} /> Enviar</>
                }
              </button>
              <button type="button" onClick={() => setShowForm(false)}
                className="px-6 bg-[var(--portal-surface)] text-[var(--portal-text-secondary)] font-bold py-4 rounded-lg text-sm hover:bg-[var(--portal-surface-hover)] transition-all">
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── LISTA ── */}
      <div className="space-y-3">
        {pqrsList.length === 0 ? (
          <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] py-16 text-center">
            <div className="w-16 h-16 bg-[var(--portal-surface)] rounded-lg flex items-center justify-center mx-auto mb-3">
              <MessageSquarePlus size={26} className="text-[var(--portal-text-dim)]" />
            </div>
            <p className="text-base font-black text-[var(--portal-text-faint)]">Aún no tienes solicitudes</p>
            <p className="text-sm text-[var(--portal-text-dim)] mt-1">Usa el botón de arriba para crear la primera.</p>
          </div>
        ) : pqrsList.map(pqr => {
          const estadoConf = ESTADO_CONFIG[pqr.estado] || ESTADO_CONFIG["Abierto"];
          const tipoConf = TIPO_CONFIG[pqr.tipo] || TIPO_CONFIG["Petición"];
          const isOpen = abierta === pqr.id;
          const fecha = new Date(pqr.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
          const adjuntosSolicitud: Adjunto[] | null =
            pqr.adjuntos ||
            (pqr.imagenes_urls ? pqr.imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);
          const adjuntosRespuesta: Adjunto[] | null =
            pqr.respuesta_adjuntos ||
            (pqr.respuesta_imagenes_urls ? pqr.respuesta_imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);

          return (
            <div key={pqr.id} className={`bg-[var(--portal-card)] rounded-lg border overflow-hidden transition-shadow ${pqr.estado === "Cerrado" ? "border-emerald-500/20" : "border-[var(--portal-border-strong)]"}`}>
              <button onClick={() => setAbierta(isOpen ? null : pqr.id)}
                className="w-full px-4 py-4 flex items-center gap-3 hover:bg-[var(--portal-card-soft)] transition-colors text-left">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className={`inline-flex text-xs font-black uppercase tracking-wide px-2.5 py-1 rounded-lg border ${tipoConf.bg} ${tipoConf.color} ${tipoConf.border}`}>
                      {pqr.tipo}
                    </span>
                    <span className={`inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide px-2.5 py-1 rounded-lg border ${estadoConf.bg} ${estadoConf.color} ${estadoConf.border}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${estadoConf.dot}`} />{estadoConf.label}
                    </span>
                    {adjuntosSolicitud && adjuntosSolicitud.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--portal-text-faint)]">
                        <Paperclip size={11} /> {adjuntosSolicitud.length}
                      </span>
                    )}
                  </div>
                  <p className="text-base font-bold text-[var(--portal-text-secondary)] leading-snug truncate">{pqr.asunto}</p>
                  <p className="text-sm text-[var(--portal-text-faint)] mt-0.5">{fecha}</p>
                </div>
                {isOpen ? <ChevronUp size={18} className="text-[var(--portal-text-faint)] flex-shrink-0" /> : <ChevronDown size={18} className="text-[var(--portal-text-faint)] flex-shrink-0" />}
              </button>

              {isOpen && (
                <div className="border-t border-[var(--portal-border)] px-4 py-4 space-y-3">
                  <div>
                    <p className="text-xs font-black text-[var(--portal-text-faint)] uppercase tracking-widest mb-2">Tu solicitud</p>
                    <p className="text-base text-[var(--portal-text-secondary)] leading-relaxed">{pqr.descripcion}</p>
                    <AdjuntosVer adjuntos={adjuntosSolicitud} />
                  </div>
                  {pqr.respuesta ? (
                    <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 size={15} className="text-emerald-400" />
                        <p className="text-xs font-black text-emerald-300 uppercase tracking-widest">Respuesta de administración</p>
                      </div>
                      <p className="text-base text-emerald-200 leading-relaxed">{pqr.respuesta}</p>
                      <AdjuntosVer adjuntos={adjuntosRespuesta} />
                      {pqr.respondido_en && (
                        <p className="text-xs text-emerald-500 font-medium mt-2.5">
                          {new Date(pqr.respondido_en).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3.5 py-3.5">
                      <Clock size={16} className="text-amber-400 flex-shrink-0" />
                      <p className="text-base text-amber-300 font-medium">Pendiente de respuesta por la administración.</p>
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