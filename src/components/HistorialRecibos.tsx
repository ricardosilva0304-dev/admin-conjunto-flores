"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "@/lib/supabase";
import {
  Search, Printer, FileText, Loader2, Hash,
  FolderOpen, Building2,
  Calendar, Trash2, AlertTriangle, X,
  Wallet, ArrowRightLeft, Receipt, ChevronRight
} from "lucide-react";
import ReciboCaja from "./ReciboCaja";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { formatearUnidad, hexToRgba } from "@/lib/utils";
import { HeaderLeaves } from "./ui/BrandDecor";
import { CargandoInline } from "@/components/ui/PantallaCarga";

// Mismo oscuro del AppHeader y del Sidebar.
// Negro puro, igual que el panel de Recaudo y el modal de Intereses.
const FONDO_PANEL = "#000";

interface HistorialRecibosProps {
  // Si se pasa un residente, el componente se renderiza como un modal
  // individual con SOLO los recibos de esa unidad (usado desde Cartera & Mora).
  // Si no se pasa, se renderiza la vista completa (todas las unidades).
  residente?: any;
  onClose?: () => void;
  // Número de recibo a resaltar y abrir automáticamente (ej: cuando se llega
  // aquí desde una búsqueda por N° de recibo en Deudores).
  reciboDestacado?: string | null;
}

// Convierte el texto plano "CONCEPTO|$VALOR||CONCEPTO2|$VALOR2" que se
// guarda en pagos.concepto_texto en una lista de {nombre, valor} para poder
// mostrar el desglose de cada recibo.
function parsearConceptosRecibo(texto?: string | null): { nombre: string; valor: number }[] {
  if (!texto) return [];
  return texto.split("||").map(linea => {
    const partes = linea.split("|");
    if (partes.length < 2) return null;
    const nombre = partes[0].trim();
    const valor = parseInt(partes[1].replace(/[^\d]/g, ""), 10);
    return nombre ? { nombre, valor: isNaN(valor) ? 0 : valor } : null;
  }).filter(Boolean) as { nombre: string; valor: number }[];
}

