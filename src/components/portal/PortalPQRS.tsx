"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { usePortal } from "./PortalContext";
import {
  MessageSquarePlus, Plus, ChevronDown, ChevronUp,
  Loader2, CheckCircle2, Clock, AlertCircle, Send, X,
} from "lucide-react";

const TIPOS = ["Petición", "Queja", "Reclamo", "Sugerencia"] as const;
type TipoPQRS = typeof TIPOS[number];

const ESTADO_CONFIG: Record<string, { label: string; bg: string; text: string; border: string }> = {
  "Abierto":    { label: "Abierto",    bg: "bg-amber-50",   text: "text-amber-700",  border: "border-amber-200" },
  "En proceso": { label: "En proceso", bg: "bg-blue-50",    text: "text-blue-700",   border: "border-blue-200"  },
  "Cerrado":    { label: "Cerrado",    bg: "bg-emerald-50", text: "text-emerald-700",border: "border-emerald-200"},
};

interface PQRS {
  id: number;
  tipo: TipoPQRS;
  asunto: string;
  descripcion: string;
  estado: string;
  respuesta?: string;
  created_at: string;
  respondido_en?: string;
}

export default function PortalPQRS() {
  const { residente } = usePortal();
  const [pqrsList, setPqrsList] = useState<PQRS[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [exito, setExito] = useState(false);
  const [abierta, setAbierta] = useState<number | null>(null);

  const [form, setForm] = useState<{ tipo: TipoPQRS; asunto: string; descripcion: string }>({
    tipo: "Petición",
    asunto: "",
    descripcion: "",
  });

  useEffect(() => {
    if (residente) cargarPQRS();
  }, [residente]);

  async function cargarPQRS() {
    if (!residente) return;
    setLoading(true);
    const { data } = await supabase
      .from("pqrs")
      .select("*")
      .eq("residente_id", residente.id)
      .order("created_at", { ascending: false });
    if (data) setPqrsList(data);
    setLoading(false);
  }

  async function handleEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (!residente || !form.asunto.trim() || !form.descripcion.trim()) return;

    setGuardando(true);
    const { error } = await supabase.from("pqrs").insert([{
      residente_id: residente.id,
      tipo: form.tipo,
      asunto: form.asunto.trim(),
      descripcion: form.descripcion.trim(),
    }]);
    setGuardando(false);

    if (!error) {
      setExito(true);
      setShowForm(false);
      setForm({ tipo: "Petición", asunto: "", descripcion: "" });
      cargarPQRS();
      setTimeout(() => setExito(false), 5000);
    } else {
      alert("Error al enviar. Inténtalo de nuevo.");
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="animate-spin text-emerald-500" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-4">

      {/* ── BOTÓN NUEVA SOLICITUD ────────────────────────────────── */}
      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white font-black py-4 rounded-2xl text-xs uppercase tracking-widest transition-all shadow-sm"
        >
          <Plus size={16} />
          Nueva solicitud
        </button>
      )}

      {/* ── ÉXITO ─────────────────────────────────────────────────── */}
      {exito && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3">
          <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
          <p className="text-xs font-black text-emerald-800">
            Solicitud enviada correctamente. La administración la revisará pronto.
          </p>
        </div>
      )}

      {/* ── FORMULARIO ──────────────────────────────────────────── */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquarePlus size={15} className="text-slate-400" />
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide">Nueva solicitud</h3>
            </div>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleEnviar} className="p-5 space-y-4">

            {/* Tipo */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Tipo de solicitud
              </label>
              <div className="grid grid-cols-2 gap-2">
                {TIPOS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForm({ ...form, tipo: t })}
                    className={`py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wide transition-all border ${
                      form.tipo === t
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Asunto */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Asunto
              </label>
              <input
                value={form.asunto}
                onChange={(e) => setForm({ ...form, asunto: e.target.value })}
                maxLength={120}
                placeholder="Resumen breve de tu solicitud"
                className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-medium text-sm p-3.5 rounded-2xl outline-none focus:border-slate-400 focus:bg-white transition-all placeholder:text-slate-400"
                required
              />
            </div>

            {/* Descripción */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                Descripción detallada
              </label>
              <textarea
                value={form.descripcion}
                onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                rows={4}
                placeholder="Explica con detalle tu solicitud, queja o sugerencia..."
                className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-medium text-sm p-3.5 rounded-2xl outline-none focus:border-slate-400 focus:bg-white transition-all placeholder:text-slate-400 resize-none"
                required
              />
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={guardando}
                className="flex-1 flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-white font-black py-3.5 rounded-2xl text-xs uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-40 active:scale-[0.98]"
              >
                {guardando ? <Loader2 size={14} className="animate-spin" /> : <><Send size={14} /> Enviar</>}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-5 bg-slate-100 text-slate-500 font-black py-3.5 rounded-2xl text-xs uppercase tracking-widest hover:bg-slate-200 transition-all"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── LISTA ───────────────────────────────────────────────── */}
      <div className="space-y-3">
        {pqrsList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 py-14 text-center">
            <MessageSquarePlus size={28} className="mx-auto mb-3 text-slate-200" />
            <p className="text-xs font-black text-slate-400 uppercase tracking-wider">
              No tienes solicitudes registradas
            </p>
            <p className="text-[11px] text-slate-300 mt-1">
              Usa el botón de arriba para crear tu primera solicitud.
            </p>
          </div>
        ) : (
          pqrsList.map((pqr) => {
            const estadoConf = ESTADO_CONFIG[pqr.estado] || ESTADO_CONFIG["Abierto"];
            const isOpen = abierta === pqr.id;
            const fecha = new Date(pqr.created_at).toLocaleDateString("es-CO", {
              day: "2-digit", month: "short", year: "numeric",
            });

            return (
              <div key={pqr.id} className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                <button
                  onClick={() => setAbierta(isOpen ? null : pqr.id)}
                  className="w-full px-5 py-4 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded-full">
                        {pqr.tipo}
                      </span>
                      <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${estadoConf.bg} ${estadoConf.text} ${estadoConf.border}`}>
                        {estadoConf.label}
                      </span>
                    </div>
                    <p className="text-xs font-black text-slate-800 truncate">{pqr.asunto}</p>
                    <p className="text-[10px] text-slate-400 font-bold mt-0.5">{fecha}</p>
                  </div>
                  {isOpen
                    ? <ChevronUp size={15} className="text-slate-400 flex-shrink-0" />
                    : <ChevronDown size={15} className="text-slate-400 flex-shrink-0" />
                  }
                </button>

                {isOpen && (
                  <div className="border-t border-slate-100 px-5 py-4 space-y-3">
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Tu solicitud</p>
                      <p className="text-xs text-slate-700 leading-relaxed">{pqr.descripcion}</p>
                    </div>

                    {pqr.respuesta ? (
                      <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3.5">
                        <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1 flex items-center gap-1">
                          <CheckCircle2 size={11} /> Respuesta de administración
                        </p>
                        <p className="text-xs text-emerald-800 leading-relaxed">{pqr.respuesta}</p>
                        {pqr.respondido_en && (
                          <p className="text-[10px] text-emerald-500 font-bold mt-1.5">
                            {new Date(pqr.respondido_en).toLocaleDateString("es-CO", {
                              day: "2-digit", month: "short", year: "numeric",
                            })}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-amber-50 border border-amber-100 rounded-xl px-3.5 py-3">
                        <Clock size={13} className="text-amber-500 flex-shrink-0" />
                        <p className="text-[11px] text-amber-700 font-semibold">
                          Pendiente de respuesta por la administración.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
