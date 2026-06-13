"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Megaphone, Loader2, Bell, ChevronDown, ChevronUp, Pin, AlertTriangle } from "lucide-react";

interface Comunicado {
  id: number;
  titulo: string;
  cuerpo: string;
  importante: boolean;
  created_at: string;
  imagenes_urls?: string[] | null;
}

export default function PortalComunicados() {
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
          <div className={`px-4 pb-5 pt-1 border-t ${c.importante ? "border-amber-100" : "border-slate-100"}`}>
            {c.imagenes_urls && c.imagenes_urls.length > 0 && (
              <div className={`grid gap-2 mt-3 ${c.imagenes_urls.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                {c.imagenes_urls.map((url: string, i: number) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                    <img src={url} alt={`img-${i}`}
                      className="w-full rounded-xl object-contain border border-slate-100 bg-white hover:opacity-90 transition-opacity" />
                  </a>
                ))}
              </div>
            )}
            <div className={`rounded-xl p-4 mt-3 ${c.importante ? "bg-amber-50" : "bg-slate-50"}`}>
              {c.cuerpo.split("\n").map((parrafo, i) => (
                <p key={i} className={`text-sm text-slate-700 leading-relaxed ${i > 0 ? "mt-3" : ""}`}>
                  {parrafo}
                </p>
              ))}
            </div>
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