export default function HistorialRecibos({ residente, onClose, reciboDestacado }: HistorialRecibosProps = {}) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const ESTRUCTURA_TORRES = config.estructuraTorres;
  const ORDEN_TORRES = Object.keys(ESTRUCTURA_TORRES);
  const modoModal = !!residente;
  const [pagos, setPagos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTorre, setFiltroTorre] = useState("TODAS");
  const [reciboSeleccionado, setReciboSeleccionado] = useState<any>(null);
  const [unidadModalId, setUnidadModalId] = useState<number | null>(null);
  const recibosRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Estado para el modal de confirmación de eliminación
  const [pagoAEliminar, setPagoAEliminar] = useState<any>(null);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    if (modoModal) cargarPagosResidente();
    else cargarPagos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modoModal, residente?.id]);

  // Si llegamos con un recibo específico a resaltar (búsqueda por N° de
  // recibo desde Deudores), hacemos scroll hasta él en cuanto los pagos
  // terminan de cargar (los conceptos ya se muestran siempre, sin clic).
  useEffect(() => {
    if (!reciboDestacado || loading || pagos.length === 0) return;
    const encontrado = pagos.find(p => String(p.numero_recibo) === String(reciboDestacado));
    if (encontrado) {
      const t = setTimeout(() => {
        recibosRefs.current[String(encontrado.numero_recibo)]?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reciboDestacado, loading, pagos]);

  async function cargarPagos() {
    setLoading(true);
    const { data } = await supabase
      .from("pagos")
      .select(`*, residentes (id, nombre, torre, apartamento, email)`)
      .order("created_at", { ascending: false });

    if (data) setPagos(data);
    setLoading(false);
  }

  async function cargarPagosResidente() {
    if (!residente) return;
    setLoading(true);
    const { data } = await supabase
      .from("pagos")
      .select(`*, residentes (id, nombre, torre, apartamento, email)`)
      .eq("residente_id", residente.id)
      .order("fecha_pago", { ascending: false });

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
            .select("id, saldo_pendiente, monto_original, total_abonado")
            .eq("residente_id", residenteId)
            .eq("concepto_nombre", conceptoNombre)
            .order("saldo_pendiente", { ascending: true })
            .limit(1);

          if (deudas && deudas.length > 0) {
            const deuda = deudas[0];
            // IMPORTANTE: al revertir un pago hay que decrementar
            // total_abonado en la misma medida (no solo restaurar
            // saldo_pendiente). Antes esto NO se hacía, lo que dejaba
            // total_abonado/saldo_pendiente desincronizados y producía
            // saldos inflados en el resto de la app la próxima vez que se
            // recalculaba la deuda. Ver la nota en utils.ts.
            const nuevoTotalAbonado = Math.max(0, Number(deuda.total_abonado || 0) - monto);
            const saldoFinal = Math.min(
              Math.max(0, Number(deuda.monto_original) - nuevoTotalAbonado),
              Number(deuda.monto_original)
            );
            await supabase
              .from("deudas_residentes")
              .update({ saldo_pendiente: saldoFinal, total_abonado: nuevoTotalAbonado })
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

  // ── MODO MODAL: recibos de UNA sola unidad (abierto desde Cartera & Mora) ──
  if (modoModal) {
    const totalHistoricoModal = pagos.reduce((acc, p) => acc + Number(p.monto_total), 0);
    return (
      <>
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[100] flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
          onClick={onClose}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white w-full max-w-lg sm:max-w-xl rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col animate-in zoom-in-95 slide-in-from-bottom-2 duration-200"
          >
            {/* Cabecera */}
            <div className="relative overflow-hidden px-5 sm:px-7 pt-6 pb-5 shrink-0 border-b border-white/[0.07]" style={{ background: FONDO_PANEL }}>
              <div aria-hidden="true" className="absolute bottom-0 right-0 h-full aspect-[150/56] pointer-events-none select-none opacity-60">
                <HeaderLeaves color={acento} className="w-full h-full" />
              </div>
              <button
                onClick={onClose}
                className="absolute top-4 right-4 z-10 w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
              <div className="relative flex items-center gap-3.5 pr-11">
                <div className="w-12 h-12 rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] flex items-center justify-center font-black text-sm text-white shrink-0">
                  {residente.nombre?.split(" ").slice(0, 2).map((n: string) => n[0]).join("").toUpperCase() || <Building2 size={20} />}
                </div>
                <div className="min-w-0">
                  <p className="text-[10.5px] font-black tracking-widest uppercase" style={{ color: acento }}>
                    {formatearUnidad(residente.torre, residente.apartamento, config.formatoUnidad)}
                  </p>
                  <h3 className="text-[15px] sm:text-base font-black text-white uppercase leading-tight truncate">
                    {residente.nombre}
                  </h3>
                </div>
              </div>
            </div>

            {/* Resumen */}
            <div className="flex items-center shrink-0 border-b border-slate-100">
              <div className="flex-1 px-5 sm:px-7 py-3 border-r border-slate-100">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Recibos</p>
                <p className="text-lg font-black text-slate-900 tabular-nums">{pagos.length}</p>
              </div>
              <div className="flex-1 px-5 sm:px-7 py-3">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total histórico</p>
                <p className="text-lg font-black tabular-nums truncate" style={{ color: acento }}>
                  ${totalHistoricoModal.toLocaleString("es-CO")}
                </p>
              </div>
            </div>

            {/* Lista de recibos */}
            <div className="overflow-y-auto flex-1 px-3 sm:px-4 py-3 space-y-2 bg-slate-50 min-h-[160px]">
              {loading ? (
                <div className="flex h-40 items-center justify-center">
                  <CargandoInline acento={acento} tamano={48} mensaje="Cargando recibos" />
                </div>
              ) : pagos.length === 0 ? (
                <div className="py-14 text-center">
                  <Receipt className="mx-auto text-slate-200 mb-2" size={32} />
                  <p className="text-xs font-bold text-slate-300 uppercase tracking-widest">Sin recibos registrados</p>
                </div>
              ) : (
                pagos
                  .slice()
                  .sort((a: any, b: any) => new Date(b.fecha_pago).getTime() - new Date(a.fecha_pago).getTime())
                  .map((p: any) => {
                    const esTransferencia = p.metodo_pago?.toLowerCase().includes("transfer");
                    const estaDestacado = reciboDestacado && String(p.numero_recibo) === String(reciboDestacado);
                    const items = parsearConceptosRecibo(p.concepto_texto);
                    return (
                      <div
                        key={p.id}
                        ref={el => { recibosRefs.current[String(p.numero_recibo)] = el; }}
                        className="bg-white rounded-lg border overflow-hidden transition-all"
                        style={estaDestacado
                          ? { borderColor: acento, boxShadow: `0 0 0 3px ${hexToRgba(acento, 0.15)}` }
                          : { borderColor: "#f1f5f9" }}
                      >
                        <div className="p-3.5 sm:p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
                              {esTransferencia ? <ArrowRightLeft size={16} /> : <Wallet size={16} />}
                            </div>
                            <div className="min-w-0 flex-1 flex items-center gap-1.5 text-slate-900">
                              <Hash size={12} className="text-slate-300 shrink-0" />
                              <p className="text-[13.5px] sm:text-sm font-black uppercase truncate">Recibo #{p.numero_recibo}</p>
                            </div>
                            <p className="text-base sm:text-lg font-black tabular-nums shrink-0 whitespace-nowrap" style={{ color: acento }}>
                              ${Number(p.monto_total).toLocaleString("es-CO")}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-2.5 pl-[3.25rem] sm:pl-[3.5rem]">
                            <div className="flex items-center gap-2 min-w-0">
                              <p className="text-[10.5px] font-bold text-slate-400 flex items-center gap-1 whitespace-nowrap shrink-0">
                                <Calendar size={10} /> {p.fecha_pago}
                              </p>
                              <span className="text-[9px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded-lg whitespace-nowrap shrink-0 bg-slate-100 text-slate-500">
                                {p.metodo_pago}
                              </span>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <button
                                onClick={() => setReciboSeleccionado(p)}
                                title="Ver recibo"
                                className="p-1.5 rounded-lg bg-slate-50 text-slate-400 hover:bg-[#151c27] hover:text-white transition-colors"
                              >
                                <Printer size={13} />
                              </button>
                              <button
                                onClick={() => setPagoAEliminar(p)}
                                title="Eliminar recibo"
                                className="p-1.5 rounded-lg bg-slate-50 text-rose-300 hover:bg-rose-500 hover:text-white transition-colors"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Desglose de conceptos pagados en este recibo — siempre visible, sin necesidad de clic */}
                        <div className="bg-slate-50/60 border-t border-slate-100">
                          <div className="flex items-center justify-between px-3.5 sm:px-4 pt-2.5 pb-1.5">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Conceptos pagados</p>
                            {items.length > 0 && (
                              <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{items.length} ítem{items.length !== 1 ? "s" : ""}</p>
                            )}
                          </div>
                          <div className="divide-y divide-slate-100">
                            {items.length > 0 ? items.map((c, i) => (
                              <div key={i} className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                                  <span className="text-[11.5px] sm:text-[12px] font-black text-slate-900 uppercase truncate">{c.nombre}</span>
                                </div>
                                <span className="text-[12px] sm:text-[12.5px] font-black tabular-nums shrink-0 whitespace-nowrap" style={{ color: acento }}>${c.valor.toLocaleString("es-CO")}</span>
                              </div>
                            )) : (
                              <div className="px-3.5 sm:px-4 py-3 text-[11px] font-semibold text-slate-400 italic">Sin desglose disponible</div>
                            )}
                          </div>
                          {items.length > 0 && (
                            <div
                              className="flex items-center justify-between px-3.5 sm:px-4 py-2.5 border-t"
                              style={{ borderColor: hexToRgba(acento, 0.15), backgroundColor: hexToRgba(acento, 0.06) }}
                            >
                              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Total recibo</span>
                              <span className="text-[13px] font-black tabular-nums" style={{ color: acento }}>${Number(p.monto_total).toLocaleString("es-CO")}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-white border-t border-slate-100 shrink-0">
              <button
                onClick={onClose}
                className="w-full py-2.5 rounded-lg text-xs font-black uppercase tracking-widest bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>

        {/* Confirmación de eliminación (reutilizada) */}
        {pagoAEliminar && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-6 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center text-red-500 shrink-0">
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
              <div className="bg-slate-50 rounded-lg p-4 space-y-1.5 text-xs font-bold text-slate-600">
                <div className="flex justify-between"><span className="text-slate-400">Unidad</span><span>{pagoAEliminar.unidad}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Fecha</span><span>{pagoAEliminar.fecha_pago}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Monto</span><span className="text-red-500">-${Number(pagoAEliminar.monto_total).toLocaleString("es-CO")}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Método</span><span>{pagoAEliminar.metodo_pago}</span></div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setPagoAEliminar(null)} disabled={eliminando}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-black rounded-lg transition-colors flex items-center justify-center gap-2">
                  <X size={14} /> Cancelar
                </button>
                <button onClick={confirmarEliminar} disabled={eliminando}
                  className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-black rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
                  {eliminando ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  {eliminando ? "Eliminando..." : "Sí, eliminar"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reimpresión de recibo (reutilizada) */}
        {reciboSeleccionado && (
          <ReciboCaja
            datos={{
              numero: reciboSeleccionado.numero_recibo,
              fecha: reciboSeleccionado.fecha_pago,
              nombre: reciboSeleccionado.residentes?.nombre || residente.nombre || "N/A",
              unidad: reciboSeleccionado.unidad,
              valor: reciboSeleccionado.monto_total,
              concepto: reciboSeleccionado.concepto_texto || "GESTIÓN CARTERA (RESUMEN)",
              metodo: reciboSeleccionado.metodo_pago,
              comprobante: reciboSeleccionado.comprobante,
              fechaTransaccion: reciboSeleccionado.fecha_transaccion,
              saldoAnterior: reciboSeleccionado.saldo_anterior || reciboSeleccionado.monto_total,
              email: reciboSeleccionado.residentes?.email || residente.email,
            }}
            onClose={() => setReciboSeleccionado(null)}
          />
        )}
      </>
    );
  }

  if (loading)
    return (
      <div className="flex h-screen items-center justify-center">
        <CargandoInline mensaje="Cargando recibos" />
      </div>
    );

  const torres = ORDEN_TORRES.filter(t => porTorre[t]?.length > 0 || filtroTorre === "TODAS");
  const totalRecibosFiltrados = (gruposFiltrados as any[]).reduce((acc, g) => acc + g.pagos.length, 0);

  // ── FILA DE UNIDAD (lista) ────────────────────────────────────────────────
  function renderFila(grupo: any, apto: string, torreNum: string) {
    const unidadCorta = `T${torreNum}-${apto}`;
    const nombreCompleto = grupo.info.nombre ?? "Sin nombre";
    const numRecibos = grupo.pagos.length;
    const destacar = busquedaEsRecibo && grupo.pagos.some((p: any) =>
      p.numero_recibo?.toLowerCase().includes(busqueda.toLowerCase().trim())
    );

    return (
      <button
        key={grupo.info.id}
        onClick={() => setUnidadModalId(grupo.info.id)}
        className="w-full flex items-center gap-3 sm:gap-4 px-3.5 sm:px-5 py-3 sm:py-3.5 text-left transition-colors hover:bg-slate-50 relative"
      >
        {destacar && (
          <span className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full" style={{ backgroundColor: acento }} />
        )}
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 font-black text-[10.5px] sm:text-[11px] tracking-tight tabular-nums">
          {unidadCorta}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] sm:text-sm font-bold text-slate-800 truncate">{nombreCompleto}</p>
          <p className="text-[11px] text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
            <Receipt size={11} className="shrink-0" /> {numRecibos} recibo{numRecibos !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="text-right shrink-0 hidden xs:block">
          <p className="text-sm font-black tabular-nums" style={{ color: acento }}>
            ${Number(grupo.totalHistorico).toLocaleString("es-CO")}
          </p>
          <p className="text-[9px] text-slate-300 font-bold uppercase tracking-wide">Total pagado</p>
        </div>
        <ChevronRight size={16} className="text-slate-300 shrink-0" />
      </button>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-20 px-2 md:px-4 font-sans text-slate-800">

      {/* ── CABECERA Y FILTROS ── */}
      <section className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200 sticky top-0 z-20 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#111114] flex items-center justify-center text-white shrink-0">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-[13px] text-slate-900 leading-tight">Historial de recibos</h2>
              <p className="text-[11px] font-semibold text-slate-400 truncate">
                {totalRecibosFiltrados} recibo{totalRecibosFiltrados !== 1 ? "s" : ""} · {(gruposFiltrados as any[]).length} unidad{(gruposFiltrados as any[]).length !== 1 ? "es" : ""}
              </p>
            </div>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={15} />
            <input
              type="text"
              placeholder="Buscar unidad, nombre o recibo..."
              className="w-full bg-slate-50 border border-slate-200 pl-9 pr-3 py-2.5 rounded-lg outline-none focus:bg-white focus:ring-2 transition-all font-semibold text-slate-700 text-[12.5px]"
              style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
              onFocus={e => (e.currentTarget.style.borderColor = hexToRgba(acento, 0.5))}
              onBlur={e => (e.currentTarget.style.borderColor = "")}
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {["TODAS", ...ORDEN_TORRES].map(t => {
            const activo = filtroTorre === t;
            return (
              <button
                key={t}
                onClick={() => setFiltroTorre(t)}
                className={`px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wide transition-all ${activo ? "bg-[#111114] text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
              >
                {t === "TODAS" ? "Todas" : t.replace("Torre ", "T-")}
              </button>
            );
          })}
        </div>
      </section>

      {/* ── LISTA POR TORRE ── */}
      {gruposFiltrados.length === 0 ? (
        <div className="py-20 text-center bg-white border border-dashed border-slate-200 rounded-lg">
          <FolderOpen className="mx-auto text-slate-200 mb-2" size={36} />
          <p className="text-xs font-black text-slate-300 uppercase tracking-widest">No se encontraron expedientes</p>
        </div>
      ) : (
        ORDEN_TORRES.map(torre => {
          const gruposTorre = porTorre[torre] || [];
          if (gruposTorre.length === 0) return null;
          const torreNum = torre?.slice(-1) ?? "?";

          return (
            <div key={torre} className="space-y-2">
              {/* Header de torre — discreto, sin bloque oscuro */}
              <div className="flex items-center gap-2.5 px-1">
                <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{torre}</span>
                <div className="h-px flex-1 bg-slate-100" />
                <span className="text-[10px] font-bold text-slate-300 uppercase">{gruposTorre.length} unidades</span>
              </div>

              {/* ── Lista de aptos configurados para esta torre/bloque ── */}
              <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                {(ESTRUCTURA_TORRES[torre] || []).map((apto: string) => {
                  const key = `${torre}__${apto}`;
                  const grupo = mapaGrupo[key];
                  if (!grupo) {
                    return (
                      <div key={apto} className="flex items-center gap-3 sm:gap-4 px-3.5 sm:px-5 py-3">
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg border border-dashed border-slate-200 flex items-center justify-center shrink-0 text-[10px] font-bold text-slate-300 tabular-nums">
                          T{torreNum}-{apto}
                        </div>
                        <span className="text-[11px] font-semibold text-slate-300">Sin recibos registrados</span>
                      </div>
                    );
                  }
                  return renderFila(grupo, apto, torreNum);
                })}
              </div>
            </div>
          );
        })
      )}

      {/* ── MODAL CONFIRMACIÓN ELIMINAR ── */}
      {pagoAEliminar && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center text-red-500 shrink-0">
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
            <div className="bg-slate-50 rounded-lg p-4 space-y-1.5 text-xs font-bold text-slate-600">
              <div className="flex justify-between"><span className="text-slate-400">Unidad</span><span>{pagoAEliminar.unidad}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Fecha</span><span>{pagoAEliminar.fecha_pago}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Monto</span><span className="text-red-500">-${Number(pagoAEliminar.monto_total).toLocaleString("es-CO")}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Método</span><span>{pagoAEliminar.metodo_pago}</span></div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setPagoAEliminar(null)} disabled={eliminando}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-black rounded-lg transition-colors flex items-center justify-center gap-2">
                <X size={14} /> Cancelar
              </button>
              <button onClick={confirmarEliminar} disabled={eliminando}
                className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-black rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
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
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[100] flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setUnidadModalId(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white w-full max-w-lg sm:max-w-xl rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col animate-in zoom-in-95 slide-in-from-bottom-2 duration-200"
          >
            {/* Cabecera — sólida, sin degradado de marca */}
            <div className="relative overflow-hidden px-5 sm:px-7 pt-6 pb-5 shrink-0 border-b border-white/[0.07]" style={{ background: FONDO_PANEL }}>
              <div aria-hidden="true" className="absolute bottom-0 right-0 h-full aspect-[150/56] pointer-events-none select-none opacity-60">
                <HeaderLeaves color={acento} className="w-full h-full" />
              </div>
              <button
                onClick={() => setUnidadModalId(null)}
                className="absolute top-4 right-4 z-10 w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>

              <div className="relative flex items-center gap-3.5 pr-11">
                <div className="w-12 h-12 rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] flex items-center justify-center font-black text-sm text-white shrink-0">
                  {grupoModal.info.nombre?.split(" ").slice(0, 2).map((n: string) => n[0]).join("").toUpperCase() || <Building2 size={20} />}
                </div>
                <div className="min-w-0">
                  <p className="text-[10.5px] font-black tracking-widest uppercase" style={{ color: acento }}>
                    {formatearUnidad(grupoModal.info.torre, grupoModal.info.apartamento, config.formatoUnidad)}
                  </p>
                  <h3 className="text-[15px] sm:text-base font-black text-white uppercase leading-tight truncate">
                    {grupoModal.info.nombre}
                  </h3>
                </div>
              </div>
            </div>

            {/* Resumen — franja clara, fuera del header oscuro */}
            <div className="flex items-center shrink-0 border-b border-slate-100">
              <div className="flex-1 px-5 sm:px-7 py-3 border-r border-slate-100">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Recibos</p>
                <p className="text-lg font-black text-slate-900 tabular-nums">{grupoModal.pagos.length}</p>
              </div>
              <div className="flex-1 px-5 sm:px-7 py-3">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total histórico</p>
                <p className="text-lg font-black tabular-nums truncate" style={{ color: acento }}>
                  ${Number(grupoModal.totalHistorico).toLocaleString("es-CO")}
                </p>
              </div>
            </div>

            {/* Lista de recibos */}
            <div className="overflow-y-auto flex-1 px-3 sm:px-4 py-3 space-y-2 bg-slate-50">
              {grupoModal.pagos
                .slice()
                .sort((a: any, b: any) => new Date(b.fecha_pago).getTime() - new Date(a.fecha_pago).getTime())
                .map((p: any) => {
                  const esTransferencia = p.metodo_pago?.toLowerCase().includes("transfer");
                  const items = parsearConceptosRecibo(p.concepto_texto);
                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-lg border border-slate-100 overflow-hidden transition-all"
                    >
                      <div className="p-3.5 sm:p-4">
                        {/* Fila superior: icono + número de recibo + monto */}
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
                            {esTransferencia ? <ArrowRightLeft size={16} /> : <Wallet size={16} />}
                          </div>

                          <div className="min-w-0 flex-1 flex items-center gap-1.5 text-slate-900">
                            <Hash size={12} className="text-slate-300 shrink-0" />
                            <p className="text-[13.5px] sm:text-sm font-black uppercase truncate">Recibo #{p.numero_recibo}</p>
                          </div>

                          <p className="text-base sm:text-lg font-black tabular-nums shrink-0 whitespace-nowrap" style={{ color: acento }}>
                            ${Number(p.monto_total).toLocaleString("es-CO")}
                          </p>
                        </div>

                        {/* Fila inferior: fecha + método + acciones */}
                        <div className="flex items-center justify-between gap-2 mt-2.5 pl-[3.25rem] sm:pl-[3.5rem]">
                          <div className="flex items-center gap-2 min-w-0">
                            <p className="text-[10.5px] font-bold text-slate-400 flex items-center gap-1 whitespace-nowrap shrink-0">
                              <Calendar size={10} /> {p.fecha_pago}
                            </p>
                            <span className="text-[9px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded-lg whitespace-nowrap shrink-0 bg-slate-100 text-slate-500">
                              {p.metodo_pago}
                            </span>
                          </div>

                          <div className="flex gap-1 shrink-0">
                            <button
                              onClick={() => setReciboSeleccionado(p)}
                              title="Ver recibo"
                              className="p-1.5 rounded-lg bg-slate-50 text-slate-400 hover:bg-[#151c27] hover:text-white transition-colors"
                            >
                              <Printer size={13} />
                            </button>
                            <button
                              onClick={() => setPagoAEliminar(p)}
                              title="Eliminar recibo"
                              className="p-1.5 rounded-lg bg-slate-50 text-rose-300 hover:bg-rose-500 hover:text-white transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Desglose de conceptos pagados en este recibo — siempre visible, sin necesidad de clic */}
                      <div className="bg-slate-50/60 border-t border-slate-100">
                        <div className="flex items-center justify-between px-3.5 sm:px-4 pt-2.5 pb-1.5">
                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Conceptos pagados</p>
                          {items.length > 0 && (
                            <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{items.length} ítem{items.length !== 1 ? "s" : ""}</p>
                          )}
                        </div>
                        <div className="divide-y divide-slate-100">
                          {items.length > 0 ? items.map((c, i) => (
                            <div key={i} className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                                <span className="text-[11.5px] sm:text-[12px] font-black text-slate-900 uppercase truncate">{c.nombre}</span>
                              </div>
                              <span className="text-[12px] sm:text-[12.5px] font-black tabular-nums shrink-0 whitespace-nowrap" style={{ color: acento }}>${c.valor.toLocaleString("es-CO")}</span>
                            </div>
                          )) : (
                            <div className="px-3.5 sm:px-4 py-3 text-[11px] font-semibold text-slate-400 italic">Sin desglose disponible</div>
                          )}
                        </div>
                        {items.length > 0 && (
                          <div
                            className="flex items-center justify-between px-3.5 sm:px-4 py-2.5 border-t"
                            style={{ borderColor: hexToRgba(acento, 0.15), backgroundColor: hexToRgba(acento, 0.06) }}
                          >
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Total recibo</span>
                            <span className="text-[13px] font-black tabular-nums" style={{ color: acento }}>${Number(p.monto_total).toLocaleString("es-CO")}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-white border-t border-slate-100 shrink-0">
              <button
                onClick={() => setUnidadModalId(null)}
                className="w-full py-2.5 rounded-lg text-xs font-black uppercase tracking-widest bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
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