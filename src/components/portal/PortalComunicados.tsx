"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import {
  Megaphone, Loader2, Bell, ChevronDown, ChevronUp, Pin, AlertTriangle,
  Paperclip, File, FileText, FileImage, FileVideo, FileAudio,
  Download, Eye, Smile, MessageCircle, Send, ThumbsUp,
  Heart, Laugh, Frown, Angry,
} from "lucide-react";

// ── Helpers de archivos (mismo patrón que PQRS) ───────────────────────────────
function isImage(name: string) {
  const ext = (name || "").split(".").pop()?.toLowerCase() || "";
  return ["jpg", "jpeg", "png", "gif", "webp", "avif"].includes(ext);
}

function getFileName(url: string) {
  try {
    const decoded = decodeURIComponent(url);
    const parts = decoded.split("/");
    const raw = parts[parts.length - 1];
    return raw.replace(/^\d+-[a-z0-9]+\./, "");
  } catch { return url.split("/").pop() || "archivo"; }
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(name: string) {
  const ext = (name || "").split(".").pop()?.toLowerCase() || "";
  if (["jpg", "jpeg", "png", "gif", "webp", "svg", "avif"].includes(ext))
    return <FileImage size={15} className="text-blue-400" />;
  if (["mp4", "mov", "avi", "mkv", "webm"].includes(ext))
    return <FileVideo size={15} className="text-purple-400" />;
  if (["mp3", "wav", "ogg", "m4a"].includes(ext))
    return <FileAudio size={15} className="text-pink-400" />;
  if (ext === "pdf") return <FileText size={15} className="text-red-400" />;
  return <File size={15} className="text-[var(--portal-text-muted)]" />;
}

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
              className="flex items-center gap-3 bg-[var(--portal-input-bg)] border border-[var(--portal-input-border)] hover:border-[var(--portal-input-border)] hover:bg-[var(--portal-surface)] rounded-lg px-3.5 py-3 transition-all group">
              <div className="w-9 h-9 rounded-lg bg-[var(--portal-surface)] border border-[var(--portal-input-border)] flex items-center justify-center flex-shrink-0">
                {getFileIcon(a.nombre || a.url)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--portal-text-secondary)] truncate group-hover:text-[var(--portal-text)]">{a.nombre || getFileName(a.url)}</p>
                {a.tamanio && <p className="text-xs text-[var(--portal-text-faint)]">{formatBytes(a.tamanio)}</p>}
              </div>
              <Download size={15} className="text-[var(--portal-text-faint)] group-hover:text-[var(--portal-text-secondary)] flex-shrink-0 transition-colors" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Reacciones ─────────────────────────────────────────────────────────────────
const EMOJIS = [
  { key: "👍", label: "Me gusta" },
  { key: "❤️", label: "Me encanta" },
  { key: "😂", label: "Me divierte" },
  { key: "😮", label: "Me sorprende" },
  { key: "😢", label: "Me entristece" },
  { key: "😡", label: "Me enoja" },
];

interface Reaccion { emoji: string; residente_id: number; comunicado_id: number; }

