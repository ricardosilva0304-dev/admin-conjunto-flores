"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { fechaColStr, formatearUnidad, hexToRgba } from "@/lib/utils";
import { Printer, X, Loader2, History, Receipt, Calendar, ChevronLeft, ChevronRight as ChevronRightIcon } from "lucide-react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";

interface Props { residente: any; onClose: () => void; }

interface ConceptoLinea { nombre: string; valor: number; }
interface Pago {
  id: number;
  numero_recibo: string | number;
  fecha_pago: string;
  monto_total: number;
  metodo_pago?: string;
  concepto_texto?: string;
  comprobante?: string;
}

function parseConceptos(pago: Pago): ConceptoLinea[] {
  if (!pago.concepto_texto || !pago.concepto_texto.trim()) {
    return [{ nombre: "Pago de Cartera", valor: Number(pago.monto_total) || 0 }];
  }
  const lineas = pago.concepto_texto.split("||").map(s => s.trim()).filter(Boolean);
  const items = lineas.map(l => {
    const partes = l.split("|");
    const nombre = (partes[0] || "").trim();
    const valorStr = (partes[1] || "").replace(/[^0-9]/g, "");
    const valor = valorStr ? parseInt(valorStr, 10) : 0;
    return { nombre: nombre || "Concepto", valor };
  });
  return items.length ? items : [{ nombre: "Pago de Cartera", valor: Number(pago.monto_total) || 0 }];
}

