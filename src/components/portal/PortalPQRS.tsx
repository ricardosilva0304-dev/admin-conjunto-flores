"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { Hero, EtiquetaHero, Tarjeta, EncabezadoTarjeta, Pastilla, Aviso, Vacio, EtiquetaCampo, CLASE_CAMPO, estiloFoco, estiloBotonPrimario, usePortalUI, type NombreTono } from "./PortalUI";
import { hexToRgba } from "@/lib/utils";
import {
  MessageSquarePlus, Plus, ChevronDown, ChevronUp,
  Loader2, CheckCircle2, Clock, Send, X, Paperclip,
  File, FileText, FileImage, FileVideo, FileAudio,
  Download, Eye, Trash2,
} from "lucide-react";
import { CargandoInline } from "@/components/ui/PantallaCarga";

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
function ArchivosUpload({ hook }: { hook: ReturnType<typeof useArchivosPortal> }) {
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-extrabold text-[var(--portal-text-muted)] uppercase tracking-wider">
        Adjuntar archivos <span className="font-medium normal-case tracking-normal text-[var(--portal-text-faint)]">(opcional · máx. {MAX_FILES} · {MAX_SIZE_MB} MB c/u)</span>
      </p>

      {hook.archivos.length > 0 && (
        <div className="space-y-2">
          {hook.archivos.map((f, i) => (
            <div key={i} className="flex items-center gap-3 bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] rounded-2xl px-3.5 py-3">
              {hook.previews[i] ? (
                <img src={hook.previews[i]!} className="w-11 h-11 rounded-xl object-cover flex-shrink-0 border border-[var(--portal-input-border)]" alt="" />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-[var(--portal-surface)] border border-[var(--portal-input-border)] flex items-center justify-center flex-shrink-0">
                  {getFileIcon(f.name)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--portal-text-secondary)] truncate">{f.name}</p>
                <p className="text-xs text-[var(--portal-text-faint)]">{formatBytes(f.size)}</p>
              </div>
              <button type="button" onClick={() => hook.quitar(i)} aria-label="Quitar archivo"
                className="w-10 h-10 flex items-center justify-center text-[var(--portal-text-faint)] hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors flex-shrink-0">
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>
      )}

      {hook.archivos.length < MAX_FILES && (
        <button type="button" onClick={() => hook.inputRef.current?.click()}
          className="w-full border-2 border-dashed border-[var(--portal-input-border)] rounded-2xl py-5 flex flex-col items-center gap-1.5 transition-all group hover:border-[var(--portal-accent)] hover:bg-[var(--portal-surface)]">
          <Paperclip size={22} className="text-[var(--portal-text-faint)] transition-colors group-hover:text-[var(--portal-accent)]" />
          <span className="text-base font-bold text-[var(--portal-text-muted)]">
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
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="group relative rounded-2xl overflow-hidden border border-[var(--portal-input-border)] bg-[var(--portal-input-bg)] block">
              <img src={a.url} alt={a.nombre || ""} className="w-full object-contain max-h-52 group-hover:opacity-90 transition-opacity" />
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                <Eye size={22} className="text-white" />
              </div>
            </a>
          ))}
        </div>
      )}
      {otros.length > 0 && (
        <div className="space-y-2">
          {otros.map((a, i) => (
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" download={a.nombre}
              className="flex items-center gap-3 bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] hover:border-[var(--portal-border-strong)] hover:bg-[var(--portal-surface-hover)] rounded-2xl px-3.5 py-3 transition-all group">
              <div className="w-10 h-10 rounded-xl bg-[var(--portal-surface)] border border-[var(--portal-input-border)] flex items-center justify-center flex-shrink-0">
                {getFileIcon(a.nombre || a.url)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--portal-text-secondary)] truncate">{a.nombre || getFileName(a.url)}</p>
                {a.tamanio && <p className="text-xs text-[var(--portal-text-faint)]">{formatBytes(a.tamanio)}</p>}
              </div>
              <Download size={18} className="text-[var(--portal-text-faint)] flex-shrink-0 transition-colors" />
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

// Cada tipo y estado usa un "tono" que se lee bien tanto en tema claro como oscuro
const TIPO_TONO: Record<string, NombreTono> = {
  "Petición": "info",
  "Queja": "error",
  "Reclamo": "alerta",
  "Sugerencia": "violeta",
};
const ESTADO_INFO: Record<string, { label: string; tono: NombreTono }> = {
  "Abierto": { label: "Abierto", tono: "alerta" },
  "En proceso": { label: "En proceso", tono: "info" },
  "Cerrado": { label: "Resuelto", tono: "exito" },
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
  const { residente, token, colorAcento } = usePortal();
  const { txt, tono } = usePortalUI();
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

  useEffect(() => { if (residente && token) cargarPQRS(); }, [residente, token]);

  async function cargarPQRS() {
    if (!residente || !token) return;
    setLoading(true);
    const { data } = await supabase.rpc("portal_mis_pqrs", { p_token: token });
    if (data) setPqrsList(data);
    setLoading(false);
  }

  async function handleEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (!residente || !token || !form.asunto.trim() || !form.descripcion.trim()) return;
    setGuardando(true);
    const subidos = await archivosHook.subirTodos("pqrs/solicitudes");
    const { data: ok, error } = await supabase.rpc("portal_crear_pqrs", {
      p_token: token,
      p_tipo: form.tipo,
      p_asunto: form.asunto.trim(),
      p_descripcion: form.descripcion.trim(),
      p_adjuntos: subidos.length > 0 ? subidos : null,
      p_imagenes: subidos.filter(a => isImage(a.nombre || a.url)).map(a => a.url),
    });
    setGuardando(false);
    if (!error && ok) {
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
      <CargandoInline acento={acento} mensaje="Cargando tus PQRS" colorTexto="var(--portal-text-muted)" />
    </div>
  );

  const abiertas = pqrsList.filter(p => p.estado === "Abierto").length;
  const enProceso = pqrsList.filter(p => p.estado === "En proceso").length;
  const resueltas = pqrsList.filter(p => p.estado === "Cerrado").length;

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-4 md:items-start">

      {/* ── HERO: contadores + acción principal (ancho completo en PC) ── */}
      <Hero acento={acento} className="md:col-span-2">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <EtiquetaHero>PQRS</EtiquetaHero>
            <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-white leading-tight">Peticiones, quejas y reclamos</p>
            <p className="mt-1.5 text-base text-slate-300 leading-snug">Escríbele a la administración; la respuesta aparece aquí.</p>
          </div>
          <span className="w-12 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txt }}>
            <MessageSquarePlus size={26} />
          </span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          {[
            { n: abiertas, label: "Abiertas" },
            { n: enProceso, label: "En proceso" },
            { n: resueltas, label: "Resueltas" },
          ].map(x => (
            <div key={x.label} className="rounded-2xl bg-white/[0.06] border border-white/10 px-2 py-3 text-center">
              <p className="text-2xl font-extrabold text-white tabular-nums leading-none">{x.n}</p>
              <p className="text-xs font-bold text-slate-400 mt-1.5">{x.label}</p>
            </div>
          ))}
        </div>

        {!showForm && (
          <button onClick={() => setShowForm(true)}
            className="mt-5 w-full h-12 flex items-center justify-center gap-2.5 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all active:scale-[0.98] hover:brightness-105"
            style={estiloBotonPrimario(acento, txt)}>
            <Plus size={20} strokeWidth={2.6} /> Nueva solicitud
          </button>
        )}
      </Hero>

      {exito && (
        <div className="md:col-span-2">
          <Aviso tono={tono.exito} icono={<CheckCircle2 size={20} />}>
            Solicitud enviada. La administración la revisará pronto.
          </Aviso>
        </div>
      )}

      {/* ── FORMULARIO ── */}
      {showForm && (
        <Tarjeta borde={hexToRgba(acento, 0.35)} className="md:col-span-2">
          <EncabezadoTarjeta acento={acento} icono={<MessageSquarePlus size={21} />} titulo="Nueva solicitud" subtitulo="Cuéntanos qué necesitas"
            derecha={
              <button type="button" onClick={() => setShowForm(false)} aria-label="Cerrar formulario"
                className="w-11 h-11 flex items-center justify-center rounded-2xl text-[var(--portal-text-muted)] hover:bg-[var(--portal-surface-hover)] transition-colors">
                <X size={20} />
              </button>
            } />

          <form onSubmit={handleEnviar} className="p-4 sm:p-5 space-y-3.5">
            {/* Tipo */}
            <div className="space-y-2.5">
              <EtiquetaCampo>Tipo de solicitud</EtiquetaCampo>
              <div className="grid grid-cols-2 gap-2.5">
                {TIPOS.map(t => {
                  const tn = tono[TIPO_TONO[t]];
                  const activo = form.tipo === t;
                  return (
                    <button key={t} type="button" onClick={() => setForm({ ...form, tipo: t })} aria-pressed={activo}
                      className="min-h-[3.5rem] px-3.5 rounded-2xl text-base font-bold transition-all border-2 text-left flex items-center gap-2.5 active:scale-[0.98]"
                      style={activo
                        ? { backgroundColor: tn.bg, color: tn.fg, borderColor: tn.borde }
                        : { backgroundColor: "var(--portal-input-bg)", color: "var(--portal-text-muted)", borderColor: "var(--portal-input-border)" }}>
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: activo ? tn.dot : "var(--portal-text-dim)" }} />
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Asunto */}
            <div className="space-y-2.5">
              <EtiquetaCampo>Asunto</EtiquetaCampo>
              <input value={form.asunto} onChange={e => setForm({ ...form, asunto: e.target.value })} maxLength={120}
                placeholder="Describe brevemente tu solicitud"
                className={`${CLASE_CAMPO} h-12`} style={estiloFoco(acento)} required />
            </div>

            {/* Descripción */}
            <div className="space-y-2.5">
              <EtiquetaCampo>Descripción</EtiquetaCampo>
              <textarea value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} rows={5}
                placeholder="Explica con detalle tu solicitud, queja o sugerencia..."
                className={`${CLASE_CAMPO} py-3.5 resize-none`} style={estiloFoco(acento)} required />
            </div>

            {/* Adjuntar archivos */}
            <ArchivosUpload hook={archivosHook} />

            <div className="flex gap-3">
              <button type="submit" disabled={guardando}
                className="flex-1 h-12 flex items-center justify-center gap-2.5 rounded-2xl text-sm font-extrabold uppercase tracking-widest transition-all disabled:opacity-40 active:scale-[0.98] hover:brightness-105"
                style={estiloBotonPrimario(acento, txt)}>
                {guardando
                  ? <><Loader2 size={19} className="animate-spin" /> {archivosHook.subiendo ? "Subiendo archivos..." : "Enviando..."}</>
                  : <><Send size={18} /> Enviar</>
                }
              </button>
              <button type="button" onClick={() => setShowForm(false)}
                className="px-6 h-12 rounded-2xl bg-[var(--portal-surface)] text-[var(--portal-text-secondary)] font-bold text-base hover:bg-[var(--portal-surface-hover)] transition-all active:scale-[0.98]">
                Cancelar
              </button>
            </div>
          </form>
        </Tarjeta>
      )}

      {/* ── LISTA ── */}
      {/* En PC la lista va en dos columnas de tarjetas */}
      <div className="space-y-3 md:space-y-0 md:col-span-2 md:grid md:grid-cols-2 md:gap-4 md:items-start">
        {pqrsList.length === 0 ? (
          <Tarjeta className="md:col-span-2">
            <Vacio icono={<MessageSquarePlus size={30} />} titulo="Aún no tienes solicitudes" texto="Usa el botón «Nueva solicitud» para crear la primera." />
          </Tarjeta>
        ) : pqrsList.map(pqr => {
          const estadoInfo = ESTADO_INFO[pqr.estado] || ESTADO_INFO["Abierto"];
          const toneEstado = tono[estadoInfo.tono];
          const toneTipo = tono[TIPO_TONO[pqr.tipo] || "info"];
          const isOpen = abierta === pqr.id;
          const fecha = new Date(pqr.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
          const adjuntosSolicitud: Adjunto[] | null =
            pqr.adjuntos ||
            (pqr.imagenes_urls ? pqr.imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);
          const adjuntosRespuesta: Adjunto[] | null =
            pqr.respuesta_adjuntos ||
            (pqr.respuesta_imagenes_urls ? pqr.respuesta_imagenes_urls.map((u: string) => ({ url: u, nombre: getFileName(u) })) : null);

          return (
            <div key={pqr.id} className="bg-[var(--portal-card)] rounded-2xl border overflow-hidden transition-shadow"
              style={{ borderColor: pqr.estado === "Cerrado" ? toneEstado.borde : "var(--portal-border-strong)" }}>
              <button onClick={() => setAbierta(isOpen ? null : pqr.id)} aria-expanded={isOpen}
                className="w-full px-4 sm:px-5 py-4 flex items-center gap-3.5 hover:bg-[var(--portal-card-soft)] transition-colors text-left">
                <span className="w-1.5 self-stretch rounded-full shrink-0" style={{ backgroundColor: toneEstado.dot }} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <Pastilla tono={toneTipo}>{pqr.tipo}</Pastilla>
                    <Pastilla tono={toneEstado}>{estadoInfo.label}</Pastilla>
                    {adjuntosSolicitud && adjuntosSolicitud.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--portal-text-faint)]">
                        <Paperclip size={12} /> {adjuntosSolicitud.length}
                      </span>
                    )}
                  </div>
                  <p className="text-base font-bold text-[var(--portal-text)] leading-snug line-clamp-2">{pqr.asunto}</p>
                  <p className="text-sm text-[var(--portal-text-faint)] mt-1">{fecha}</p>
                </div>
                <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[var(--portal-surface)] text-[var(--portal-text-muted)]">
                  {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-[var(--portal-border)] px-4 sm:px-5 py-4 space-y-4">
                  <div>
                    <p className="text-xs font-extrabold text-[var(--portal-text-faint)] uppercase tracking-wider mb-2">Tu solicitud</p>
                    <p className="text-base text-[var(--portal-text-secondary)] leading-relaxed whitespace-pre-line break-words">{pqr.descripcion}</p>
                    <AdjuntosVer adjuntos={adjuntosSolicitud} />
                  </div>
                  {pqr.respuesta ? (
                    <div className="rounded-2xl p-4 border" style={{ backgroundColor: tono.exito.bg, borderColor: tono.exito.borde }}>
                      <div className="flex items-center gap-2 mb-2" style={{ color: tono.exito.fg }}>
                        <CheckCircle2 size={17} />
                        <p className="text-xs font-extrabold uppercase tracking-wider">Respuesta de administración</p>
                      </div>
                      <p className="text-base text-[var(--portal-text)] leading-relaxed whitespace-pre-line break-words">{pqr.respuesta}</p>
                      <AdjuntosVer adjuntos={adjuntosRespuesta} />
                      {pqr.respondido_en && (
                        <p className="text-xs font-semibold mt-3" style={{ color: tono.exito.fg }}>
                          {new Date(pqr.respondido_en).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })}
                        </p>
                      )}
                    </div>
                  ) : (
                    <Aviso tono={tono.alerta} icono={<Clock size={19} />}>
                      Pendiente de respuesta por la administración.
                    </Aviso>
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