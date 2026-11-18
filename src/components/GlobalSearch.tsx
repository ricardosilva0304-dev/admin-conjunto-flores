"use client";
import { useState, useEffect, useCallback, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { formatearUnidad } from "@/lib/utils";
import {
  Search, X, User, Receipt, AlertTriangle,
  CalendarCheck, FileText, Loader2, ArrowRight,
  Command, Hash, TrendingDown, Megaphone,
} from "lucide-react";

type ResultType = "residente" | "pago" | "deuda" | "reserva" | "egreso" | "comunicado";

interface SearchResult {
  id: string;
  type: ResultType;
  title: string;
  subtitle: string;
  meta?: string;
  tab?: string;
}

const TYPE_CONFIG: Record<ResultType, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  residente: { icon: <User size={13} />, color: "text-blue-600", bg: "bg-blue-50", label: "Residente" },
  pago: { icon: <Receipt size={13} />, color: "text-emerald-600", bg: "bg-emerald-50", label: "Recibo" },
  deuda: { icon: <AlertTriangle size={13} />, color: "text-rose-600", bg: "bg-rose-50", label: "Deuda" },
  reserva: { icon: <CalendarCheck size={13} />, color: "text-violet-600", bg: "bg-violet-50", label: "Reserva" },
  egreso: { icon: <TrendingDown size={13} />, color: "text-amber-600", bg: "bg-amber-50", label: "Egreso" },
  comunicado: { icon: <Megaphone size={13} />, color: "text-indigo-600", bg: "bg-indigo-50", label: "Comunicado" },
};

const ORDER: ResultType[] = ["residente", "pago", "deuda", "reserva", "egreso", "comunicado"];

// ── Resalta el término en el texto ──────────────────────────────────────────
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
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

// ── Normaliza términos para búsqueda de unidades ────────────────────────────
// "5-101" → "5101" | "T5-101" → "5101" | "5101" → "5101"
function normalizarUnidad(q: string): string {
  return q.replace(/[-\s]/g, "").replace(/^[Tt]/i, "").toLowerCase();
}

/**
 * Intenta parsear "TORRE + APARTAMENTO" de un string numérico.
 * `torresValidas` son los dígitos iniciales de torre configurados en
 * Configuración (ej: ["1","5","6","7","8"]) — ya no está fijo en el código.
 * "7302" → { torre: "7", apto: "302" }
 * "5101" → { torre: "5", apto: "101" }
 * "302"  → null (sin torre)
 */
function parsearTorreApto(norm: string, torresValidas: string[]): { torre: string; apto: string } | null {
  if (norm.length < 4) return null;
  const torreDigit = norm[0];
  const aptoDigits = norm.slice(1);
  if (!torresValidas.includes(torreDigit)) return null;
  if (aptoDigits.length < 3) return null;
  return { torre: torreDigit, apto: aptoDigits };
}

// Deduplica por ID
function dedup<T extends { id: string }>(arr: T[]): T[] {
  const seen = new Set<string>();
  return arr.filter(r => { if (seen.has(r.id)) return false; seen.add(r.id); return true; });
}

interface GlobalSearchProps {
  onNavigate?: (tab: string) => void;
  /** Botón propio para abrir la búsqueda (por ejemplo, el del sidebar). Si no se pasa, se usa el botón clásico. */
  renderTrigger?: (abrir: () => void) => ReactNode;
}

