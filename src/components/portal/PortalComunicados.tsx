"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import { Hero, EtiquetaHero, Tarjeta, Pastilla, Vacio, CLASE_CAMPO, estiloFoco, usePortalUI, tonosDe } from "./PortalUI";
import { hexToRgba } from "@/lib/utils";
import {
  Megaphone, Loader2, Bell, ChevronDown, ChevronUp, Pin, AlertTriangle,
  Paperclip, File, FileText, FileImage, FileVideo, FileAudio,
  Download, Eye, Smile, MessageCircle, Send,
} from "lucide-react";
import { CargandoInline } from "@/components/ui/PantallaCarga";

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
            <a key={i} href={a.url} target="_blank" rel="noopener noreferrer" className="group relative rounded-2xl overflow-hidden border border-[var(--portal-input-border)] bg-[var(--portal-input-bg)] block">
              <img src={a.url} alt={a.nombre || ""} className="w-full object-contain max-h-52 md:max-h-[34rem] group-hover:opacity-90 transition-opacity" />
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
              className="flex items-center gap-3 bg-[var(--portal-input-bg)] border-2 border-[var(--portal-input-border)] hover:border-[var(--portal-border-strong)] hover:bg-[var(--portal-surface)] rounded-2xl px-3.5 py-3 transition-all group">
              <div className="w-11 h-11 rounded-xl bg-[var(--portal-surface)] border border-[var(--portal-input-border)] flex items-center justify-center flex-shrink-0">
                {getFileIcon(a.nombre || a.url)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--portal-text-secondary)] truncate group-hover:text-[var(--portal-text)]">{a.nombre || getFileName(a.url)}</p>
                {a.tamanio && <p className="text-xs text-[var(--portal-text-faint)]">{formatBytes(a.tamanio)}</p>}
              </div>
              <Download size={18} className="text-[var(--portal-text-faint)] group-hover:text-[var(--portal-text-secondary)] flex-shrink-0 transition-colors" />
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
  const { tono } = usePortalUI();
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
      {emojisMostrados.map(([emoji, count]) => {
        const mia = miReaccion === emoji;
        return (
          <button key={emoji} onClick={() => reaccionar(emoji)} aria-pressed={mia}
            className="flex items-center gap-1.5 px-3.5 h-11 rounded-2xl text-sm font-bold border-2 transition-all active:scale-95"
            style={mia
              ? { backgroundColor: tono.alerta.bg, borderColor: tono.alerta.borde, color: tono.alerta.fg }
              : { backgroundColor: "var(--portal-surface)", borderColor: "var(--portal-input-border)", color: "var(--portal-text-secondary)" }}>
            <span className="text-lg leading-none">{emoji}</span>
            <span className="tabular-nums">{count}</span>
          </button>
        );
      })}

      <div className="relative" ref={pickerRef}>
        <button onClick={() => setShowPicker(p => !p)}
          className="flex items-center gap-2 px-4 h-11 rounded-2xl text-sm font-bold border-2 transition-all active:scale-95"
          style={showPicker
            ? { backgroundColor: "var(--portal-surface-hover)", borderColor: "var(--portal-border-strong)", color: "var(--portal-text-secondary)" }
            : { backgroundColor: "var(--portal-surface)", borderColor: "var(--portal-input-border)", color: "var(--portal-text-muted)" }}>
          <Smile size={18} />
          <span>{miReaccion ? "Cambiar" : "Reaccionar"}</span>
        </button>
        {showPicker && (
          <div className="absolute bottom-full left-0 mb-2 bg-[var(--portal-popover)] border border-[var(--portal-border-strong)] rounded-3xl shadow-2xl p-2 flex gap-1 z-50">
            {EMOJIS.map(({ key, label }) => (
              <button key={key} onClick={() => reaccionar(key)} title={label} aria-label={label}
                className="w-12 h-12 flex items-center justify-center rounded-2xl text-2xl transition-all hover:bg-[var(--portal-surface-hover)] hover:scale-110"
                style={miReaccion === key ? { backgroundColor: tono.alerta.bg } : undefined}>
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
  const { acento, txt } = usePortalUI();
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
    <div className="mt-4 border-t border-[var(--portal-border)] pt-4 space-y-3">
      <button onClick={toggleMostrar}
        className="flex items-center gap-2.5 h-11 px-1 text-base font-bold text-[var(--portal-text-muted)] hover:text-[var(--portal-text)] transition-colors">
        <MessageCircle size={19} />
        <span>{mostrar ? "Ocultar comentarios" : `Ver comentarios${respuestas.length > 0 ? ` (${respuestas.length})` : ""}`}</span>
        {mostrar ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {mostrar && (
        <div className="space-y-3">
          {loading ? (
            <div className="flex justify-center py-4"><CargandoInline acento={acento} tamano={36} colorTexto="var(--portal-text-dim)" /></div>
          ) : respuestas.length === 0 ? (
            <p className="text-base text-[var(--portal-text-faint)] font-medium text-center py-2">Sé el primero en comentar.</p>
          ) : (
            <div className="space-y-3">
              {respuestas.map(r => {
                const esMio = r.residente_id === residenteId;
                const res = r.residentes;
                const unidad = res ? `T${res.torre?.slice(-1)}-${res.apartamento}` : "—";
                const fecha = new Date(r.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
                return (
                  <div key={r.id} className={`flex gap-2.5 ${esMio ? "flex-row-reverse" : ""}`}>
                    <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-extrabold mt-0.5"
                      style={esMio
                        ? { backgroundColor: acento, color: txt }
                        : { backgroundColor: "var(--portal-surface-hover)", color: "var(--portal-text-secondary)" }}>
                      {unidad.slice(0, 3)}
                    </div>
                    <div className={`max-w-[80%] ${esMio ? "items-end" : "items-start"} flex flex-col gap-1`}>
                      <div className={`px-4 py-3 rounded-3xl text-base leading-relaxed break-words ${esMio ? "rounded-tr-lg" : "rounded-tl-lg"}`}
                        style={esMio
                          ? { backgroundColor: acento, color: txt }
                          : { backgroundColor: "var(--portal-surface-hover)", color: "var(--portal-text-secondary)" }}>
                        {!esMio && (
                          <p className="text-xs font-extrabold mb-1 opacity-70 uppercase tracking-wide">{unidad}</p>
                        )}
                        {r.contenido}
                      </div>
                      <p className="text-xs text-[var(--portal-text-faint)] px-1">{fecha}</p>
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
              placeholder="Escribe un comentario…"
              rows={1}
              className={`${CLASE_CAMPO} flex-1 min-h-[3rem] py-3 text-base resize-none`}
              style={estiloFoco(acento)}
            />
            <button onClick={enviar} disabled={enviando || !texto.trim()} aria-label="Enviar comentario"
              className="w-12 h-12 rounded-2xl flex items-center justify-center disabled:opacity-30 transition-all active:scale-95 flex-shrink-0 hover:brightness-105"
              style={{ backgroundColor: acento, color: txt }}>
              {enviando ? <Loader2 size={19} className="animate-spin" /> : <Send size={19} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Solo PC: pantalla ancha (menú lateral + lista + lectura) ─────────────────
function useEsPantallaAncha(minPx = 1280) {
  const [ancha, setAncha] = useState(
    () => typeof window !== "undefined" && window.matchMedia(`(min-width: ${minPx}px)`).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${minPx}px)`);
    const f = () => setAncha(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [minPx]);
  return ancha;
}

// Galería para el panel de lectura en PC: la imagen se muestra GRANDE a todo el
// ancho (sin recortarla); si hay varias, miniaturas para cambiar de una a otra.
function GaleriaGrande({ imagenes }: { imagenes: Adjunto[] }) {
  const { acento } = usePortalUI();
  const [i, setI] = useState(0);
  const actual = imagenes[Math.min(i, imagenes.length - 1)];
  return (
    <div className="space-y-3">
      <a href={actual.url} target="_blank" rel="noopener noreferrer"
        className="group relative flex items-center justify-center rounded-2xl overflow-hidden border border-[var(--portal-border-strong)] bg-[var(--portal-input-bg)] cursor-zoom-in">
        <img src={actual.url} alt={actual.nombre || ""}
          className="block w-full h-auto max-h-[min(74dvh,48rem)] object-contain" />
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-2 px-3.5 h-10 rounded-xl bg-black/65 text-white text-sm font-bold opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
          <Eye size={16} /> Ver en tamaño completo
        </span>
      </a>
      {imagenes.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {imagenes.map((img, idx) => (
            <button key={idx} type="button" onClick={() => setI(idx)} aria-label={`Ver imagen ${idx + 1}`}
              aria-current={idx === i}
              className="shrink-0 w-28 h-20 rounded-xl overflow-hidden border-2 transition-all bg-[var(--portal-input-bg)]"
              style={{ borderColor: idx === i ? acento : "var(--portal-border-strong)", opacity: idx === i ? 1 : 0.7 }}>
              <img src={img.url} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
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
  const { acento, txt, tono } = usePortalUI();
  const [comunicados, setComunicados] = useState<Comunicado[]>([]);
  const [loading, setLoading] = useState(true);
  const [abierto, setAbierto] = useState<number | null>(null);
  const esPC = useEsPantallaAncha();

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
      <CargandoInline acento={acento} mensaje="Cargando comunicados" colorTexto="var(--portal-text-muted)" />
    </div>
  );

  const importantes = comunicados.filter(c => c.importante);
  const normales = comunicados.filter(c => !c.importante);
  const toneHero = tonosDe("oscuro");

  // Se llama como función (no como componente) para que abrir un aviso no
  // desmonte los demás y vuelvan a pedir reacciones/comentarios a Supabase.
  const renderCard = (c: Comunicado) => {
    const isOpen = abierto === c.id;
    const fecha = new Date(c.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" });
    const adjuntos: Adjunto[] | null =
      c.adjuntos ||
      (c.imagenes_urls ? c.imagenes_urls.map(u => ({ url: u, nombre: getFileName(u) })) : null);
    const tieneAdjuntos = adjuntos && adjuntos.length > 0;

    return (
      <div key={c.id} className="bg-[var(--portal-card)] rounded-3xl border overflow-hidden transition-all"
        style={{ borderColor: c.importante ? tono.alerta.borde : "var(--portal-border-strong)" }}>

        <button onClick={() => setAbierto(isOpen ? null : c.id)} aria-expanded={isOpen}
          className="w-full text-left px-4 sm:px-5 py-4 flex items-start gap-3.5 transition-colors hover:bg-[var(--portal-card-soft)]"
          style={isOpen && c.importante ? { backgroundColor: tono.alerta.bg } : undefined}>
          <span className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={c.importante
              ? { backgroundColor: tono.alerta.bg, color: tono.alerta.fg, boxShadow: `inset 0 0 0 1px ${tono.alerta.borde}` }
              : { backgroundColor: hexToRgba(acento, 0.14), color: acento }}>
            {c.importante ? <Bell size={22} /> : <Megaphone size={22} />}
          </span>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              {c.importante && <Pastilla tono={tono.alerta} icono={<Pin size={11} />}>Importante</Pastilla>}
              <span className="text-sm text-[var(--portal-text-faint)] font-medium">{fecha}</span>
              {tieneAdjuntos && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--portal-text-faint)]">
                  <Paperclip size={12} /> {adjuntos!.length}
                </span>
              )}
            </div>
            <p className="text-lg font-extrabold leading-snug text-[var(--portal-text)]">{c.titulo}</p>
            {!isOpen && (
              <p className="text-base text-[var(--portal-text-faint)] mt-1 line-clamp-2 leading-snug">{c.cuerpo}</p>
            )}
          </div>

          <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[var(--portal-surface)] text-[var(--portal-text-muted)]">
            {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </span>
        </button>

        {isOpen && (
          <div className="px-4 sm:px-5 pb-5 pt-1 border-t" style={{ borderColor: c.importante ? tono.alerta.borde : "var(--portal-border)" }}>

            <AdjuntosVer adjuntos={adjuntos} />

            <div className="rounded-2xl p-4 mt-3"
              style={c.importante ? { backgroundColor: tono.alerta.bg } : { backgroundColor: "var(--portal-card-soft)" }}>
              {c.cuerpo.split("\n").map((parrafo, i) => (
                <p key={i} className={`text-base text-[var(--portal-text-secondary)] leading-relaxed break-words ${i > 0 ? "mt-3" : ""}`}>
                  {parrafo}
                </p>
              ))}
            </div>

            {residente && (
              <div className="mt-4">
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

  // ── Datos comunes ──
  const adjuntosDe = (c: Comunicado): Adjunto[] =>
    c.adjuntos || (c.imagenes_urls ? c.imagenes_urls.map(u => ({ url: u, nombre: getFileName(u) })) : []);
  const primeraImagen = (c: Comunicado) => adjuntosDe(c).find(a => isImage(a.nombre || a.url));
  const seleccionado = comunicados.find(c => c.id === abierto) ?? comunicados[0];

  // ── PC: fila de la lista (izquierda) ──
  const renderItemLista = (c: Comunicado) => {
    const sel = seleccionado?.id === c.id;
    const img = primeraImagen(c);
    const adj = adjuntosDe(c);
    const fecha = new Date(c.created_at).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
    return (
      <button key={c.id} type="button" onClick={() => setAbierto(c.id)} aria-current={sel}
        className="w-full text-left rounded-2xl border-2 p-3.5 flex gap-3.5 items-start transition-colors hover:bg-[var(--portal-card-soft)]"
        style={sel
          ? { backgroundColor: hexToRgba(acento, 0.1), borderColor: hexToRgba(acento, 0.6) }
          : { backgroundColor: "var(--portal-card)", borderColor: c.importante ? tono.alerta.borde : "var(--portal-border-strong)" }}>
        {img ? (
          <img src={img.url} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[var(--portal-border-strong)]" />
        ) : (
          <span className="w-16 h-16 rounded-xl flex items-center justify-center shrink-0"
            style={c.importante
              ? { backgroundColor: tono.alerta.bg, color: tono.alerta.fg, boxShadow: `inset 0 0 0 1px ${tono.alerta.borde}` }
              : { backgroundColor: hexToRgba(acento, 0.14), color: acento }}>
            {c.importante ? <Bell size={24} /> : <Megaphone size={24} />}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {c.importante && <Pastilla tono={tono.alerta} icono={<Pin size={11} />}>Importante</Pastilla>}
            <span className="text-sm font-medium text-[var(--portal-text-faint)]">{fecha}</span>
            {adj.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--portal-text-faint)]">
                <Paperclip size={12} /> {adj.length}
              </span>
            )}
          </div>
          <p className="mt-1 text-base font-extrabold leading-snug text-[var(--portal-text)] line-clamp-2">{c.titulo}</p>
          <p className="mt-0.5 text-sm leading-snug text-[var(--portal-text-faint)] line-clamp-2">{c.cuerpo}</p>
        </div>
      </button>
    );
  };

  // ── PC: panel de lectura (derecha) — imagen grande, texto cómodo, reacciones y comentarios ──
  const renderDetalle = (c: Comunicado) => {
    const adj = adjuntosDe(c);
    const imagenes = adj.filter(a => isImage(a.nombre || a.url));
    const otros = adj.filter(a => !isImage(a.nombre || a.url));
    const fecha = new Date(c.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" });
    return (
      <Tarjeta key={c.id} borde={c.importante ? tono.alerta.borde : undefined}>
        <div className="px-8 pt-7 pb-5" style={c.importante ? { backgroundColor: tono.alerta.bg } : undefined}>
          <div className="flex items-center gap-3 flex-wrap">
            {c.importante && <Pastilla tono={tono.alerta} icono={<Pin size={11} />}>Importante</Pastilla>}
            <span className="text-base font-medium text-[var(--portal-text-faint)]">{fecha}</span>
          </div>
          <h2 className="mt-3 text-3xl font-extrabold leading-tight text-[var(--portal-text)] break-words">{c.titulo}</h2>
        </div>

        {imagenes.length > 0 && (
          <div className="px-8 pt-2"><GaleriaGrande imagenes={imagenes} /></div>
        )}

        <div className="px-8 py-6 max-w-4xl">
          {c.cuerpo.split("\n").map((parrafo, i) => (
            <p key={i} className={`text-lg text-[var(--portal-text-secondary)] leading-relaxed break-words ${i > 0 ? "mt-4" : ""}`}>
              {parrafo}
            </p>
          ))}
        </div>

        {otros.length > 0 && (
          <div className="px-8 pb-6 -mt-3"><AdjuntosVer adjuntos={otros} /></div>
        )}

        {residente && (
          <div className="px-8 pb-8 border-t border-[var(--portal-border)] pt-6">
            <ReaccionesBar comunicadoId={c.id} residenteId={residente.id} token={token} />
            <RespuestasSection comunicadoId={c.id} residenteId={residente.id} token={token} />
          </div>
        )}
      </Tarjeta>
    );
  };

  // ── HERO (igual en celular y PC) ──
  const hero = (
    <Hero acento={acento} className="md:col-span-2">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <EtiquetaHero>Comunicados</EtiquetaHero>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-white leading-tight">Avisos de la administración</p>
          <p className="mt-1.5 text-base text-slate-300 leading-snug">
            {comunicados.length === 0
              ? "Aquí aparecerán los avisos del conjunto."
              : "Entérate de lo que pasa en tu conjunto, reacciona y comenta."}
          </p>
        </div>
        <span className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: txt }}>
          <Megaphone size={26} />
        </span>
      </div>
      {comunicados.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-lg bg-white/10 text-white border border-white/10">
            {comunicados.length} {comunicados.length === 1 ? "comunicado" : "comunicados"}
          </span>
          {importantes.length > 0 && (
            <Pastilla tono={toneHero.alerta} icono={<Pin size={11} />}>
              {importantes.length} {importantes.length === 1 ? "importante" : "importantes"}
            </Pastilla>
          )}
        </div>
      )}
    </Hero>
  );

  // ══ PC (pantalla ancha): lista a la izquierda + panel de lectura grande a la derecha ══
  if (esPC && comunicados.length > 0 && seleccionado) {
    return (
      <div className="flex flex-col gap-6">
        {hero}
        {comunicados.length === 1 ? (
          renderDetalle(seleccionado)
        ) : (
          <div className="grid grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)] gap-6 items-start">
            <aside className="sticky top-0 max-h-[calc(100dvh-84px-4rem)] overflow-y-auto no-scrollbar space-y-2.5 pr-1 -mr-1">
              {importantes.length > 0 && (
                <>
                  <div className="flex items-center gap-2 px-1 pt-0.5" style={{ color: tono.alerta.fg }}>
                    <AlertTriangle size={16} />
                    <p className="text-sm font-extrabold uppercase tracking-wider">Avisos importantes</p>
                  </div>
                  {importantes.map(renderItemLista)}
                </>
              )}
              {normales.length > 0 && (
                <>
                  {importantes.length > 0 && (
                    <div className="flex items-center gap-2 px-1 pt-3 text-[var(--portal-text-muted)]">
                      <Megaphone size={16} />
                      <p className="text-sm font-extrabold uppercase tracking-wider">Comunicados generales</p>
                    </div>
                  )}
                  {normales.map(renderItemLista)}
                </>
              )}
            </aside>
            <div className="min-w-0">{renderDetalle(seleccionado)}</div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">

      {hero}

      {comunicados.length === 0 && (
        <Tarjeta>
          <Vacio icono={<Megaphone size={30} />} titulo="Sin comunicados activos" texto="La administración publicará avisos aquí." />
        </Tarjeta>
      )}

      {/* Celular / tablet: lista en una sola columna (en PC ancho se usa lista + panel de lectura) */}
      {importantes.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 px-1" style={{ color: tono.alerta.fg }}>
            <AlertTriangle size={18} />
            <p className="text-sm font-extrabold uppercase tracking-wider">Avisos importantes</p>
          </div>
          <div className="space-y-3">
            {importantes.map(c => renderCard(c))}
          </div>
        </div>
      )}

      {normales.length > 0 && (
        <div className="space-y-3">
          {importantes.length > 0 && (
            <div className="flex items-center gap-2.5 px-1 text-[var(--portal-text-muted)]">
              <Megaphone size={18} />
              <p className="text-sm font-extrabold uppercase tracking-wider">Comunicados generales</p>
            </div>
          )}
          <div className="space-y-3">
            {normales.map(c => renderCard(c))}
          </div>
        </div>
      )}
    </div>
  );
}