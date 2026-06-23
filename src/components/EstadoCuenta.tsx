"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, fechaColStr } from "@/lib/utils";
import { Printer, X, Loader2, Wallet, History, CheckCircle2 } from "lucide-react";

interface Props { residente: any; deudas: any[]; onClose: () => void; }

const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
const UMBRAL_DOS_COLUMNAS = 10;

export default function EstadoCuenta({ residente, deudas, onClose }: Props) {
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

  const dosColumnas = deudasPendientes.length > UMBRAL_DOS_COLUMNAS;

  const fechaEmision = fechaColStr().split("-").reverse().join("/");
  const torreNum = residente.torre?.slice(-1) || "";

  function handlePrint() {
    const content = printRef.current;
    if (!content) return;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.bottom = "0";
    iframe.style.right = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    doc.write(`<!DOCTYPE html>
<html>
<head>
<title>Estado de Cuenta - T${torreNum} ${residente.apartamento}</title>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  @page { size: letter; margin: 12mm; }
  body {
    margin: 0; padding: 0;
    background: #ffffff;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
    color: #111111;
  }
  .rpt-container { width: 100%; }
  .hidden.rpt-block { display: block !important; }
  .hidden.rpt-flex { display: flex !important; }
  .no-print { display: none !important; }

  .doc-header {
    display: flex; justify-content: space-between; align-items: center;
    border-bottom: 3px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px;
  }
  .doc-header-left { display: flex; align-items: center; gap: 14px; }
  .doc-header-left img { width: 58px; height: auto; object-fit: contain; }
  .doc-title { font-size: 13.5pt; font-weight: 800; color: #0f172a; text-transform: uppercase; margin: 0; letter-spacing: -0.2px; }
  .doc-subtitle { font-size: 9pt; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.06em; margin: 2px 0 0 0; }
  .doc-badge { text-align: right; }
  .doc-badge .tag { display: inline-block; background: #0f172a; color: #ffffff; font-size: 10pt; font-weight: 800; text-transform: uppercase; padding: 5px 12px; border-radius: 4px; }
  .doc-badge .emision { font-size: 9pt; font-weight: 800; color: #334155; text-transform: uppercase; margin-top: 6px; }

  .rpt-unit-row { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 18px; gap: 12px; }
  .rpt-unit-left { border-left: 4px solid #0f172a; padding-left: 12px; }
  .rpt-unit-label { font-size: 8.5pt; font-weight: 800; color: #475569; text-transform: uppercase; margin: 0 0 2px; }
  .rpt-unit-name { font-size: 13pt; font-weight: 800; color: #0f172a; text-transform: uppercase; margin: 0; line-height: 1.2; }
  .rpt-unit-tag { font-size: 10pt; font-weight: 800; color: #047857; text-transform: uppercase; margin: 2px 0 0; }
  .rpt-total-box { background: #f1f5f9; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 12px 22px; text-align: right; }
  .rpt-total-box.rpt-credit { background: #ecfdf5; border-color: #059669; }
  .rpt-total-label { font-size: 8.5pt; font-weight: 800; text-transform: uppercase; margin: 0 0 4px; color: #475569; }
  .rpt-total-box.rpt-credit .rpt-total-label { color: #047857; }
  .rpt-total-value { font-size: 20pt; font-weight: 800; margin: 0; color: #b91c1c; }
  .rpt-total-box.rpt-credit .rpt-total-value { color: #047857; }

  .rpt-section-title { font-size: 10.5pt; font-weight: 800; text-transform: uppercase; color: #0f172a; margin: 0 0 10px; border-bottom: 2px solid #0f172a; padding-bottom: 6px; }

  .rpt-debt-cols { display: grid; grid-template-columns: 1fr; gap: 0 20px; margin-bottom: 14px; }
  .rpt-debt-cols.rpt-two-col { grid-template-columns: 1fr 1fr; }
  .rpt-debt-row {
    display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;
    padding: 7px 0; border-bottom: 1px solid #cbd5e1;
    break-inside: avoid;
  }
  .rpt-debt-concepto { font-size: 9.5pt; font-weight: 800; color: #0f172a; text-transform: uppercase; margin: 0; line-height: 1.25; }
  .rpt-debt-periodo { font-size: 8.5pt; color: #64748b; font-weight: 700; margin-top: 2px; }
  .rpt-debt-valor { font-size: 10pt; font-weight: 800; color: #b91c1c; white-space: nowrap; flex-shrink: 0; }
  .rpt-debt-valor.rpt-credit-val { color: #047857; }

  .rpt-subtotal-bar { display: flex; justify-content: space-between; align-items: center; padding: 9px 14px; border-radius: 8px; background: #fee2e2; margin-top: 4px; }
  .rpt-subtotal-bar.rpt-credit-bar { background: #d1fae5; }
  .rpt-subtotal-label { font-size: 9pt; font-weight: 800; text-transform: uppercase; color: #7f1d1d; letter-spacing: 0.04em; }
  .rpt-subtotal-bar.rpt-credit-bar .rpt-subtotal-label { color: #065f46; }
  .rpt-subtotal-value { font-size: 12pt; font-weight: 800; color: #b91c1c; }
  .rpt-subtotal-bar.rpt-credit-bar .rpt-subtotal-value { color: #047857; }

  .rpt-empty-ok { text-align: center; padding: 22px 0; border: 2px dashed #6ee7b7; border-radius: 12px; background: #ecfdf5; }
  .rpt-empty-ok p { font-size: 11pt; font-weight: 800; color: #047857; text-transform: uppercase; margin: 6px 0 0; }

  .rpt-mov-table { width: 100%; border-collapse: collapse; display: table !important; }
  .rpt-mov-table th { font-size: 8.5pt; font-weight: 800; text-transform: uppercase; color: #ffffff; background: #0f172a; padding: 7px 8px; text-align: left; }
  .rpt-mov-table th.rpt-right { text-align: right; }
  .rpt-mov-table td { font-size: 9pt; padding: 7px 8px; border-bottom: 1px solid #e2e8f0; color: #1e293b; }
  .rpt-mov-table td.rpt-right { text-align: right; font-weight: 800; color: #047857; }
  .rpt-mov-table tr { break-inside: avoid; }

  .doc-footer { margin-top: 22px; padding-top: 12px; border-top: 2px solid #0f172a; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
  .rpt-pay-info { font-size: 8.5pt; color: #334155; font-weight: 700; text-transform: uppercase; line-height: 1.5; }
  .rpt-sign-box { text-align: right; }
  .rpt-sign-line { width: 160px; border-top: 1.5px solid #0f172a; margin-left: auto; margin-bottom: 4px; }
  .rpt-sign-label { font-size: 9pt; font-weight: 800; text-transform: uppercase; color: #0f172a; margin: 0; }
  .rpt-sign-note { font-size: 7.5pt; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; margin: 2px 0 0; }
</style>
</head>
<body>
<div class="rpt-container">${content.innerHTML}</div>
<script>
  window.onload = function() {
    window.focus();
    window.print();
    setTimeout(function() {
      window.frameElement && window.frameElement.remove();
    }, 300);
  };
</script>
</body>
</html>`);
    doc.close();
  }

  if (loading) return (
    <div className="fixed inset-0 bg-white/90 z-[400] flex items-center justify-center">
      <Loader2 className="animate-spin text-slate-300" size={36} />
    </div>
  );

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[300] flex flex-col items-center overflow-y-auto no-scrollbar p-2 sm:p-6 md:p-10">

      {/* ── BARRA DE ACCIONES ─────────────────────────────── */}
      <div className="no-print w-full max-w-5xl bg-white p-3 sm:p-4 mb-3 sm:mb-6 flex justify-between items-center rounded-2xl shadow-2xl sticky top-0 z-10">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white flex-shrink-0">
            <Wallet size={17} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase text-slate-500 leading-none">Estado de Cuenta</p>
            <h2 className="text-xs sm:text-sm font-black uppercase text-slate-900 truncate">
              T{torreNum} - {residente.apartamento}
            </h2>
          </div>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={handlePrint}
            className="bg-slate-900 text-white rounded-xl font-black uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-lg flex items-center gap-1.5 px-3 py-2.5 text-[10px] sm:px-6 sm:py-3 sm:text-xs"
          >
            <Printer size={13} />
            <span className="hidden sm:inline">IMPRIMIR REPORTE</span>
            <span className="sm:hidden">Imprimir</span>
          </button>
          <button onClick={onClose} className="p-2.5 bg-slate-100 text-slate-500 hover:text-rose-600 rounded-xl transition-all">
            <X size={20} />
          </button>
        </div>
      </div>

      {/* ── DOCUMENTO ─────────────────────────────────────── */}
      <div ref={printRef} className="w-full max-w-5xl bg-white shadow-2xl text-slate-800 flex flex-col border border-slate-200 mb-10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-8 md:p-14">

        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b-2 border-slate-900 pb-4 sm:pb-6 mb-4 sm:mb-8 gap-3 doc-header">
          <div className="flex items-center gap-3 sm:gap-5 doc-header-left">
            <img src="/logo.png" alt="Logo" className="w-11 h-auto sm:w-20 object-contain flex-shrink-0" />
            <div>
              <h1 className="text-[13px] sm:text-lg font-black text-slate-900 uppercase leading-tight doc-title">
                Agrupación Res. El Parque de las Flores
              </h1>
              <p className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5 doc-subtitle">
                NIT. 832.011.421-3 · Soacha, Cundinamarca
              </p>
            </div>
          </div>
          <div className="flex sm:flex-col sm:text-right items-center sm:items-end gap-2 sm:gap-1 doc-badge">
            <div className="bg-slate-900 text-white px-2.5 py-1 rounded text-[10px] sm:text-xs font-black uppercase tag">
              Estado de Cuenta
            </div>
            <p className="text-[9px] sm:text-[10px] font-bold text-slate-600 uppercase emision">
              Emisión: {fechaEmision}
            </p>
          </div>
        </div>

        {/* RESUMEN UNIDAD */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end mb-5 sm:mb-10 gap-3 sm:gap-6 rpt-unit-row">
          <div className="border-l-4 border-slate-300 pl-3 sm:pl-4 rpt-unit-left">
            <p className="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase mb-0.5 rpt-unit-label">Responsable</p>
            <h2 className="text-base sm:text-lg font-black text-slate-900 uppercase leading-tight rpt-unit-name">{residente.nombre || 'PROPIETARIO'}</h2>
            <p className="text-[10px] sm:text-[11px] font-bold text-emerald-700 uppercase mt-0.5 rpt-unit-tag">
              Unidad T{torreNum} - Apto {residente.apartamento}
            </p>
          </div>
          <div className={`border-2 rounded-2xl p-3 sm:p-4 sm:px-8 text-left sm:text-right rpt-total-box ${totalDeuda < 0 ? 'bg-emerald-50 border-emerald-400 rpt-credit' : 'bg-slate-100 border-slate-300'}`}>
            <p className={`text-[9px] sm:text-[10px] font-black uppercase mb-1 rpt-total-label ${totalDeuda < 0 ? 'text-emerald-700' : 'text-slate-600'}`}>
              {totalDeuda < 0 ? 'Saldo a Favor (CR)' : 'Total a Pagar'}
            </p>
            <h3 className={`text-2xl sm:text-3xl font-black tabular-nums rpt-total-value ${totalDeuda < 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              ${Math.abs(totalDeuda).toLocaleString()}
            </h3>
          </div>
        </div>

        {/* OBLIGACIONES PENDIENTES */}
        <div className="mb-5 sm:mb-10">
          <h3 className="text-[10px] sm:text-[11px] font-black uppercase text-slate-800 mb-3 sm:mb-4 border-b-2 border-slate-200 pb-2 rpt-section-title">
            Obligaciones Pendientes {deudasPendientes.length > 0 && `(${deudasPendientes.length})`}
          </h3>
          {deudasPendientes.length > 0 ? (
            <>
              <div className={`grid grid-cols-1 ${dosColumnas ? 'sm:grid-cols-2' : ''} gap-x-6 rpt-debt-cols ${dosColumnas ? 'rpt-two-col' : ''}`}>
                {deudasPendientes.map((d: any) => {
                  const valor = calcularValorDeudaHoy(d);
                  const periodoStr = d.causaciones_globales?.mes_causado || d.fecha_vencimiento?.substring(0, 7);
                  let periodoLabel = "";
                  if (periodoStr) {
                    const [y, m] = periodoStr.split("-");
                    const idx = parseInt(m) - 1;
                    if (!isNaN(idx) && MESES[idx]) periodoLabel = `${MESES[idx]} ${y}`;
                  }
                  return (
                    <div key={d.id} className="flex justify-between items-start gap-3 py-2.5 sm:py-3 border-b border-slate-200 rpt-debt-row">
                      <div className="min-w-0">
                        <p className="text-[13px] sm:text-sm font-black text-slate-900 uppercase leading-snug rpt-debt-concepto">
                          {d.concepto_nombre}
                        </p>
                        {periodoLabel && (
                          <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 mt-0.5 rpt-debt-periodo">{periodoLabel}</p>
                        )}
                      </div>
                      <p className={`text-sm sm:text-[15px] font-black tabular-nums flex-shrink-0 rpt-debt-valor ${valor < 0 ? 'text-emerald-700 rpt-credit-val' : 'text-rose-700'}`}>
                        ${Math.abs(valor).toLocaleString()}{valor < 0 ? ' CR' : ''}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className={`flex justify-between items-center mt-3 px-4 py-3 rounded-xl rpt-subtotal-bar ${totalDeuda < 0 ? 'bg-emerald-100 rpt-credit-bar' : 'bg-rose-100'}`}>
                <p className={`text-[10px] sm:text-[11px] font-black uppercase rpt-subtotal-label ${totalDeuda < 0 ? 'text-emerald-800' : 'text-rose-800'}`}>
                  Saldo Consolidado
                </p>
                <p className={`text-base sm:text-lg font-black tabular-nums rpt-subtotal-value ${totalDeuda < 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  ${Math.abs(totalDeuda).toLocaleString()}
                </p>
              </div>
            </>
          ) : (
            <div className="py-8 sm:py-10 text-center border-2 border-dashed border-emerald-300 rounded-2xl sm:rounded-3xl bg-emerald-50 rpt-empty-ok">
              <CheckCircle2 size={32} className="text-emerald-600 mx-auto mb-2 no-print" />
              <p className="font-black text-emerald-700 uppercase text-sm">La unidad se encuentra al día</p>
            </div>
          )}
        </div>

        {/* PAGOS ANTICIPADOS */}
        {anticipos.length > 0 && (
          <div className="mb-5 sm:mb-10">
            <h3 className="text-[10px] sm:text-[11px] font-black uppercase text-slate-800 mb-3 sm:mb-4 border-b-2 border-slate-200 pb-2 flex items-center gap-2 rpt-section-title">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500 no-print"></span>
              Pagos Anticipados / Créditos a Favor ({anticipos.length})
            </h3>

            <div className={`grid grid-cols-1 ${anticipos.length > UMBRAL_DOS_COLUMNAS ? 'sm:grid-cols-2' : ''} gap-x-6 rpt-debt-cols ${anticipos.length > UMBRAL_DOS_COLUMNAS ? 'rpt-two-col' : ''}`}>
              {anticipos.map((d: any) => {
                const valor = Math.abs(calcularValorDeudaHoy(d));
                const [year, month] = (d.fecha_vencimiento?.substring(0, 7) || "").split("-");
                const periodoLabel = year && month ? `${MESES[parseInt(month) - 1]} ${year}` : "";
                return (
                  <div key={d.id} className="flex justify-between items-start gap-3 py-2.5 sm:py-3 border-b border-slate-200 rpt-debt-row">
                    <div className="min-w-0">
                      <p className="text-[13px] sm:text-sm font-black text-slate-900 uppercase leading-snug rpt-debt-concepto">
                        {d.concepto_nombre}
                      </p>
                      {periodoLabel && <p className="text-[10px] sm:text-[11px] font-bold text-amber-600 mt-0.5 rpt-debt-periodo">Aplica: {periodoLabel}</p>}
                    </div>
                    <p className="text-sm sm:text-[15px] font-black text-amber-700 tabular-nums flex-shrink-0 rpt-debt-valor">
                      ${valor.toLocaleString()} CR
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between items-center mt-3 px-4 py-3 rounded-xl bg-amber-100 rpt-subtotal-bar" style={{ background: "#fef3c7" }}>
              <p className="text-[10px] sm:text-[11px] font-black text-amber-800 uppercase rpt-subtotal-label" style={{ color: "#92400e" }}>
                Total Créditos a Favor
              </p>
              <p className="text-base sm:text-lg font-black text-amber-700 tabular-nums rpt-subtotal-value" style={{ color: "#b45309" }}>
                ${Math.abs(totalAnticipos).toLocaleString()} CR
              </p>
            </div>
          </div>
        )}

        {/* ÚLTIMOS MOVIMIENTOS */}
        {pagos.length > 0 && (
          <div className="mb-5 sm:mb-10">
            <h3 className="text-[10px] sm:text-[11px] font-black uppercase text-slate-600 mb-3 sm:mb-4 border-b-2 border-slate-200 pb-2 flex items-center gap-2 rpt-section-title">
              <History size={13} className="no-print" /> Últimos Movimientos Registrados
            </h3>

            {/* Móvil: cards compactas */}
            <div className="sm:hidden space-y-2 no-print">
              {pagos.slice(0, 10).map(p => (
                <div key={p.id} className="flex items-start justify-between gap-3 py-2.5 border-b border-slate-100">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[10px] font-black text-slate-600">RC-{p.numero_recibo}</span>
                      <span className="text-[9px] text-slate-400">{p.fecha_pago}</span>
                    </div>
                    <p className="text-[11px] font-bold text-slate-700 uppercase leading-tight truncate">
                      {p.concepto_texto ? p.concepto_texto.split("||").map((c: any) => c.split("|")[0]).join(" + ") : "Pago de Cartera"}
                    </p>
                  </div>
                  <p className="text-sm font-black text-emerald-700 tabular-nums flex-shrink-0">
                    ${Number(p.monto_total).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop + impresión: tabla */}
            <table className="hidden sm:table w-full text-xs rpt-mov-table">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="py-2 px-2 text-left font-black uppercase text-[10px] w-28">Recibo No.</th>
                  <th className="py-2 px-2 text-left font-black uppercase text-[10px] w-28">Fecha</th>
                  <th className="py-2 px-2 text-left font-black uppercase text-[10px]">Concepto Pagado</th>
                  <th className="py-2 px-2 text-right font-black uppercase text-[10px] w-32 rpt-right">Monto</th>
                </tr>
              </thead>
              <tbody>
                {pagos.slice(0, 10).map(p => (
                  <tr key={p.id} className="border-b border-slate-200">
                    <td className="py-2 px-2 font-bold text-slate-700">RC-{p.numero_recibo}</td>
                    <td className="py-2 px-2 text-slate-600">{p.fecha_pago}</td>
                    <td className="py-2 px-2 uppercase text-slate-700">
                      {p.concepto_texto ? p.concepto_texto.split("||").map((c: any) => c.split("|")[0]).join(" + ") : "Pago de Cartera"}
                    </td>
                    <td className="py-2 px-2 text-right font-black text-emerald-700 rpt-right">${Number(p.monto_total).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* FOOTER */}
        <div className="mt-auto pt-4 sm:pt-8 border-t-2 border-slate-200 flex flex-col sm:grid sm:grid-cols-2 gap-4 sm:gap-10 items-start sm:items-end doc-footer">
          <div className="text-[9px] sm:text-[10px] text-slate-600 font-bold uppercase space-y-1 rpt-pay-info">
            <p>Banco: <b className="text-slate-900">Caja Social</b> · Ahorros · <b className="text-slate-900">24511819298</b></p>
            <p>Convenio: <b className="text-slate-900">15939402</b> · Referencia: <b className="text-slate-900">{torreNum}{residente.apartamento}</b></p>
          </div>
          <div className="text-left sm:text-right rpt-sign-box">
            <div className="w-32 sm:w-40 border-t-2 border-slate-700 sm:ml-auto mb-1 rpt-sign-line"></div>
            <p className="text-[10px] sm:text-[11px] font-black uppercase text-slate-900 rpt-sign-label">Administración</p>
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-widest rpt-sign-note">Este documento no es una factura legal</p>
          </div>
        </div>
      </div>
    </div>
  );
}