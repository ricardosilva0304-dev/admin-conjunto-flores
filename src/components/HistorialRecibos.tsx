"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import {
  Search, Printer, FileText, Loader2, Hash,
  ChevronDown, FolderOpen, Folder,
  Calendar, User, Trash2, AlertTriangle, X,
  Building2, ReceiptText, ChevronRight
} from "lucide-react";
import ReciboCaja from "./ReciboCaja";

// ── ESTRUCTURA REAL DE TORRES ─────────────────────────────────────────────────
// Torres 5-8: piso(1-6) + columna(1-4) → "101","102","103","104","201",...
// Torre 1: solo 10 aptos fijos, sin estructura de pisos → "101"..."110"
const ORDEN_TORRES = ["Torre 5", "Torre 6", "Torre 7", "Torre 8", "Torre 1"];

function generarAptosEstandar(): string[] {
  const aptos: string[] = [];
  for (let piso = 1; piso <= 6; piso++)
    for (let col = 1; col <= 4; col++)
      aptos.push(`${piso}${col}`); // 101,102,103,104,201,...
  return aptos;
}

const ESTRUCTURA_TORRES: Record<string, string[]> = {
  "Torre 1": ["101", "102", "103", "104", "105", "106", "107", "108", "109", "110"],
  "Torre 5": generarAptosEstandar(),
  "Torre 6": generarAptosEstandar(),
  "Torre 7": generarAptosEstandar(),
  "Torre 8": generarAptosEstandar(),
};

const PISOS_ESTANDAR = [1, 2, 3, 4, 5, 6];
const COLS_ESTANDAR = 4;

function formatCOP(n: number) {
  return "$" + n.toLocaleString("es-CO");
}

