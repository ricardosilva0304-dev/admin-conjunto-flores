"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import {
  Search, Printer, FileText, Loader2, Hash,
  FolderOpen, Building2,
  Calendar, Trash2, AlertTriangle, X,
  Wallet, ArrowRightLeft, Receipt, ChevronRight
} from "lucide-react";
import ReciboCaja from "./ReciboCaja";

const APTOS_TORRE1 = ["101", "102", "103", "104", "105", "106", "107", "108", "109", "110"];

const ESTRUCTURA_TORRES: any = {
  "Torre 1": APTOS_TORRE1,
  "Torre 5": generarAptosEstandar(),
  "Torre 6": generarAptosEstandar(),
  "Torre 7": generarAptosEstandar(),
  "Torre 8": generarAptosEstandar(),
};

// Orden de visualización: 5,6,7,8,1
const ORDEN_TORRES = ["Torre 5", "Torre 6", "Torre 7", "Torre 8", "Torre 1"];

function generarAptosEstandar() {
  const aptos = [];
  for (let piso = 1; piso <= 6; piso++)
    for (let apto = 1; apto <= 4; apto++)
      aptos.push(`${piso}0${apto}`);
  return aptos;
}

// Pisos del 1 al 6, 4 aptos por piso → columnas 01, 02, 03, 04
const COLUMNAS_APTO = ["01", "02", "03", "04"];
const PISOS = [1, 2, 3, 4, 5, 6];

