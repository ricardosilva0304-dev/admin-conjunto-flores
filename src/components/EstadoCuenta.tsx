"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, fechaColStr, formatearUnidad, hexToRgba } from "@/lib/utils";
import { Printer, X, Loader2, Wallet, History, CheckCircle2, Receipt, Calendar } from "lucide-react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";

interface Props { residente: any; deudas: any[]; onClose: () => void; }

interface ConceptoLinea { nombre: string; valor: number; }

function parseConceptos(pago: any): ConceptoLinea[] {
  if (!pago.concepto_texto || !pago.concepto_texto.trim()) {
    return [{ nombre: "Pago de Cartera", valor: Number(pago.monto_total) || 0 }];
  }
  const lineas = pago.concepto_texto.split("||").map((s: string) => s.trim()).filter(Boolean);
  const items = lineas.map((l: string) => {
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

export default function EstadoCuenta({ residente, deudas, onClose }: Props) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [pagos, setPagos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchPagos = async () => {
      const { data } = await supabase.from("pagos").select("*").eq("residente_id", residente.id).order("fecha_pago", { ascending: false });
      if (data) setPagos(data);
      setLoading(false);
    };
    fetchPagos();
  }, [residente]);

  const anticipos = useMemo(() => {
    return deudas
      .filter(d => calcularValorDeudaHoy(d) < 0)
      .sort((a, b) => {
        const fechaA = a.fecha_vencimiento?.substring(0, 7) || "0000-00";
        const fechaB = b.fecha_vencimiento?.substring(0, 7) || "0000-00";
        return fechaA.localeCompare(fechaB);
      });
  }, [deudas]);

  const deudasPendientes = useMemo(() => {
    return deudas
      .filter(d => calcularValorDeudaHoy(d) > 0)
      .sort((a, b) => {
        const fechaA = a.causaciones_globales?.mes_causado || a.fecha_vencimiento?.substring(0, 7) || "0000-00";
        const fechaB = b.causaciones_globales?.mes_causado || b.fecha_vencimiento?.substring(0, 7) || "0000-00";
        return fechaA.localeCompare(fechaB);
      });
  }, [deudas]);

  const totalAnticipos = anticipos.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0);
  const totalDeuda = deudasPendientes.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0) + totalAnticipos;

  const ultimosPagos = useMemo(() => pagos.slice(0, 8), [pagos]);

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
    doc.write(`<html><head><title>Estado de Cuenta - ${residente.apartamento}</title>${styles}<style>
      @page { size: letter; margin: 10mm; }
      body { background: white !important; margin: 0; padding: 0; font-family: sans-serif; }
      .print-container { width: 100%; height: auto; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 20px; table-layout: fixed; }
      th { background: #f8fafc !important; padding: 8px; text-align: left; border-bottom: 1.5pt solid #000; font-size: 9pt; text-transform: uppercase; }
      td { padding: 8px; border-bottom: 0.5pt solid #e2e8f0; font-size: 9pt; vertical-align: top; word-wrap: break-word; }
      .recibo-block { break-inside: avoid; page-break-inside: avoid; }
      .text-right { text-align: right; }
      .no-print { display: none !important; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    </style></head><body><div class="print-container">${content.innerHTML}</div><script>window.onload=()=>{window.print();setTimeout(()=>window.frameElement.remove(),200);};<\/script></body></html>`);
    doc.close();
  };

  if (loading) return (
    <div className="fixed inset-0 bg-white/90 z-[400] flex items-center justify-center">
      <Loader2 className="animate-spin text-slate-300" size={36} />
    </div>
  );

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[300] flex flex-col items-center overflow-y-auto no-scrollbar p-3 sm:p-6 md:p-10">

      {/* ── BARRA DE ACCIONES (tema oscuro + color de acento) ── */}
      <div
        className="no-print w-full max-w-4xl p-3 sm:p-4 mb-4 sm:mb-6 flex justify-between items-center rounded-2xl shadow-2xl sticky top-0 z-10"
        style={{ background: "linear-gradient(135deg, #0b1120, #1e293b)" }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0 shadow-lg"
            style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.7)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
          >
            <Wallet size={17} />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] font-black uppercase text-slate-400 leading-none">Estado de Cuenta</p>
            <h2 className="text-xs sm:text-sm font-black uppercase text-white truncate">
              {formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
            </h2>
          </div>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={handlePrint}
            className="text-white rounded-xl font-black uppercase tracking-widest transition-all shadow-lg flex items-center gap-1.5 px-3 py-2.5 text-[9px] sm:px-6 sm:py-3 sm:text-xs"
            style={{ background: `linear-gradient(135deg, ${acento}, ${hexToRgba(acento, 0.75)})`, boxShadow: `0 4px 14px -4px ${hexToRgba(acento, 0.5)}` }}
          >
            <Printer size={13} />
            <span className="hidden sm:inline">IMPRIMIR REPORTE</span>
            <span className="sm:hidden">Imprimir</span>
          </button>
          <button onClick={onClose} className="p-2.5 bg-white/10 text-slate-300 hover:text-rose-400 hover:bg-white/20 rounded-xl transition-all">
            <X size={20} />
          </button>
        </div>
      </div>

      {/* ── DOCUMENTO (sin color de acento — diseño neutro/profesional) ── */}
      <div ref={printRef} className="w-full max-w-4xl bg-white shadow-2xl text-slate-800 flex flex-col border border-slate-100 mb-10 rounded-2xl sm:rounded-3xl p-4 sm:p-8 md:p-16">

        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b-2 border-slate-900 pb-4 sm:pb-6 mb-5 sm:mb-8 gap-3">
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
            <div className="bg-slate-900 text-white px-2.5 py-1 rounded text-[9px] sm:text-xs font-black uppercase">
              ESTADO DE CUENTA
            </div>
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase">
              Emisión: {fechaColStr().split("-").reverse().join("/")}
            </p>
          </div>
        </div>

        {/* RESUMEN UNIDAD */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end mb-6 sm:mb-10 gap-3 sm:gap-6">
          <div className="border-l-4 border-slate-200 pl-3 sm:pl-4">
            <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase mb-0.5">Responsable</p>
            <h2 className="text-sm sm:text-base font-black text-slate-900 uppercase leading-tight">{residente.nombre || 'PROPIETARIO'}</h2>
            <p className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase mt-0.5">
              Unidad {formatearUnidad(`T${residente.torre.slice(-1)}`, residente.apartamento, config.formatoUnidad)}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 sm:p-4 sm:px-8 text-left sm:text-right">
            <p className={`text-[8px] sm:text-[9px] font-black uppercase mb-1 ${totalDeuda < 0 ? 'text-emerald-500' : 'text-slate-400'}`}>
              {totalDeuda < 0 ? 'Saldo a Favor (CR)' : 'Total a Pagar'}
            </p>
            <h3 className={`text-2xl sm:text-3xl font-black tabular-nums ${totalDeuda < 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              ${Math.abs(totalDeuda).toLocaleString()}
            </h3>
          </div>
        </div>

        {/* OBLIGACIONES PENDIENTES */}
        <div className="mb-6 sm:mb-10">
          <h3 className="text-[9px] sm:text-[10px] font-black uppercase text-slate-800 mb-3 sm:mb-4 border-b border-slate-100 pb-2">
            Obligaciones Pendientes
          </h3>
          {deudasPendientes.length > 0 ? (
            <>
              {/* Móvil: lista de cards */}
              <div className="sm:hidden space-y-2">
                {deudasPendientes.map((d: any) => {
                  const valor = calcularValorDeudaHoy(d);
                  return (
                    <div key={d.id} className="flex justify-between items-center py-2.5 border-b border-slate-50">
                      <p className="text-xs font-bold text-slate-700 uppercase leading-tight flex-1 pr-3">
                        {d.concepto_nombre}
                      </p>
                      <p className={`text-sm font-black tabular-nums flex-shrink-0 ${valor < 0 ? 'text-emerald-600' : 'text-slate-800'}`}>
                        ${Math.abs(valor).toLocaleString()}{valor < 0 ? ' CR' : ''}
                      </p>
                    </div>
                  );
                })}
                <div className="flex justify-between items-center pt-2">
                  <p className="text-[9px] font-black text-slate-400 uppercase">Saldo Consolidado:</p>
                  <p className={`text-base font-black tabular-nums ${totalDeuda < 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    ${Math.abs(totalDeuda).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Desktop: tabla */}
              <table className="hidden sm:table w-full">
                <thead>
                  <tr><th className="w-2/3">Concepto / Periodo</th><th className="text-right">Valor Hoy</th></tr>
                </thead>
                <tbody>
                  {deudasPendientes.map((d: any) => {
                    const valor = calcularValorDeudaHoy(d);
                    return (
                      <tr key={d.id}>
                        <td className="uppercase font-bold text-slate-700">{d.concepto_nombre}</td>
                        <td className={`text-right font-black tabular-nums ${valor < 0 ? 'text-emerald-600' : ''}`}>
                          ${Math.abs(valor).toLocaleString()} {valor < 0 ? 'CR' : ''}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-50 font-black">
                    <td className="text-right py-4 uppercase text-[9px] text-slate-400">Saldo Consolidado:</td>
                    <td className={`text-right py-4 text-base ${totalDeuda < 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      ${Math.abs(totalDeuda).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </>
          ) : (
            <div className="py-8 sm:py-10 text-center border-2 border-dashed border-emerald-100 rounded-2xl sm:rounded-3xl">
              <CheckCircle2 size={32} className="text-emerald-500 mx-auto mb-2" />
              <p className="font-black text-slate-900 uppercase text-sm">La unidad se encuentra al día</p>
            </div>
          )}
        </div>

        {/* PAGOS ANTICIPADOS */}
        {anticipos.length > 0 && (
          <div className="mb-6 sm:mb-10">
            <h3 className="text-[9px] sm:text-[10px] font-black uppercase text-slate-800 mb-3 sm:mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400"></span>
              Pagos Anticipados / Créditos a Favor
            </h3>

            {/* Móvil */}
            <div className="sm:hidden space-y-2">
              {anticipos.map((d: any) => {
                const valor = Math.abs(calcularValorDeudaHoy(d));
                const [year, month] = (d.fecha_vencimiento?.substring(0, 7) || "").split("-");
                const meses = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
                const periodoLabel = year && month ? `${meses[parseInt(month) - 1]} ${year}` : "";
                return (
                  <div key={d.id} className="flex justify-between items-center py-2.5 border-b border-amber-50">
                    <div className="flex-1 pr-3">
                      <p className="text-xs font-bold text-slate-700 uppercase leading-tight">{d.concepto_nombre}</p>
                      {periodoLabel && <p className="text-[9px] font-bold text-amber-500 mt-0.5">Aplica: {periodoLabel}</p>}
                    </div>
                    <p className="text-sm font-black text-amber-600 tabular-nums flex-shrink-0">
                      ${valor.toLocaleString()} CR
                    </p>
                  </div>
                );
              })}
              <div className="flex justify-between items-center pt-2">
                <p className="text-[9px] font-black text-slate-400 uppercase">Total Créditos:</p>
                <p className="text-base font-black text-amber-600 tabular-nums">
                  ${Math.abs(totalAnticipos).toLocaleString()} CR
                </p>
              </div>
            </div>

            {/* Desktop */}
            <table className="hidden sm:table w-full">
              <thead>
                <tr>
                  <th className="w-2/3">Concepto / Mes que Aplica</th>
                  <th className="text-right">Crédito</th>
                </tr>
              </thead>
              <tbody>
                {anticipos.map((d: any) => {
                  const valor = Math.abs(calcularValorDeudaHoy(d));
                  const [year, month] = (d.fecha_vencimiento?.substring(0, 7) || "").split("-");
                  const meses = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
                  const periodoLabel = year && month ? `${meses[parseInt(month) - 1]} ${year}` : "";
                  return (
                    <tr key={d.id}>
                      <td className="uppercase font-bold text-slate-700">
                        {d.concepto_nombre}
                        {periodoLabel && (
                          <span className="ml-2 text-[9px] font-black text-amber-500 bg-amber-50 px-2 py-0.5 rounded-full">
                            Aplica: {periodoLabel}
                          </span>
                        )}
                      </td>
                      <td className="text-right font-black text-amber-600 tabular-nums">
                        ${valor.toLocaleString()} CR
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-amber-50 font-black">
                  <td className="text-right py-4 uppercase text-[9px] text-amber-500">Total Créditos a Favor:</td>
                  <td className="text-right py-4 text-base text-amber-600">
                    ${Math.abs(totalAnticipos).toLocaleString()} CR
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* ÚLTIMOS MOVIMIENTOS — desglose por concepto + total por recibo */}
        {ultimosPagos.length > 0 && (
          <div className="mb-6 sm:mb-10">
            <h3 className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 mb-3 sm:mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
              <History size={12} /> Últimos Movimientos Registrados
            </h3>

            <div className="space-y-2.5 sm:space-y-3">
              {ultimosPagos.map((p) => {
                const conceptos = parseConceptos(p);
                return (
                  <div key={p.id} className="recibo-block rounded-xl sm:rounded-2xl border border-slate-200 overflow-hidden">
                    {/* Encabezado del recibo */}
                    <div className="bg-slate-50 px-3 sm:px-5 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <Receipt size={12} className="text-slate-400 flex-shrink-0" />
                        <span className="text-[10px] sm:text-[11px] font-black text-slate-800 uppercase">
                          Recibo No. {p.numero_recibo}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <Calendar size={10} className="flex-shrink-0" />
                        <span className="text-[9px] sm:text-[10px] font-bold">
                          {formatFecha(p.fecha_pago)}
                        </span>
                      </div>
                    </div>

                    {/* Conceptos pagados */}
                    <table className="w-full">
                      <tbody>
                        {conceptos.map((c, i) => (
                          <tr key={i} className="border-t border-slate-50 first:border-t-0">
                            <td className="px-3 sm:px-5 py-1.5 sm:py-2 text-[10px] sm:text-[11px] font-bold text-slate-600 uppercase">
                              {c.nombre}
                            </td>
                            <td className="px-3 sm:px-5 py-1.5 sm:py-2 text-right text-[10px] sm:text-[11px] font-black text-slate-700 tabular-nums w-32">
                              ${c.valor.toLocaleString("es-CO")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Total del recibo */}
                    <div className="flex items-center justify-between px-3 sm:px-5 py-2 sm:py-2.5 bg-slate-50 border-t border-slate-100">
                      <span className="text-[8px] sm:text-[9px] font-black uppercase text-slate-400 tracking-widest">
                        Total Recibo
                      </span>
                      <span className="text-xs sm:text-sm font-black text-slate-900 tabular-nums">
                        ${Number(p.monto_total).toLocaleString("es-CO")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* FOOTER */}
        <div className="mt-auto pt-4 sm:pt-8 border-t-2 border-slate-100 flex flex-col sm:grid sm:grid-cols-2 gap-4 sm:gap-10 items-start sm:items-end">
          <div className="text-[8px] sm:text-[9px] text-slate-400 font-bold uppercase space-y-1">
            <p>Banco: <b>Caja Social</b> • Ahorros • <b>24511819298</b></p>
            <p>Convenio: <b>15939402</b> • Referencia: <b>{residente.torre.slice(-1)}{residente.apartamento}</b></p>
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