export default function GlobalSearch({ onNavigate, renderTrigger }: GlobalSearchProps) {
  const { config } = useConfigGlobal();
  // Dígitos iniciales de cada torre/bloque configurado (ej: "Torre 7" -> "7")
  const torresValidas = Object.keys(config.estructuraTorres)
    .map(t => t.replace(/[^0-9]/g, ""))
    .filter(Boolean);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setOpen(p => !p); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 80);
      setQuery(""); setResults([]); setSelected(0);
    }
  }, [open]);

  const buscar = useCallback(async (q: string) => {
    if (!q.trim() || q.length < 2) { setResults([]); return; }
    setLoading(true);

    const raw = q.trim();
    const term = raw.toLowerCase();
    const norm = normalizarUnidad(raw);   // sin guiones/T, minúsculas
    const isNum = /^\d+$/.test(norm);      // sólo dígitos tras normalizar
    const found: SearchResult[] = [];

    try {
      // ══════════════════════════════════════════════════════════════════
      // 1. RESIDENTES
      // Busca por nombre, o por apartamento (numérico o con guión/Torre)
      // ══════════════════════════════════════════════════════════════════
      let residentes: any[] = [];

      const parsedUnidad = parsearTorreApto(norm, torresValidas); // ej: "7302" → {torre:"7", apto:"302"}

      if (isNum) {
        if (parsedUnidad) {
          // Formato torre+apto: buscar por torre Y apartamento exacto
          const { data } = await supabase
            .from("residentes")
            .select("id, nombre, torre, apartamento, email")
            .ilike("torre", `%${parsedUnidad.torre}%`)
            .ilike("apartamento", `%${parsedUnidad.apto}%`)
            .limit(6);
          if (data) residentes = data;
        } else {
          // Solo número de apartamento (ej: "302", "101")
          const { data } = await supabase
            .from("residentes")
            .select("id, nombre, torre, apartamento, email")
            .ilike("apartamento", `%${norm}%`)
            .limit(6);
          if (data) residentes = data;
        }
      } else {
        // Búsqueda por nombre
        const { data } = await supabase
          .from("residentes")
          .select("id, nombre, torre, apartamento, email")
          .ilike("nombre", `%${term}%`)
          .limit(6);
        if (data) residentes = data;
      }

      residentes.forEach((r: any) => {
        const torreNum = r.torre?.replace(/[^0-9]/g, "") || "";
        found.push({
          id: `r-${r.id}`, type: "residente",
          title: r.nombre,
          subtitle: formatearUnidad(r.torre, r.apartamento, config.formatoUnidad),
          meta: formatearUnidad(`T${torreNum}`, r.apartamento, config.formatoUnidad),
          tab: "residentes",
        });
      });

      // ══════════════════════════════════════════════════════════════════
      // 2. PAGOS / RECIBOS
      // ══════════════════════════════════════════════════════════════════
      if (isNum && norm.length <= 6) {
        // Buscar por número de recibo exacto
        const { data: pagos } = await supabase
          .from("pagos")
          .select("id, numero_recibo, fecha_pago, monto_total, residente_id")
          .eq("numero_recibo", Number(norm))
          .limit(4);

        if (pagos?.length) {
          const ids = [...new Set(pagos.map((p: any) => p.residente_id))];
          const { data: resPagos } = await supabase
            .from("residentes")
            .select("id, nombre, torre, apartamento")
            .in("id", ids);
          const resMap: Record<number, any> = {};
          resPagos?.forEach((r: any) => { resMap[r.id] = r; });

          pagos.forEach((p: any) => {
            const res = resMap[p.residente_id];
            const torNum = res?.torre?.replace(/[^0-9]/g, "") || "";
            found.push({
              id: `p-${p.id}`, type: "pago",
              title: `Recibo #${p.numero_recibo}`,
              subtitle: res ? `${res.nombre} · ${formatearUnidad(`T${torNum}`, res.apartamento, config.formatoUnidad)}` : "—",
              meta: `$${Number(p.monto_total).toLocaleString("es-CO")}`,
              tab: "deudores",
            });
          });
        }
      } else if (!isNum) {
        // Buscar recibos por nombre del residente
        const { data: resIds } = await supabase
          .from("residentes")
          .select("id")
          .ilike("nombre", `%${term}%`)
          .limit(10);

        if (resIds?.length) {
          const ids = resIds.map((r: any) => r.id);
          const { data: pagos } = await supabase
            .from("pagos")
            .select("id, numero_recibo, fecha_pago, monto_total, residente_id")
            .in("residente_id", ids)
            .order("created_at", { ascending: false })
            .limit(4);

          const { data: resPagos } = await supabase
            .from("residentes")
            .select("id, nombre, torre, apartamento")
            .in("id", ids);
          const resMap: Record<number, any> = {};
          resPagos?.forEach((r: any) => { resMap[r.id] = r; });

          pagos?.forEach((p: any) => {
            const res = resMap[p.residente_id];
            const torNum = res?.torre?.replace(/[^0-9]/g, "") || "";
            found.push({
              id: `p-${p.id}`, type: "pago",
              title: `Recibo #${p.numero_recibo}`,
              subtitle: res ? `${res.nombre} · ${formatearUnidad(`T${torNum}`, res.apartamento, config.formatoUnidad)}` : "—",
              meta: `$${Number(p.monto_total).toLocaleString("es-CO")}`,
              tab: "deudores",
            });
          });
        }
      }

      // ══════════════════════════════════════════════════════════════════
      // 3. DEUDAS / CARTERA
      // ══════════════════════════════════════════════════════════════════
      if (!isNum || norm.length > 4) {
        const { data: resIds } = await supabase
          .from("residentes")
          .select("id")
          .ilike("nombre", `%${term}%`)
          .limit(10);

        if (resIds?.length) {
          const ids = resIds.map((r: any) => r.id);
          const [{ data: deudas }, { data: resDeudas }] = await Promise.all([
            supabase
              .from("deudas_residentes")
              .select("id, concepto_nombre, saldo_pendiente, residente_id")
              .in("residente_id", ids)
              .gt("saldo_pendiente", 0)
              .limit(4),
            supabase
              .from("residentes")
              .select("id, nombre, torre, apartamento")
              .in("id", ids),
          ]);

          const resMap: Record<number, any> = {};
          resDeudas?.forEach((r: any) => { resMap[r.id] = r; });

          deudas?.forEach((d: any) => {
            const res = resMap[d.residente_id];
            if (!res) return;
            const torNum = res.torre?.replace(/[^0-9]/g, "") || "";
            found.push({
              id: `d-${d.id}`, type: "deuda",
              title: d.concepto_nombre,
              subtitle: `${res.nombre} · ${formatearUnidad(`T${torNum}`, res.apartamento, config.formatoUnidad)}`,
              meta: `$${Number(d.saldo_pendiente).toLocaleString("es-CO")}`,
              tab: "deudores",
            });
          });
        }
      }

      // Buscar deudas también por apartamento (soporta "302", "7302", "7-302")
      if (isNum) {
        const parsedU = parsearTorreApto(norm, torresValidas);
        let resPorAptoQuery = supabase
          .from("residentes")
          .select("id, nombre, torre, apartamento");
        if (parsedU) {
          resPorAptoQuery = resPorAptoQuery
            .ilike("torre", `%${parsedU.torre}%`)
            .ilike("apartamento", `%${parsedU.apto}%`);
        } else {
          resPorAptoQuery = resPorAptoQuery.ilike("apartamento", `%${norm}%`);
        }
        const { data: resPorApto } = await resPorAptoQuery.limit(6);

        if (resPorApto?.length) {
          const ids = resPorApto.map((r: any) => r.id);
          const { data: deudas } = await supabase
            .from("deudas_residentes")
            .select("id, concepto_nombre, saldo_pendiente, residente_id")
            .in("residente_id", ids)
            .gt("saldo_pendiente", 0)
            .limit(4);

          const resMap: Record<number, any> = {};
          resPorApto.forEach((r: any) => { resMap[r.id] = r; });

          deudas?.forEach((d: any) => {
            const res = resMap[d.residente_id];
            if (!res) return;
            const torNum = res.torre?.replace(/[^0-9]/g, "") || "";
            found.push({
              id: `d-${d.id}`, type: "deuda",
              title: d.concepto_nombre,
              subtitle: `${res.nombre} · ${formatearUnidad(`T${torNum}`, res.apartamento, config.formatoUnidad)}`,
              meta: `$${Number(d.saldo_pendiente).toLocaleString("es-CO")}`,
              tab: "deudores",
            });
          });
        }
      }

      // ══════════════════════════════════════════════════════════════════
      // 4. RESERVAS DE ZONAS COMUNES
      // ══════════════════════════════════════════════════════════════════
      const reservasQuery = supabase
        .from("reservas")
        .select("id, zona, fecha, jornada, residente_nombre, residente_unidad")
        .limit(3);

      // Buscar por nombre, unidad o zona
      const { data: reservas } = await reservasQuery
        .or(`residente_nombre.ilike.%${term}%,residente_unidad.ilike.%${term}%,zona.ilike.%${term}%`);

      // Si es búsqueda de apartamento, también buscar en residente_unidad (formato T7-302)
      if (isNum) {
        const parsedU = parsearTorreApto(norm, torresValidas);
        // residente_unidad está guardado como "T7-302"
        const searchUnidad = parsedU ? `T${parsedU.torre}-${parsedU.apto}` : norm;
        const { data: reservasApto } = await supabase
          .from("reservas")
          .select("id, zona, fecha, jornada, residente_nombre, residente_unidad")
          .ilike("residente_unidad", `%${searchUnidad}%`)
          .limit(3);
        if (reservasApto) {
          const existIds = new Set((reservas || []).map((r: any) => r.id));
          reservasApto.forEach((r: any) => { if (!existIds.has(r.id)) (reservas || []).push(r); });
        }
      }

      reservas?.forEach((r: any) => {
        const [, unidadTorre, unidadApto] = r.residente_unidad?.match(/^T?(\d+)-?(.*)$/i) || [];
        found.push({
          id: `z-${r.id}`, type: "reserva",
          title: r.zona,
          subtitle: `${r.residente_nombre} · ${unidadTorre ? formatearUnidad(`T${unidadTorre}`, unidadApto, config.formatoUnidad) : (r.residente_unidad || "")}`,
          meta: r.fecha,
          tab: "zonas",
        });
      });

      // ══════════════════════════════════════════════════════════════════
      // 5. EGRESOS / GASTOS
      // ══════════════════════════════════════════════════════════════════
      if (!isNum || norm.length > 4) {
        const { data: egresos } = await supabase
          .from("egresos")
          .select("id, recibo_n, pagado_a, concepto, monto, fecha")
          .or(`pagado_a.ilike.%${term}%,concepto.ilike.%${term}%`)
          .order("fecha", { ascending: false })
          .limit(4);

        egresos?.forEach((e: any) => {
          const conceptoPrincipal = (e.concepto || "").split("||")[0].split("|")[0];
          found.push({
            id: `e-${e.id}`, type: "egreso",
            title: e.pagado_a || "Sin beneficiario",
            subtitle: conceptoPrincipal || "Gasto",
            meta: e.monto ? `$${Number(e.monto).toLocaleString("es-CO")}` : undefined,
            tab: "egresos",
          });
        });
      }

      if (isNum) {
        // Buscar egreso por número de comprobante
        const { data: egresos } = await supabase
          .from("egresos")
          .select("id, recibo_n, pagado_a, concepto, monto, fecha")
          .eq("recibo_n", Number(norm))
          .limit(2);

        egresos?.forEach((e: any) => {
          const conceptoPrincipal = (e.concepto || "").split("||")[0].split("|")[0];
          found.push({
            id: `e-${e.id}`, type: "egreso",
            title: `Egreso #${e.recibo_n}`,
            subtitle: e.pagado_a || conceptoPrincipal || "Gasto",
            meta: e.monto ? `$${Number(e.monto).toLocaleString("es-CO")}` : undefined,
            tab: "egresos",
          });
        });
      }

      // ══════════════════════════════════════════════════════════════════
      // 6. COMUNICADOS
      // ══════════════════════════════════════════════════════════════════
      if (!isNum) {
        const { data: comunicados } = await supabase
          .from("comunicados")
          .select("id, titulo, cuerpo, importante, created_at")
          .or(`titulo.ilike.%${term}%,cuerpo.ilike.%${term}%`)
          .order("created_at", { ascending: false })
          .limit(3);

        comunicados?.forEach((c: any) => {
          const fecha = new Date(c.created_at).toLocaleDateString("es-CO", {
            day: "2-digit", month: "short", year: "numeric",
          });
          found.push({
            id: `c-${c.id}`, type: "comunicado",
            title: c.titulo,
            subtitle: fecha,
            meta: c.importante ? "⭐ Importante" : undefined,
            tab: "portal",
          });
        });
      }

    } catch (err) {
      console.error("GlobalSearch error:", err);
    }

    setResults(dedup(found));
    setSelected(0);
    setLoading(false);
  }, [torresValidas.join(",")]);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (query.length >= 2) {
      debounceRef.current = setTimeout(() => buscar(query), 280);
    } else {
      setResults([]);
    }
    return () => clearTimeout(debounceRef.current);
  }, [query, buscar]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelected(s => Math.min(s + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
    if (e.key === "Enter" && results[selected]) handleSelect(results[selected]);
  };

  const handleSelect = (result: SearchResult) => {
    if (result.tab && onNavigate) onNavigate(result.tab);
    setOpen(false);
    setQuery("");
  };

  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    if (!acc[r.type]) acc[r.type] = [];
    acc[r.type].push(r);
    return acc;
  }, {});
  const flatResults = ORDER.flatMap(t => grouped[t] || []);

  if (!open) {
    if (renderTrigger) return <>{renderTrigger(() => setOpen(true))}</>;
    return (
      <button
        onClick={() => setOpen(true)}
        className="group flex items-center justify-center xl:justify-start xl:gap-3 shrink-0 w-10 h-10 sm:w-11 sm:h-11 xl:w-[250px] xl:h-11 xl:px-4 rounded-xl xl:rounded-full bg-white/[0.07] border border-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
        title="Búsqueda global (⌘K)"
        aria-label="Buscar"
      >
        <Search size={18} className="shrink-0" />
        <span className="hidden xl:inline text-sm font-medium text-slate-400 group-hover:text-slate-200 transition-colors">Buscar...</span>
        <kbd className="hidden xl:flex ml-auto items-center gap-1 rounded-lg bg-white/[0.09] px-2 py-1 text-[11px] font-semibold text-slate-300">
          <Command size={11} />K
        </kbd>
      </button>
    );
  }

  return createPortal(
    <>
      <div className="fixed inset-0 bg-[#111114]/40 backdrop-blur-sm z-[900]" onClick={() => setOpen(false)} />

      <div className="fixed top-[10vh] left-1/2 -translate-x-1/2 w-full max-w-xl z-[1000] px-4">
        <div className="bg-white rounded-lg shadow-2xl shadow-slate-900/20 border border-slate-100 overflow-hidden">

          {/* Input */}
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
            {loading
              ? <Loader2 size={17} className="text-slate-400 animate-spin flex-shrink-0" />
              : <Search size={17} className="text-slate-400 flex-shrink-0" />
            }
            <input
              ref={inputRef}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nombre, apartamento (5101 ó 5-101), recibo, gasto..."
              className="flex-1 bg-transparent text-slate-800 font-medium text-sm outline-none placeholder:text-slate-400 rounded-lg"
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
                  Escribe al menos 2 caracteres
                </p>
                <p className="text-[10px] text-slate-300 mt-2">
                  Residentes · Recibos · Deudas · Zonas · Egresos · Comunicados
                </p>
              </div>
            ) : results.length === 0 && !loading ? (
              <div className="px-5 py-10 text-center">
                <Hash size={24} className="mx-auto mb-2 text-slate-200" />
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                  Sin resultados para &quot;{query}&quot;
                </p>
                <p className="text-[10px] text-slate-300 mt-1">
                  Intenta con nombre, apartamento, número de recibo o beneficiario de gasto
                </p>
              </div>
            ) : (
              <div className="py-2">
                {ORDER.filter(t => grouped[t]?.length).map(type => {
                  const conf = TYPE_CONFIG[type];
                  return (
                    <div key={type}>
                      <p className="px-4 pt-3 pb-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        {conf.label}
                      </p>
                      {grouped[type].map(result => {
                        const globalIdx = flatResults.indexOf(result);
                        const isSel = globalIdx === selected;
                        return (
                          <button
                            key={result.id}
                            onClick={() => handleSelect(result)}
                            onMouseEnter={() => setSelected(globalIdx)}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 transition-all text-left ${isSel ? "bg-slate-50" : "hover:bg-slate-50"}`}
                          >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${conf.bg} ${conf.color}`}>
                              {conf.icon}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-black text-slate-800 truncate">
                                <Highlight text={result.title} query={query} />
                              </p>
                              <p className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                                <Highlight text={result.subtitle} query={query} />
                              </p>
                            </div>
                            {result.meta && (
                              <span className={`flex-shrink-0 text-[10px] font-black px-2 py-1 rounded-lg ${conf.bg} ${conf.color}`}>
                                {result.meta}
                              </span>
                            )}
                            {isSel && <ArrowRight size={13} className="flex-shrink-0 text-slate-400" />}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {results.length > 0 && (
            <div className="px-4 py-2.5 border-t border-slate-100 flex items-center gap-4 text-[10px] text-slate-400 font-bold">
              <span className="flex items-center gap-1">
                <kbd className="bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 text-[9px]">↑↓</kbd>
                navegar
              </span>
              <span className="flex items-center gap-1">
                <kbd className="bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 text-[9px]">↵</kbd>
                ir al módulo
              </span>
              <span className="ml-auto">{results.length} resultado{results.length !== 1 ? "s" : ""}</span>
            </div>
          )}
        </div>
      </div>
    </>,
    document.body
  );
}