function ReaccionesBar({
  comunicadoId, residenteId, token,
}: { comunicadoId: number; residenteId: number; token: string | null }) {
  const [reacciones, setReacciones] = useState<Reaccion[]>([]);
  const [miReaccion, setMiReaccion] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { cargar(); }, [comunicadoId]);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node))
        setShowPicker(false);
    }
    if (showPicker) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showPicker]);

  async function cargar() {
    const { data } = await supabase
      .from("comunicados_reacciones")
      .select("*")
      .eq("comunicado_id", comunicadoId);
    if (data) {
      setReacciones(data);
      const mia = data.find((r: Reaccion) => r.residente_id === residenteId);
      setMiReaccion(mia?.emoji || null);
    }
  }

  async function reaccionar(emoji: string) {
    setShowPicker(false);
    if (!token) return;
    if (miReaccion === emoji) {
      await supabase.rpc("portal_quitar_reaccion", { p_token: token, p_comunicado_id: comunicadoId });
      setMiReaccion(null);
      setReacciones(prev => prev.filter(r => !(r.residente_id === residenteId)));
    } else {
      // portal_reaccionar decide internamente si es un cambio o una nueva
      // reacción, y siempre a nombre del residente dueño del token (nunca
      // de otro residente_id que mande el navegador).
      await supabase.rpc("portal_reaccionar", { p_token: token, p_comunicado_id: comunicadoId, p_emoji: emoji });
      setReacciones(prev => {
        const yaExiste = prev.some(r => r.residente_id === residenteId);
        return yaExiste
          ? prev.map(r => r.residente_id === residenteId ? { ...r, emoji } : r)
          : [...prev, { comunicado_id: comunicadoId, residente_id: residenteId, emoji }];
      });
      setMiReaccion(emoji);
    }
  }

  const conteos: Record<string, number> = {};
  reacciones.forEach(r => { conteos[r.emoji] = (conteos[r.emoji] || 0) + 1; });
  const emojisMostrados = Object.entries(conteos).sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {emojisMostrados.map(([emoji, count]) => (
        <button key={emoji} onClick={() => reaccionar(emoji)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold border transition-all
            ${miReaccion === emoji
              ? "bg-amber-500/15 border-amber-500/40 text-amber-300 scale-105"
              : "bg-[var(--portal-surface)] border-[var(--portal-input-border)] text-[var(--portal-text-secondary)] hover:border-[var(--portal-input-border)] hover:bg-[var(--portal-surface-hover)]"}`}>
          <span className="text-base leading-none">{emoji}</span>
          <span className="text-sm tabular-nums">{count}</span>
        </button>
      ))}

      <div className="relative" ref={pickerRef}>
        <button onClick={() => setShowPicker(p => !p)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold border transition-all
            ${showPicker
              ? "bg-[var(--portal-surface-hover)] border-slate-600 text-[var(--portal-text-secondary)]"
              : "bg-[var(--portal-surface)] border-[var(--portal-input-border)] text-[var(--portal-text-faint)] hover:border-[var(--portal-input-border)] hover:text-[var(--portal-text-secondary)]"}`}>
          <Smile size={15} />
          <span>{miReaccion ? "Cambiar" : "Reaccionar"}</span>
        </button>
        {showPicker && (
          <div className="absolute bottom-full left-0 mb-2 bg-[var(--portal-popover)] border border-[var(--portal-border-strong)] rounded-lg shadow-2xl p-2 flex gap-1.5 z-50">
            {EMOJIS.map(({ key, label }) => (
              <button key={key} onClick={() => reaccionar(key)} title={label}
                className={`w-11 h-11 flex items-center justify-center rounded-lg text-2xl transition-all hover:bg-[var(--portal-surface-hover)] hover:scale-110
                  ${miReaccion === key ? "bg-amber-500/15 scale-105" : ""}`}>
                {key}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Respuestas/Comentarios ─────────────────────────────────────────────────────
interface Respuesta {
  id: number;
  comunicado_id: number;
  residente_id: number;
  contenido: string;
  created_at: string;
  residentes?: { nombre: string; torre: string; apartamento: string };
}

function RespuestasSection({
  comunicadoId, residenteId, token,
}: { comunicadoId: number; residenteId: number; token: string | null }) {
  const [respuestas, setRespuestas] = useState<Respuesta[]>([]);
  const [loading, setLoading] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [texto, setTexto] = useState("");
  const [cargadas, setCargadas] = useState(false);
  const [mostrar, setMostrar] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function cargar() {
    if (cargadas) return;
    setLoading(true);
    // La lectura de comentarios sigue siendo pública (no requiere sesión),
    // pero ahora pasa por una función que solo devuelve nombre/torre/apto
    // del autor, nunca su email, celular ni otros datos.
    const { data } = await supabase.rpc("comunicados_respuestas_de", { p_comunicado_id: comunicadoId });
    if (data) setRespuestas(data);
    setLoading(false);
    setCargadas(true);
  }

  function toggleMostrar() {
    const nuevo = !mostrar;
    setMostrar(nuevo);
    if (nuevo) cargar();
  }

  async function enviar() {
    if (!texto.trim() || !token) return;
    setEnviando(true);
    const { data, error } = await supabase.rpc("portal_responder_comunicado", {
      p_token: token, p_comunicado_id: comunicadoId, p_contenido: texto.trim(),
    });
    if (!error && data) {
      setRespuestas(prev => [...prev, data]);
      setTexto("");
    }
    setEnviando(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      enviar();
    }
  }

  return (
    <div className="mt-3 border-t border-[var(--portal-border)] pt-3 space-y-3">
      <button onClick={toggleMostrar}
        className="flex items-center gap-2 text-sm font-bold text-[var(--portal-text-faint)] hover:text-[var(--portal-text-secondary)] transition-colors">
        <MessageCircle size={15} />
        <span>{mostrar ? "Ocultar comentarios" : `Ver comentarios${respuestas.length > 0 ? ` (${respuestas.length})` : ""}`}</span>
        {mostrar ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>

      {mostrar && (
        <div className="space-y-3">
          {loading ? (
            <div className="flex justify-center py-4"><Loader2 size={18} className="animate-spin text-[var(--portal-text-dim)]" /></div>
          ) : respuestas.length === 0 ? (
            <p className="text-sm text-[var(--portal-text-dim)] font-medium text-center py-2">Sé el primero en comentar.</p>
          ) : (
            <div className="space-y-3">
              {respuestas.map(r => {
                const esMio = r.residente_id === residenteId;
                const res = r.residentes;
                const unidad = res ? `T${res.torre?.slice(-1)}-${res.apartamento}` : "—";
                const fecha = new Date(r.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
                return (
                  <div key={r.id} className={`flex gap-2.5 ${esMio ? "flex-row-reverse" : ""}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-black mt-0.5
                      ${esMio ? "bg-violet-600 text-[var(--portal-text)]" : "bg-[var(--portal-surface-hover)] text-[var(--portal-text-secondary)]"}`}>
                      {unidad.slice(0, 3)}
                    </div>
                    <div className={`max-w-[75%] ${esMio ? "items-end" : "items-start"} flex flex-col gap-1`}>
                      <div className={`px-3.5 py-2.5 rounded-lg text-sm leading-relaxed
                        ${esMio
                          ? "bg-violet-600 text-[var(--portal-text)] rounded-tr-sm"
                          : "bg-[var(--portal-surface-hover)] text-[var(--portal-text-secondary)] rounded-tl-sm"}`}>
                        {!esMio && (
                          <p className="text-xs font-black mb-1 opacity-60 uppercase tracking-wide">{unidad}</p>
                        )}
                        {r.contenido}
                      </div>
                      <p className="text-xs text-[var(--portal-text-dim)] px-1">{fecha}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex gap-2 items-end">
            <textarea
              ref={textareaRef}
              value={texto}
              onChange={e => setTexto(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escribe un comentario... (Enter para enviar)"
              rows={1}
              className="flex-1 bg-[var(--portal-input-bg)] border border-[var(--portal-input-border)] rounded-lg px-3.5 py-3 text-sm text-[var(--portal-text-secondary)] font-medium outline-none focus:border-violet-500 transition-all resize-none placeholder:text-[var(--portal-text-dim)] focus:ring-4 focus:ring-violet-500/15"
            />
            <button onClick={enviar} disabled={enviando || !texto.trim()}
              className="w-11 h-11 bg-violet-600 hover:bg-violet-500 text-[var(--portal-text)] rounded-lg flex items-center justify-center disabled:opacity-30 transition-all active:scale-95 flex-shrink-0">
              {enviando ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Interfaces ─────────────────────────────────────────────────────────────────
interface Comunicado {
  id: number;
  titulo: string;
  cuerpo: string;
  importante: boolean;
  created_at: string;
  adjuntos?: Adjunto[] | null;
  imagenes_urls?: string[] | null; // legacy
}

// ── Componente principal ───────────────────────────────────────────────────────
export default function PortalComunicados() {
  const { residente, token } = usePortal();
  const [comunicados, setComunicados] = useState<Comunicado[]>([]);
  const [loading, setLoading] = useState(true);
  const [abierto, setAbierto] = useState<number | null>(null);

  useEffect(() => { cargar(); }, []);

  async function cargar() {
    setLoading(true);
    const { data } = await supabase
      .from("comunicados").select("*").eq("activo", true)
      .order("importante", { ascending: false })
      .order("created_at", { ascending: false });
    if (data) {
      setComunicados(data);
      if (data[0]) setAbierto(data[0].id);
    }
    setLoading(false);
  }

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 className="animate-spin text-amber-500" size={30} />
    </div>
  );

  const importantes = comunicados.filter(c => c.importante);
  const normales = comunicados.filter(c => !c.importante);

  if (comunicados.length === 0) return (
    <div className="bg-[var(--portal-card)] rounded-lg border border-[var(--portal-border-strong)] py-16 text-center">
      <div className="w-16 h-16 bg-[var(--portal-surface)] rounded-lg flex items-center justify-center mx-auto mb-3">
        <Megaphone size={26} className="text-[var(--portal-text-dim)]" />
      </div>
      <p className="text-base font-black text-[var(--portal-text-faint)]">Sin comunicados activos</p>
      <p className="text-sm text-[var(--portal-text-dim)] mt-1">La administración publicará avisos aquí.</p>
    </div>
  );

  const ComunicadoCard = ({ c }: { c: Comunicado }) => {
    const isOpen = abierto === c.id;
    const fecha = new Date(c.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" });
    const adjuntos: Adjunto[] | null =
      c.adjuntos ||
      (c.imagenes_urls ? c.imagenes_urls.map(u => ({ url: u, nombre: getFileName(u) })) : null);
    const tieneAdjuntos = adjuntos && adjuntos.length > 0;

    return (
      <div className={`bg-[var(--portal-card)] rounded-lg border overflow-hidden transition-all
        ${c.importante ? "border-amber-500/25" : "border-[var(--portal-border-strong)]"}`}>

        <button onClick={() => setAbierto(isOpen ? null : c.id)}
          className={`w-full text-left px-4 py-4 flex items-start gap-3.5 transition-colors
            ${isOpen ? (c.importante ? "bg-amber-500/[0.07]" : "bg-[var(--portal-card-soft)]") : "hover:bg-[var(--portal-card-soft)]"}`}>
          <div className={`w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5
            ${c.importante ? "bg-amber-500/15" : "bg-[var(--portal-surface)]"}`}>
            {c.importante
              ? <Bell size={19} className="text-amber-400" />
              : <Megaphone size={19} className="text-[var(--portal-text-muted)]" />
            }
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              {c.importante && (
                <span className="inline-flex items-center gap-1 text-xs font-black text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 rounded-lg uppercase tracking-wide">
                  <Pin size={9} /> Importante
                </span>
              )}
              <span className="text-sm text-[var(--portal-text-faint)] font-medium">{fecha}</span>
              {tieneAdjuntos && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--portal-text-faint)]">
                  <Paperclip size={11} /> {adjuntos!.length}
                </span>
              )}
            </div>
            <p className={`text-base font-black leading-snug ${c.importante ? "text-[var(--portal-text)]" : "text-[var(--portal-text-secondary)]"}`}>
              {c.titulo}
            </p>
            {!isOpen && (
              <p className="text-sm text-[var(--portal-text-faint)] mt-1 truncate">{c.cuerpo.slice(0, 80)}...</p>
            )}
          </div>

          <div className="flex-shrink-0 text-[var(--portal-text-faint)] mt-1">
            {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        </button>

        {isOpen && (
          <div className={`px-4 pb-4 pt-1 border-t ${c.importante ? "border-amber-500/15" : "border-[var(--portal-border)]"}`}>

            <AdjuntosVer adjuntos={adjuntos} />

            <div className={`rounded-lg p-4 mt-3 ${c.importante ? "bg-amber-500/[0.06]" : "bg-[var(--portal-card-soft)]"}`}>
              {c.cuerpo.split("\n").map((parrafo, i) => (
                <p key={i} className={`text-base text-[var(--portal-text-secondary)] leading-relaxed ${i > 0 ? "mt-3" : ""}`}>
                  {parrafo}
                </p>
              ))}
            </div>

            {residente && (
              <div className="mt-3.5">
                <ReaccionesBar comunicadoId={c.id} residenteId={residente.id} token={token} />
              </div>
            )}

            {residente && (
              <RespuestasSection comunicadoId={c.id} residenteId={residente.id} token={token} />
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">

      {importantes.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <AlertTriangle size={15} className="text-amber-400" />
            <p className="text-sm font-black text-amber-400 uppercase tracking-widest">Avisos importantes</p>
          </div>
          {importantes.map(c => <ComunicadoCard key={c.id} c={c} />)}
        </div>
      )}

      {normales.length > 0 && (
        <div className="space-y-3">
          {importantes.length > 0 && (
            <div className="flex items-center gap-2 px-1">
              <Megaphone size={15} className="text-[var(--portal-text-faint)]" />
              <p className="text-sm font-black text-[var(--portal-text-faint)] uppercase tracking-widest">Comunicados generales</p>
            </div>
          )}
          {normales.map(c => <ComunicadoCard key={c.id} c={c} />)}
        </div>
      )}
    </div>
  );
}