export default function HistorialRecibos() {
  const [pagos, setPagos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTorre, setFiltroTorre] = useState("TODAS");
  const [reciboSeleccionado, setReciboSeleccionado] = useState<any>(null);
  const [unidadModalId, setUnidadModalId] = useState<number | null>(null);

  // Estado para el modal de confirmación de eliminación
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

  // ── ELIMINACIÓN CON REVERSIÓN DE DEUDAS ──────────────────────────────────
  async function confirmarEliminar() {
    if (!pagoAEliminar) return;
    setEliminando(true);
    try {
      const p = pagoAEliminar;
      const residenteId = p.residente_id;

      if (p.concepto_texto && residenteId) {
        const lineas = p.concepto_texto.split("||").filter(Boolean);
        for (const linea of lineas) {
          const partes = linea.split("|");
          if (partes.length < 2) continue;
          const conceptoNombre = partes[0].trim();
          const montoStr = partes[1].replace(/[^0-9.]/g, "");
          const monto = parseFloat(montoStr.replace(/\./g, ""));
          if (!conceptoNombre || isNaN(monto) || monto <= 0) continue;

          const { data: deudas } = await supabase
            .from("deudas_residentes")
            .select("id, saldo_pendiente, monto_original")
            .eq("residente_id", residenteId)
            .eq("concepto_nombre", conceptoNombre)
            .order("saldo_pendiente", { ascending: true })
            .limit(1);

          if (deudas && deudas.length > 0) {
            const deuda = deudas[0];
            const nuevoSaldo = Number(deuda.saldo_pendiente) + monto;
            const saldoFinal = Math.min(nuevoSaldo, Number(deuda.monto_original));
            await supabase
              .from("deudas_residentes")
              .update({ saldo_pendiente: saldoFinal })
              .eq("id", deuda.id);
          } else {
            await supabase.from("deudas_residentes").insert([{
              residente_id: residenteId,
              unidad: p.unidad,
              concepto_nombre: conceptoNombre,
              monto_original: monto,
              saldo_pendiente: monto,
              precio_m1: monto,
              precio_m2: monto,
              precio_m3: monto,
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

  // ── AGRUPACIÓN Y ORDENAMIENTO ─────────────────────────────────────────────
  // Detectar si la búsqueda parece ser un número de recibo (solo dígitos, ≥3 chars)
  const busquedaEsRecibo = useMemo(() => {
    const term = busqueda.trim();
    return term.length >= 3 && /^\d+$/.test(term);
  }, [busqueda]);

  const gruposFiltrados = useMemo(() => {
    const grupos: any = {};

    pagos.forEach(p => {
      const term = busqueda.toLowerCase().trim();
      const unidad = p.unidad?.toLowerCase() || "";
      const nombre = p.residentes?.nombre?.toLowerCase() || "";
      const recibo = p.numero_recibo?.toLowerCase() || "";
      const termNorm = term.replace("-", "");
      const unidadNorm = unidad.replace(/[^0-9]/g, "");
      const coincide =
        !term ||
        unidad.includes(term) ||
        nombre.includes(term) ||
        recibo.includes(term) ||
        (termNorm.length >= 3 && unidadNorm.includes(termNorm));

      const torreOk =
        filtroTorre === "TODAS" || p.residentes?.torre === filtroTorre;

      if (coincide && torreOk && p.residentes) {
        const idRes = p.residentes.id;
        if (!grupos[idRes]) {
          grupos[idRes] = {
            info: p.residentes,
            pagos: [],
            totalHistorico: 0,
          };
        }
        grupos[idRes].pagos.push(p);
        grupos[idRes].totalHistorico += Number(p.monto_total);
      }
    });

    return Object.values(grupos).sort((a: any, b: any) => {
      const ia = ORDEN_TORRES.indexOf(a.info.torre);
      const ib = ORDEN_TORRES.indexOf(b.info.torre);
      const tA = ia === -1 ? 99 : ia;
      const tB = ib === -1 ? 99 : ib;
      if (tA !== tB) return tA - tB;
      return parseInt(a.info.apartamento) - parseInt(b.info.apartamento);
    });
  }, [pagos, busqueda, filtroTorre]);

  // Construir grilla: agrupar gruposFiltrados por torre
  const porTorre = useMemo(() => {
    const mapa: Record<string, any[]> = {};
    for (const torre of ORDEN_TORRES) mapa[torre] = [];
    (gruposFiltrados as any[]).forEach(g => {
      const t = g.info.torre;
      if (!mapa[t]) mapa[t] = [];
      mapa[t].push(g);
    });
    return mapa;
  }, [gruposFiltrados]);

  // Construir mapa para lookup rápido por torre+apto
  const mapaGrupo = useMemo(() => {
    const m: Record<string, any> = {};
    (gruposFiltrados as any[]).forEach(g => {
      const key = `${g.info.torre}__${g.info.apartamento}`;
      m[key] = g;
    });
    return m;
  }, [gruposFiltrados]);

  // Mapa de TODOS los grupos (sin filtro de búsqueda/torre), por id de residente.
  // Así el modal de recibos sigue mostrando datos actualizados aunque cambien
  // los filtros o se elimine un recibo mientras está abierto.
  const todosLosGrupos = useMemo(() => {
    const grupos: Record<number, any> = {};
    pagos.forEach(p => {
      if (!p.residentes) return;
      const idRes = p.residentes.id;
      if (!grupos[idRes]) {
        grupos[idRes] = { info: p.residentes, pagos: [], totalHistorico: 0 };
      }
      grupos[idRes].pagos.push(p);
      grupos[idRes].totalHistorico += Number(p.monto_total);
    });
    return grupos;
  }, [pagos]);

  const grupoModal = unidadModalId != null ? todosLosGrupos[unidadModalId] : null;

  useEffect(() => {
    if (unidadModalId != null && !todosLosGrupos[unidadModalId]) {
      setUnidadModalId(null);
    }
  }, [todosLosGrupos, unidadModalId]);

  // Si la búsqueda es un número de recibo y hay una sola unidad coincidente,
  // abrir su modal automáticamente para no obligar a un clic extra.
  useEffect(() => {
    if (busquedaEsRecibo && gruposFiltrados.length === 1) {
      setUnidadModalId((gruposFiltrados[0] as any).info.id);
    }
  }, [busquedaEsRecibo, gruposFiltrados]);

  if (loading)
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="animate-spin text-slate-300" size={30} />
      </div>
    );

  const torres = ORDEN_TORRES.filter(t => porTorre[t]?.length > 0 || filtroTorre === "TODAS");

  // ── TARJETA DE UNIDAD (grilla) — estilo expediente/carpeta ───────────────
  function renderCarpeta(grupo: any, apto: string) {
    const torreNum = grupo.info.torre?.slice(-1) ?? "?";
    const unidadCorta = `T${torreNum}-${apto}`;
    const nombreCompleto = grupo.info.nombre ?? "";
    const iniciales = nombreCompleto.split(" ").slice(0, 2).map((n: string) => n[0]).join("").toUpperCase();
    const numRecibos = grupo.pagos.length;
    const destacar = busquedaEsRecibo && grupo.pagos.some((p: any) =>
      p.numero_recibo?.toLowerCase().includes(busqueda.toLowerCase().trim())
    );

    return (
      <button
        key={grupo.info.id}
        onClick={() => setUnidadModalId(grupo.info.id)}
        className={`group relative flex h-full flex-col rounded-xl border bg-white text-left overflow-hidden transition-all duration-200 hover:-translate-y-0.5
          ${destacar
            ? "border-emerald-300 ring-2 ring-emerald-400/25 shadow-md shadow-emerald-900/5"
            : "border-slate-200 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/[0.06]"
          }`}
      >
        {/* Pestaña superior tipo carpeta */}
        <div className={`h-1 w-full shrink-0 transition-colors
          ${destacar ? "bg-emerald-500" : "bg-slate-200 group-hover:bg-emerald-500"}`}
        />

        <div className="flex flex-col gap-2.5 p-3 sm:p-4 flex-1">
          {/* Encabezado: ícono de carpeta + código de unidad */}
          <div className="flex items-center justify-between gap-2">
            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center shrink-0 border transition-colors
              ${destacar
                ? "bg-emerald-50 border-emerald-100 text-emerald-600"
                : "bg-slate-50 border-slate-100 text-slate-400 group-hover:text-emerald-600 group-hover:bg-emerald-50 group-hover:border-emerald-100"
              }`}>
              <FolderOpen size={17} strokeWidth={2.2} />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 bg-slate-50 border border-slate-100 px-2 py-1 rounded-md tabular-nums tracking-wide">
              {unidadCorta}
            </span>
          </div>

          {/* Nombre del residente */}
          <div className="flex-1 flex items-start gap-2">
            <span className="flex mt-0.5 w-6 h-6 rounded-md bg-slate-900 text-white text-[9px] font-black items-center justify-center shrink-0">
              {iniciales || <FileText size={11} />}
            </span>
            <p className="text-[12.5px] sm:text-[13px] font-bold text-slate-800 leading-snug line-clamp-2 min-h-[2.2em]">
              {nombreCompleto}
            </p>
          </div>

          {/* Conteo de recibos */}
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <Receipt size={12} className="text-slate-300" />
            {numRecibos} recibo{numRecibos !== 1 ? "s" : ""}
          </div>
        </div>

        {/* Pie: acción */}
        <div className={`flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-t transition-colors
          ${destacar
            ? "border-emerald-100 bg-emerald-50/60"
            : "border-slate-100 bg-slate-50/60 group-hover:bg-emerald-50/50 group-hover:border-emerald-100"
          }`}>
          <span className={`text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wide transition-colors
            ${destacar ? "text-emerald-700" : "text-slate-500 group-hover:text-emerald-700"}`}>
            Ver expediente
          </span>
          <ChevronRight size={14} className={`shrink-0 transition-all
            ${destacar ? "text-emerald-500" : "text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-0.5"}`} />
        </div>
      </button>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 px-2 md:px-4 font-sans text-slate-800">

      {/* ── CABECERA Y FILTROS ── */}
      <section className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm sticky top-0 z-20 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-11 h-11 bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm shadow-emerald-900/20">
              <FileText size={20} />
            </div>
            <div>
              <h2 className="font-black text-sm uppercase tracking-widest text-slate-800">Archivo Digital</h2>
              <p className="text-[10px] font-bold text-emerald-600/70 uppercase tracking-wide">Historial por Unidades</p>
            </div>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
            <input
              type="text"
              placeholder="Buscar unidad, nombre o recibo..."
              className="w-full bg-slate-50 border border-slate-100 pl-9 pr-3 py-2.5 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all font-bold text-slate-700 text-xs"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
            />
          </div>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {["TODAS", ...ORDEN_TORRES].map(t => (
            <button key={t} onClick={() => setFiltroTorre(t)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wide transition-all ${filtroTorre === t ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
              {t === "TODAS" ? "Todas" : t.replace("Torre ", "T-")}
            </button>
          ))}
        </div>
      </section>

      {/* ── GRILLA POR TORRE ── */}
      {gruposFiltrados.length === 0 ? (
        <div className="py-20 text-center bg-white border border-dashed border-slate-200 rounded-2xl">
          <FolderOpen className="mx-auto text-slate-200 mb-2" size={40} />
          <p className="text-xs font-black text-slate-300 uppercase tracking-widest">No se encontraron expedientes</p>
        </div>
      ) : (
        ORDEN_TORRES.map(torre => {
          const gruposTorre = porTorre[torre] || [];
          if (gruposTorre.length === 0) return null;

          return (
            <div key={torre} className="space-y-3">
              {/* Header de torre */}
              <div className="flex items-center gap-3">
                <div className="bg-slate-900 text-white px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest">
                  {torre}
                </div>
                <div className="h-px flex-1 bg-slate-100" />
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  {gruposTorre.length} unidades
                </span>
              </div>

              {/* ── TORRE 1: fila plana de 10 aptos ── */}
              {torre === "Torre 1" ? (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {APTOS_TORRE1.map(apto => {
                    const grupo = mapaGrupo[`Torre 1__${apto}`];
                    if (!grupo) {
                      return (
                        <div key={apto} className="h-full min-h-[120px] bg-slate-50/60 border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center gap-1">
                          <FolderOpen size={16} className="text-slate-200" />
                          <span className="text-[10px] font-bold text-slate-300 tracking-wide">Apto {apto}</span>
                        </div>
                      );
                    }
                    return renderCarpeta(grupo, apto);
                  })}
                </div>
              ) : (
                /* ── TORRES 5-8: grilla piso × columna ── */
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PISOS.map(piso =>
                    COLUMNAS_APTO.map(col => {
                      const apto = `${piso}${col}`;
                      const key = `${torre}__${apto}`;
                      const grupo = mapaGrupo[key];
                      if (!grupo) {
                        return (
                          <div key={`${piso}-${col}`} className="h-full min-h-[120px] bg-slate-50/60 border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center gap-1">
                            <FolderOpen size={16} className="text-slate-200" />
                            <span className="text-[10px] font-bold text-slate-300 tracking-wide uppercase">Apto {apto}</span>
                          </div>
                        );
                      }
                      return renderCarpeta(grupo, apto);
                    })
                  )}
                </div>
              )}
            </div>
          );
        })
      )}

      {/* ── MODAL CONFIRMACIÓN ELIMINAR ── */}
      {pagoAEliminar && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center text-red-500 shrink-0">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-base">¿Eliminar recibo #{pagoAEliminar.numero_recibo}?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Esta acción <strong>revertirá el pago</strong> y restaurará la deuda de{" "}
                  <strong>${Number(pagoAEliminar.monto_total).toLocaleString("es-CO")}</strong>{" "}
                  en el estado de cuenta del residente.
                </p>
              </div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 space-y-1.5 text-xs font-bold text-slate-600">
              <div className="flex justify-between"><span className="text-slate-400">Unidad</span><span>{pagoAEliminar.unidad}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Fecha</span><span>{pagoAEliminar.fecha_pago}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Monto</span><span className="text-red-500">-${Number(pagoAEliminar.monto_total).toLocaleString("es-CO")}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Método</span><span>{pagoAEliminar.metodo_pago}</span></div>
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

      {/* ── MODAL DE RECIBOS POR UNIDAD ── */}
      {grupoModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setUnidadModalId(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white w-full max-w-lg sm:max-w-xl rounded-3xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col animate-in zoom-in-95 slide-in-from-bottom-2 duration-200"
          >
            {/* Cabecera con degradado de marca */}
            <div className="relative bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 px-5 sm:px-7 pt-6 pb-7 shrink-0">
              <button
                onClick={() => setUnidadModalId(null)}
                className="absolute top-4 right-4 p-2 rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center font-black text-lg text-white shrink-0 ring-1 ring-white/20">
                  {grupoModal.info.nombre?.split(" ").slice(0, 2).map((n: string) => n[0]).join("").toUpperCase() || <Building2 size={22} />}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-black text-emerald-100 tracking-widest uppercase">
                    {grupoModal.info.torre} · Apto {grupoModal.info.apartamento}
                  </p>
                  <h3 className="text-base sm:text-lg font-black text-white uppercase leading-tight truncate">
                    {grupoModal.info.nombre}
                  </h3>
                </div>
              </div>

              {/* Resumen total histórico */}
              <div className="mt-5 flex items-center gap-3">
                <div className="flex-1 bg-white/10 backdrop-blur rounded-xl px-4 py-2.5 ring-1 ring-white/15">
                  <p className="text-[9px] font-black text-emerald-100 uppercase tracking-widest">Recibos</p>
                  <p className="text-lg font-black text-white tabular-nums">{grupoModal.pagos.length}</p>
                </div>
                <div className="flex-1 bg-white/10 backdrop-blur rounded-xl px-4 py-2.5 ring-1 ring-white/15">
                  <p className="text-[9px] font-black text-emerald-100 uppercase tracking-widest">Total histórico</p>
                  <p className="text-lg font-black text-white tabular-nums truncate">
                    ${Number(grupoModal.totalHistorico).toLocaleString("es-CO")}
                  </p>
                </div>
              </div>
            </div>

            {/* Lista de recibos */}
            <div className="overflow-y-auto flex-1 px-3 sm:px-4 py-4 space-y-2.5 bg-slate-50">
              {grupoModal.pagos
                .slice()
                .sort((a: any, b: any) => new Date(b.fecha_pago).getTime() - new Date(a.fecha_pago).getTime())
                .map((p: any) => {
                  const esTransferencia = p.metodo_pago?.toLowerCase().includes("transfer");
                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-sm border border-slate-100 hover:border-emerald-200 hover:shadow-md transition-all group"
                    >
                      {/* Fila superior: icono + número de recibo + monto */}
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors
                          ${esTransferencia ? "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100" : "bg-amber-50 text-amber-600 group-hover:bg-amber-100"}`}>
                          {esTransferencia ? <ArrowRightLeft size={17} /> : <Wallet size={17} />}
                        </div>

                        <div className="min-w-0 flex-1 flex items-center gap-1.5 text-slate-900">
                          <Hash size={12} className="text-slate-300 shrink-0" />
                          <p className="text-sm font-black truncate">Recibo #{p.numero_recibo}</p>
                        </div>

                        <p className="text-sm sm:text-base font-black text-emerald-600 tabular-nums shrink-0 whitespace-nowrap">
                          ${Number(p.monto_total).toLocaleString("es-CO")}
                        </p>
                      </div>

                      {/* Fila inferior: fecha + método + acciones */}
                      <div className="flex items-center justify-between gap-2 mt-2.5 pl-[3.25rem] sm:pl-[3.5rem]">
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1 whitespace-nowrap shrink-0">
                            <Calendar size={10} /> {p.fecha_pago}
                          </p>
                          <span className={`text-[9px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0
                            ${esTransferencia ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                            {p.metodo_pago}
                          </span>
                        </div>

                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={() => setReciboSeleccionado(p)}
                            title="Ver recibo"
                            className="p-2 rounded-lg bg-slate-50 text-slate-400 hover:bg-slate-900 hover:text-white transition-colors"
                          >
                            <Printer size={14} />
                          </button>
                          <button
                            onClick={() => setPagoAEliminar(p)}
                            title="Eliminar recibo"
                            className="p-2 rounded-lg bg-slate-50 text-rose-300 hover:bg-rose-500 hover:text-white transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-white border-t border-slate-100 shrink-0">
              <button
                onClick={() => setUnidadModalId(null)}
                className="w-full py-2.5 rounded-xl text-xs font-black uppercase tracking-widest bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL REIMPRESIÓN ── */}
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
            fechaTransaccion: reciboSeleccionado.fecha_transaccion,
            saldoAnterior: reciboSeleccionado.saldo_anterior || reciboSeleccionado.monto_total,
            email: reciboSeleccionado.residentes?.email,
          }}
          onClose={() => setReciboSeleccionado(null)}
        />
      )}
    </div>
  );
}