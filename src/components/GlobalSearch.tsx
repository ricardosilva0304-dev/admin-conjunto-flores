"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import {
  Search, X, User, Receipt, AlertTriangle,
  CalendarCheck, FileText, Loader2, ArrowRight,
  Command, Hash,
} from "lucide-react";

// ── Tipos de resultado ──────────────────────────────────────────────────────
type ResultType = "residente" | "pago" | "deuda" | "reserva" | "documento";

interface SearchResult {
  id: string;
  type: ResultType;
  title: string;
  subtitle: string;
  meta?: string;
  tab?: string;       // tab del admin al que navegar
  highlight?: string; // término a destacar
}

const TYPE_CONFIG: Record<ResultType, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  residente: { icon: <User size={13} />,        color: "text-blue-600",    bg: "bg-blue-50",    label: "Residente" },
  pago:      { icon: <Receipt size={13} />,     color: "text-emerald-600", bg: "bg-emerald-50", label: "Pago" },
  deuda:     { icon: <AlertTriangle size={13}/>,color: "text-rose-600",    bg: "bg-rose-50",    label: "Deuda" },
  reserva:   { icon: <CalendarCheck size={13}/>,color: "text-violet-600",  bg: "bg-violet-50",  label: "Reserva" },
  documento: { icon: <FileText size={13} />,    color: "text-amber-600",   bg: "bg-amber-50",   label: "Documento" },
};

// Resalta el término buscado en un string
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase()
          ? <mark key={i} className="bg-yellow-100 text-yellow-900 rounded px-0.5 not-italic font-black">{part}</mark>
          : part
      )}
    </>
  );
}

interface GlobalSearchProps {
  onNavigate?: (tab: string) => void;
}

