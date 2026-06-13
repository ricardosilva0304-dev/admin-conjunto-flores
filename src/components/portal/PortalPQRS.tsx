"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import {
  MessageSquarePlus, Plus, ChevronDown, ChevronUp,
  Loader2, CheckCircle2, Clock, Send, X, ImagePlus,
} from "lucide-react";

// ── Subida de múltiples imágenes ─────────────────────────────────────────
function useImagenesPortal() {
  const [archivos, setArchivos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function agregar(e: React.ChangeEvent<HTMLInputElement>) {
    const nuevos = Array.from(e.target.files || []);
    const validos = nuevos.filter(f => {
      if (f.size > 5 * 1024 * 1024) { alert(`"${f.name}" supera 5 MB.`); return false; }
      return true;
    });
    setArchivos(p => [...p, ...validos]);
    validos.forEach(f => {
      const r = new FileReader();
      r.onload = ev => setPreviews(p => [...p, ev.target?.result as string]);
      r.readAsDataURL(f);
    });
    if (inputRef.current) inputRef.current.value = "";
  }

  function quitar(idx: number) {
    setArchivos(p => p.filter((_, i) => i !== idx));
    setPreviews(p => p.filter((_, i) => i !== idx));
  }

  function reset() { setArchivos([]); setPreviews([]); }

  async function subirTodas(carpeta: string): Promise<string[]> {
    if (archivos.length === 0) return [];
    setSubiendo(true);
    const urls: string[] = [];
    for (const f of archivos) {
      const ext = f.name.split(".").pop();
      const path = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("portal-assets").upload(path, f, { upsert: true });
      if (!error) {
        const { data } = supabase.storage.from("portal-assets").getPublicUrl(path);
        urls.push(data.publicUrl);
      }
    }
    setSubiendo(false);
    return urls;
  }

  return { archivos, previews, subiendo, inputRef, agregar, quitar, reset, subirTodas };
}

function ImagenesUploadPortal({ hook }: { hook: ReturnType<typeof useImagenesPortal> }) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Adjuntar imágenes (opcional)</p>
      {hook.previews.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {hook.previews.map((src, i) => (
            <div key={i} className="relative rounded-xl overflow-hidden border border-slate-200 aspect-square">
              <img src={src} className="w-full h-full object-cover" alt="" />
              <button type="button" onClick={() => hook.quitar(i)}
                className="absolute top-1 right-1 w-6 h-6 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center">
                <X size={11} />
              </button>
            </div>
          ))}
          {hook.previews.length < 4 && (
            <button type="button" onClick={() => hook.inputRef.current?.click()}
              className="aspect-square rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-1 hover:border-violet-400 hover:bg-violet-50/30 transition-all group">
              <ImagePlus size={16} className="text-slate-300 group-hover:text-violet-500" />
              <span className="text-[9px] font-bold text-slate-300 group-hover:text-violet-500">Agregar</span>
            </button>
          )}
        </div>
      )}
      {hook.previews.length === 0 && (
        <button type="button" onClick={() => hook.inputRef.current?.click()}
          className="w-full border-2 border-dashed border-slate-200 rounded-xl py-4 flex flex-col items-center gap-1.5 hover:border-violet-400 hover:bg-violet-50/30 transition-all group">
          <ImagePlus size={18} className="text-slate-300 group-hover:text-violet-500 transition-colors" />
          <span className="text-xs font-bold text-slate-400 group-hover:text-violet-600">Clic para adjuntar fotos</span>
          <span className="text-[10px] text-slate-300">PNG, JPG · máx. 5 MB · hasta 4 fotos</span>
        </button>
      )}
      <input ref={hook.inputRef} type="file" accept="image/*" multiple onChange={hook.agregar} className="hidden" />
    </div>
  );
}

function GaleriaPortal({ urls }: { urls?: string[] | null }) {
  if (!urls || urls.length === 0) return null;
  return (
    <div className={`grid gap-2 mt-2 ${urls.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
      {urls.map((url, i) => (
        <a key={i} href={url} target="_blank" rel="noopener noreferrer">
          <img src={url} alt="" className="w-full rounded-xl object-contain border border-slate-100 bg-white hover:opacity-90 transition-opacity" />
        </a>
      ))}
    </div>
  );
}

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
  imagenes_urls?: string[] | null; respuesta_imagenes_urls?: string[] | null;
}

export default function PortalPQRS() {
  const { residente } = usePortal();
  const [pqrsList, setPqrsList] = useState<PQRS[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [exito, setExito] = useState(false);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [form, setForm] = useState<{ tipo: TipoPQRS; asunto: string; descripcion: string }>({ tipo: "Petición", asunto: "", descripcion: "" });
  const imgs = useImagenesPortal();

  useEffect(() => { if (residente) cargarPQRS(); }, [residente]);

  async function cargarPQRS() {
    if (!residente) return;
    setLoading(true);
    const { data } = await supabase.from("pqrs").select("*").eq("residente_id", residente.id).order("created_at", { ascending: false });
    if (data) setPqrsList(data);
    setLoading(false);
  }

  async function handleEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (!residente || !form.asunto.trim() || !form.descripcion.trim()) return;
    setGuardando(true);
    const imagenes_urls = await imgs.subirTodas("pqrs/solicitudes");
    const { error } = await supabase.from("pqrs").insert([{
      residente_id: residente.id,
      tipo: form.tipo,
      asunto: form.asunto.trim(),
      descripcion: form.descripcion.trim(),
      imagenes_urls: imagenes_urls.length > 0 ? imagenes_urls : null,
    }]);
    setGuardando(false);
    if (!error) {
      setExito(true); setShowForm(false);
      setForm({ tipo: "Petición", asunto: "", descripcion: "" });
      imgs.reset();
      cargarPQRS(); setTimeout(() => setExito(false), 5000);
    } else alert("Error al enviar. Inténtalo de nuevo.");
  }

  if (loading) return <div className="flex items-center justify-center py-32"><Loader2 className="animate-spin text-violet-500" size={28} /></div>;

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
            <button onClick={() => setShowForm(false)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition-colors"><X size={16} /></button>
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

            {/* Adjuntar imágenes */}
            <ImagenesUploadPortal hook={imgs} />

            <div className="flex gap-3">
              <button type="submit" disabled={guardando}
                className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-black py-3.5 rounded-xl text-sm uppercase tracking-widest transition-all shadow-md shadow-violet-500/20 disabled:opacity-40 active:scale-[0.98]">
                {guardando
                  ? <><Loader2 size={15} className="animate-spin" /> {imgs.subiendo ? "Subiendo..." : "Enviando..."}</>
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
                    <GaleriaPortal urls={pqr.imagenes_urls} />
                  </div>
                  {pqr.respuesta ? (
                    <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 size={13} className="text-emerald-600" />
                        <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Respuesta de administración</p>
                      </div>
                      <p className="text-sm text-emerald-800 leading-relaxed">{pqr.respuesta}</p>
                      <GaleriaPortal urls={pqr.respuesta_imagenes_urls} />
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