function formatFecha(fechaStr: string) {
  if (!fechaStr) return "";
  const partes = fechaStr.substring(0, 10).split("-");
  if (partes.length !== 3) return fechaStr;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export default function HistorialPagosAnual({ residente, onClose }: Props) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const anioActual = fechaColStr().slice(0, 4);
  const [anio, setAnio] = useState<string>(anioActual);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("pagos")
        .select("id, numero_recibo, fecha_pago, monto_total, metodo_pago, concepto_texto, comprobante")
        .eq("residente_id", residente.id)
        .order("fecha_pago", { ascending: true })
        .order("id", { ascending: true });
      if (activo) {
        setPagos(data || []);
        setLoading(false);
      }
    })();
    return () => { activo = false; };
  }, [residente]);

  const aniosDisponibles = useMemo(() => {
    const set = new Set<string>();
    set.add(anioActual);
    pagos.forEach(p => { if (p.fecha_pago) set.add(p.fecha_pago.slice(0, 4)); });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [pagos, anioActual]);

  const pagosDelAnio = useMemo(() => {
    return pagos
      .filter(p => p.fecha_pago?.slice(0, 4) === anio)
      .sort((a, b) => {
        const f = (a.fecha_pago || "").localeCompare(b.fecha_pago || "");
        if (f !== 0) return f;
        return Number(a.id) - Number(b.id);
      });
  }, [pagos, anio]);

  const totalAnio = pagosDelAnio.reduce((acc, p) => acc + (Number(p.monto_total) || 0), 0);

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed"; iframe.style.bottom = "0"; iframe.style.right = "0";
    iframe.style.width = "0"; iframe.style.height = "0"; iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) return;
    const styles = Array.from(document.querySelectorAll("style, link[rel='stylesheet']")).map(s => s.outerHTML).join("");
    doc.write(`<html><head><title>Historial de Pagos ${anio} - ${residente.torre?.slice(-1)}${residente.apartamento}</title>${styles}<style>
      @page { size: letter; margin: 8mm; }
      body { background: white !important; margin: 0; padding: 0; font-family: sans-serif; font-size: 8pt; }
      .print-container { width: 100%; height: auto; }
      table { width: 100%; border-collapse: collapse; }
      th { background: #f8fafc !important; padding: 3px 6px !important; text-align: left; border-bottom: 1pt solid #000; font-size: 6.5pt !important; text-transform: uppercase; }
      td { padding: 3px 6px !important; border-bottom: 0.5pt solid #e2e8f0; font-size: 7pt !important; vertical-align: top; word-wrap: break-word; line-height: 1.2 !important; }
      .text-right { text-align: right; }
      .no-print { display: none !important; }

      /* ── Compactación exclusiva para impresión ─────────────────────── */
      .doc-root { padding: 0 !important; }
      .doc-header { padding-bottom: 4px !important; margin-bottom: 6px !important; }
      .doc-header img { width: 26px !important; }
      .doc-header h1 { font-size: 9.5pt !important; line-height: 1.15 !important; }
      .doc-header p { font-size: 6pt !important; margin-top: 1px !important; }
      .doc-header-badge { font-size: 7pt !important; padding: 2px 6px !important; }

      .doc-summary { margin-bottom: 6px !important; gap: 6px !important; }
      .doc-summary h2 { font-size: 9pt !important; }
      .doc-summary p { font-size: 6pt !important; margin-bottom: 0 !important; }
      .summary-card { padding: 3px 8px !important; border-radius: 6px !important; }
      .summary-card h3 { font-size: 11pt !important; }
      .summary-card p { font-size: 6pt !important; margin-bottom: 1px !important; }

      .recibo-block { box-shadow: none !important; border: 0.5pt solid #cbd5e1 !important; border-radius: 6px !important; break-inside: avoid; page-break-inside: avoid; margin-bottom: 0 !important; }
      .recibo-block + .recibo-block { margin-top: 3px !important; }
      .recibo-head { padding: 2px 6px !important; }
      .recibo-head span { font-size: 6.5pt !important; }
      .recibo-total { padding: 2px 6px !important; }
      .recibo-total span { font-size: 7pt !important; }

      .doc-grand-total { margin-top: 6px !important; padding: 6px 10px !important; border-radius: 6px !important; }
      .doc-grand-total p { font-size: 6pt !important; margin-top: 0 !important; }
      .doc-grand-total .doc-grand-total-value { font-size: 12pt !important; }

      .doc-footer { margin-top: 6px !important; padding-top: 4px !important; gap: 6px !important; }
      .doc-footer p { font-size: 5.5pt !important; }

      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    </style></head><body><div class="print-container">${content.innerHTML}</div><script>window.onload=()=>{window.print();setTimeout(()=>window.frameElement.remove(),200);};<\/script></body></html>`);
    doc.close();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[300] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-10">

      {/* ── BARRA DE ACCIONES (tema oscuro + color de acento) ── */}
      <div
        className="no-print w-full max-w-4xl p-3 sm:p-4 mb-4 sm:mb-6 flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center rounded-2xl shadow-2xl sticky top-0 z-10"
        style={{ background: "linear-gradient(135deg, #0b1120, #1e293b)" }}
      >
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0 shadow-lg"
              style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.7)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
            >
              <History size={17} />
            </div>
            <div>
              <p className="text-[9px] font-black uppercase text-slate-400 leading-none">Historial de Pagos</p>
              <h2 className="text-xs sm:text-sm font-black uppercase text-white">
                {formatearUnidad(`T${residente.torre?.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="sm:hidden p-2.5 bg-white/10 text-slate-300 hover:text-rose-400 rounded-xl transition-all">
            <X size={20} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Selector de año */}
          <div className="flex items-center gap-1 bg-white/10 border border-white/10 rounded-xl px-1 py-1">
            <button
              type="button"
              onClick={() => {
                const idx = aniosDisponibles.indexOf(anio);
                const next = aniosDisponibles[Math.min(idx + 1, aniosDisponibles.length - 1)];
                if (next) setAnio(next);
              }}
              disabled={aniosDisponibles.indexOf(anio) >= aniosDisponibles.length - 1}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-all"
            >
              <ChevronLeft size={14} />
            </button>
            <select
              value={anio}
              onChange={(e) => setAnio(e.target.value)}
              className="bg-transparent font-black text-sm text-white outline-none px-1 cursor-pointer"
            >
              {aniosDisponibles.map(a => (
                <option key={a} value={a} className="text-slate-900">{a}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const idx = aniosDisponibles.indexOf(anio);
                const next = aniosDisponibles[Math.max(idx - 1, 0)];
                if (next) setAnio(next);
              }}
              disabled={aniosDisponibles.indexOf(anio) <= 0}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-all"
            >
              <ChevronRightIcon size={14} />
            </button>
          </div>

          <button
            onClick={handlePrint}
            className="text-white rounded-xl font-black uppercase tracking-widest transition-all shadow-lg flex items-center gap-1.5 px-3 py-2.5 text-[9px] sm:px-6 sm:py-3 sm:text-xs flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.75)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
          >
            <Printer size={13} />
            <span className="hidden sm:inline">IMPRIMIR</span>
            <span className="sm:hidden">Imprimir</span>
          </button>
          <button onClick={onClose} className="hidden sm:block p-2.5 bg-white/10 text-slate-300 hover:text-rose-400 rounded-xl transition-all">
            <X size={20} />
          </button>
        </div>
      </div>

      {/* ── DOCUMENTO ─────────────────────────────────────── */}
      <div ref={printRef} className="doc-root w-full max-w-4xl bg-white shadow-2xl text-slate-800 flex flex-col border border-slate-100 mb-10 rounded-2xl sm:rounded-3xl p-4 sm:p-8 md:p-16">

        {/* HEADER */}
        <div className="doc-header flex flex-col sm:flex-row sm:justify-between sm:items-center border-b-2 border-slate-900 pb-4 sm:pb-6 mb-5 sm:mb-8 gap-3">
          <div className="flex items-center gap-3 sm:gap-5">
            <img src={config.logoUrl} alt="Logo" className="w-12 h-auto sm:w-20 object-contain flex-shrink-0" />
            <div>
              <h1 className="text-sm sm:text-lg font-black text-slate-900 uppercase leading-tight">
                {config.nombreConjunto}
              </h1>
              <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                NIT. {config.nit} • {config.ciudad}
              </p>
            </div>
          </div>
          <div className="flex sm:flex-col sm:text-right items-center sm:items-end gap-2 sm:gap-1">
            <div className="doc-header-badge bg-slate-900 text-white px-2.5 py-1 rounded text-[9px] sm:text-xs font-black uppercase">
              Historial de Pagos {anio}
            </div>
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase">
              Emisión: {fechaColStr().split("-").reverse().join("/")}
            </p>
          </div>
        </div>

        {/* RESUMEN UNIDAD */}
        <div className="doc-summary flex flex-col sm:flex-row sm:justify-between sm:items-end mb-6 sm:mb-10 gap-3 sm:gap-6">
          <div className="border-l-4 border-slate-200 pl-3 sm:pl-4">
            <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase mb-0.5">Residente</p>
            <h2 className="text-sm sm:text-base font-black text-slate-900 uppercase leading-tight">{residente.nombre || "PROPIETARIO"}</h2>
            <p className="text-[9px] sm:text-[10px] font-bold text-emerald-600 uppercase mt-0.5">
              Unidad {formatearUnidad(`T${residente.torre?.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full sm:w-auto">
            <div className="summary-card bg-slate-50 border border-slate-200 rounded-2xl p-3 sm:p-4 sm:px-6 text-left sm:text-right">
              <p className="text-[8px] sm:text-[9px] font-black uppercase mb-1 text-slate-400">Recibos en {anio}</p>
              <h3 className="text-lg sm:text-2xl font-black tabular-nums text-slate-700">
                {pagosDelAnio.length}
              </h3>
            </div>
            <div className="summary-card bg-emerald-50 border border-emerald-100 rounded-2xl p-3 sm:p-4 sm:px-6 text-left sm:text-right">
              <p className="text-[8px] sm:text-[9px] font-black uppercase mb-1 text-emerald-600">Total Pagado {anio}</p>
              <h3 className="text-lg sm:text-2xl font-black tabular-nums text-emerald-700">
                ${totalAnio.toLocaleString("es-CO")}
              </h3>
            </div>
          </div>
        </div>

        {/* LISTA DE RECIBOS */}
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-slate-300" size={30} />
          </div>
        ) : pagosDelAnio.length === 0 ? (
          <div className="text-center py-16 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50">
            <Receipt size={32} className="mx-auto mb-3 text-slate-300" />
            <p className="text-sm font-bold text-slate-500">No se registraron pagos en {anio}</p>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {pagosDelAnio.map((p) => {
              const conceptos = parseConceptos(p);
              return (
                <div key={p.id} className="recibo-block rounded-2xl border border-slate-200 overflow-hidden">
                  {/* Encabezado del recibo */}
                  <div className="recibo-head bg-slate-50 px-4 sm:px-5 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <Receipt size={13} className="text-slate-400 flex-shrink-0" />
                      <span className="text-[11px] sm:text-xs font-black text-slate-800 uppercase">
                        Recibo No. {p.numero_recibo}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <Calendar size={11} className="flex-shrink-0" />
                      <span className="text-[10px] sm:text-[11px] font-bold">
                        {formatFecha(p.fecha_pago)}
                      </span>
                    </div>
                    {p.metodo_pago && (
                      <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-500">
                        {p.metodo_pago}
                      </span>
                    )}
                  </div>

                  {/* Conceptos pagados */}
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="text-left px-4 sm:px-5 py-2 text-[8px] sm:text-[9px] font-black uppercase text-slate-400 tracking-widest w-2/3 sm:w-3/4">
                          Concepto
                        </th>
                        <th className="text-right px-4 sm:px-5 py-2 text-[8px] sm:text-[9px] font-black uppercase text-slate-400 tracking-widest">
                          Valor Pagado
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {conceptos.map((c, i) => (
                        <tr key={i} className="border-t border-slate-50">
                          <td className="px-4 sm:px-5 py-2 text-[11px] sm:text-xs font-bold text-slate-600 uppercase">
                            {c.nombre}
                          </td>
                          <td className="px-4 sm:px-5 py-2 text-right text-[11px] sm:text-xs font-black text-slate-700 tabular-nums">
                            ${c.valor.toLocaleString("es-CO")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Total del recibo */}
                  <div className="recibo-total flex items-center justify-between px-4 sm:px-5 py-2.5 sm:py-3 bg-emerald-50/60 border-t border-emerald-100">
                    <span className="text-[9px] sm:text-[10px] font-black uppercase text-emerald-700 tracking-widest">
                      Total Recibo
                    </span>
                    <span className="text-sm sm:text-base font-black text-emerald-700 tabular-nums">
                      ${Number(p.monto_total).toLocaleString("es-CO")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TOTAL GENERAL */}
        {pagosDelAnio.length > 0 && (
          <div className="doc-grand-total mt-5 sm:mt-6 flex items-center justify-between bg-slate-900 text-white rounded-2xl px-5 sm:px-8 py-4 sm:py-5">
            <div>
              <p className="text-[8px] sm:text-[9px] font-black uppercase text-slate-400 tracking-widest">
                Total Pagado en {anio}
              </p>
              <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 mt-0.5">
                {pagosDelAnio.length} recibo{pagosDelAnio.length !== 1 ? "s" : ""} registrado{pagosDelAnio.length !== 1 ? "s" : ""}
              </p>
            </div>
            <p className="doc-grand-total-value text-xl sm:text-3xl font-black tabular-nums text-emerald-400">
              ${totalAnio.toLocaleString("es-CO")}
            </p>
          </div>
        )}

        {/* FOOTER */}
        <div className="doc-footer mt-8 sm:mt-10 pt-4 sm:pt-6 border-t-2 border-slate-100 flex flex-col sm:grid sm:grid-cols-2 gap-4 sm:gap-10 items-start sm:items-end">
          <div className="text-[8px] sm:text-[9px] text-slate-400 font-bold uppercase space-y-1">
            <p>Banco: <b>Caja Social</b> • Ahorros • <b>24511819298</b></p>
            <p>Convenio: <b>15939402</b> • Referencia: <b>{residente.torre?.slice(-1)}{residente.apartamento}</b></p>
          </div>
          <div className="text-left sm:text-right">
            <div className="w-32 sm:w-40 border-t border-slate-400 sm:ml-auto mb-1"></div>
            <p className="text-[9px] sm:text-[10px] font-black uppercase text-slate-900">Administración</p>
            <p className="text-[7px] sm:text-[8px] font-bold text-slate-300 uppercase tracking-widest">Este documento no es una factura legal</p>
          </div>
        </div>
      </div>
    </div>
  );
}