export default function GlobalSearch({ onNavigate }: GlobalSearchProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<NodeJS.Timeout>();

  // ── Abrir con Cmd+K / Ctrl+K ──────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Focus al abrir
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 80);
      setQuery("");
      setResults([]);
      setSelected(0);
    }
  }, [open]);

  // ── Búsqueda con debounce ─────────────────────────────────────────────────
  const buscar = useCallback(async (q: string) => {
    if (!q.trim() || q.length < 2) { setResults([]); return; }
    setLoading(true);

    const term = q.trim().toLowerCase();
    const found: SearchResult[] = [];

    try {
      // 1. Residentes
      const { data: residentes } = await supabase
        .from("residentes")
        .select("id, nombre, torre, apartamento, email")
        .or(`nombre.ilike.%${term}%,apartamento.ilike.%${term}%,email.ilike.%${term}%`)
        .limit(4);

      residentes?.forEach((r) => {
        const unidad = `T${r.torre?.slice(-1)}-${r.apartamento}`;
        found.push({
          id: `r-${r.id}`, type: "residente",
          title: r.nombre,
          subtitle: `${r.torre} · Apto ${r.apartamento}`,
          meta: unidad,
          tab: "deudores",
        });
      });

      // 2. Pagos (por nombre o número de recibo)
      const isNum = /^\d+$/.test(term);
      const { data: pagos } = await supabase
        .from("pagos")
        .select("id, numero_recibo, fecha_pago, monto_total, residentes(nombre, apartamento, torre)")
        .or(isNum
          ? `numero_recibo.eq.${term}`
          : `residentes.nombre.ilike.%${term}%`
        )
        .limit(4);

      pagos?.forEach((p) => {
        const res = p.residentes as any;
        found.push({
          id: `p-${p.id}`, type: "pago",
          title: `Recibo #${p.numero_recibo}`,
          subtitle: res ? `${res.nombre} · T${res.torre?.slice(-1)}-${res.apartamento}` : "—",
          meta: `$${Number(p.monto_total).toLocaleString("es-CO")}`,
          tab: "historial",
        });
      });

      // 3. Deudas pendientes
      if (!isNum) {
        const { data: deudas } = await supabase
          .from("deudas_residentes")
          .select("id, concepto_nombre, saldo_pendiente, residentes(nombre, apartamento, torre)")
          .ilike("residentes.nombre", `%${term}%`)
          .gt("saldo_pendiente", 0)
          .limit(3);

        deudas?.forEach((d) => {
          const res = d.residentes as any;
          if (!res) return;
          found.push({
            id: `d-${d.id}`, type: "deuda",
            title: d.concepto_nombre,
            subtitle: res.nombre,
            meta: `$${Number(d.saldo_pendiente).toLocaleString("es-CO")}`,
            tab: "deudores",
          });
        });
      }

      // 4. Reservas
      const { data: reservas } = await supabase
        .from("reservas")
        .select("id, zona, fecha, jornada, residente_nombre, residente_unidad")
        .or(`residente_nombre.ilike.%${term}%,residente_unidad.ilike.%${term}%,zona.ilike.%${term}%`)
        .gte("fecha", new Date().toISOString().slice(0, 10))
        .limit(3);

      reservas?.forEach((r) => {
        found.push({
          id: `z-${r.id}`, type: "reserva",
          title: r.zona,
          subtitle: `${r.residente_nombre} · ${r.residente_unidad}`,
          meta: r.fecha,
          tab: "zonas",
        });
      });

    } catch (err) {
      console.error("Search error:", err);
    }

    setResults(found);
    setSelected(0);
    setLoading(false);
  }, []);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (query.length >= 2) {
      debounceRef.current = setTimeout(() => buscar(query), 250);
    } else {
      setResults([]);
    }
    return () => clearTimeout(debounceRef.current);
  }, [query, buscar]);

  // ── Navegación por teclado ─────────────────────────────────────────────────
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected((s) => Math.min(s + 1, results.length - 1)); }
    if (e.key === "ArrowUp")   { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
    if (e.key === "Enter" && results[selected]) {
      handleSelect(results[selected]);
    }
  };

  const handleSelect = (result: SearchResult) => {
    if (result.tab && onNavigate) onNavigate(result.tab);
    setOpen(false);
    setQuery("");
  };

  // Agrupar por tipo
  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    if (!acc[r.type]) acc[r.type] = [];
    acc[r.type].push(r);
    return acc;
  }, {});
  const ORDER: ResultType[] = ["residente", "pago", "deuda", "reserva", "documento"];
  const flatResults = ORDER.flatMap((t) => grouped[t] || []);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 text-slate-500 rounded-xl text-xs font-bold hover:border-slate-300 hover:bg-white hover:text-slate-700 transition-all group"
        title="Búsqueda global (⌘K)"
      >
        <Search size={14} className="text-slate-400 group-hover:text-slate-600 transition-colors" />
        <span className="hidden sm:inline">Buscar...</span>
        <div className="hidden sm:flex items-center gap-0.5 ml-1">
          <kbd className="flex items-center gap-0.5 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9px] font-black text-slate-400 shadow-sm">
            <Command size={8} />K
          </kbd>
        </div>
      </button>
    );
  }

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[900]"
        onClick={() => setOpen(false)}
      />

      {/* Palette */}
      <div className="fixed top-[12vh] left-1/2 -translate-x-1/2 w-full max-w-xl z-[1000] px-4">
        <div className="bg-white rounded-3xl shadow-2xl shadow-slate-900/20 border border-slate-100 overflow-hidden">

          {/* Input */}
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
            {loading
              ? <Loader2 size={17} className="text-slate-400 animate-spin flex-shrink-0" />
              : <Search size={17} className="text-slate-400 flex-shrink-0" />
            }
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Buscar residente, recibo, reserva..."
              className="flex-1 bg-transparent text-slate-800 font-medium text-sm outline-none placeholder:text-slate-400"
            />
            {query && (
              <button onClick={() => setQuery("")} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={15} />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-black text-slate-400">
              ESC
            </kbd>
          </div>

          {/* Results */}
          <div className="max-h-[60vh] overflow-y-auto">
            {query.length < 2 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                  Escribe al menos 2 caracteres para buscar
                </p>
                <p className="text-[10px] text-slate-300 mt-2">
                  Residentes · Recibos de pago · Deudas · Reservas
                </p>
              </div>
            ) : results.length === 0 && !loading ? (
              <div className="px-5 py-10 text-center">
                <Hash size={24} className="mx-auto mb-2 text-slate-200" />
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                  Sin resultados para &quot;{query}&quot;
                </p>
              </div>
            ) : (
              <div className="py-2">
                {ORDER.filter((t) => grouped[t]?.length).map((type) => {
                  const conf = TYPE_CONFIG[type];
                  return (
                    <div key={type}>
                      {/* Group label */}
                      <p className="px-4 pt-3 pb-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        {conf.label}
                      </p>
                      {grouped[type].map((result) => {
                        const globalIdx = flatResults.indexOf(result);
                        const isSelected = globalIdx === selected;
                        return (
                          <button
                            key={result.id}
                            onClick={() => handleSelect(result)}
                            onMouseEnter={() => setSelected(globalIdx)}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 transition-all text-left ${
                              isSelected ? "bg-slate-50" : "hover:bg-slate-50"
                            }`}
                          >
                            {/* Type icon */}
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${conf.bg} ${conf.color}`}>
                              {conf.icon}
                            </div>

                            {/* Text */}
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-black text-slate-800 truncate">
                                <Highlight text={result.title} query={query} />
                              </p>
                              <p className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                                <Highlight text={result.subtitle} query={query} />
                              </p>
                            </div>

                            {/* Meta */}
                            {result.meta && (
                              <span className={`flex-shrink-0 text-[10px] font-black px-2 py-1 rounded-lg ${conf.bg} ${conf.color}`}>
                                {result.meta}
                              </span>
                            )}

                            {isSelected && (
                              <ArrowRight size={13} className="flex-shrink-0 text-slate-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {results.length > 0 && (
            <div className="px-4 py-2.5 border-t border-slate-100 flex items-center gap-4 text-[10px] text-slate-400 font-bold">
              <span className="flex items-center gap-1">
                <kbd className="bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 text-[9px]">↑↓</kbd>
                navegar
              </span>
              <span className="flex items-center gap-1">
                <kbd className="bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 text-[9px]">↵</kbd>
                ir a módulo
              </span>
              <span className="ml-auto">{results.length} resultado{results.length !== 1 ? "s" : ""}</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
