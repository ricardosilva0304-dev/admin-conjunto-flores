"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Megaphone, Loader2, Pin, ChevronDown, ChevronUp, Bell } from "lucide-react";

interface Comunicado {
  id: number;
  titulo: string;
  cuerpo: string;
  importante: boolean;
  created_at: string;
}

export default function PortalComunicados() {
  const [comunicados, setComunicados] = useState<Comunicado[]>([]);
  const [loading, setLoading] = useState(true);
  const [abierto, setAbierto] = useState<number | null>(null);

  useEffect(() => { cargar(); }, []);

  async function cargar() {
    setLoading(true);
    const { data } = await supabase
      .from("comunicados")
      .select("*")
      .eq("activo", true)
      .order("importante", { ascending: false })
      .order("created_at", { ascending: false });
    if (data) {
      setComunicados(data);
      // Abrir el primero automáticamente si hay comunicados importantes
      const primero = data[0];
      if (primero) setAbierto(primero.id);
    }
    setLoading(false);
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
      {comunicados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 py-16 text-center">
          <Megaphone size={28} className="mx-auto mb-3 text-slate-200" />
          <p className="text-xs font-black text-slate-400 uppercase tracking-wider">
            Sin comunicados activos
          </p>
          <p className="text-[11px] text-slate-300 mt-1">
            La administración publicará avisos aquí.
          </p>
        </div>
      ) : (
        comunicados.map((c) => {
          const isOpen = abierto === c.id;
          const fecha = new Date(c.created_at).toLocaleDateString("es-CO", {
            day: "2-digit", month: "long", year: "numeric",
          });

          return (
            <div
              key={c.id}
              className={`bg-white rounded-2xl border overflow-hidden transition-all ${
                c.importante ? "border-amber-200 shadow-sm shadow-amber-100" : "border-slate-100"
              }`}
            >
              <button
                onClick={() => setAbierto(isOpen ? null : c.id)}
                className="w-full px-5 py-4 flex items-start gap-3 hover:bg-slate-50 transition-colors text-left"
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
                  c.importante ? "bg-amber-100" : "bg-slate-100"
                }`}>
                  {c.importante
                    ? <Bell size={16} className="text-amber-600" />
                    : <Megaphone size={16} className="text-slate-500" />
                  }
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    {c.importante && (
                      <span className="inline-flex items-center gap-1 text-[9px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        <Pin size={8} /> Importante
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 font-bold">{fecha}</span>
                  </div>
                  <p className="text-sm font-black text-slate-800 leading-snug">{c.titulo}</p>
                </div>

                <div className="flex-shrink-0 text-slate-400 mt-1">
                  {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </div>
              </button>

              {isOpen && (
                <div className={`px-5 py-4 border-t text-sm text-slate-600 leading-relaxed ${
                  c.importante ? "border-amber-100 bg-amber-50/30" : "border-slate-100"
                }`}>
                  {c.cuerpo.split("\n").map((parrafo, i) => (
                    <p key={i} className={i > 0 ? "mt-2" : ""}>{parrafo}</p>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