// ── COMPONENT ─────────────────────────────────────────────────────────────────
export default function HistorialRecibos() {
  const [pagos, setPagos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTorre, setFiltroTorre] = useState("TODAS");
  const [reciboSeleccionado, setReciboSeleccionado] = useState<any>(null);
  const [carpetaAbierta, setCarpetaAbierta] = useState<string | null>(null);
  const [pagoAEliminar, setPagoAEliminar] = useState<any>(null);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => { cargarPagos(); }, []);

  async function cargarPagos() {
    setLoading(true);
    const { data } = await supabase
      .from("pagos")
      .select(`*, residentes (id, nombre, torre, apartamento, email)`)
      .order("created_at", { ascending: false });
    if (data) setPagos(data);
    setLoading(false);
  }

  async function confirmarEliminar() {
    if (!pagoAEliminar) return;
    setEliminando(true);
    try {
      const p = pagoAEliminar;
      if (p.concepto_texto && p.residente_id) {
        const lineas = p.concepto_texto.split("||").filter(Boolean);
        for (const linea of lineas) {
          const partes = linea.split("|");
          if (partes.length < 2) continue;
          const conceptoNombre = partes[0].trim();
          const monto = parseFloat(partes[1].replace(/[^0-9.]/g, "").replace(/\./g, ""));
          if (!conceptoNombre || isNaN(monto) || monto <= 0) continue;
          const { data: deudas } = await supabase
            .from("deudas_residentes")
            .select("id, saldo_pendiente, monto_original")
            .eq("residente_id", p.residente_id)
            .eq("concepto_nombre", conceptoNombre)
            .order("saldo_pendiente", { ascending: true })
            .limit(1);
          if (deudas && deudas.length > 0) {
            const d = deudas[0];
            await supabase.from("deudas_residentes").update({
              saldo_pendiente: Math.min(Number(d.saldo_pendiente) + monto, Number(d.monto_original))
            }).eq("id", d.id);
          } else {
            await supabase.from("deudas_residentes").insert([{
              residente_id: p.residente_id, unidad: p.unidad,
              concepto_nombre: conceptoNombre, monto_original: monto,
              saldo_pendiente: monto, precio_m1: monto, precio_m2: monto, precio_m3: monto,
            }]);
          }
        }
      }
      const { error } = await supabase.from("pagos").delete().eq("id", p.id);
      if (error) throw error;
      setPagos(prev => prev.filter(pp => pp.id !== p.id));
      setPagoAEliminar(null);
    } catch (err: any) {
      alert("Error al eliminar: " + err.message);
    } finally {
      setEliminando(false);
    }
  }

  // ── GRUPOS ────────────────────────────────────────────────────────────────────
  const mapaGrupos = useMemo(() => {
    const m: Record<string, any> = {};
    pagos.forEach(p => {
      if (!p.residentes) return;
      const id = String(p.residentes.id);
      if (!m[id]) m[id] = { info: p.residentes, pagos: [], totalHistorico: 0 };
      m[id].pagos.push(p);
      m[id].totalHistorico += Number(p.monto_total);
    });
    return m;
  }, [pagos]);

  const gruposFiltrados = useMemo(() => {
    const term = busqueda.toLowerCase().trim();
    const termNorm = term.replace(/[^0-9]/g, "");
    return Object.values(mapaGrupos)
      .filter((g: any) => {
        if (filtroTorre !== "TODAS" && g.info.torre !== filtroTorre) return false;
        if (!term) return true;
        const unidad = (g.info.apartamento || "").toLowerCase();
        const nombre = (g.info.nombre || "").toLowerCase();
        const unidadNorm = unidad.replace(/[^0-9]/g, "");
        const tieneRecibo = g.pagos.some((p: any) =>
          (p.numero_recibo || "").toLowerCase().includes(term)
        );
        return unidad.includes(term) || nombre.includes(term) || tieneRecibo ||
          (termNorm.length >= 2 && unidadNorm.includes(termNorm));
      })
      .sort((a: any, b: any) => {
        const ia = ORDEN_TORRES.indexOf(a.info.torre);
        const ib = ORDEN_TORRES.indexOf(b.info.torre);
        if (ia !== ib) return ia - ib;
        return parseInt(a.info.apartamento) - parseInt(b.info.apartamento);
      });
  }, [mapaGrupos, busqueda, filtroTorre]);

  const mapaKey = useMemo(() => {
    const m: Record<string, any> = {};
    gruposFiltrados.forEach((g: any) => {
      m[`${g.info.torre}__${g.info.apartamento}`] = g;
    });
    return m;
  }, [gruposFiltrados]);

  const buscando = busqueda.trim().length > 0;
  const grupoCarpeta = carpetaAbierta
    ? gruposFiltrados.find((g: any) => `${g.info.torre}__${g.info.apartamento}` === carpetaAbierta) ?? null
    : null;

  if (loading)
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="animate-spin text-slate-300" size={32} />
      </div>
    );

  return (
    <div className="max-w-7xl mx-auto space-y-4 pb-24 px-2 sm:px-4 font-sans text-slate-800">

      {/* ── CABECERA ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm sticky top-0 z-20 p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white shrink-0">
              <FileText size={20} />
            </div>
            <div>
              <h2 className="font-black text-sm uppercase tracking-widest text-slate-900 leading-tight">
                Archivo Digital
              </h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                Historial por Unidades
              </p>
            </div>
          </div>

          {/* Buscador */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={15} />
            <input
              type="text"
              placeholder="Nombre, apto o # de recibo..."
              className="w-full bg-slate-50 border border-slate-100 pl-9 pr-8 py-2.5 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all font-bold text-slate-700 text-xs"
              value={busqueda}
              onChange={e => { setBusqueda(e.target.value); setCarpetaAbierta(null); }}
            />
            {busqueda && (
              <button
                onClick={() => { setBusqueda(""); setCarpetaAbierta(null); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Filtros torre */}
        <div className="flex gap-1.5 flex-wrap">
          {["TODAS", ...ORDEN_TORRES].map(t => (
            <button
              key={t}
              onClick={() => { setFiltroTorre(t); setCarpetaAbierta(null); }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wide transition-all ${filtroTorre === t ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
            >
              {t === "TODAS" ? "Todas" : t.replace("Torre ", "T-")}
            </button>
          ))}
        </div>
      </div>

      {/* ── SIN RESULTADOS ── */}
      {gruposFiltrados.length === 0 && (
        <div className="py-20 text-center bg-white border border-dashed border-slate-200 rounded-2xl">
          <FolderOpen className="mx-auto text-slate-200 mb-3" size={44} />
          <p className="text-xs font-black text-slate-300 uppercase tracking-widest">
            No se encontraron expedientes
          </p>
          {busqueda && (
            <button onClick={() => setBusqueda("")} className="mt-3 text-xs font-bold text-emerald-500 hover:underline">
              Limpiar búsqueda
            </button>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════
          MODO BÚSQUEDA: resultados directos
      ════════════════════════════════════════ */}
      {buscando && gruposFiltrados.length > 0 && (
        <div className="space-y-2">
          {gruposFiltrados.map((grupo: any) => {
            // Filtrar recibos que coincidan con la búsqueda si es número de recibo
            const term = busqueda.toLowerCase().trim();
            const recibosFiltrados = grupo.pagos.filter((p: any) =>
              (p.numero_recibo || "").toLowerCase().includes(term) ||
              (grupo.info.nombre || "").toLowerCase().includes(term) ||
              (grupo.info.apartamento || "").toLowerCase().includes(term) ||
              term.replace(/[^0-9]/g, "").length >= 2 && grupo.info.apartamento.replace(/[^0-9]/g, "").includes(term.replace(/[^0-9]/g, ""))
            );
            const recibosAMostrar = recibosFiltrados.length > 0 ? recibosFiltrados : grupo.pagos;

            return (
              <div key={grupo.info.id} className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                {/* Header unidad */}
                <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 border-b border-slate-100">
                  <div className="w-8 h-8 bg-slate-200 rounded-lg flex items-center justify-center shrink-0">
                    <User size={14} className="text-slate-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-black text-slate-900 truncate">{grupo.info.nombre}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">
                      {grupo.info.torre} · Apto {grupo.info.apartamento}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      {recibosAMostrar.length} recibo{recibosAMostrar.length !== 1 ? "s" : ""}
                    </p>
                    <p className="text-xs font-black text-emerald-600 tabular-nums">
                      {formatCOP(recibosAMostrar.reduce((s: number, p: any) => s + Number(p.monto_total), 0))}
                    </p>
                  </div>
                </div>
                {/* Recibos directos */}
                <div className="divide-y divide-slate-50">
                  {recibosAMostrar
                    .sort((a: any, b: any) => new Date(b.fecha_pago).getTime() - new Date(a.fecha_pago).getTime())
                    .map((p: any) => (
                      <FilaRecibo key={p.id} p={p} onVer={() => setReciboSeleccionado(p)} onEliminar={() => setPagoAEliminar(p)} />
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ════════════════════════════════════════
          MODO NORMAL: grilla visual por torre
      ════════════════════════════════════════ */}
      {!buscando && gruposFiltrados.length > 0 && !carpetaAbierta && (
        <div className="space-y-6">
          {ORDEN_TORRES.map(torre => {
            if (filtroTorre !== "TODAS" && filtroTorre !== torre) return null;
            const gruposTorre = gruposFiltrados.filter((g: any) => g.info.torre === torre);
            if (gruposTorre.length === 0) return null;

            return (
              <div key={torre} className="space-y-2">
                {/* Header torre */}
                <div className="flex items-center gap-3">
                  <span className="bg-slate-900 text-white px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2">
                    <Building2 size={12} /> {torre}
                  </span>
                  <div className="h-px flex-1 bg-slate-100" />
                  <span className="text-[10px] font-bold text-slate-400">
                    {gruposTorre.length} con recibos
                  </span>
                </div>

                {/* ── TORRE 1: fila plana de 10 aptos ── */}
                {torre === "Torre 1" ? (
                  <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                    <div className="grid grid-cols-10 divide-x divide-slate-50">
                      {["101", "102", "103", "104", "105", "106", "107", "108", "109", "110"].map(apto => {
                        const grupo = mapaKey[`Torre 1__${apto}`];
                        if (!grupo) {
                          return (
                            <div key={apto} className="min-h-[64px] flex items-center justify-center">
                              <span className="text-[8px] font-bold text-slate-200 [writing-mode:vertical-rl] sm:[writing-mode:horizontal-tb]">{apto}</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            key={apto}
                            onClick={() => setCarpetaAbierta(`Torre 1__${apto}`)}
                            className="min-h-[64px] hover:bg-emerald-50 active:bg-emerald-100 transition-colors group flex flex-col items-center justify-center gap-0.5 px-1 py-2"
                          >
                            <div className="w-7 h-7 bg-emerald-100 group-hover:bg-emerald-500 rounded-lg flex items-center justify-center transition-colors">
                              <Folder size={12} className="text-emerald-600 group-hover:text-white transition-colors" />
                            </div>
                            <p className="text-[9px] font-black text-slate-700 leading-tight">{apto}</p>
                            <p className="text-[8px] font-bold text-slate-400 leading-tight">{grupo.pagos.length} rec.</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* ── TORRES 5-8: grilla piso × columna ── */
                  <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                    {/* Header columnas */}
                    <div className="grid border-b border-slate-100 bg-slate-50/80"
                      style={{ gridTemplateColumns: `40px repeat(${COLS_ESTANDAR}, 1fr)` }}>
                      <div className="py-2 text-[9px] font-black text-slate-300 uppercase text-center">P</div>
                      {[1, 2, 3, 4].map(col => (
                        <div key={col} className="py-2 text-[9px] font-black text-slate-400 text-center">{col}</div>
                      ))}
                    </div>

                    {/* Filas por piso */}
                    {PISOS_ESTANDAR.map((piso, pisoIdx) => (
                      <div key={piso}
                        className={`grid ${pisoIdx < PISOS_ESTANDAR.length - 1 ? "border-b border-slate-50" : ""}`}
                        style={{ gridTemplateColumns: `40px repeat(${COLS_ESTANDAR}, 1fr)` }}
                      >
                        {/* Nº piso */}
                        <div className="flex items-center justify-center bg-slate-50/60 border-r border-slate-100 py-1">
                          <span className="text-[10px] font-black text-slate-400">{piso}</span>
                        </div>
                        {/* 4 celdas: 101 102 103 104 / 201 202 203 204 ... */}
                        {[1, 2, 3, 4].map(col => {
                          const apto = `${piso}${col}`; // 101, 102, 201, 304...
                          const grupo = mapaKey[`${torre}__${apto}`];
                          if (!grupo) {
                            return (
                              <div key={col} className="min-h-[52px] flex items-center justify-center border-r border-slate-50 last:border-r-0">
                                <span className="text-[8px] font-bold text-slate-200">{apto}</span>
                              </div>
                            );
                          }
                          return (
                            <button key={col}
                              onClick={() => setCarpetaAbierta(`${torre}__${apto}`)}
                              className="min-h-[52px] border-r border-slate-50 last:border-r-0 hover:bg-emerald-50 active:bg-emerald-100 transition-colors group flex flex-col items-center justify-center gap-0.5 px-1 py-1.5"
                            >
                              <div className="w-7 h-7 bg-emerald-100 group-hover:bg-emerald-500 rounded-lg flex items-center justify-center transition-colors">
                                <Folder size={12} className="text-emerald-600 group-hover:text-white transition-colors" />
                              </div>
                              <p className="text-[9px] font-black text-slate-700 leading-tight">{apto}</p>
                              <p className="text-[8px] font-bold text-slate-400 leading-tight">{grupo.pagos.length} rec.</p>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ════════════════════════════════════════
          DETALLE CARPETA ABIERTA
      ════════════════════════════════════════ */}
      {!buscando && carpetaAbierta && grupoCarpeta && (
        <div className="space-y-3">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <button
              onClick={() => setCarpetaAbierta(null)}
              className="hover:text-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <FolderOpen size={13} /> Todas las carpetas
            </button>
            <ChevronRight size={12} />
            <span className="text-slate-900">
              {grupoCarpeta.info.torre} · Apto {grupoCarpeta.info.apartamento}
            </span>
          </div>

          {/* Card residente */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-12 h-12 bg-slate-900 rounded-xl flex items-center justify-center text-white shrink-0">
              <User size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-slate-900 text-lg leading-tight truncate">{grupoCarpeta.info.nombre}</p>
              <div className="flex flex-wrap gap-2 mt-1">
                <span className="bg-slate-100 text-slate-600 text-[10px] font-black px-2 py-0.5 rounded-lg uppercase">{grupoCarpeta.info.torre}</span>
                <span className="bg-slate-100 text-slate-600 text-[10px] font-black px-2 py-0.5 rounded-lg">Apto {grupoCarpeta.info.apartamento}</span>
              </div>
            </div>
            <div className="flex gap-4 shrink-0">
              <div className="text-center">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Recibos</p>
                <p className="text-2xl font-black text-slate-900">{grupoCarpeta.pagos.length}</p>
              </div>
              <div className="text-center">
                <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Total</p>
                <p className="text-xl font-black text-emerald-600">{formatCOP(grupoCarpeta.totalHistorico)}</p>
              </div>
            </div>
          </div>

          {/* Recibos */}
          <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm divide-y divide-slate-50">
            {grupoCarpeta.pagos
              .sort((a: any, b: any) => new Date(b.fecha_pago).getTime() - new Date(a.fecha_pago).getTime())
              .map((p: any) => (
                <FilaRecibo key={p.id} p={p} onVer={() => setReciboSeleccionado(p)} onEliminar={() => setPagoAEliminar(p)} />
              ))}
          </div>
        </div>
      )}

      {/* ── MODAL ELIMINAR ── */}
      {pagoAEliminar && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center text-red-500 shrink-0">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-base">¿Eliminar recibo #{pagoAEliminar.numero_recibo}?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Esta acción <strong>revertirá el pago</strong> y restaurará la deuda de{" "}
                  <strong>{formatCOP(Number(pagoAEliminar.monto_total))}</strong>.
                </p>
              </div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 space-y-1.5 text-xs font-bold text-slate-600">
              {[
                ["Unidad", pagoAEliminar.unidad],
                ["Residente", pagoAEliminar.residentes?.nombre || "—"],
                ["Fecha", pagoAEliminar.fecha_pago],
                ["Método", pagoAEliminar.metodo_pago],
              ].map(([l, v]) => (
                <div key={l} className="flex justify-between">
                  <span className="text-slate-400">{l}</span><span>{v}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-1.5 mt-1">
                <span className="text-slate-400">Monto</span>
                <span className="text-red-500">{formatCOP(Number(pagoAEliminar.monto_total))}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setPagoAEliminar(null)} disabled={eliminando}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-black rounded-xl transition-colors flex items-center justify-center gap-2">
                <X size={14} /> Cancelar
              </button>
              <button onClick={confirmarEliminar} disabled={eliminando}
                className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-black rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
                {eliminando ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                {eliminando ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL RECIBO ── */}
      {reciboSeleccionado && (
        <ReciboCaja
          datos={{
            numero: reciboSeleccionado.numero_recibo,
            fecha: reciboSeleccionado.fecha_pago,
            nombre: reciboSeleccionado.residentes?.nombre || "N/A",
            unidad: reciboSeleccionado.unidad,
            valor: reciboSeleccionado.monto_total,
            concepto: reciboSeleccionado.concepto_texto || "GESTIÓN CARTERA (RESUMEN)",
            metodo: reciboSeleccionado.metodo_pago,
            comprobante: reciboSeleccionado.comprobante,
            saldoAnterior: reciboSeleccionado.saldo_anterior || reciboSeleccionado.monto_total,
            email: reciboSeleccionado.residentes?.email,
          }}
          onClose={() => setReciboSeleccionado(null)}
        />
      )}
    </div>
  );
}

// ── FILA DE RECIBO ─────────────────────────────────────────────────────────────
function FilaRecibo({ p, onVer, onEliminar }: { p: any; onVer: () => void; onEliminar: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors group">
      {/* Icono */}
      <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-500 transition-colors shrink-0">
        <Hash size={13} />
      </div>

      {/* Datos */}
      <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-0.5">
        <div>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Recibo</p>
          <p className="text-xs font-black text-slate-900">#{p.numero_recibo}</p>
        </div>
        <div>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Fecha</p>
          <p className="text-xs font-bold text-slate-600">{p.fecha_pago}</p>
        </div>
        <div className="hidden sm:block">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Método</p>
          <p className="text-xs font-bold text-slate-600 uppercase">{p.metodo_pago}</p>
        </div>
        <div>
          <p className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Monto</p>
          <p className="text-sm font-black text-emerald-600 tabular-nums">
            ${Number(p.monto_total).toLocaleString("es-CO")}
          </p>
        </div>
      </div>

      {/* Acciones */}
      <div className="flex gap-1.5 shrink-0">
        <button
          onClick={onVer}
          className="flex items-center gap-1.5 bg-slate-900 text-white text-[10px] font-black px-2.5 py-1.5 rounded-lg hover:bg-slate-700 transition-colors"
        >
          <Printer size={11} />
          <span className="hidden sm:inline">Ver</span>
        </button>
        <button
          onClick={onEliminar}
          className="p-1.5 bg-white border border-red-100 text-red-300 rounded-lg hover:bg-red-500 hover:text-white hover:border-red-500 transition-colors"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </div>
  );
}