"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import {
  Megaphone, Loader2, Bell, ChevronDown, ChevronUp, Pin, AlertTriangle,
  Paperclip, File, FileText, FileImage, FileVideo, FileAudio,
  Download, Eye, Smile, MessageCircle, Send, X, ThumbsUp,
  Heart, Laugh, Frown, Angry, ChevronRight,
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
    return <FileImage size={14} className="text-blue-500" />;
  if (["mp4", "mov", "avi", "mkv", "webm"].includes(ext))
    return <FileVideo size={14} className="text-purple-500" />;
  if (["mp3", "wav", "ogg", "m4a"].includes(ext))
    return <FileAudio size={14} className="text-pink-500" />;
  if (ext === "pdf") return <FileText size={14} className="text-red-500" />;
  return <File size={14} className="text-slate-500" />;
}

interface Adjunto { url: string; nombre?: string; tipo?: string; tamanio?: number; }

function AdjuntosVer({ adjuntos, accentColor = "slate" }: { adjuntos?: Adjunto[] | string[] | null; accentColor?: string }) {
  if (!adjuntos || adjuntos.length === 0) return null;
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
              className="flex items-center gap-2.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-xl px-3 py-2.5 transition-all group">
              <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0">
                {getFileIcon(a.nombre || a.url)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-700 truncate group-hover:text-slate-900">{a.nombre || getFileName(a.url)}</p>
                {a.tamanio && <p className="text-[10px] text-slate-400">{formatBytes(a.tamanio)}</p>}
              </div>
              <Download size={13} className="text-slate-300 group-hover:text-slate-500 flex-shrink-0 transition-colors" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Reacciones ─────────────────────────────────────────────────────────────────
const EMOJIS = [
  { key: "👍", icon: <ThumbsUp size={14} />, label: "Me gusta" },
  { key: "❤️", icon: <Heart size={14} />, label: "Me encanta" },
  { key: "😂", icon: <Laugh size={14} />, label: "Me divierte" },
  { key: "😮", icon: <Frown size={14} />, label: "Me sorprende" },
  { key: "😢", icon: <Frown size={14} />, label: "Me entristece" },
  { key: "😡", icon: <Angry size={14} />, label: "Me enoja" },
];

interface Reaccion { emoji: string; residente_id: number; comunicado_id: number; }

function ReaccionesBar({
  comunicadoId, residenteId,
}: { comunicadoId: number; residenteId: number }) {
  const [reacciones, setReacciones] = useState<Reaccion[]>([]);
  const [miReaccion, setMiReaccion] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { cargar(); }, [comunicadoId]);

  // Cerrar picker al hacer click afuera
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
    if (miReaccion === emoji) {
      // Quitar reacción
      await supabase.from("comunicados_reacciones")
        .delete()
        .eq("comunicado_id", comunicadoId)
        .eq("residente_id", residenteId);
      setMiReaccion(null);
      setReacciones(prev => prev.filter(r => !(r.residente_id === residenteId)));
    } else {
      if (miReaccion) {
        // Cambiar reacción
        await supabase.from("comunicados_reacciones")
          .update({ emoji })
          .eq("comunicado_id", comunicadoId)
          .eq("residente_id", residenteId);
        setReacciones(prev => prev.map(r => r.residente_id === residenteId ? { ...r, emoji } : r));
      } else {
        // Nueva reacción
        await supabase.from("comunicados_reacciones")
          .insert([{ comunicado_id: comunicadoId, residente_id: residenteId, emoji }]);
        setReacciones(prev => [...prev, { comunicado_id: comunicadoId, residente_id: residenteId, emoji }]);
      }
      setMiReaccion(emoji);
    }
  }

  // Agrupar conteos
  const conteos: Record<string, number> = {};
  reacciones.forEach(r => { conteos[r.emoji] = (conteos[r.emoji] || 0) + 1; });
  const emojisMostrados = Object.entries(conteos).sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Bubbles de reacciones existentes */}
      {emojisMostrados.map(([emoji, count]) => (
        <button key={emoji} onClick={() => reaccionar(emoji)}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-sm font-bold border transition-all
            ${miReaccion === emoji
              ? "bg-amber-100 border-amber-300 text-amber-800 scale-105"
              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"}`}>
          <span className="text-base leading-none">{emoji}</span>
          <span className="text-[11px] tabular-nums">{count}</span>
        </button>
      ))}

      {/* Botón agregar reacción */}
      <div className="relative" ref={pickerRef}>
        <button onClick={() => setShowPicker(p => !p)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all
            ${showPicker
              ? "bg-slate-100 border-slate-300 text-slate-700"
              : "bg-white border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600"}`}>
          <Smile size={13} />
          <span>{miReaccion ? "Cambiar" : "Reaccionar"}</span>
        </button>
        {showPicker && (
          <div className="absolute bottom-full left-0 mb-2 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 flex gap-1.5 z-50 animate-in zoom-in-95 fade-in duration-150">
            {EMOJIS.map(({ key, label }) => (
              <button key={key} onClick={() => reaccionar(key)} title={label}
                className={`w-9 h-9 flex items-center justify-center rounded-xl text-xl transition-all hover:bg-slate-100 hover:scale-125
                  ${miReaccion === key ? "bg-amber-100 scale-110" : ""}`}>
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
  comunicadoId, residenteId,
}: { comunicadoId: number; residenteId: number }) {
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
    const { data } = await supabase
      .from("comunicados_respuestas")
      .select("*, residentes(nombre, torre, apartamento)")
      .eq("comunicado_id", comunicadoId)
      .order("created_at", { ascending: true });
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
    if (!texto.trim()) return;
    setEnviando(true);
    const { data, error } = await supabase
      .from("comunicados_respuestas")
      .insert([{ comunicado_id: comunicadoId, residente_id: residenteId, contenido: texto.trim() }])
      .select("*, residentes(nombre, torre, apartamento)")
      .single();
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
    <div className="mt-3 border-t border-slate-100 pt-3 space-y-3">
      {/* Toggle */}
      <button onClick={toggleMostrar}
        className="flex items-center gap-2 text-[11px] font-bold text-slate-400 hover:text-slate-600 transition-colors">
        <MessageCircle size={13} />
        <span>{mostrar ? "Ocultar comentarios" : `Ver comentarios${respuestas.length > 0 ? ` (${respuestas.length})` : ""}`}</span>
        {mostrar ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
      </button>

      {mostrar && (
        <div className="space-y-3 animate-in slide-in-from-top-1 duration-200">
          {/* Lista */}
          {loading ? (
            <div className="flex justify-center py-4"><Loader2 size={16} className="animate-spin text-slate-300" /></div>
          ) : respuestas.length === 0 ? (
            <p className="text-[11px] text-slate-300 font-medium text-center py-2">Sé el primero en comentar.</p>
          ) : (
            <div className="space-y-2.5">
              {respuestas.map(r => {
                const esMio = r.residente_id === residenteId;
                const res = r.residentes;
                const unidad = res ? `T${res.torre?.slice(-1)}-${res.apartamento}` : "—";
                const fecha = new Date(r.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
                return (
                  <div key={r.id} className={`flex gap-2.5 ${esMio ? "flex-row-reverse" : ""}`}>
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-black mt-0.5
                      ${esMio ? "bg-violet-600 text-white" : "bg-slate-200 text-slate-600"}`}>
                      {unidad.slice(0, 3)}
                    </div>
                    <div className={`max-w-[75%] ${esMio ? "items-end" : "items-start"} flex flex-col gap-0.5`}>
                      <div className={`px-3 py-2 rounded-2xl text-xs leading-relaxed
                        ${esMio
                          ? "bg-violet-600 text-white rounded-tr-sm"
                          : "bg-slate-100 text-slate-700 rounded-tl-sm"}`}>
                        {!esMio && (
                          <p className="text-[9px] font-black mb-1 opacity-60 uppercase tracking-wide">{unidad}</p>
                        )}
                        {r.contenido}
                      </div>
                      <p className="text-[9px] text-slate-300 px-1">{fecha}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Input nuevo comentario */}
          <div className="flex gap-2 items-end">
            <textarea
              ref={textareaRef}
              value={texto}
              onChange={e => setTexto(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escribe un comentario... (Enter para enviar)"
              rows={1}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-700 font-medium outline-none focus:border-violet-400 focus:bg-white transition-all resize-none placeholder:text-slate-400 focus:ring-4 focus:ring-violet-500/10"
            />
            <button onClick={enviar} disabled={enviando || !texto.trim()}
              className="w-9 h-9 bg-violet-600 hover:bg-violet-700 text-white rounded-xl flex items-center justify-center disabled:opacity-30 transition-all active:scale-95 flex-shrink-0">
              {enviando ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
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
  const { residente } = usePortal();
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
      <Loader2 className="animate-spin text-amber-500" size={28} />
    </div>
  );

  const importantes = comunicados.filter(c => c.importante);
  const normales = comunicados.filter(c => !c.importante);

  if (comunicados.length === 0) return (
    <div className="bg-white rounded-2xl border border-slate-100 py-16 text-center">
      <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
        <Megaphone size={24} className="text-slate-300" />
      </div>
      <p className="text-sm font-black text-slate-400">Sin comunicados activos</p>
      <p className="text-xs text-slate-300 mt-1">La administración publicará avisos aquí.</p>
    </div>
  );

  const ComunicadoCard = ({ c }: { c: Comunicado }) => {
    const isOpen = abierto === c.id;
    const fecha = new Date(c.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" });
    // Normalizar adjuntos
    const adjuntos: Adjunto[] | null =
      c.adjuntos ||
      (c.imagenes_urls ? c.imagenes_urls.map(u => ({ url: u, nombre: getFileName(u) })) : null);
    const tieneAdjuntos = adjuntos && adjuntos.length > 0;

    return (
      <div className={`bg-white rounded-2xl border overflow-hidden shadow-sm transition-all
        ${c.importante ? "border-amber-200 shadow-amber-100/60" : "border-slate-100"}
        ${isOpen ? "shadow-md" : ""}`}>

        <button onClick={() => setAbierto(isOpen ? null : c.id)}
          className={`w-full text-left px-4 py-4 flex items-start gap-3 transition-colors
            ${isOpen ? (c.importante ? "bg-amber-50/60" : "bg-slate-50") : "hover:bg-slate-50"}`}>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5
            ${c.importante ? "bg-amber-100" : "bg-slate-100"}`}>
            {c.importante
              ? <Bell size={17} className="text-amber-600" />
              : <Megaphone size={17} className="text-slate-500" />
            }
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              {c.importante && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-700 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-lg uppercase tracking-wide">
                  <Pin size={8} /> Importante
                </span>
              )}
              <span className="text-[11px] text-slate-400 font-medium">{fecha}</span>
              {tieneAdjuntos && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                  <Paperclip size={9} /> {adjuntos!.length}
                </span>
              )}
            </div>
            <p className={`text-sm font-black leading-snug ${c.importante ? "text-slate-900" : "text-slate-800"}`}>
              {c.titulo}
            </p>
            {!isOpen && (
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">{c.cuerpo.slice(0, 80)}...</p>
            )}
          </div>

          <div className="flex-shrink-0 text-slate-300 mt-1">
            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </button>

        {isOpen && (
          <div className={`px-4 pb-4 pt-1 border-t ${c.importante ? "border-amber-100" : "border-slate-100"}`}>

            {/* Adjuntos (imágenes y archivos) */}
            <AdjuntosVer adjuntos={adjuntos} />

            {/* Cuerpo */}
            <div className={`rounded-xl p-4 mt-3 ${c.importante ? "bg-amber-50" : "bg-slate-50"}`}>
              {c.cuerpo.split("\n").map((parrafo, i) => (
                <p key={i} className={`text-sm text-slate-700 leading-relaxed ${i > 0 ? "mt-3" : ""}`}>
                  {parrafo}
                </p>
              ))}
            </div>

            {/* Reacciones — solo si hay residente logueado */}
            {residente && (
              <div className="mt-3">
                <ReaccionesBar comunicadoId={c.id} residenteId={residente.id} />
              </div>
            )}

            {/* Respuestas/Comentarios */}
            {residente && (
              <RespuestasSection comunicadoId={c.id} residenteId={residente.id} />
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">

      {/* Importantes */}
      {importantes.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <AlertTriangle size={13} className="text-amber-500" />
            <p className="text-[11px] font-black text-amber-600 uppercase tracking-widest">Avisos importantes</p>
          </div>
          {importantes.map(c => <ComunicadoCard key={c.id} c={c} />)}
        </div>
      )}

      {/* Generales */}
      {normales.length > 0 && (
        <div className="space-y-3">
          {importantes.length > 0 && (
            <div className="flex items-center gap-2 px-1">
              <Megaphone size={13} className="text-slate-400" />
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Comunicados generales</p>
            </div>
          )}
          {normales.map(c => <ComunicadoCard key={c.id} c={c} />)}
        </div>
      )}
    </div>
  );
}